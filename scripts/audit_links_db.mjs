import dns from 'node:dns';
import { DatabaseSync } from 'node:sqlite';
import { DB_PATH, compactSingleFile } from './db/common.mjs';

dns.setDefaultResultOrder('ipv4first');

const UA = 'Mozilla/5.0 (compatible; SnowGlobeLinkCheck/1.0; +https://github.com/schochdo/SnowGlobe)';
const CONCURRENCY = 40;
const TIMEOUT_MS = 9000;

// Wikipedia language editions that make sense per country (always allow English)
const LOCAL_WIKI = {
  Japan: ['ja'], Norway: ['no', 'nb', 'nn'], Sweden: ['sv'], Finland: ['fi', 'sv'], Iceland: ['is'],
  Italy: ['it'], France: ['fr'], Germany: ['de'], Austria: ['de'], Switzerland: ['de', 'fr', 'it', 'rm'],
  Liechtenstein: ['de'], Spain: ['es', 'ca', 'eu'], Andorra: ['ca', 'es', 'fr'], Slovenia: ['sl'],
  Poland: ['pl'], 'Czech Republic': ['cs'], Czechia: ['cs'], Slovakia: ['sk'], Bulgaria: ['bg'],
  Croatia: ['hr'], Romania: ['ro'], Ukraine: ['uk'], Hungary: ['hu'], Greece: ['el'],
  'North Macedonia': ['mk'], Serbia: ['sr'], Bulgaria2: [], Canada: ['fr'], Chile: ['es'],
  Argentina: ['es'], Mexico: ['es'], Morocco: ['fr', 'ar'], Taiwan: ['zh'], Russia: ['ru'],
  Georgia: ['ka'], Turkey: ['tr'], Belgium: ['fr', 'nl', 'de'], Slovakia2: [],
};

function allowedWikiLangs(country) {
  return new Set(['en', ...(LOCAL_WIKI[country] || [])]);
}

function wikiParts(url) {
  const m = /^https?:\/\/([a-z-]+)\.wikipedia\.org\/wiki\/(.+)$/i.exec(url || '');
  return m ? { lang: m[1].toLowerCase(), title: decodeURIComponent(m[2]).replace(/_/g, ' ') } : null;
}

async function probe(url) {
  for (let attempt = 0; attempt < 2; attempt++) {
    const c = new AbortController();
    const t = setTimeout(() => c.abort(), TIMEOUT_MS);
    try {
      let res = await fetch(url, { method: 'HEAD', redirect: 'follow', headers: { 'User-Agent': UA }, signal: c.signal });
      if (res.status === 405 || res.status === 501 || res.status === 400 || res.status === 404) {
        res = await fetch(url, { method: 'GET', redirect: 'follow', headers: { 'User-Agent': UA }, signal: c.signal });
      }
      clearTimeout(t);
      // 401/403/429/5xx-from-bot-walls are "exists but unfriendly": keep
      if (res.status === 404 || res.status === 410) return { ok: false, status: res.status };
      return { ok: true, status: res.status };
    } catch (e) {
      clearTimeout(t);
      if (attempt === 1) return { ok: false, status: 0, err: e.cause?.code || e.name };
    }
  }
  return { ok: false, status: 0 };
}

async function pool(items, worker) {
  let i = 0;
  const runners = Array.from({ length: CONCURRENCY }, async () => {
    while (i < items.length) {
      const idx = i++;
      await worker(items[idx], idx);
    }
  });
  await Promise.all(runners);
}

async function resolveEnglishTitles(titlesByLang) {
  // lang -> Map(title -> enTitle|null)
  const out = new Map();
  for (const [lang, titles] of titlesByLang) {
    const map = new Map();
    for (let i = 0; i < titles.length; i += 40) {
      const batch = titles.slice(i, i + 40);
      const url = `https://${lang}.wikipedia.org/w/api.php?action=query&prop=langlinks&lllang=en&lllimit=500&redirects=1&format=json&titles=${encodeURIComponent(batch.join('|'))}`;
      try {
        const j = await (await fetch(url, { headers: { 'User-Agent': UA } })).json();
        const redirects = new Map((j.query?.redirects || []).map((r) => [r.from, r.to]));
        const norm = new Map((j.query?.normalized || []).map((r) => [r.from, r.to]));
        const pages = Object.values(j.query?.pages || {});
        const byTitle = new Map(pages.map((p) => [p.title, p.langlinks?.[0]?.['*'] || null]));
        for (const t of batch) {
          const n = norm.get(t) || t;
          const r = redirects.get(n) || n;
          map.set(t, byTitle.get(r) ?? null);
        }
      } catch {
        for (const t of batch) map.set(t, null);
      }
    }
    out.set(lang, map);
  }
  return out;
}

