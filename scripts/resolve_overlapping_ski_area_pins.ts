import fs from 'fs';
import path from 'path';
import { execFileSync } from 'child_process';
import { DatabaseSync } from 'node:sqlite';

/**
 * Resolves downhill ski-area pins that sit on top of each other (< OVERLAP_M).
 *
 * Roles:
 *  - Named super-domains (UMBRELLA_NAMES): their OSM relation contains every member resort's
 *    lifts, so no single base village is honest. Pin at the original OSM domain centroid.
 *  - Sibling/satellite pairs: each is re-snapped using only the lifts the other does NOT own
 *    (e.g. Cortina minus Auronzo's valley chairs puts Cortina in Cortina town).
 *  - Entries with no distinct lifts: restored to original OSM centroid.
 *  - Pure same-place duplicates (DUPLICATE_DROP_IDS): removed from the catalog.
 *
 * Run with DRY=1 to print the plan without writing.
 */

const OVERLAP_M = 30;
const GLOBAL_PATH = path.resolve(process.cwd(), 'public/data/global_ski_areas.json');
const TRAILS_DIR = path.resolve(process.cwd(), 'public/data/trails');
const DB_PATH = path.resolve(process.cwd(), 'data_pipeline/trails.db');
const DRY = process.env.DRY === '1';

const UMBRELLA_NAMES = new Set([
  'Les Trois Vallées',
  'Paradiski',
  'Les Portes du Soleil',
  'Ski amadé',
  'Ski Arlberg',
  'Evasion Mont Blanc',
  'Espace Haute Maurienne Vanoise',
  'Le Grand Domaine',
  'Schladming Dachstein',
  'Snow Space Salzburg',
  'Skiresort Černá Hora-Pec',
  'Pyhätunturi - Luosto',
  'Kleinwalsertal-Oberstdorf',
]);

// id prefix (first 8 chars) of exact same-place duplicates; the sibling in each pair is kept
const DUPLICATE_DROP_IDS = new Set([
  'fe870d2e', // "Master Ski"  (dup of "Master-Ski", which has the website)
  'a975d839', // "Haukkavuoren laskettelurinne" (dup of "Haukkavuoren ulkoilu- ja luontomatkailukeskus")
  '6ffb1c7d', // "Małego Króla" (zero-lift, zero-vertical, no website ghost beside "Czerwony szlak")
  '1dc7dcce', // second "Ski Arlberg" fragment (0 lifts, 4 runs, no website) beside the real 92-lift domain
  '7563abec', // "Cortina d’Ampezzo" (curly apostrophe) duplicate of "Cortina d'Ampezzo"
  'd54a7899', // "Klausberg - Monte Chiusetta..." (dup of "Klausberg Skiarena")
]);

const LIFT_WEIGHTS: Record<string, number> = {
  cable_car: 3.0, gondola: 2.5, funicular: 2.5, mixed_lift: 2.0,
  chair_lift: 1.5, 't-bar': 1.0, 'j-bar': 1.0, platter: 1.0, drag_lift: 1.0,
};

const hav = (a: number[], b: number[]) => {
  const R = 6371000;
  const dLat = ((b[1] - a[1]) * Math.PI) / 180;
  const dLng = ((b[0] - a[0]) * Math.PI) / 180;
  const s = Math.sin(dLat / 2) ** 2 +
    Math.cos((a[1] * Math.PI) / 180) * Math.cos((b[1] * Math.PI) / 180) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.atan2(Math.sqrt(s), Math.sqrt(1 - s));
};

interface Lift { id: string; low: number[]; high: number[]; w: number }

const origCoords = new Map<string, number[]>();
const preFc = JSON.parse(
  execFileSync('git', ['show', '51f5b1bd:public/data/global_ski_areas.json'], { maxBuffer: 1 << 28, encoding: 'utf8' })
);
for (const f of preFc.features) {
  if (f.properties?.id) origCoords.set(f.properties.id, f.geometry.coordinates);
}

const data = JSON.parse(fs.readFileSync(GLOBAL_PATH, 'utf8'));
const downhill = data.features.filter((f: any) => f.properties?.category === 'downhill');
const downhillIds = new Set<string>(downhill.map((f: any) => f.properties.id));

const db = new DatabaseSync(DB_PATH, { open: true, readOnly: true });
const relations = new Map<string, Set<string>>();
for (const r of db.prepare('SELECT resort_id, trail_id FROM resort_trails').all() as any[]) {
  if (!downhillIds.has(r.resort_id)) continue;
  if (!relations.has(r.resort_id)) relations.set(r.resort_id, new Set());
  relations.get(r.resort_id)!.add(r.trail_id);
}
db.close();

