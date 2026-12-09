import dns from 'node:dns';
import { DatabaseSync } from 'node:sqlite';
import { DB_PATH, stableId, applyManualOverrides, compactSingleFile } from './db/common.mjs';

dns.setDefaultResultOrder('ipv4first');

const USER_AGENT = 'SnowGlobe/1.0 (https://github.com/schochdo/SnowGlobe)';
const ACC_API = 'https://www.alpineclubofcanada.ca/wp-json/wp/v2/hut?per_page=100';
const DOC_API =
  "https://services1.arcgis.com/3JjYDyG3oajxU6HO/arcgis/rest/services/DOC_Huts/FeatureServer/0/query?where=bookable%3D%27Yes%27&outFields=name,place,region,staticLink&outSR=4326&f=geojson";

function haversineKm(lng1, lat1, lng2, lat2) {
  const toRad = (d) => (d * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return 6371 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function decodeHtml(str) {
  return String(str || '')
    .replace(/&#0*38;|&amp;/g, '&')
    .replace(/&#8217;|&#x2019;|&rsquo;/g, "'")
    .replace(/&#8211;|&ndash;/g, '–')
    .replace(/&nbsp;|\u00A0/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function normTitle(str) {
  return decodeHtml(str)
    .toLowerCase()
    .replace(/\b(hut|cabin|shelter|lodge|alpine|mountain|the)\b/g, ' ')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

// Authoritative fallback coordinates/elevations for major Canadian ACC & BC/Coast/Quebec backcountry huts
const CURATED_CANADA_HUTS = [
  { name: 'Conrad Kain Hut (Bugaboos)', lat: 50.7429, lng: -116.7537, ele: 2210, op: 'Alpine Club of Canada', accMatch: 'conrad kain' },
  { name: 'Asulkan Cabin', lat: 51.2089, lng: -117.4547, ele: 2100, op: 'Alpine Club of Canada', accMatch: 'asulkan' },
  { name: 'Peyto Hut (Peter & Catharine Whyte)', lat: 51.6695, lng: -116.5653, ele: 2530, op: 'Alpine Club of Canada', accMatch: 'peyto' },
  { name: 'Balfour Hut', lat: 51.5597, lng: -116.4472, ele: 2460, op: 'Alpine Club of Canada', accMatch: 'balfour' },
  { name: 'Guy Hut', lat: 51.6085, lng: -116.5396, ele: 2450, op: 'Alpine Club of Canada', accMatch: 'guy' },
  { name: 'Scott Duncan Hut', lat: 51.5227, lng: -116.3736, ele: 2650, op: 'Alpine Club of Canada', accMatch: 'scott duncan' },
  { name: 'Stanley Mitchell Hut', lat: 51.4900, lng: -116.5600, ele: 2060, op: 'Alpine Club of Canada', accMatch: 'stanley mitchell' },
  { name: 'Wates-Gibson Memorial Hut', lat: 52.6650, lng: -118.2340, ele: 1850, op: 'Alpine Club of Canada', accMatch: 'wates gibson' },
  { name: 'Castle Mountain Hut', lat: 51.2892, lng: -115.9261, ele: 2100, op: 'Alpine Club of Canada', accMatch: 'castle mountain' },
  { name: 'Sydney Vallance (Fryatt) Hut', lat: 52.5364, lng: -117.8758, ele: 2000, op: 'Alpine Club of Canada', accMatch: 'fryatt' },
  { name: 'Robson Pass Hut', lat: 53.1517, lng: -119.1244, ele: 1650, op: 'Alpine Club of Canada', accMatch: 'robson pass' },
  { name: 'Elk Lakes Cabin', lat: 50.5625, lng: -115.0750, ele: 1740, op: 'Alpine Club of Canada', accMatch: 'elk lakes' },
  { name: 'R.J. Ritchie Memorial Hut', lat: 50.1233, lng: -114.6875, ele: 1800, op: 'Alpine Club of Canada', accMatch: 'ritchie' },
  { name: 'Bill Putnam (Fairy Meadow) Hut', lat: 51.7519, lng: -117.8781, ele: 1975, op: 'Alpine Club of Canada', accMatch: 'fairy meadow' },
  { name: 'Great Cairn Hut', lat: 51.4567, lng: -117.7525, ele: 2130, op: 'Alpine Club of Canada', accMatch: 'great cairn' },
  { name: 'Bow Hut', lat: 51.6308, lng: -116.4914, ele: 2350, op: 'Alpine Club of Canada', accMatch: 'bow' },
  { name: 'Elizabeth Parker Hut', lat: 51.3592, lng: -116.3408, ele: 2040, op: 'Alpine Club of Canada', accMatch: 'elizabeth parker' },
  { name: 'Fay Hut', lat: 51.2611, lng: -116.2108, ele: 2300, op: 'Alpine Club of Canada', accMatch: 'fay' },
  { name: 'Neil Colgan Hut', lat: 51.3000, lng: -116.1917, ele: 2957, op: 'Alpine Club of Canada', accMatch: 'neil colgan' },
  { name: 'Arthur O. Wheeler Hut', lat: 51.2633, lng: -117.4936, ele: 1250, op: 'Alpine Club of Canada', accMatch: 'wheeler' },
  { name: 'Glacier Circle Cabin', lat: 51.1700, lng: -117.3900, ele: 1800, op: 'Alpine Club of Canada', accMatch: 'glacier circle' },
  { name: 'Sydney Vallance / Geraldine Cabin', lat: 52.5364, lng: -117.8758, ele: 2000, op: 'Alpine Club of Canada', accMatch: 'sydney vallance' },
  { name: 'Lawrence Grassi Hut', lat: 51.0558, lng: -115.3672, ele: 1410, op: 'Alpine Club of Canada', accMatch: 'lawrence grassi' },
  { name: 'Stanley Mitchell / Yoho Valley', lat: 51.4900, lng: -116.5600, ele: 2060, op: 'Alpine Club of Canada', accMatch: 'mitchell' },
  { name: 'Louise & Richard Guy Hut', lat: 51.6085, lng: -116.5396, ele: 2450, op: 'Alpine Club of Canada', accMatch: 'louise richard guy' },
  { name: 'Tumbling Creek Cabin', lat: 51.0725, lng: -116.2189, ele: 1820, op: 'Alpine Club of Canada', accMatch: 'tumbling creek' },
  { name: 'Kokanee Glacier Cabin', lat: 49.7764, lng: -117.1636, ele: 1960, op: 'Alpine Club of Canada', website: 'https://www.alpineclubofcanada.ca/hut/kokanee-glacier-cabin/' },
  { name: 'Kees & Claire Hut (Spearhead)', lat: 50.0419, lng: -122.8783, ele: 2050, op: 'Spearhead Huts Society', website: 'https://www.spearheadhuts.org/' },
  { name: 'Elfin Lakes Shelter', lat: 49.7847, lng: -122.9875, ele: 1480, op: 'BC Parks', website: 'https://bcparks.ca/garibaldi-park/' },
  { name: 'Wendy Thompson Hut', lat: 50.3350, lng: -122.4190, ele: 1650, op: 'ACC Vancouver', accMatch: 'wendy thompson', website: 'https://accvancouver.ca/' },
  { name: "Keith's Hut (Cerise Creek)", lat: 50.3510, lng: -122.4820, ele: 1620, op: 'Backcountry Huts', website: 'https://keithshut.ca/' },
  { name: 'Brew Hut', lat: 50.0389, lng: -123.1886, ele: 1625, op: 'Varsity Outdoor Club', website: 'https://www.ubc-voc.com/wiki/Brew_Hut' },
  { name: 'Watersprite Lake Cabin', lat: 49.7019, lng: -122.8889, ele: 1410, op: 'BCMC', website: 'https://bcmc.ca/' },
  { name: 'Mistaya Lodge', lat: 51.7278, lng: -116.8264, ele: 2040, op: 'Backcountry Lodge', website: 'https://mistayalodge.com/' },
  { name: 'Sol Mountain Lodge', lat: 50.5764, lng: -118.4219, ele: 1925, op: 'Backcountry Lodge', website: 'https://solmountain.com/' },
  { name: 'Sorcerer Lodge', lat: 51.4480, lng: -117.9210, ele: 2070, op: 'Backcountry Lodge', website: 'https://sorcererlodge.com/' },
  { name: 'Battle Abbey', lat: 51.0736, lng: -117.5625, ele: 2100, op: 'Golden Alpine Holidays', website: 'https://www.goldenalpineholidays.com/' },
  { name: 'Valhalla Mountain Touring Lodge', lat: 49.8400, lng: -117.5300, ele: 1920, op: 'Backcountry Lodge', website: 'https://valhallamountaintouring.com/' },
  { name: 'Icefall Lodge', lat: 51.8422, lng: -117.1686, ele: 1980, op: 'Backcountry Lodge', website: 'https://www.icefall.ca/' },
  { name: 'Burnie Glacier Chalet', lat: 54.3767, lng: -127.6119, ele: 1150, op: 'Backcountry Lodge', website: 'https://www.burnieglacierchalet.com/' },
  { name: 'Blanket Glacier Chalet', lat: 50.7939, lng: -118.2347, ele: 1830, op: 'Backcountry Lodge', website: 'https://blanketglacierchalet.com/' },
  { name: 'Gîte du Mont-Albert / Chic-Chocs', lat: 48.9436, lng: -66.1208, ele: 580, op: 'Sépaq', website: 'https://www.sepaq.com/pq/gas/' },
];

async function fetchJsonSafe(url) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 12000);
  try {
    const res = await fetch(url, {
      headers: { 'User-Agent': USER_AGENT, Accept: 'application/json' },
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

async function fetchGpxPoint(url) {
  if (!url || !/^https?:\/\//i.test(url)) return null;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 5000);
  try {
    const res = await fetch(url, { headers: { 'User-Agent': USER_AGENT }, signal: controller.signal });
    if (!res.ok) return null;
    const text = await res.text();
    const wptMatch = /<wpt[^>]+lat=["']([-0-9.]+)["'][^>]+lon=["']([-0-9.]+)["'][^>]*>([\s\S]*?)<\/wpt>/i.exec(text);
    if (wptMatch) {
      const eleM = /<ele>([-0-9.]+)<\/ele>/i.exec(wptMatch[3]);
      return { lat: Number(wptMatch[1]), lng: Number(wptMatch[2]), ele: eleM ? Math.round(Number(eleM[1])) : null };
    }
    const trkPts = [...text.matchAll(/<trkpt[^>]+lat=["']([-0-9.]+)["'][^>]+lon=["']([-0-9.]+)["'][^>]*>([\s\S]*?)<\/trkpt>/gi)];
    if (trkPts.length > 0) {
      const last = trkPts[trkPts.length - 1];
      const eleM = /<ele>([-0-9.]+)<\/ele>/i.exec(last[3]);
      return { lat: Number(last[1]), lng: Number(last[2]), ele: eleM ? Math.round(Number(eleM[1])) : null };
    }
    return null;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

async function fetchWikiCategoryHuts({ lang, category, country, operator }) {
  const results = [];
  let gcmcontinue = '';
  for (let page = 0; page < 8; page++) {
    const url =
      `https://${lang}.wikipedia.org/w/api.php?action=query&generator=categorymembers` +
      `&gcmtitle=${encodeURIComponent(category)}&gcmtype=page&gcmlimit=50` +
      `&prop=coordinates|info|langlinks&inprop=url&lllang=en&lllimit=500&format=json` +
      (gcmcontinue ? `&gcmcontinue=${encodeURIComponent(gcmcontinue)}` : '');
    const data = await fetchJsonSafe(url);
    const pages = data?.query?.pages ? Object.values(data.query.pages) : [];
    for (const p of pages) {
      const coord = p.coordinates?.[0];
      if (!coord || typeof coord.lat !== 'number' || typeof coord.lon !== 'number') continue;
      const enTitle = p.langlinks?.find((l) => l.lang === 'en')?.['*'];
      const name = String(enTitle || p.title || '').trim();
      if (!name) continue;
      results.push({
        name,
        lat: coord.lat,
        lng: coord.lon,
        ele: null,
        country,
        operator,
        website: null,
        wikipedia: p.fullurl || null,
      });
    }
    gcmcontinue = data?.continue?.gcmcontinue || '';
    if (!gcmcontinue) break;
  }
  return results;
}

async function main() {
  const incoming = [];

  // 1. Canada (ACC REST API + GPX + Curated Backcountry)
  console.log('Fetching Canada ACC huts...');
  const accList = (await fetchJsonSafe(ACC_API)) || [];
  const accNormalized = accList.map((item) => ({
    title: decodeHtml(item.title?.rendered || item.acf?.hut_title || ''),
    norm: normTitle(item.title?.rendered || item.acf?.hut_title || ''),
    link: item.link || null,
    gpxUrl: item.acf?.hut_gpx_file_url || null,
  }));

  // Fetch ACC GPX files in batches of 6
  const accGpxResults = new Map();
  const withGpx = accNormalized.filter((a) => a.gpxUrl);
  for (let i = 0; i < withGpx.length; i += 6) {
    const batch = withGpx.slice(i, i + 6);
    const pts = await Promise.all(batch.map((a) => fetchGpxPoint(a.gpxUrl)));
    batch.forEach((a, idx) => {
      if (pts[idx]) accGpxResults.set(a.norm, pts[idx]);
    });
  }

  for (const h of CURATED_CANADA_HUTS) {
    const matchedAcc = h.accMatch
      ? accNormalized.find((a) => a.norm.includes(h.accMatch) || a.title.toLowerCase().includes(h.accMatch))
      : null;
    if (/abbot pass/i.test(h.name)) continue;
    const gpx = matchedAcc ? accGpxResults.get(matchedAcc.norm) : null;
    incoming.push({
      name: h.name,
      lat: gpx?.lat ?? h.lat,
      lng: gpx?.lng ?? h.lng,
      ele: gpx?.ele ?? h.ele,
      country: 'Canada',
      operator: h.op,
      website: matchedAcc?.link || h.website || null,
      wikipedia: null,
    });
  }

  // Also add any additional ACC huts that had valid GPX coordinates & weren't in CURATED_CANADA_HUTS
  for (const a of accNormalized) {
    if (!a.title || /abbot pass/i.test(a.title)) continue;
    const gpx = accGpxResults.get(a.norm);
    if (!gpx) continue;
    if (incoming.some((c) => haversineKm(c.lng, c.lat, gpx.lng, gpx.lat) < 0.5)) continue;
    incoming.push({
      name: a.title,
      lat: gpx.lat,
      lng: gpx.lng,
      ele: gpx.ele,
      country: 'Canada',
      operator: 'Alpine Club of Canada',
      website: a.link,
      wikipedia: null,
    });
  }
  console.log(`  Prepared ${incoming.filter((x) => x.country === 'Canada').length} Canadian alpine huts.`);

  // 2. New Zealand (Official DOC Bookable Huts)
  console.log('Fetching DOC New Zealand bookable huts...');
  const docGeo = await fetchJsonSafe(DOC_API);
  const docFeatures = docGeo?.features || [];
  for (const f of docFeatures) {
    const [lng, lat] = f.geometry?.coordinates || [];
    const name = String(f.properties?.name || '').trim();
    if (!name || !Number.isFinite(lng) || !Number.isFinite(lat)) continue;
    incoming.push({
      name,
      lat,
      lng,
      ele: null,
      country: 'New Zealand',
      operator: 'DOC New Zealand',
      website: f.properties?.staticLink || null,
      wikipedia: null,
    });
  }
  console.log(`  Prepared ${docFeatures.length} New Zealand DOC bookable huts.`);

  // 3. Norway (DNT Wikipedia Category) & Japan (Yamagoya Wikipedia Category)
  console.log('Fetching Norway DNT & Japan Yamagoya categories from Wikipedia...');
  const [noHuts, jpHuts] = await Promise.all([
    fetchWikiCategoryHuts({
      lang: 'no',
      category: 'Category:Turisthytter i Norge',
      country: 'Norway',
      operator: 'DNT',
    }),
    fetchWikiCategoryHuts({
      lang: 'ja',
      category: 'Category:日本の山小屋',
      country: 'Japan',
      operator: 'Yamagoya',
    }),
  ]);
  incoming.push(...noHuts, ...jpHuts);
  console.log(`  Prepared ${noHuts.length} Norway huts & ${jpHuts.length} Japan huts.`);

  // Merge into data/snowglobe.sqlite
  const db = new DatabaseSync(DB_PATH);
  try {
    db.exec('BEGIN;');

    // Step A: Cleanup dismantled/roadside Canadian outliers
    const delInfo = db
      .prepare(`DELETE FROM alpine_huts WHERE country = 'Canada' AND (LOWER(name) LIKE '%abbot pass%' OR LOWER(name) LIKE '%baker creek%')`)
      .run();
    console.log(`\nRemoved ${delInfo.changes} obsolete/non-hut Canada entry(ies).`);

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
      const eleM = h.ele != null && Number.isFinite(h.ele) ? Math.round(h.ele) : null;
      const eleFt = eleM != null ? Math.round(eleM * 3.28084) : null;

      // Match within 200 m
      const existing = existingRows.find((e) => haversineKm(e.lng, e.lat, h.lng, h.lat) < 0.2);
      if (existing) {
        updStmt.run(
          h.operator || null,
          h.website || null,
          h.wikipedia || null,
          eleM,
          eleFt,
          h.country || null,
          existing.id
        );
        if (!existing.website && h.website) existing.website = h.website;
        if (!existing.elevation_m && eleM) existing.elevation_m = eleM;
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
        existingRows.push({
          id,
          name: h.name,
          lng: Number(h.lng.toFixed(5)),
          lat: Number(h.lat.toFixed(5)),
          elevation_m: eleM,
          website: h.website || null,
          country: h.country,
        });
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

    const byCountry = db.prepare(`
      SELECT country, COUNT(*) AS n,
             SUM(CASE WHEN website IS NOT NULL AND website != '' THEN 1 ELSE 0 END) AS web
      FROM alpine_huts
      WHERE country IN ('Canada', 'New Zealand', 'Norway', 'Japan', 'United States', 'Switzerland', 'Italy', 'Austria', 'France', 'Germany')
      GROUP BY country
      ORDER BY n DESC
    `).all();
    console.log(`\nAlpine huts merge complete: +${added} added, ${enriched} enriched, total=${allHuts.length}`);
    for (const c of byCountry) {
      console.log(`  ${String(c.country).padEnd(15)} total=${String(c.n).padStart(4)}  with_web=${c.web}`);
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
