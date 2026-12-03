import fs from 'fs';
import path from 'path';

const GLOBAL_PATH = path.resolve(process.cwd(), 'public/data/global_ski_areas.json');
const TRAILS_DIR = path.resolve(process.cwd(), 'public/data/trails');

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

const data = JSON.parse(fs.readFileSync(GLOBAL_PATH, 'utf8'));
let updated = 0;
let skipped = 0;

for (const f of data.features) {
  const p = f.properties || {};
  if (p.category !== 'downhill') continue;
  const pt = f.geometry?.coordinates;
  if (!Array.isArray(pt) || typeof pt[0] !== 'number') continue;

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

  const baseTerminals: Array<{ lng: number; lat: number; z: number; weight: number }> = [];

  for (const tf of trailData.features || []) {
    const tp = tf.properties || {};
    const aerialway = tp.aerialway || tp.lift_type;
    if (!aerialway || !LIFT_WEIGHTS[aerialway]) continue;
    if (tf.geometry?.type !== 'LineString') continue;
    const coords = tf.geometry.coordinates;
    if (!Array.isArray(coords) || coords.length < 2) continue;

    const first = coords[0];
    const last = coords[coords.length - 1];
    if (typeof first[2] !== 'number' || typeof last[2] !== 'number') continue;

    const lower = first[2] <= last[2] ? first : last;
    // Guard against grabbing a neighboring resort's lifts in wide viewport files
    if (haversineMeters([pt[0], pt[1]], [lower[0], lower[1]]) > 6000) continue;

    baseTerminals.push({
      lng: lower[0],
      lat: lower[1],
      z: lower[2],
      weight: LIFT_WEIGHTS[aerialway],
    });
  }

  if (baseTerminals.length === 0) {
    skipped++;
    continue;
  }

  // Keep only true base-area terminals (within 120m vertical of the lowest lift base)
  const minZ = Math.min(...baseTerminals.map((t) => t.z));
  const lowestBand = baseTerminals.filter((t) => t.z <= minZ + 120);

  // Pick the densest cluster of base terminals (350m radius), weighted by main lift capacity
  let bestScore = -1;
  let bestCluster: typeof lowestBand = [lowestBand[0]];

  for (const seed of lowestBand) {
    const cluster = lowestBand.filter(
      (other) => haversineMeters([seed.lng, seed.lat], [other.lng, other.lat]) <= 350
    );
    // Score = sum of lift weights in cluster, slight tie-break toward lower elevation
    const score = cluster.reduce((sum, t) => sum + t.weight, 0) - (seed.z - minZ) * 0.005;
    if (score > bestScore) {
      bestScore = score;
      bestCluster = cluster;
    }
  }

  // Weighted centroid of the winning base-lift cluster
  const totalW = bestCluster.reduce((s, t) => s + t.weight, 0);
  const newLng = Math.round((bestCluster.reduce((s, t) => s + t.lng * t.weight, 0) / totalW) * 100000) / 100000;
  const newLat = Math.round((bestCluster.reduce((s, t) => s + t.lat * t.weight, 0) / totalW) * 100000) / 100000;

  f.geometry = { type: 'Point', coordinates: [newLng, newLat] };
  p.lng = newLng;
  p.lat = newLat;
  updated++;
}

fs.writeFileSync(GLOBAL_PATH, JSON.stringify(data));
console.log(`Snapped ${updated} downhill resorts to their main base-lift cluster (${skipped} skipped without 3D lift data).`);