function loadLifts(id: string): Lift[] {
  const file = path.join(TRAILS_DIR, `${id}.json`);
  if (!fs.existsSync(file)) return [];
  const td = JSON.parse(fs.readFileSync(file, 'utf8'));
  const own = relations.get(id) || new Set();
  const out: Lift[] = [];
  for (const tf of td.features || []) {
    const tp = tf.properties || {};
    const aer = tp.aerialway || tp.lift_type;
    if (!aer || !LIFT_WEIGHTS[aer] || !tp.id || !own.has(tp.id)) continue;
    let c = tf.geometry?.coordinates;
    if (tf.geometry?.type === 'MultiLineString') c = c?.[0];
    else if (tf.geometry?.type !== 'LineString') continue;
    if (!Array.isArray(c) || c.length < 2) continue;
    const a = c[0], b = c[c.length - 1];
    if (typeof a[2] !== 'number' || typeof b[2] !== 'number') continue;
    const [low, high] = a[2] <= b[2] ? [a, b] : [b, a];
    out.push({ id: tp.id, low, high, w: LIFT_WEIGHTS[aer] });
  }
  return out;
}

function hub(lifts: Lift[]): number[] | null {
  if (!lifts.length) return null;
  const minZ = Math.min(...lifts.map((l) => l.low[2]));
  const maxZ = Math.max(...lifts.map((l) => l.high[2]));
  const span = Math.max(200, maxZ - minZ);
  const clusters = lifts.map((seed) => ({
    seed,
    cluster: lifts.filter((o) => hav(seed.low, o.low) <= 420 && Math.abs(seed.low[2] - o.low[2]) <= 90),
  }));
  let best = -Infinity;
  let bestC = [lifts[0]];
  for (const { seed, cluster } of clusters) {
    const baseW = cluster.reduce((s, l) => s + l.w, 0);
    const lowerReal = clusters.some(
      (c2) => c2.seed.low[2] < seed.low[2] - 90 &&
        (c2.cluster.length >= 2 || c2.cluster.reduce((s, x) => s + x.w, 0) >= 2.5)
    );
    let ret = 0;
    if (!lowerReal && cluster.length >= 2) {
      ret = lifts
        .filter((o) => !cluster.includes(o) && hav(seed.low, o.high) <= 420 && Math.abs(seed.low[2] - o.high[2]) <= 90)
        .reduce((s, l) => s + l.w, 0) * 0.8;
    }
    const score = baseW + ret - ((seed.low[2] - minZ) / span) * 8.0;
    if (score > best) { best = score; bestC = cluster; }
  }
  const tw = bestC.reduce((s, l) => s + l.w, 0);
  return [
    Math.round((bestC.reduce((s, l) => s + l.low[0] * l.w, 0) / tw) * 1e5) / 1e5,
    Math.round((bestC.reduce((s, l) => s + l.low[1] * l.w, 0) / tw) * 1e5) / 1e5,
  ];
}

// Find overlapping pairs via a coarse grid
const grid = new Map<string, any[]>();
const key = (c: number[]) => `${Math.floor(c[0] * 20)},${Math.floor(c[1] * 20)}`;
for (const f of downhill) {
  const k = key(f.geometry.coordinates);
  if (!grid.has(k)) grid.set(k, []);
  grid.get(k)!.push(f);
}
const pairs: Array<[any, any]> = [];
const seen = new Set<string>();
for (const f of downhill) {
  const [gx, gy] = key(f.geometry.coordinates).split(',').map(Number);
  for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) {
    for (const g of grid.get(`${gx + dx},${gy + dy}`) || []) {
      const ia = f.properties.id, ib = g.properties.id;
      if (ia >= ib || seen.has(ia + ib)) continue;
      seen.add(ia + ib);
      if (hav(f.geometry.coordinates, g.geometry.coordinates) < OVERLAP_M) pairs.push([f, g]);
    }
  }
}
console.log(`Overlapping downhill pairs (< ${OVERLAP_M} m): ${pairs.length}`);

const dropIds = new Set<string>();
const newPin = new Map<string, number[]>();
const note = new Map<string, string>();
const keepPin = new Set<string>();

