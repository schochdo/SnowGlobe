import fs from 'fs';
import path from 'path';
import { execFileSync } from 'child_process';
import { DatabaseSync } from 'node:sqlite';

const GLOBAL_PATH = path.resolve(process.cwd(), 'public/data/global_ski_areas.json');
const TRAILS_DIR = path.resolve(process.cwd(), 'public/data/trails');
const DB_PATH = path.resolve(process.cwd(), 'data_pipeline/trails.db');

const LIFT_WEIGHTS: Record<string, number> = {
  cable_car: 3.0,
  gondola: 2.5,
  funicular: 2.5,
  mixed_lift: 2.0,
  chair_lift: 1.5,
  't-bar': 1.0,
  'j-bar': 1.0,
  platter: 1.0,
  drag_lift: 1.0,
};

function haversineMeters(a: [number, number], b: [number, number]): number {
  const R = 6371000;
  const dLat = ((b[1] - a[1]) * Math.PI) / 180;
  const dLng = ((b[0] - a[0]) * Math.PI) / 180;
  const lat1 = (a[1] * Math.PI) / 180;
  const lat2 = (b[1] * Math.PI) / 180;
  const s = Math.sin(dLat / 2) ** 2 + Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.atan2(Math.sqrt(s), Math.sqrt(1 - s));
}

// Recover pre-0402d5db reference coordinates so un-relationed fallback uses original resort centroids
const origCoords = new Map<string, [number, number]>();
try {
  const preRaw = execFileSync('git', ['show', '51f5b1bd:public/data/global_ski_areas.json'], {
    maxBuffer: 64 * 1024 * 1024,
    encoding: 'utf8',
  });
  const preFc = JSON.parse(preRaw);
  for (const f of preFc.features || []) {
    const id = f.properties?.id;
    const c = f.geometry?.coordinates;
    if (id && Array.isArray(c) && typeof c[0] === 'number') {
      origCoords.set(id, [c[0], c[1]]);
    }
  }
} catch {
  // Fallback to current coordinates if commit history is unavailable
}

const data = JSON.parse(fs.readFileSync(GLOBAL_PATH, 'utf8'));
const validDownhillIds = new Set<string>();
const downhillCentroids: Array<{ id: string; coord: [number, number] }> = [];

for (const f of data.features) {
  const p = f.properties || {};
  if (p.category === 'downhill' && p.id) {
    validDownhillIds.add(p.id);
    const ref = origCoords.get(p.id) || f.geometry?.coordinates;
    if (Array.isArray(ref) && typeof ref[0] === 'number') {
      downhillCentroids.push({ id: p.id, coord: [ref[0], ref[1]] });
    }
  }
}

// Load exact per-resort lift membership from trails.db so viewport context files never bleed across neighbors
const db = new DatabaseSync(DB_PATH, { open: true, readOnly: true });
const resortToTrails = new Map<string, Set<string>>();
const claimedByValidDownhill = new Set<string>();

const rows = db.prepare('SELECT resort_id, trail_id FROM resort_trails').all() as Array<{
  resort_id: string;
  trail_id: string;
}>;
for (const r of rows) {
  if (validDownhillIds.has(r.resort_id)) {
    let set = resortToTrails.get(r.resort_id);
    if (!set) {
      set = new Set<string>();
      resortToTrails.set(r.resort_id, set);
    }
    set.add(r.trail_id);
    claimedByValidDownhill.add(r.trail_id);
  }
}
db.close();

interface LiftSpan {
  low: [number, number, number];
  high: [number, number, number];
  weight: number;
  name: string;
}

function isVoronoiNearest(resortId: string, refCoord: [number, number], pt: [number, number]): boolean {
  const myDist = haversineMeters(refCoord, pt);
  if (myDist > 2500) return false;
  for (const other of downhillCentroids) {
    if (other.id === resortId) continue;
    // Fast bbox prefilter (~0.04 deg)
    if (Math.abs(other.coord[0] - pt[0]) > 0.04 || Math.abs(other.coord[1] - pt[1]) > 0.04) continue;
    if (haversineMeters(other.coord, pt) < myDist) return false;
  }
  return true;
}

let updated = 0;
let restoredOrig = 0;
let skipped = 0;

