import dns from 'node:dns';
import { DatabaseSync } from 'node:sqlite';
import { DB_PATH, stableId, applyManualOverrides, compactSingleFile } from './db/common.mjs';

dns.setDefaultResultOrder('ipv4first');

const QLEVER_URL = 'https://qlever.cs.uni-freiburg.de/api/osm-planet';
const USER_AGENT = 'SnowGlobe/1.0 (https://github.com/schochdo/SnowGlobe)';

const SPARQL_QUERY = `
PREFIX osmkey: <https://www.openstreetmap.org/wiki/Key:>
PREFIX geo: <http://www.opengis.net/ont/geosparql#>
SELECT ?osm ?name ?nameEn ?nameRomaji ?ele ?op ?web ?wiki ?shelterType ?wkt WHERE {
  ?osm osmkey:tourism "alpine_hut" ;
       osmkey:name ?name ;
       geo:hasGeometry/geo:asWKT ?wkt .
  OPTIONAL { ?osm <https://www.openstreetmap.org/wiki/Key:name:en> ?nameEn . }
  OPTIONAL { ?osm <https://www.openstreetmap.org/wiki/Key:name:romaji> ?nameRomaji . }
  OPTIONAL { ?osm osmkey:ele ?ele . }
  OPTIONAL { ?osm osmkey:operator ?op . }
  OPTIONAL { ?osm osmkey:website ?web . }
  OPTIONAL { ?osm osmkey:wikipedia ?wiki . }
  OPTIONAL { ?osm osmkey:shelter_type ?shelterType . }
}
`;

