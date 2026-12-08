#!/usr/bin/env node
/**
 * scripts/enrich_alpine_hut_websites.mjs
 *
 * Enriches `public/data/alpine_huts.geojson` with missing website URLs and Wikipedia
 * fallback links using:
 *   A. Wikidata `P973` (described at URL) and Wikipedia sitelinks (`en, de, fr, it, ...`)
 *   B. Batched Wikipedia `prop=extlinks` extraction ranked for official hut sites & club portals
 *   C. Refuges.info API (Alps & Pyrenees) for unlinked huts within 250 m
 *   D. Live HTTP verification (HEAD + GET fallback, deep-path 404 root healing) on all
 *      newly added website candidates so zero dead links are written.
 */

import fs from 'fs';
import dns from 'dns';
import { execFileSync } from 'child_process';

dns.setDefaultResultOrder('ipv4first');

const FILE_PATH = 'public/data/alpine_huts.geojson';
const SPARQL_ENDPOINT = 'https://query.wikidata.org/sparql';
const UA = 'SnowGlobe/1.0 (https://github.com/schochdo/SnowGlobe)';
const BROWSER_UA =
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';

const WIKI_LANGS = ['en', 'de', 'fr', 'it', 'es', 'no', 'sv', 'ja', 'sl', 'pl', 'cs', 'bg'];
const WIKI_RANK = new Map(WIKI_LANGS.map((l, i) => [l, i]));

const BLOCKED_DOMAIN_RE =
  /(wikipedia\.org|wikimedia\.org|wikidata\.org|wikivoyage\.org|toolforge\.org|geohack|archive\.org|web\.archive\.org|google\.|goo\.gl|youtube\.com|youtu\.be|facebook\.com|fb\.com|instagram\.com|twitter\.com|x\.com|flickr\.com|openstreetmap\.org|opentopomap\.org|waymarkedtrails\.org|peakbagger\.com|summitpost\.org|hikr\.org|camptocamp\.org|komoot\.|alltrails\.com|outdooractive\.com|bergfex\.|tripadvisor\.|booking\.com|amazon\.|worldcat\.org|doi\.org|d-nb\.info|viaf\.org|swisstopo\.|geo\.admin\.ch|bergsteigen\.com|hoehenrausch\.de|tourentipp\.|gipfelbuch\.ch|alpen-guide\.de|bergtour-online\.de|wikimedia|creativecommons\.org|loc\.gov|bnf\.fr|getty\.edu|wikidata|geonames\.org|mapy\.cz|openstreetmap|flickr|pinterest)/i;

const CLUB_DOMAIN_RE =
  /(sac-cas\.ch|alpenverein\.de|alpenverein\.at|alpenverein\.it|alpenverein-suedtirol\.it|alpenvereinaktiv\.com|alpsonline\.org|dav-|oeav|cai\.it|ffcam\.fr|ut\.no|dnt\.no|turistforeningen\.no|svenskaturistforeningen\.se|outdoors\.org|alpineclubofcanada\.ca|doc\.govt\.nz|huts\.org|pzs\.si|pttk\.pl|kct\.cz|btsbg\.org|refuges\.info|hikingswitzerland|sac-)/i;

const GENERIC_HUT_WORDS = new Set([
  'rifugio',
  'rifugi',
  'capanna',
  'bivacco',
  'malga',
  'casera',
  'baita',
  'hutte',
  'huette',
  'hütte',
  'haus',
  'berghaus',
  'berghotel',
  'alpengasthof',
  'gasthof',
  'refuge',
  'cabane',
  'chalet',
  'gite',
  'abris',
  'albergue',
  'refugio',
  'mountain',
  'alpine',
  'shelter',
  'lodge',
  'cabin',
  'trail',
  'sanso',
  'goya',
  'hinangoya',
  'hytta',
  'stuga',
  'fjallstuga',
  'schronisko',
  'koca',
  'dom',
  'planinski',
  'chata',
  'bouda',
  'hizhata',
  'hizha',
  'saint',
  'santa',
  'sankt',
  'monte',
  'mont',
  'mount',
  'grand',
  'grande',
  'piccolo',
  'kleine',
  'ober',
  'unter',
  'neue',
  'alte',
]);

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