async function main() {
  const db = new DatabaseSync(DB_PATH);
  const hutRows = db.prepare(`SELECT id, name, country, website, wikipedia FROM alpine_huts`).all();
  const skiRows = db.prepare(`SELECT id, website FROM ski_areas WHERE website IS NOT NULL AND TRIM(website) != ''`).all();

  // 1. Wikipedia language sanity
  let wikiFixed = 0;
  let wikiDropped = 0;
  const needResolve = new Map();
  const wikiTodo = [];
  for (const h of hutRows) {
    const wp = wikiParts(h.wikipedia);
    if (!wp) continue;
    if (allowedWikiLangs(h.country).has(wp.lang)) continue;
    wikiTodo.push({ h, wp });
    if (!needResolve.has(wp.lang)) needResolve.set(wp.lang, []);
    needResolve.get(wp.lang).push(wp.title);
  }
  console.log(`Wikipedia links in wrong language edition: ${wikiTodo.length}`);
  const resolved = await resolveEnglishTitles(needResolve);
  const updWiki = db.prepare(`UPDATE alpine_huts SET wikipedia = ? WHERE id = ?`);
  db.exec('BEGIN;');
  for (const { h, wp } of wikiTodo) {
    const en = resolved.get(wp.lang)?.get(wp.title);
    if (en) {
      updWiki.run(`https://en.wikipedia.org/wiki/${encodeURIComponent(en.replace(/ /g, '_'))}`, h.id);
      h.wikipedia = `https://en.wikipedia.org/wiki/${encodeURIComponent(en.replace(/ /g, '_'))}`;
      wikiFixed++;
    } else {
      updWiki.run(null, h.id);
      h.wikipedia = null;
      wikiDropped++;
    }
  }
  db.exec('COMMIT;');
  console.log(`  -> re-pointed to English: ${wikiFixed}, dropped (no English article): ${wikiDropped}`);

  // 2. Liveness of websites + wikipedia (hut) and ski websites
  const urls = new Set();
  for (const h of hutRows) {
    if (h.website) urls.add(h.website);
    if (h.wikipedia) urls.add(h.wikipedia);
  }
  for (const s of skiRows) urls.add(s.website);
  const urlList = [...urls];
  console.log(`Probing ${urlList.length} unique URLs (concurrency ${CONCURRENCY})...`);

  const result = new Map();
  let done = 0;
  await pool(urlList, async (u) => {
    result.set(u, await probe(u));
    if (++done % 500 === 0) console.log(`  ${done}/${urlList.length}`);
  });

  // 3. Heal: dead deep link -> origin root if alive; else null
  const rootCache = new Map();
  async function rootAlive(u) {
    let origin;
    try { origin = new URL(u).origin + '/'; } catch { return null; }
    if (origin === u) return null;
    if (!rootCache.has(origin)) rootCache.set(origin, result.get(origin) || (await probe(origin)));
    return rootCache.get(origin).ok ? origin : null;
  }
  const healMap = new Map(); // dead url -> replacement|null
  const deadUrls = urlList.filter((u) => !result.get(u).ok);
  await pool(deadUrls, async (u) => {
    if (wikiParts(u)) { healMap.set(u, null); return; }
    healMap.set(u, await rootAlive(u));
  });

  const stats = { hutWebHealed: 0, hutWebRemoved: 0, hutWikiRemoved: 0, skiHealed: 0, skiRemoved: 0 };
  db.exec('BEGIN;');
  const updHutWeb = db.prepare(`UPDATE alpine_huts SET website = ? WHERE id = ?`);
  const updHutWiki = db.prepare(`UPDATE alpine_huts SET wikipedia = ? WHERE id = ?`);
  const updSki = db.prepare(`UPDATE ski_areas SET website = ? WHERE id = ?`);
  for (const h of hutRows) {
    if (h.website && healMap.has(h.website)) {
      const rep = healMap.get(h.website);
      updHutWeb.run(rep, h.id);
      rep ? stats.hutWebHealed++ : stats.hutWebRemoved++;
    }
    if (h.wikipedia && healMap.has(h.wikipedia)) {
      updHutWiki.run(null, h.id);
      stats.hutWikiRemoved++;
    }
  }
  for (const s of skiRows) {
    if (healMap.has(s.website)) {
      const rep = healMap.get(s.website);
      updSki.run(rep, s.id);
      rep ? stats.skiHealed++ : stats.skiRemoved++;
    }
  }
  db.exec('COMMIT;');
  compactSingleFile(db);
  db.close();

  console.log(`\nDead URLs: ${deadUrls.length} of ${urlList.length}`);
  console.log(JSON.stringify(stats, null, 2));
}

main().catch((e) => { console.error(e); process.exit(1); });