function haversineKm(lng1, lat1, lng2, lat2) {
  const toRad = (d) => (d * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return 6371 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function parseWktLngLat(wkt) {
  if (!wkt) return null;
  const ptMatch = /POINT\s*\(\s*([-0-9.]+)\s+([-0-9.]+)\s*\)/i.exec(wkt);
  if (ptMatch) {
    const lng = Number(ptMatch[1]);
    const lat = Number(ptMatch[2]);
    return Number.isFinite(lng) && Number.isFinite(lat) ? [lng, lat] : null;
  }
  const coords = [...String(wkt).matchAll(/([-0-9.]+)\s+([-0-9.]+)/g)];
  if (coords.length === 0) return null;
  let sumLng = 0;
  let sumLat = 0;
  let n = 0;
  for (const m of coords) {
    const lng = Number(m[1]);
    const lat = Number(m[2]);
    if (Number.isFinite(lng) && Number.isFinite(lat)) {
      sumLng += lng;
      sumLat += lat;
      n++;
    }
  }
  return n > 0 ? [sumLng / n, sumLat / n] : null;
}

function parseEleMeters(raw) {
  if (!raw) return null;
  const m = /([-0-9]+(?:\.[0-9]+)?)/.exec(String(raw).replace(/,/g, '.'));
  if (!m) return null;
  const val = Math.round(Number(m[1]));
  return Number.isFinite(val) && val > 0 && val < 4000 ? val : null;
}

function formatOsmWiki(raw) {
  const s = String(raw || '').trim();
  if (!s) return null;
  if (/^https?:\/\//i.test(s)) return s;
  const m = /^([a-z]{2,3}):(.+)$/i.exec(s);
  if (!m) return null;
  return `https://${m[1].toLowerCase()}.wikipedia.org/wiki/${encodeURIComponent(m[2].trim().replace(/ /g, '_'))}`;
}

function cleanWebsite(raw) {
  const s = String(raw || '').trim();
  if (!s) return null;
  if (/^https?:\/\//i.test(s)) return s;
  if (/^www\./i.test(s)) return `https://${s}`;
  return null;
}

async function fetchJsonSafe(url, opts = {}) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 30000);
  try {
    const res = await fetch(url, {
      ...opts,
      headers: { 'User-Agent': USER_AGENT, Accept: 'application/json', ...(opts.headers || {}) },
      signal: controller.signal,
    });
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

async function fetchNorwaySubcatWikiCoords() {
  const out = [];
  const subUrl =
    `https://no.wikipedia.org/w/api.php?action=query&list=categorymembers` +
    `&cmtitle=${encodeURIComponent('Category:Turisthytter i Norge')}&cmtype=subcat&cmlimit=50&format=json`;
  const subData = await fetchJsonSafe(subUrl);
  const subcats = (subData?.query?.categorymembers || []).map((c) => c.title);

  for (const cat of subcats) {
    let gcmcontinue = '';
    for (let page = 0; page < 4; page++) {
      const url =
        `https://no.wikipedia.org/w/api.php?action=query&generator=categorymembers` +
        `&gcmtitle=${encodeURIComponent(cat)}&gcmtype=page&gcmlimit=50` +
        `&prop=coordinates|info&inprop=url&format=json` +
        (gcmcontinue ? `&gcmcontinue=${encodeURIComponent(gcmcontinue)}` : '');
      const d = await fetchJsonSafe(url);
      const pages = d?.query?.pages ? Object.values(d.query.pages) : [];
      for (const p of pages) {
        const c = p.coordinates?.[0];
        if (c && typeof c.lat === 'number' && typeof c.lon === 'number' && p.title && p.fullurl) {
          out.push({ name: p.title, lat: c.lat, lng: c.lon, url: p.fullurl });
        }
      }
      gcmcontinue = d?.continue?.gcmcontinue || '';
      if (!gcmcontinue) break;
    }
  }
  return out;
}

async function main() {
  console.log('Querying QLever OSM Planet for tourism=alpine_hut...');
  const qRes = await fetchJsonSafe(QLEVER_URL, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/x-www-form-urlencoded',
      Accept: 'application/sparql-results+json',
    },
    body: `query=${encodeURIComponent(SPARQL_QUERY)}`,
  });

  const bindings = qRes?.results?.bindings || [];
  if (bindings.length === 0) {
    throw new Error('QLever returned 0 alpine_hut bindings');
  }
  console.log(`Received ${bindings.length} global OSM alpine_hut rows from QLever.`);

  // Deduplicate by OSM URI
  const byOsm = new Map();
  for (const b of bindings) {
    const uri = b.osm?.value;
    if (!uri) continue;
    const prev = byOsm.get(uri) || {};
    byOsm.set(uri, {
      name: prev.name || b.name?.value,
      nameEn: prev.nameEn || b.nameEn?.value,
      nameRomaji: prev.nameRomaji || b.nameRomaji?.value,
      ele: prev.ele || b.ele?.value,
      op: prev.op || b.op?.value,
      web: prev.web || b.web?.value,
      wiki: prev.wiki || b.wiki?.value,
      shelterType: prev.shelterType || b.shelterType?.value,
      wkt: prev.wkt || b.wkt?.value,
    });
  }

  const BAD_SHELTER = /basic_hut|weather_shelter|lean_to|emergency/i;
  const jpRaw = [];
  const noAll = [];

  for (const row of byOsm.values()) {
    const pt = parseWktLngLat(row.wkt);
    if (!pt) continue;
    const [lng, lat] = pt;
    const shelterType = String(row.shelterType || '');
    if (BAD_SHELTER.test(shelterType)) continue;

    // Japan bbox (excluding Kyushu south minor islands & Korea/Russia overlap carefully)
    if (lng >= 129.0 && lng <= 146.0 && lat >= 30.0 && lat <= 45.6) {
      // Exclude Jeju/Korea mainland (lat 33..39, lng < 131.5 except Kyushu < 34.0)
      if (lng < 130.0 && lat > 34.0) continue;
      if (lng < 132.0 && lat > 35.0) continue;
      const rawName = String(row.name || '').trim();
      if (/避難小屋|無人/.test(rawName)) continue;
      const displayName = String(row.nameEn || row.nameRomaji || rawName).trim();
      if (!displayName) continue;
      jpRaw.push({
        name: displayName,
        lng,
        lat,
        ele: parseEleMeters(row.ele),
        operator: row.op ? String(row.op).trim() : null,
        website: cleanWebsite(row.web),
        wikipedia: formatOsmWiki(row.wiki),
        country: 'Japan',
      });
    } else if (lng >= 4.5 && lng <= 31.5 && lat >= 57.8 && lat <= 71.2) {
      // Exclude southern Sweden (lat < 59.5, lng > 12) and Jutland/Denmark (lat < 58.2, lng < 12)
      if (lat < 58.0) continue;
      if (lat < 61.5 && lng > 12.6) continue;
      if (lat < 64.5 && lng > 14.5) continue;
      if (lat < 69.0 && lng > 20.5) continue;
      const displayName = String(row.nameEn || row.name || '').trim();
      if (!displayName) continue;
      noAll.push({
        name: displayName,
        lng,
        lat,
        ele: parseEleMeters(row.ele),
        operator: row.op ? String(row.op).trim() : null,
        website: cleanWebsite(row.web),
        wikipedia: formatOsmWiki(row.wiki),
        country: 'Norway',
      });
    }
  }

  // If Norway has > 700 hits, keep cabins with explicit operator/website/ele/wiki first so private backyard cabins don't clutter
  const noQualified =
    noAll.length > 700
      ? noAll.filter((h) => h.operator || h.website || h.wikipedia || h.ele != null)
      : noAll;

  console.log(`Filtered candidates: Japan=${jpRaw.length}, Norway=${noQualified.length} (from ${noAll.length} Norway OSM alpine_huts).`);

  // Enrich Norway with subcategory Wikipedia links
  const noWikiList = await fetchNorwaySubcatWikiCoords();
  console.log(`Fetched ${noWikiList.length} geolocated Norwegian cabin Wikipedia pages.`);
  for (const nw of noWikiList) {
    const match = noQualified.find((h) => haversineKm(h.lng, h.lat, nw.lng, nw.lat) < 0.5);
    if (match) {
      if (!match.wikipedia) match.wikipedia = nw.url;
      if (!match.operator) match.operator = 'DNT';
    } else {
      noQualified.push({
        name: nw.name,
        lng: nw.lng,
        lat: nw.lat,
        ele: null,
        operator: 'DNT',
        website: null,
        wikipedia: nw.url,
        country: 'Norway',
      });
    }
  }

  const incoming = [...jpRaw, ...noQualified];
  const db = new DatabaseSync(DB_PATH);
  try {
    db.exec('BEGIN;');
    const existingRows = db.prepare(`SELECT * FROM alpine_huts`).all();
    const seenIds = new Set(existingRows.map((r) => r.id));

    const updStmt = db.prepare(`
      UPDATE alpine_huts
      SET operator = COALESCE(NULLIF(operator, ''), ?),
          website = COALESCE(NULLIF(website, ''), ?),
          wikipedia = COALESCE(NULLIF(wikipedia, ''), ?),
          elevation_m = COALESCE(elevation_m, ?),
          elevation_ft = COALESCE(elevation_ft, ?),
          country = COALESCE(NULLIF(country, ''), ?),
          updated_at = datetime('now')
      WHERE id = ?
    `);

    const insStmt = db.prepare(`
      INSERT INTO alpine_huts (
        id, name, lng, lat, elevation_m, elevation_ft, country, operator, website, wikipedia, tier, sort_key
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 3, ?)
    `);

    let added = 0;
    let enriched = 0;

    for (const h of incoming) {
      const eleM = h.ele;
      const eleFt = eleM != null ? Math.round(eleM * 3.28084) : null;
      const existing = existingRows.find((e) => haversineKm(e.lng, e.lat, h.lng, h.lat) < 0.2);
      if (existing) {
        updStmt.run(
          h.operator || null,
          h.website || null,
          h.wikipedia || null,
          eleM,
          eleFt,
          h.country,
          existing.id
        );
        enriched++;
      } else {
        const id = stableId('hut', h.name, h.lng, h.lat, seenIds);
        const sortKey = (eleM ?? 500) + (h.website ? 200 : 0);
        insStmt.run(
          id,
          h.name,
          Number(h.lng.toFixed(5)),
          Number(h.lat.toFixed(5)),
          eleM,
          eleFt,
          h.country,
          h.operator || null,
          h.website || null,
          h.wikipedia || null,
          sortKey
        );
        existingRows.push({ id, name: h.name, lng: h.lng, lat: h.lat, elevation_m: eleM, website: h.website });
        added++;
      }
    }

    // Re-tier all alpine_huts globally by regional spatial dominance (35 km T1, 10 km T2, else T3)
    const allHuts = db.prepare(`SELECT id, lng, lat, elevation_m, website FROM alpine_huts`).all();
    allHuts.sort((a, b) => {
      const sa = (a.elevation_m ?? 500) + (a.website ? 200 : 0);
      const sb = (b.elevation_m ?? 500) + (b.website ? 200 : 0);
      return sb - sa;
    });

    const t1Placed = [];
    const t12Placed = [];
    const tierStmt = db.prepare(`UPDATE alpine_huts SET tier = ?, sort_key = ? WHERE id = ?`);
    for (const row of allHuts) {
      const sortKey = (row.elevation_m ?? 500) + (row.website ? 200 : 0);
      let tier = 3;
      if (!t1Placed.some((p) => haversineKm(p.lng, p.lat, row.lng, row.lat) < 35)) {
        tier = 1;
        t1Placed.push(row);
        t12Placed.push(row);
      } else if (!t12Placed.some((p) => haversineKm(p.lng, p.lat, row.lng, row.lat) < 10)) {
        tier = 2;
        t12Placed.push(row);
      }
      tierStmt.run(tier, sortKey, row.id);
    }

    applyManualOverrides(db);
    db.exec('COMMIT;');
    compactSingleFile(db);

    const jpCount = db.prepare(`SELECT COUNT(*) AS n, SUM(CASE WHEN website IS NOT NULL AND website != '' THEN 1 ELSE 0 END) AS web, SUM(CASE WHEN elevation_m IS NOT NULL THEN 1 ELSE 0 END) AS ele FROM alpine_huts WHERE country = 'Japan'`).get();
    const noCount = db.prepare(`SELECT COUNT(*) AS n, SUM(CASE WHEN website IS NOT NULL AND website != '' THEN 1 ELSE 0 END) AS web, SUM(CASE WHEN elevation_m IS NOT NULL THEN 1 ELSE 0 END) AS ele FROM alpine_huts WHERE country = 'Norway'`).get();
    console.log(`\nDone: +${added} added, ${enriched} enriched, global total=${allHuts.length}`);
    console.log(`  Japan:  ${jpCount.n} huts (with_web=${jpCount.web}, with_ele=${jpCount.ele})`);
    console.log(`  Norway: ${noCount.n} huts (with_web=${noCount.web}, with_ele=${noCount.ele})`);

    if (jpCount.n < 80 || noCount.n < 80) {
      throw new Error(`Expected >= 80 huts in both Japan (${jpCount.n}) and Norway (${noCount.n})`);
    }
  } catch (err) {
    try { db.exec('ROLLBACK;'); } catch {}
    throw err;
  } finally {
    db.close();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