for (const f of data.features) {
  const p = f.properties || {};
  if (p.category !== 'downhill') continue;

  const refCoord = origCoords.get(p.id) || f.geometry?.coordinates;
  if (!Array.isArray(refCoord) || typeof refCoord[0] !== 'number') continue;

  const trailFile = path.join(TRAILS_DIR, `${p.id}.json`);
  if (!fs.existsSync(trailFile)) {
    skipped++;
    continue;
  }

  let trailData: any;
  try {
    trailData = JSON.parse(fs.readFileSync(trailFile, 'utf8'));
  } catch {
    skipped++;
    continue;
  }

  const ownIds = resortToTrails.get(p.id);
  const ownLifts: LiftSpan[] = [];
  const fallbackLifts: LiftSpan[] = [];

  for (const tf of trailData.features || []) {
    const tp = tf.properties || {};
    const aerialway = tp.aerialway || tp.lift_type;
    if (!aerialway || !LIFT_WEIGHTS[aerialway]) continue;

    let coords = tf.geometry?.coordinates;
    if (tf.geometry?.type === 'MultiLineString' && Array.isArray(coords)) {
      coords = coords[0];
    } else if (tf.geometry?.type !== 'LineString') {
      continue;
    }
    if (!Array.isArray(coords) || coords.length < 2) continue;

    const first = coords[0];
    const last = coords[coords.length - 1];
    if (typeof first[2] !== 'number' || typeof last[2] !== 'number') continue;

    const low: [number, number, number] = first[2] <= last[2] ? [first[0], first[1], first[2]] : [last[0], last[1], last[2]];
    const high: [number, number, number] = first[2] <= last[2] ? [last[0], last[1], last[2]] : [first[0], first[1], first[2]];

    const tid = tp.id;
    const span: LiftSpan = {
      low,
      high,
      weight: LIFT_WEIGHTS[aerialway],
      name: tp.name || '',
    };

    if (ownIds && tid && ownIds.has(tid)) {
      ownLifts.push(span);
    } else if (tid && !claimedByValidDownhill.has(tid) && isVoronoiNearest(p.id, refCoord as [number, number], [low[0], low[1]])) {
      fallbackLifts.push(span);
    }
  }

  const lifts = ownLifts.length > 0 ? ownLifts : fallbackLifts;
  if (lifts.length === 0) {
    // Restore original resort coordinate if an earlier unscoped pass stole a neighbor's lift
    f.geometry = { type: 'Point', coordinates: [refCoord[0], refCoord[1]] };
    p.lng = refCoord[0];
    p.lat = refCoord[1];
    restoredOrig++;
    continue;
  }

  const minZ = Math.min(...lifts.map((l) => l.low[2]));
  const maxZ = Math.max(...lifts.map((l) => l.high[2]));
  const spanZ = Math.max(200, maxZ - minZ);

  const clusters = lifts.map((seed) => {
    const cluster = lifts.filter(
      (other) =>
        haversineMeters([seed.low[0], seed.low[1]], [other.low[0], other.low[1]]) <= 420 &&
        Math.abs(seed.low[2] - other.low[2]) <= 90
    );
    return { seed, cluster };
  });

  let bestScore = -Infinity;
  let bestCluster: LiftSpan[] = [lifts[0]];

  for (const { seed, cluster } of clusters) {
    const baseW = cluster.reduce((sum, l) => sum + l.weight, 0);

    // Check if any lower-elevation cluster already forms a multi-lift or gondola/tram base village
    const hasRealLowerBase = clusters.some(
      (c2) =>
        c2.seed.low[2] < seed.low[2] - 90 &&
        (c2.cluster.length >= 2 || c2.cluster.reduce((s, x) => s + x.weight, 0) >= 2.5)
    );

    // Mid-mountain base lodges (e.g., Timberline Lodge) have >=2 lifts loading AND lower ravine chairs unloading into the lodge plaza
    let returnW = 0;
    if (!hasRealLowerBase && cluster.length >= 2) {
      const returnLifts = lifts.filter(
        (other) =>
          !cluster.includes(other) &&
          haversineMeters([seed.low[0], seed.low[1]], [other.high[0], other.high[1]]) <= 420 &&
          Math.abs(seed.low[2] - other.high[2]) <= 90
      );
      returnW = returnLifts.reduce((sum, l) => sum + l.weight, 0) * 0.8;
    }

    const relElev = (seed.low[2] - minZ) / spanZ;
    const score = baseW + returnW - relElev * 8.0;
    if (score > bestScore) {
      bestScore = score;
      bestCluster = cluster;
    }
  }

  const totalW = bestCluster.reduce((s, l) => s + l.weight, 0);
  const newLng = Math.round((bestCluster.reduce((s, l) => s + l.low[0] * l.weight, 0) / totalW) * 100000) / 100000;
  const newLat = Math.round((bestCluster.reduce((s, l) => s + l.low[1] * l.weight, 0) / totalW) * 100000) / 100000;

  f.geometry = { type: 'Point', coordinates: [newLng, newLat] };
  p.lng = newLng;
  p.lat = newLat;
  updated++;
}

fs.writeFileSync(GLOBAL_PATH, JSON.stringify(data));
console.log(
  `Snapped ${updated} downhill resorts to their own relation-scoped base-lift hub (${restoredOrig} restored to pre-bleed centroid, ${skipped} without static trail file).`
);