function foldAscii(str) {
  return String(str || '')
    .replace(/ä/g, 'ae')
    .replace(/ö/g, 'oe')
    .replace(/ü/g, 'ue')
    .replace(/Ä/g, 'ae')
    .replace(/Ö/g, 'oe')
    .replace(/Ü/g, 'ue')
    .replace(/ß/g, 'ss')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
}

function getDistinctiveTokens(hutName) {
  const folded = foldAscii(hutName);
  const rawTokens = folded.split(/[^a-z0-9]+/).filter(Boolean);
  const tokens = [];
  for (const t of rawTokens) {
    if (GENERIC_HUT_WORDS.has(t)) continue;
    // Strip trailing hut suffixes so e.g. balmhornhuette -> balmhorn
    const stripped = t.replace(/(huette|hutte|hut|haus|hytta|stuga|sanso|goya|chata|koca|dom)$/, '');
    if (stripped.length >= 5 && !GENERIC_HUT_WORDS.has(stripped)) {
      tokens.push(stripped);
    }
    if (t.length >= 5) {
      tokens.push(t);
    }
  }
  return Array.from(new Set(tokens));
}

function scoreCandidateUrl(rawUrl, hutName) {
  let parsed;
  try {
    parsed = new URL(rawUrl);
  } catch {
    return 0;
  }
  if (!/^https?:$/i.test(parsed.protocol)) return 0;
  if (/\.(pdf|jpe?g|png|gif|svg|webp|kml|gpx|zip)(\?.*)?$/i.test(parsed.pathname)) return 0;

  const fullLower = rawUrl.toLowerCase();
  const hostLower = parsed.hostname.toLowerCase().replace(/^www\./, '');
  if (BLOCKED_DOMAIN_RE.test(hostLower) || BLOCKED_DOMAIN_RE.test(fullLower)) return 0;

  const hostCompact = hostLower.replace(/[^a-z0-9]/g, '');
  const pathCompact = parsed.pathname.toLowerCase().replace(/[^a-z0-9]/g, '');
  const tokens = getDistinctiveTokens(hutName);

  for (const tok of tokens) {
    if (hostCompact.includes(tok)) {
      return 100;
    }
  }
  if (CLUB_DOMAIN_RE.test(hostLower)) {
    return 80;
  }
  for (const tok of tokens) {
    if (tok.length >= 6 && pathCompact.includes(tok)) {
      return 70;
    }
  }
  return 0;
}

function parseWktPoint(wkt) {
  if (!wkt) return null;
  const m = wkt.match(/Point\(([-\d.]+)\s+([-\d.]+)\)/i);
  if (!m) return null;
  const lng = parseFloat(m[1]);
  const lat = parseFloat(m[2]);
  if (!Number.isFinite(lng) || !Number.isFinite(lat)) return null;
  return [lng, lat];
}

function distMeters(a, b) {
  const dLat = (b[1] - a[1]) * 111320;
  const dLng = (b[0] - a[0]) * 111320 * Math.cos(((a[1] + b[1]) / 2) * (Math.PI / 180));
  return Math.hypot(dLat, dLng);
}

function runSparql(query) {
  const raw = execFileSync(
    'curl',
    [
      '-4',
      '-sS',
      '--compressed',
      '--max-time',
      '60',
      '-H',
      'Accept: application/sparql-results+json',
      '-H',
      `User-Agent: ${UA}`,
      '--data-urlencode',
      `query=${query}`,
      SPARQL_ENDPOINT,
    ],
    { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 }
  );
  return JSON.parse(raw)?.results?.bindings || [];
}

async function probeOnce(url, method) {
  const res = await fetch(url, {
    method,
    redirect: 'follow',
    signal: AbortSignal.timeout(8000),
    headers: {
      'User-Agent': BROWSER_UA,
      Accept: 'text/html,application/xhtml+xml,*/*;q=0.8',
    },
  });
  try {
    await res.body?.cancel();
  } catch (_) {}
  return res.status;
}

