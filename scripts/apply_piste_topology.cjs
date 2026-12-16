const fs = require('fs');
const path = require('path');
const { DatabaseSync } = require('node:sqlite');
const { classifySkiAreaTopology } = require('../data_pipeline/pisteTopologyGraph.cjs');

const trailDir = path.join(__dirname, '../public/data/trails');
const trailsDbPath = path.join(__dirname, '../data_pipeline/trails.db');
if (!fs.existsSync(trailDir)) {
  console.error(`Trail directory not found at ${trailDir}`);
  process.exit(1);
}

// Preload all operating lifts from trails.db into a 0.1° spatial grid (~11 km cells)
// so linked multi-resort domains (e.g. Alta/Snowbird, 3 Vallées, Portes du Soleil, Zermatt/Cervinia, Jungfrau)
// evaluate gravity-return closure (`canReturnToLift`) across neighboring valley lifts without mutating file membership.
const globalLiftGrid = new Map();
const CELL_DEG = 0.1;
function gridKey(gx, gy) {
  return `${gx},${gy}`;
}

if (fs.existsSync(trailsDbPath)) {
  const db = new DatabaseSync(trailsDbPath, { readOnly: true });
  let loadedLifts = 0;
  for (const row of db.prepare("SELECT id, min_lng, max_lng, min_lat, max_lat, geojson FROM trails WHERE kind = 'lift'").iterate()) {
    try {
      const feat = JSON.parse(row.geojson);
      const p = feat.properties || {};
      if (p.status && p.status !== 'operating') continue;
      const n = String(p.name || '').toLowerCase();
      if (n.includes('proposed') || n.includes('planned') || n.includes('abandoned') || n.includes('disused')) continue;
      const item = {
        id: String(p.id ?? feat.id ?? row.id),
        minLng: row.min_lng,
        maxLng: row.max_lng,
        minLat: row.min_lat,
        maxLat: row.max_lat,
        feat,
      };
      const gx0 = Math.floor(row.min_lng / CELL_DEG);
      const gx1 = Math.floor(row.max_lng / CELL_DEG);
      const gy0 = Math.floor(row.min_lat / CELL_DEG);
      const gy1 = Math.floor(row.max_lat / CELL_DEG);
      for (let gx = gx0; gx <= gx1; gx++) {
        for (let gy = gy0; gy <= gy1; gy++) {
          const k = gridKey(gx, gy);
          let bucket = globalLiftGrid.get(k);
          if (!bucket) {
            bucket = [];
            globalLiftGrid.set(k, bucket);
          }
          bucket.push(item);
        }
      }
      loadedLifts++;
    } catch (_) {}
  }
  db.close();
  console.log(`Indexed ${loadedLifts} global operating lifts for cross-domain return closure.`);
}

function getPisteEnvelope(pistes) {
  let minLng = Infinity, maxLng = -Infinity, minLat = Infinity, maxLat = -Infinity;
  const walk = (c) => {
    if (!Array.isArray(c) || c.length === 0) return;
    if (typeof c[0] === 'number') {
      if (c[0] < minLng) minLng = c[0];
      if (c[0] > maxLng) maxLng = c[0];
      if (c[1] < minLat) minLat = c[1];
      if (c[1] > maxLat) maxLat = c[1];
    } else {
      for (const sub of c) walk(sub);
    }
  };
  for (const p of pistes) {
    if (p.geometry?.coordinates) walk(p.geometry.coordinates);
  }
  return isFinite(minLng) ? { minLng, maxLng, minLat, maxLat } : null;
}

function gatherRegionalContextLifts(localLifts, pistes) {
  if (globalLiftGrid.size === 0 || pistes.length === 0) return localLifts;
  const env = getPisteEnvelope(pistes);
  if (!env) return localLifts;
  const MARGIN = 0.04; // ~4 km buffer around resort piste envelope for linked neighbor bases
  const qMinLng = env.minLng - MARGIN;
  const qMaxLng = env.maxLng + MARGIN;
  const qMinLat = env.minLat - MARGIN;
  const qMaxLat = env.maxLat + MARGIN;

  const seen = new Set();
  const combined = [];
  for (const l of localLifts) {
    const lid = String(l.properties?.id ?? l.id ?? '');
    if (lid) seen.add(lid);
    combined.push(l);
  }

  const gx0 = Math.floor(qMinLng / CELL_DEG);
  const gx1 = Math.floor(qMaxLng / CELL_DEG);
  const gy0 = Math.floor(qMinLat / CELL_DEG);
  const gy1 = Math.floor(qMaxLat / CELL_DEG);
  for (let gx = gx0; gx <= gx1; gx++) {
    for (let gy = gy0; gy <= gy1; gy++) {
      const bucket = globalLiftGrid.get(gridKey(gx, gy));
      if (!bucket) continue;
      for (const item of bucket) {
        if (seen.has(item.id)) continue;
        if (item.maxLng < qMinLng || item.minLng > qMaxLng || item.maxLat < qMinLat || item.minLat > qMaxLat) continue;
        seen.add(item.id);
        combined.push(item.feat);
      }
    }
  }
  return combined;
}

const files = fs.readdirSync(trailDir).filter(f => f.endsWith('.json') && f !== 'manifest.json');
console.log(`Applying 3-tier topological graph classifier across ${files.length} trail datasets...`);
console.time('apply_topology');

let updatedFiles = 0;
let strippedFeatures = 0;
let totalPistes = 0;
const globalCategoryCounts = {
  downhill: 0,
  nordic: 0,
  touring: 0,
  ignore: 0,
};

for (let i = 0; i < files.length; i++) {
  const file = files[i];
  const filePath = path.join(trailDir, file);
  try {
    const content = fs.readFileSync(filePath, 'utf8');
    const data = JSON.parse(content);
    if (!data.features || !Array.isArray(data.features)) continue;

    const lifts = data.features.filter(f => f.properties?.kind === 'lift' || f.properties?.kind === 'aerialway');
    const pistes = data.features.filter(f => f.properties?.kind === 'piste');
    totalPistes += pistes.length;

    const contextLifts = gatherRegionalContextLifts(lifts, pistes);
    classifySkiAreaTopology(pistes, contextLifts);

    for (const p of pistes) {
      const cat = p.properties?.atlas_category || 'ignore';
      if (globalCategoryCounts[cat] !== undefined) {
        globalCategoryCounts[cat]++;
      }
    }

    const initialCount = data.features.length;
    data.features = data.features.filter(f => {
      if (f.properties?.kind === 'piste') {
        return f.properties.atlas_category !== 'ignore';
      }
      return true;
    });

    const stripped = initialCount - data.features.length;
    strippedFeatures += stripped;

    // Update metadata properties if present
    if (data.properties) {
      data.properties.feature_count = data.features.length;
      data.properties.pistes = data.features.filter(f => f.properties?.kind === 'piste').length;
    }

    const nextContent = JSON.stringify(data);
    if (nextContent !== content) {
      fs.writeFileSync(filePath, nextContent);
      updatedFiles++;
    }
  } catch (err) {
    console.error(`Error processing ${file}:`, err.message);
  }

  if ((i + 1) % 1000 === 0 || i + 1 === files.length) {
    console.log(`Processed ${i + 1} / ${files.length} files...`);
  }
}

console.timeEnd('apply_topology');
console.log(`Done! Updated ${updatedFiles} files, classified ${totalPistes} pistes, stripped ${strippedFeatures} ignored features.`);
console.log('Final Global Category Counts:');
console.table(globalCategoryCounts);