for (const [a, b] of pairs) {
  const pa = a.properties, pb = b.properties;
  if (DUPLICATE_DROP_IDS.has(pa.id.slice(0, 8))) { dropIds.add(pa.id); continue; }
  if (DUPLICATE_DROP_IDS.has(pb.id.slice(0, 8))) { dropIds.add(pb.id); continue; }

  const la = loadLifts(pa.id), lb = loadLifts(pb.id);
  const idsA = new Set(la.map((l) => l.id)), idsB = new Set(lb.map((l) => l.id));

  for (const [self, other, selfLifts, otherIds] of [
    [pa, pb, la, idsB], [pb, pa, lb, idsA],
  ] as Array<[any, any, Lift[], Set<string>]>) {
    if (newPin.has(self.id) || keepPin.has(self.id)) continue;
    const orig = origCoords.get(self.id);

    // Named super-domain: pin at the centre of its own lift network (unique per entry)
    if (UMBRELLA_NAMES.has(self.name)) {
      if (selfLifts.length) {
        const pts = selfLifts.flatMap((l) => [l.low, l.high]);
        newPin.set(self.id, [
          Math.round((pts.reduce((s, c) => s + c[0], 0) / pts.length) * 1e5) / 1e5,
          Math.round((pts.reduce((s, c) => s + c[1], 0) / pts.length) * 1e5) / 1e5,
        ]);
        note.set(self.id, `umbrella → centre of its ${selfLifts.length}-lift network`);
      } else if (orig) {
        newPin.set(self.id, [orig[0], orig[1]]);
        note.set(self.id, 'umbrella → OSM domain centroid');
      }
      continue;
    }

    // Member resort contained in a larger domain: its own snapped base hub is already correct
    const contained = selfLifts.length
      ? selfLifts.filter((l) => otherIds.has(l.id)).length / selfLifts.length
      : 0;
    if (UMBRELLA_NAMES.has(other.name) || contained >= 0.8) {
      keepPin.add(self.id);
      note.set(self.id, 'member of larger domain → keeps own base hub');
      continue;
    }

    // Sibling / larger entry that swallowed a satellite: snap on lifts the other does not own
    const exclusive = selfLifts.filter((l) => !otherIds.has(l.id));
    const h = hub(exclusive);
    if (h) {
      newPin.set(self.id, h);
      note.set(self.id, `exclusive-lift hub (${exclusive.length}/${selfLifts.length} lifts)`);
    } else if (orig) {
      newPin.set(self.id, [orig[0], orig[1]]);
      note.set(self.id, 'no lifts of its own → OSM centroid');
    }
  }
}

for (const f of downhill) if (DUPLICATE_DROP_IDS.has(f.properties.id.slice(0, 8))) dropIds.add(f.properties.id);

// Named super-domains are always pinned at the centre of their own lift network, even when
// the overlapping member sits 30-150 m away (e.g. Les Trois Vallées next to Méribel).
for (const f of downhill) {
  const p = f.properties;
  if (!UMBRELLA_NAMES.has(p.name) || newPin.has(p.id) || dropIds.has(p.id)) continue;
  const lifts = loadLifts(p.id);
  if (!lifts.length) continue;
  const pts = lifts.flatMap((l) => [l.low, l.high]);
  newPin.set(p.id, [
    Math.round((pts.reduce((s, c) => s + c[0], 0) / pts.length) * 1e5) / 1e5,
    Math.round((pts.reduce((s, c) => s + c[1], 0) / pts.length) * 1e5) / 1e5,
  ]);
  note.set(p.id, `umbrella → centre of its ${lifts.length}-lift network`);
}

// Report and sanity-check
for (const [a, b] of pairs) {
  for (const f of [a, b]) {
    const p = f.properties;
    if (dropIds.has(p.id)) { console.log(`DROP   ${p.name}`); continue; }
    const np = newPin.get(p.id);
    console.log(`PIN    ${p.name} → ${np ? JSON.stringify(np) : 'unchanged'}  [${note.get(p.id) || ''}]`);
  }
}

if (DRY) { console.log('DRY run — nothing written.'); process.exit(0); }

let moved = 0;
data.features = data.features.filter((f: any) => !dropIds.has(f.properties?.id));
for (const f of data.features) {
  const np = newPin.get(f.properties?.id);
  if (!np) continue;
  f.geometry = { type: 'Point', coordinates: np };
  f.properties.lng = np[0];
  f.properties.lat = np[1];
  moved++;
}
fs.writeFileSync(GLOBAL_PATH, JSON.stringify(data));
console.log(`Moved ${moved} pins, dropped ${dropIds.size} duplicate records.`);