async function verifyUrl(rawUrl) {
  let parsed;
  try {
    parsed = new URL(rawUrl);
  } catch {
    return null;
  }

  let status = null;
  try {
    status = await probeOnce(rawUrl, 'HEAD');
    if (status === 405 || status === 403 || status === 400 || status === 501) {
      status = await probeOnce(rawUrl, 'GET');
    }
  } catch {
    try {
      status = await probeOnce(rawUrl, 'GET');
    } catch {
      status = null;
    }
  }

  if (status !== null && ((status >= 200 && status < 300) || status === 403 || status === 429)) {
    return rawUrl;
  }

  if ((status === 404 || status === 410) && parsed.pathname && parsed.pathname !== '/') {
    const rootUrl = `${parsed.origin}/`;
    try {
      const rootStatus = await probeOnce(rootUrl, 'GET');
      if (rootStatus >= 200 && rootStatus < 300) {
        return rootUrl;
      }
    } catch (_) {}
  }

  return null;
}

async function main() {
  const geo = JSON.parse(fs.readFileSync(FILE_PATH, 'utf8'));
  const features = geo.features || [];
  const beforeWithWebsite = features.filter((f) => f.properties?.website).length;
  console.log(`Loaded ${features.length} alpine huts (${beforeWithWebsite} with verified website).`);

  // Spatial index over features (~440 m buckets)
  const grid = new Map();
  const cellOf = (lng, lat) => `${Math.floor(lng * 250)}:${Math.floor(lat * 250)}`;
  for (let i = 0; i < features.length; i++) {
    const [lng, lat] = features[i].geometry.coordinates;
    const k = cellOf(lng, lat);
    if (!grid.has(k)) grid.set(k, []);
    grid.get(k).push(i);
  }

  const findNearestFeature = (coords, maxDistM) => {
    const cx = Math.floor(coords[0] * 250);
    const cy = Math.floor(coords[1] * 250);
    let bestIdx = -1;
    let bestDist = maxDistM;
    for (let dx = -1; dx <= 1; dx++) {
      for (let dy = -1; dy <= 1; dy++) {
        const bucket = grid.get(`${cx + dx}:${cy + dy}`);
        if (!bucket) continue;
        for (const idx of bucket) {
          const d = distMeters(coords, features[idx].geometry.coordinates);
          if (d < bestDist) {
            bestDist = d;
            bestIdx = idx;
          }
        }
      }
    }
    return bestIdx;
  };

  // Step D (pre-register Balmhornhütte official site upgrade)
  const candidatesByIdx = new Map(); // idx -> Array<{ url, score }>
  const addCandidate = (idx, url, score) => {
    if (!url || score <= 0) return;
    if (!candidatesByIdx.has(idx)) candidatesByIdx.set(idx, []);
    const arr = candidatesByIdx.get(idx);
    if (!arr.some((c) => c.url === url)) {
      arr.push({ url, score });
    }
  };

  for (let i = 0; i < features.length; i++) {
    const f = features[i];
    if (
      /balmhornhütte/i.test(f.properties?.name || '') &&
      f.properties?.website === 'http://www.sac-altels.ch/huetten/balmhornhuette.php'
    ) {
      delete f.properties.website;
      addCandidate(i, 'https://balmhornhuette.ch/', 110);
    }
  }

  // Step A: Wikidata P973 + Wikipedia sitelinks
  console.log('Step A: Querying Wikidata sitelinks & P973 URLs...');
  const wikiFilter = WIKI_LANGS.map((l) => `<https://${l}.wikipedia.org/>`).join(', ');
  const sparqlQuery = `
    SELECT ?item ?coord ?p973 ?article WHERE {
      {
        ?item wdt:P31/wdt:P279* wd:Q182676 ;
              wdt:P625 ?coord .
      } UNION {
        VALUES ?net { wd:Q14705333 wd:Q2543081 wd:Q1186804 }
        ?item (wdt:P137|wdt:P361|wdt:P127) ?net ;
              wdt:P625 ?coord .
      }
      OPTIONAL { ?item wdt:P973 ?p973 . }
      OPTIONAL {
        ?article schema:about ?item ;
                 schema:isPartOf ?wiki .
        FILTER(?wiki IN (${wikiFilter}))
      }
    }
  `;
  const bindings = runSparql(sparqlQuery);
  console.log(`Received ${bindings.length} Wikidata link bindings.`);

  const bestWikiByIdx = new Map(); // idx -> { langRank, url }
  for (const b of bindings) {
    const coords = parseWktPoint(b.coord?.value);
    if (!coords) continue;
    const idx = findNearestFeature(coords, 150);
    if (idx < 0) continue;

    const p973 = b.p973?.value;
    if (p973 && !features[idx].properties?.website) {
      const sc = scoreCandidateUrl(p973, features[idx].properties?.name || '');
      if (sc > 0) addCandidate(idx, p973, sc);
    }

    const article = b.article?.value;
    if (article) {
      try {
        const u = new URL(article);
        const lang = u.hostname.split('.')[0];
        const rank = WIKI_RANK.get(lang) ?? 99;
        const prev = bestWikiByIdx.get(idx);
        if (!prev || rank < prev.langRank) {
          bestWikiByIdx.set(idx, { langRank: rank, url: article });
        }
      } catch (_) {}
    }
  }

  for (const [idx, info] of bestWikiByIdx.entries()) {
    features[idx].properties.wikipedia = info.url;
  }
  console.log(`Attached Wikipedia sitelinks to ${bestWikiByIdx.size} huts.`);

  // Step B: Batched Wikipedia extlinks for huts still lacking a website
  const byWikiHost = new Map(); // host -> Array<{ idx, title }>
  for (let i = 0; i < features.length; i++) {
    if (features[i].properties?.website) continue;
    const wikiUrl = features[i].properties?.wikipedia;
    if (!wikiUrl) continue;
    try {
      const u = new URL(wikiUrl);
      const rawTitle = decodeURIComponent(u.pathname.replace(/^\/wiki\//, ''));
      if (!rawTitle) continue;
      if (!byWikiHost.has(u.hostname)) byWikiHost.set(u.hostname, []);
      byWikiHost.get(u.hostname).push({ idx: i, title: rawTitle });
    } catch (_) {}
  }

  console.log('Step B: Fetching Wikipedia extlinks across', byWikiHost.size, 'language editions...');
  for (const [host, entries] of byWikiHost.entries()) {
    let extMatched = 0;
    for (let start = 0; start < entries.length; start += 30) {
      const batch = entries.slice(start, start + 30);
      const titlesParam = batch.map((e) => e.title).join('|');
      const apiUrl = `https://${host}/w/api.php?action=query&titles=${encodeURIComponent(titlesParam)}&prop=extlinks&ellimit=max&redirects=1&format=json`;
      try {
        const res = await fetch(apiUrl, {
          signal: AbortSignal.timeout(15000),
          headers: { 'User-Agent': UA },
        });
        if (!res.ok) continue;
        const data = await res.json();
        const q = data.query || {};

        const normMap = new Map();
        for (const n of q.normalized || []) normMap.set(n.from, n.to);
        const redirMap = new Map();
        for (const r of q.redirects || []) redirMap.set(r.from, r.to);

        const pagesByTitle = new Map();
        for (const p of Object.values(q.pages || {})) {
          if (p.title) pagesByTitle.set(p.title, p);
        }

        for (const entry of batch) {
          let resolved = entry.title.replace(/_/g, ' ');
          if (normMap.has(resolved)) resolved = normMap.get(resolved);
          if (redirMap.has(resolved)) resolved = redirMap.get(resolved);
          const page = pagesByTitle.get(resolved);
          if (!page || !Array.isArray(page.extlinks)) continue;

          const hutName = features[entry.idx].properties?.name || '';
          for (const el of page.extlinks) {
            const rawLink = el['*'] || el.url;
            if (!rawLink) continue;
            const sc = scoreCandidateUrl(rawLink, hutName);
            if (sc > 0) {
              addCandidate(entry.idx, rawLink, sc);
              extMatched++;
            }
          }
        }
      } catch (_) {}
      await sleep(180);
    }
    console.log(`  ${host}: ${entries.length} huts queried -> ${extMatched} candidate links`);
  }

  // Step C: Refuges.info API (Alps & Pyrenees) for remaining unlinked huts
  console.log('Step C: Querying Refuges.info API (Alps & Pyrenees)...');
  try {
    const rawRef = execFileSync(
      'curl',
      [
        '-4',
        '-sS',
        '--compressed',
        '--max-time',
        '30',
        '-H',
        `User-Agent: ${UA}`,
        'https://www.refuges.info/api/bbox?bbox=-5,42,17,49&type_points=refuge&nb_points=all',
      ],
      { encoding: 'utf8', maxBuffer: 32 * 1024 * 1024 }
    );
    const refData = JSON.parse(rawRef);
    let refMatched = 0;
    for (const rf of refData.features || []) {
      const coords = rf.geometry?.coordinates;
      const lien = rf.properties?.lien;
      if (!Array.isArray(coords) || !lien) continue;
      const idx = findNearestFeature(coords, 250);
      if (idx < 0 || features[idx].properties?.website) continue;
      if (!candidatesByIdx.has(idx)) {
        addCandidate(idx, lien, 65);
        refMatched++;
      }
    }
    console.log(`  Refuges.info: ${(refData.features || []).length} points -> ${refMatched} new candidates`);
  } catch (err) {
    console.warn('  Refuges.info warning:', err.message);
  }

  // Step E: Live HTTP verification of newly discovered candidates (in descending score order)
  const uniqueCandUrls = new Set();
  for (const list of candidatesByIdx.values()) {
    list.sort((a, b) => b.score - a.score);
    for (const c of list.slice(0, 3)) {
      uniqueCandUrls.add(c.url);
    }
  }

  const candUrlArr = Array.from(uniqueCandUrls);
  console.log(`Step E: Live HTTP verifying ${candUrlArr.length} candidate URLs...`);
  const verifiedMap = new Map();
  let cIdx = 0;
  let cDone = 0;

  async function worker() {
    while (cIdx < candUrlArr.length) {
      const my = cIdx++;
      const u = candUrlArr[my];
      const live = await verifyUrl(u);
      verifiedMap.set(u, live);
      cDone++;
      if (cDone % 250 === 0 || cDone === candUrlArr.length) {
        console.log(`  Verified ${cDone} / ${candUrlArr.length}`);
      }
    }
  }
  await Promise.all(Array.from({ length: 35 }, () => worker()));

  let addedVerifiedWebsites = 0;
  for (const [idx, list] of candidatesByIdx.entries()) {
    if (features[idx].properties?.website) continue;
    for (const cand of list.slice(0, 3)) {
      const liveUrl = verifiedMap.get(cand.url);
      if (liveUrl) {
        features[idx].properties.website = liveUrl;
        addedVerifiedWebsites++;
        break;
      }
    }
  }

  const json = JSON.stringify(geo);
  fs.writeFileSync(FILE_PATH, json);

  const afterWithWebsite = features.filter((f) => f.properties?.website).length;
  const withWikipediaFallback = features.filter((f) => !f.properties?.website && f.properties?.wikipedia).length;
  const balmhorn = features.find((f) => /balmhornhütte/i.test(f.properties?.name || ''))?.properties;

  console.log('\nEnrichment Summary:', {
    beforeWithWebsite,
    addedVerifiedWebsites,
    afterWithWebsite,
    withWikipediaFallback,
    totalAnyLink: afterWithWebsite + withWikipediaFallback,
    totalHuts: features.length,
    fileSizeKB: Number((json.length / 1024).toFixed(1)),
  });
  console.log('Balmhornhütte:', balmhorn);
}

main();
