import dns from 'node:dns';
import { DatabaseSync } from 'node:sqlite';
import { DB_PATH, compactSingleFile } from './db/common.mjs';

dns.setDefaultResultOrder('ipv4first');

const OPENSKIMAP_URL = 'https://tiles.openskimap.org/geojson/ski_areas.geojson';
const USER_AGENT = 'SnowGlobe/1.0 (https://github.com/schochdo/SnowGlobe)';

function haversineKm(lng1, lat1, lng2, lat2) {
  const toRad = (d) => (d * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return 6371 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function significantTokens(name) {
  return String(name || '')
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((t) => t.length >= 3 && !['ski', 'area', 'resort', 'nordic', 'alpine', 'center', 'centre'].includes(t));
}

function getNordicStats(props) {
  const byDiff = props?.statistics?.runs?.byActivity?.nordic?.byDifficulty || {};
  let km = 0;
  let runs = 0;
  for (const d of Object.values(byDiff)) {
    km += Number(d?.lengthInKm || 0);
    runs += Number(d?.count || 0);
  }
  return { km, runs };
}

function getGeomCentroid(geom) {
  if (!geom || !geom.coordinates) return null;
  if (geom.type === 'Point') {
    const [lng, lat] = geom.coordinates;
    return Number.isFinite(lng) && Number.isFinite(lat) ? [lng, lat] : null;
  }
  let ring = null;
  if (geom.type === 'Polygon' && Array.isArray(geom.coordinates[0])) {
    ring = geom.coordinates[0];
  } else if (geom.type === 'MultiPolygon' && Array.isArray(geom.coordinates[0]?.[0])) {
    ring = geom.coordinates[0][0];
  }
  if (!ring || ring.length === 0) return null;
  let sLng = 0;
  let sLat = 0;
  let n = 0;
  for (const pt of ring) {
    if (Array.isArray(pt) && Number.isFinite(pt[0]) && Number.isFinite(pt[1])) {
      sLng += pt[0];
      sLat += pt[1];
      n++;
    }
  }
  return n > 0 ? [sLng / n, sLat / n] : null;
}

async function main() {
  console.log('Fetching OpenSkiMap ski_areas.geojson...');
  const res = await fetch(OPENSKIMAP_URL, { headers: { 'User-Agent': USER_AGENT } });
  if (!res.ok) throw new Error(`OpenSkiMap HTTP ${res.status}`);
  const fc = await res.json();
  console.log(`Fetched ${fc.features.length} OpenSkiMap features.`);

  const db = new DatabaseSync(DB_PATH);
  try {
    try {
      db.exec('ALTER TABLE ski_areas ADD COLUMN nordic_km REAL;');
    } catch {
      // Column already exists
    }

    const beforeNordic = db.prepare(`SELECT COUNT(*) AS n FROM ski_areas WHERE category = 'nordic'`).get().n;

    db.exec('BEGIN;');
    // Reset prior enrichment so runs are idempotent
    db.exec(`DELETE FROM ski_areas WHERE id LIKE 'osm-nordic-%';`);
    db.exec(`UPDATE ski_areas SET nordic_km = NULL WHERE category = 'downhill';`);

    const downhillRows = db
      .prepare(`SELECT id, name, lng, lat FROM ski_areas WHERE category = 'downhill'`)
      .all()
      .map((r) => ({ ...r, tokens: new Set(significantTokens(r.name)) }));
    const downhillById = new Map(downhillRows.map((r) => [r.id, r]));

    // Spatial grid index (0.1° ~ 11km) for fast nearest-match lookups
    const gridCell = (lng, lat) => `${Math.floor(lng * 10)},${Math.floor(lat * 10)}`;
    const downhillGrid = new Map();
    for (const r of downhillRows) {
      const k = gridCell(r.lng, r.lat);
      if (!downhillGrid.has(k)) downhillGrid.set(k, []);
      downhillGrid.get(k).push(r);
    }

    const updNordicStmt = db.prepare(`UPDATE ski_areas SET nordic_km = ?, updated_at = datetime('now') WHERE id = ?`);

    // Step A: Dual-activity resorts (downhill + nordic >= 15km)
    let dualMatched = 0;
    for (const f of fc.features) {
      const p = f.properties || {};
      const acts = p.activities || [];
      if (!p.name || !acts.includes('downhill') || !acts.includes('nordic')) continue;
      if (p.status && p.status !== 'operating') continue;

      const { km } = getNordicStats(p);
      if (km < 15) continue;

      const roundedKm = Number(km.toFixed(1));
      let match = downhillById.get(p.id);
      if (!match) {
        const pt = getGeomCentroid(f.geometry);
        if (pt) {
          const pTokens = significantTokens(p.name);
          const gx = Math.floor(pt[0] * 10);
          const gy = Math.floor(pt[1] * 10);
          let bestDist = 4.0;
          for (let dx = -1; dx <= 1; dx++) {
            for (let dy = -1; dy <= 1; dy++) {
              for (const cand of downhillGrid.get(`${gx + dx},${gy + dy}`) || []) {
                const d = haversineKm(pt[0], pt[1], cand.lng, cand.lat);
                if (d < bestDist && pTokens.some((t) => cand.tokens.has(t))) {
                  bestDist = d;
                  match = cand;
                }
              }
            }
          }
        }
      }
      if (match && (match.nordic_km == null || roundedKm > match.nordic_km)) {
        match.nordic_km = roundedKm;
        updNordicStmt.run(roundedKm, match.id);
        dualMatched++;
      }
    }

    // Build spatial occupation set of existing nordic & dual-activity >=15km locations
    const existingNordicPts = db
      .prepare(`SELECT lng, lat FROM ski_areas WHERE category = 'nordic' OR (category = 'downhill' AND nordic_km >= 15)`)
      .all();

    // Load geo_places into a grid for naming unnamed networks within 35 km
    const geoPlaces = db.prepare(`SELECT name, country, state, lng, lat, pop FROM geo_places`).all();
    const placeGrid = new Map();
    for (const gp of geoPlaces) {
      const k = `${Math.floor(gp.lng * 2)},${Math.floor(gp.lat * 2)}`; // 0.5° cells
      if (!placeGrid.has(k)) placeGrid.set(k, []);
      placeGrid.get(k).push(gp);
    }

    function findNearestPlace(lng, lat) {
      const gx = Math.floor(lng * 2);
      const gy = Math.floor(lat * 2);
      let best = null;
      let bestDist = 35;
      for (let dx = -1; dx <= 1; dx++) {
        for (let dy = -1; dy <= 1; dy++) {
          for (const gp of placeGrid.get(`${gx + dx},${gy + dy}`) || []) {
            const d = haversineKm(lng, lat, gp.lng, gp.lat);
            if (d < bestDist) {
              bestDist = d;
              best = gp;
            }
          }
        }
      }
      return best;
    }

    // Step B: Unnamed pure-Nordic networks >= 30 km
    const unnamedCands = [];
    for (const f of fc.features) {
      const p = f.properties || {};
      const acts = p.activities || [];
      if (p.name || !acts.includes('nordic') || acts.includes('downhill')) continue;
      if (p.status && p.status !== 'operating') continue;

      const { km, runs } = getNordicStats(p);
      if (km < 30) continue;

      const pt = getGeomCentroid(f.geometry);
      if (!pt) continue;
      unnamedCands.push({ p, pt, km, runs });
    }
    unnamedCands.sort((a, b) => b.km - a.km);

    const insStmt = db.prepare(`
      INSERT INTO ski_areas (
        id, name, country, region, lng, lat, category, status, is_closed, is_private,
        archetype, infrastructure, vertical_ft, summit_elev_ft, base_elev_ft, skiable_acres,
        pass_networks_json, primary_pass, pass_color, summary, website, lift_count, run_count,
        avg_snowfall_in, default_bearing, trail_km, trail_mi, nordic_km
      ) VALUES (
        ?, ?, ?, ?, ?, ?, 'nordic', 'operating', 0, 0,
        'Nordic Trail Network', ?, 0, 0, 0, 0,
        '["Independent"]', 'Independent', '#8A847C', '', ?, 0, ?,
        NULL, 0, ?, ?, ?
      )
    `);

    const acceptedNewPts = [];
    const seenNewIds = new Set();
    let insertedNetworks = 0;

    for (const c of unnamedCands) {
      const [lng, lat] = c.pt;
      const nearbyExisting = existingNordicPts.some((e) => haversineKm(lng, lat, e.lng, e.lat) < 12);
      if (nearbyExisting) continue;
      const nearbyNew = acceptedNewPts.some((e) => haversineKm(lng, lat, e.lng, e.lat) < 12);
      if (nearbyNew) continue;

      const locEn = c.p.places?.[0]?.localized?.en || {};
      const nearestPlace = findNearestPlace(lng, lat);
      const basePlaceName = (locEn.locality || nearestPlace?.name || '').trim();
      if (!basePlaceName) continue;

      const cleanName = /nordic|langlauf|ski|latu|spår/i.test(basePlaceName)
        ? basePlaceName
        : `${basePlaceName} Nordic Trails`;

      const country = locEn.country || nearestPlace?.country || '';
      const region = locEn.region || nearestPlace?.state || '';
      const trailKm = Number(c.km.toFixed(1));
      const trailMi = Number((c.km * 0.621371).toFixed(1));
      const runCount = Math.max(1, Math.round(c.runs || 0));
      const infra = `${runCount} tracks · ${Math.round(c.km)} km`;
      const website = Array.isArray(c.p.websites) && c.p.websites[0] ? String(c.p.websites[0]) : '';
      const id = `osm-nordic-${c.p.id}`;
      if (seenNewIds.has(id)) continue;
      seenNewIds.add(id);

      insStmt.run(
        id,
        cleanName,
        country,
        region,
        Number(lng.toFixed(5)),
        Number(lat.toFixed(5)),
        infra,
        website,
        runCount,
        trailKm,
        trailMi,
        trailKm
      );
      acceptedNewPts.push({ lng, lat });
      insertedNetworks++;
    }

    db.exec('COMMIT;');
    compactSingleFile(db);

    const afterNordic = db.prepare(`SELECT COUNT(*) AS n FROM ski_areas WHERE category = 'nordic'`).get().n;
    const totalNordicAccess = db
      .prepare(`SELECT COUNT(*) AS n FROM ski_areas WHERE category = 'nordic' OR (category = 'downhill' AND nordic_km >= 15)`)
      .get().n;

    console.log(`\nNordic enrichment complete:`);
    console.log(`  Pure Nordic centers: ${beforeNordic} -> ${afterNordic} (+${insertedNetworks} regional networks >=30km)`);
    console.log(`  Dual-activity downhill+nordic (>=15km): ${dualMatched}`);
    console.log(`  Total Nordic-accessible areas: ${totalNordicAccess}`);

    const topCountries = db.prepare(`
      SELECT COALESCE(country, '(unknown)') AS country,
             SUM(CASE WHEN category = 'nordic' THEN 1 ELSE 0 END) AS pure_nordic,
             SUM(CASE WHEN category = 'downhill' AND nordic_km >= 15 THEN 1 ELSE 0 END) AS dual_nordic
      FROM ski_areas
      WHERE category = 'nordic' OR (category = 'downhill' AND nordic_km >= 15)
      GROUP BY country
      ORDER BY (pure_nordic + dual_nordic) DESC
      LIMIT 15
    `).all();
    console.log('\nTop countries (Pure Nordic + Dual-Activity >=15km):');
    for (const row of topCountries) {
      console.log(`  ${row.country.padEnd(20)} pure=${String(row.pure_nordic).padStart(3)}  dual=${String(row.dual_nordic).padStart(3)}  total=${row.pure_nordic + row.dual_nordic}`);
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
