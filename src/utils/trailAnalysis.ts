import * as maplibregl from 'maplibre-gl';
import { TrailInspectionData } from '../types';

const MAX_ALLOWED_PISTE_RUNUP_METERS = 22; // ~72 ft max roller/catwalk tolerance; forbids uphill climbs
const MAX_NAMED_PISTE_JOIN_METERS = 45;    // Bridges road crossings/junctions without leaping across villages
const GENERIC_JOINT_METERS = 15;           // Strict touching tolerance for unnamed split-trail halves
const MAX_LIFT_STAGE_JOIN_METERS = 120;    // Bridges multi-stage gondola/chairlift mid-stations

const GENERIC_NAME_RE = /^(untitled|unnamed|unknown)|^(ski trail|mountain aerialway|lift)$/i;

function haversineMeters(p1: [number, number], p2: [number, number]): number {
  const R = 6371000;
  const dLat = ((p2[1] - p1[1]) * Math.PI) / 180;
  const dLng = ((p2[0] - p1[0]) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((p1[1] * Math.PI) / 180) *
      Math.cos((p2[1] * Math.PI) / 180) *
      Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

type Coord2DOr3D = readonly [number, number, (number | undefined)?];

function fastDist2D(a: Coord2DOr3D, b: Coord2DOr3D): number {
  const dLat = (b[1] - a[1]) * 111320;
  const cosLat = Math.cos((((a[1] + b[1]) * 0.5) * Math.PI) / 180);
  const dLng = (b[0] - a[0]) * 111320 * cosLat;
  return Math.hypot(dLat, dLng);
}

function getAspectCardinal(bearingDeg: number): string {
  const normalized = ((bearingDeg % 360) + 360) % 360;
  if (normalized >= 337.5 || normalized < 22.5) return 'North';
  if (normalized >= 22.5 && normalized < 67.5) return 'Northeast';
  if (normalized >= 67.5 && normalized < 112.5) return 'East';
  if (normalized >= 112.5 && normalized < 157.5) return 'Southeast';
  if (normalized >= 157.5 && normalized < 202.5) return 'South';
  if (normalized >= 202.5 && normalized < 247.5) return 'Southwest';
  if (normalized >= 247.5 && normalized < 292.5) return 'West';
  return 'Northwest';
}

function sampleElevation(
  map: maplibregl.Map | null | undefined,
  coord: [number, number, number?],
  exaggeration: number = 0.7
): number {
  if (coord.length >= 3 && typeof coord[2] === 'number' && isFinite(coord[2]) && coord[2] > 0) {
    return coord[2];
  }
  const dem = map?.queryTerrainElevation?.([coord[0], coord[1]]);
  if (dem !== null && dem !== undefined && isFinite(dem)) {
    return dem / (exaggeration || 1.0);
  }
  return 0;
}

/**
 * Normalizes a trail or lift name for robust grouping across OSM formatting discrepancies
 * (e.g., en-dash vs hyphen, diacritics / accents, whitespace).
 */
export function normalizeTrailName(name: string): string {
  if (!name) return '';
  return name
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[\u2010-\u2015\u2212]/g, '-')
    .replace(/\s+/g, ' ')
    .trim();
}

function getLineCoordinates(feat: any): [number, number, number?][][] {
  const geom = feat?.geometry;
  if (!geom) return [];
  if (geom.type === 'LineString' && Array.isArray(geom.coordinates)) {
    return [geom.coordinates];
  }
  if (geom.type === 'MultiLineString' && Array.isArray(geom.coordinates)) {
    return geom.coordinates;
  }
  return [];
}

function getFeatureEndpoints(lines: [number, number, number?][][]): [number, number][] {
  const pts: [number, number][] = [];
  for (const line of lines) {
    if (line && line.length > 0) {
      pts.push([line[0][0], line[0][1]]);
      pts.push([line[line.length - 1][0], line[line.length - 1][1]]);
    }
  }
  return pts;
}

function minDistanceBetweenEndpoints(ptsA: [number, number][], ptsB: [number, number][]): number {
  let minD = Infinity;
  for (const a of ptsA) {
    for (const b of ptsB) {
      const d = fastDist2D(a, b);
      if (d < minD) minD = d;
    }
  }
  return minD;
}

/**
 * Exact 2D distance (in meters) from `pt` to polyline segments `line`.
 */
function distancePointToPolylineMeters(
  pt: [number, number],
  line: [number, number, number?][]
): number {
  if (!line || line.length === 0) return Infinity;
  const cosLat = Math.cos((pt[1] * Math.PI) / 180);
  const toXY = (c: Coord2DOr3D): [number, number] => [
    (c[0] - pt[0]) * 111320 * cosLat,
    (c[1] - pt[1]) * 111320,
  ];
  if (line.length === 1) {
    const [x, y] = toXY(line[0]);
    return Math.hypot(x, y);
  }
  let minD2 = Infinity;
  let [ax, ay] = toXY(line[0]);
  for (let i = 1; i < line.length; i++) {
    const [bx, by] = toXY(line[i]);
    const dx = bx - ax;
    const dy = by - ay;
    const len2 = dx * dx + dy * dy;
    let t = 0;
    if (len2 > 1e-6) {
      t = Math.max(0, Math.min(1, (-ax * dx - ay * dy) / len2));
    }
    const px = ax + t * dx;
    const py = ay + t * dy;
    const d2 = px * px + py * py;
    if (d2 < minD2) minD2 = d2;
    ax = bx;
    ay = by;
  }
  return Math.sqrt(minD2);
}

/**
 * 3-point interior median filter on positive elevations to remove single-vertex DEM bridge/tree spikes
 * while preserving exact start and end elevations.
 */
function smoothElevations(zs: number[]): number[] {
  if (zs.length < 3) return zs.slice();
  const out = zs.slice();
  for (let i = 1; i < zs.length - 1; i++) {
    if (zs[i - 1] > 0 && zs[i] > 0 && zs[i + 1] > 0) {
      const a = zs[i - 1];
      const b = zs[i];
      const c = zs[i + 1];
      out[i] = Math.max(Math.min(a, b), Math.min(Math.max(a, b), c));
    }
  }
  return out;
}

/**
 * Maximum cumulative uphill rise (in meters) above any preceding minimum along an ordered Z sequence.
 */
function computeMaxRunup(zs: number[]): number {
  let minSoFar = Infinity;
  let maxUp = 0;
  for (let i = 0; i < zs.length; i++) {
    const z = zs[i];
    if (!(z > 0 && isFinite(z))) continue;
    if (z < minSoFar) {
      minSoFar = z;
    } else {
      const up = z - minSoFar;
      if (up > maxUp) maxUp = up;
    }
  }
  return maxUp;
}

function extractValidSmoothedZ(coords: [number, number, number?][]): number[] {
  const raw: number[] = [];
  for (const c of coords) {
    if (c.length >= 3 && typeof c[2] === 'number' && isFinite(c[2]) && c[2] > 0) {
      raw.push(c[2]);
    } else {
      raw.push(0);
    }
  }
  return smoothElevations(raw);
}

/**
 * Orients a single monotone piste segment from its higher end (top) to its lower end (base).
 * For nearly flat catwalks (|Δz| <= 5m), chooses the orientation with smaller uphill run-up.
 */
function orientSegmentDownhill(coords: [number, number, number?][]): [number, number, number?][] {
  if (coords.length < 2) return coords;
  const zs = extractValidSmoothedZ(coords).filter((z) => z > 0);
  if (zs.length < 2) return coords;
  const zFirst = zs[0];
  const zLast = zs[zs.length - 1];
  if (zLast > zFirst + 5) {
    return coords.slice().reverse();
  }
  if (zFirst > zLast + 5) {
    return coords;
  }
  const fwdUp = computeMaxRunup(zs);
  const revUp = computeMaxRunup(zs.slice().reverse());
  return revUp < fwdUp ? coords.slice().reverse() : coords;
}

function orientSegmentUphill(coords: [number, number, number?][]): [number, number, number?][] {
  if (coords.length < 2) return coords;
  const zs = extractValidSmoothedZ(coords).filter((z) => z > 0);
  if (zs.length < 2) return coords;
  return zs[0] <= zs[zs.length - 1] ? coords : coords.slice().reverse();
}

/**
 * Decomposes a raw piste `LineString` into one or more monotonically downhill sub-lines
 * (each with `maxRunup <= MAX_ALLOWED_PISTE_RUNUP_METERS`) using 1D topographic persistence:
 *
 * 1. Closed slope-perimeter rings (`endDist <= 25m`): cyclically rotated to start at their highest
 *    summit vertex so both left and right slope edges split cleanly at the base without wrap artifacts.
 * 2. Any V-shaped (down-then-up), Λ-shaped (over-the-summit two-face piste), or zigzag path whose
 *    bidirectional uphill run-up exceeds `MAX_ALLOWED_PISTE_RUNUP_METERS` is split at prominent
 *    interior peaks/valleys into clean summit-to-base downhill branches.
 */
function decomposeLineIntoDownhillSublines(
  rawCoords: [number, number, number?][]
): [number, number, number?][][] {
  if (!rawCoords || rawCoords.length < 2) return [];

  let coords = rawCoords;
  const zsInitial = extractValidSmoothedZ(coords);
  const validCount = zsInitial.filter((z) => z > 0).length;
  if (validCount < 2) {
    return [coords];
  }

  // 1. If closed ring (e.g. slope boundary way drawn without area=yes), rotate to start at global max Z
  const endDist = fastDist2D(coords[0], coords[coords.length - 1]);
  if (endDist <= 25 && coords.length >= 6) {
    let minZ = Infinity;
    let maxZ = -Infinity;
    let maxIdx = 0;
    for (let i = 0; i < zsInitial.length; i++) {
      const z = zsInitial[i];
      if (z <= 0) continue;
      if (z < minZ) minZ = z;
      if (z > maxZ) {
        maxZ = z;
        maxIdx = i;
      }
    }
    if (maxZ - minZ > MAX_ALLOWED_PISTE_RUNUP_METERS && maxIdx > 0 && maxIdx < coords.length - 1) {
      const ringCore =
        endDist < 2.0 ? coords.slice(0, coords.length - 1) : coords.slice();
      coords = [...ringCore.slice(maxIdx), ...ringCore.slice(0, maxIdx), ringCore[maxIdx]];
    }
  }

  // Check if whole line (forward or reversed) already satisfies the downhill run-up bound
  const zs = extractValidSmoothedZ(coords);
  const fwdUp = computeMaxRunup(zs);
  const revUp = computeMaxRunup(zs.slice().reverse());
  if (Math.min(fwdUp, revUp) <= MAX_ALLOWED_PISTE_RUNUP_METERS) {
    return [orientSegmentDownhill(coords)];
  }

  // 2. 1D Persistence Extrema Detection (splits only at reversals > MAX_ALLOWED_PISTE_RUNUP_METERS)
  const splitIndices: number[] = [0];
  let dir: 'up' | 'down' | null = null;
  let extIdx = 0;
  let extZ = zs[0] > 0 ? zs[0] : 0;
  let anchorZ = extZ;

  for (let i = 1; i < zs.length; i++) {
    const z = zs[i];
    if (z <= 0) continue;
    if (anchorZ <= 0) {
      anchorZ = z;
      extZ = z;
      extIdx = i;
      continue;
    }

    if (dir === null) {
      if (z - anchorZ > MAX_ALLOWED_PISTE_RUNUP_METERS) {
        dir = 'up';
        extZ = z;
        extIdx = i;
      } else if (anchorZ - z > MAX_ALLOWED_PISTE_RUNUP_METERS) {
        dir = 'down';
        extZ = z;
        extIdx = i;
      } else {
        // Track extreme before initial direction locks
        if (Math.abs(z - anchorZ) > Math.abs(extZ - anchorZ)) {
          extZ = z;
          extIdx = i;
        }
      }
    } else if (dir === 'up') {
      if (z >= extZ) {
        extZ = z;
        extIdx = i;
      } else if (extZ - z > MAX_ALLOWED_PISTE_RUNUP_METERS) {
        // Confirmed prominent peak at extIdx
        if (extIdx > splitIndices[splitIndices.length - 1]) {
          splitIndices.push(extIdx);
        }
        dir = 'down';
        extZ = z;
        extIdx = i;
      }
    } else {
      if (z <= extZ) {
        extZ = z;
        extIdx = i;
      } else if (z - extZ > MAX_ALLOWED_PISTE_RUNUP_METERS) {
        // Confirmed prominent valley at extIdx
        if (extIdx > splitIndices[splitIndices.length - 1]) {
          splitIndices.push(extIdx);
        }
        dir = 'up';
        extZ = z;
        extIdx = i;
      }
    }
  }

  if (splitIndices[splitIndices.length - 1] !== coords.length - 1) {
    splitIndices.push(coords.length - 1);
  }

  const out: [number, number, number?][][] = [];
  for (let k = 0; k < splitIndices.length - 1; k++) {
    const a = splitIndices[k];
    const b = splitIndices[k + 1];
    if (b - a < 1) continue;
    const slice = coords.slice(a, b + 1);
    let len = 0;
    for (let j = 1; j < slice.length; j++) {
      len += fastDist2D(slice[j - 1], slice[j]);
    }
    if (len < 8 && splitIndices.length > 2) continue;
    out.push(orientSegmentDownhill(slice));
  }

  return out.length > 0 ? out : [orientSegmentDownhill(coords)];
}

interface DirectedSegment {
  key: string;
  feat: any;
  featId: string;
  normName: string;
  isGeneric: boolean;
  coords: [number, number, number?][];
  startPt: [number, number];
  endPt: [number, number];
  startZ: number;
  endZ: number;
  length2D: number;
}

function buildDirectedSegment(
  feat: any,
  coords: [number, number, number?][],
  subIdx: number,
  isLift: boolean
): DirectedSegment | null {
  if (!coords || coords.length < 2) return null;
  const oriented = isLift ? orientSegmentUphill(coords) : orientSegmentDownhill(coords);
  const zs = extractValidSmoothedZ(oriented);
  let startZ = 0;
  let endZ = 0;
  for (let i = 0; i < zs.length; i++) {
    if (zs[i] > 0) {
      startZ = zs[i];
      break;
    }
  }
  for (let i = zs.length - 1; i >= 0; i--) {
    if (zs[i] > 0) {
      endZ = zs[i];
      break;
    }
  }
  let length2D = 0;
  for (let i = 1; i < oriented.length; i++) {
    length2D += fastDist2D(oriented[i - 1], oriented[i]);
  }
  const props = feat.properties || {};
  const featId = String(props.id ?? feat.id ?? '');
  const rawName = props.name || props['piste:name'] || props['name:en'] || '';
  const normName = normalizeTrailName(rawName);
  const isGeneric = !normName || GENERIC_NAME_RE.test(normName);

  return {
    key: `${featId}#${subIdx}:${oriented[0][0].toFixed(6)},${oriented[0][1].toFixed(6)}->${oriented[oriented.length - 1][0].toFixed(6)},${oriented[oriented.length - 1][1].toFixed(6)}`,
    feat,
    featId,
    normName,
    isGeneric,
    coords: oriented,
    startPt: [oriented[0][0], oriented[0][1]],
    endPt: [oriented[oriented.length - 1][0], oriented[oriented.length - 1][1]],
    startZ,
    endZ,
    length2D,
  };
}

function stitchDirectedChainCoords(chain: DirectedSegment[]): [number, number, number?][] {
  const out: [number, number, number?][] = [];
  for (const seg of chain) {
    for (let i = 0; i < seg.coords.length; i++) {
      const c = seg.coords[i];
      if (out.length > 0 && fastDist2D(out[out.length - 1], c) < 0.5) {
        continue;
      }
      out.push(c);
    }
  }
  return out;
}

function chainExceedsPisteRunup(chain: DirectedSegment[]): boolean {
  const combined = stitchDirectedChainCoords(chain);
  const zs = extractValidSmoothedZ(combined).filter((z) => z > 0);
  if (zs.length < 2) return false;
  return computeMaxRunup(zs) > MAX_ALLOWED_PISTE_RUNUP_METERS;
}

function canJoinPisteDownhill(
  upper: DirectedSegment,
  lower: DirectedSegment,
  maxGapMeters: number
): { ok: boolean; gap: number } {
  const gap = fastDist2D(upper.endPt, lower.startPt);
  if (gap > maxGapMeters) return { ok: false, gap };

  // Prevent hairpin foldback onto a parallel/opposite branch
  const chordSpan = fastDist2D(upper.startPt, lower.endPt);
  const minRequiredSpan = Math.max(12, 0.4 * Math.min(upper.length2D, lower.length2D));
  if (chordSpan < minRequiredSpan) return { ok: false, gap };

  // Enforce elevation continuity across the junction (no jumping uphill or across cliffs)
  if (upper.endZ > 0 && lower.startZ > 0) {
    const jointDeltaZ = lower.startZ - upper.endZ;
    if (jointDeltaZ > 8) return { ok: false, gap };
    if (jointDeltaZ < -35) return { ok: false, gap };
  }
  if (upper.endZ > 0 && lower.endZ > 0 && lower.endZ > upper.endZ + 5) {
    return { ok: false, gap };
  }

  return { ok: true, gap };
}

/**
 * Counts how many distinct pistes in `allPisteEndpoints` touch `pt` within `GENERIC_JOINT_METERS`,
 * excluding `excludeFeatIds`. Used to verify that an unnamed segment joins at a simple 2-way joint
 * rather than a multi-run junction.
 */
function countTouchingOtherPistes(
  pt: [number, number],
  allPisteEndpoints: Array<{ id: string; endpoints: [number, number][] }>,
  excludeFeatIds: Set<string>
): number {
  let count = 0;
  for (const item of allPisteEndpoints) {
    if (item.id && excludeFeatIds.has(item.id)) continue;
    if (minDistanceBetweenEndpoints([pt], item.endpoints) <= GENERIC_JOINT_METERS) {
      count++;
    }
  }
  return count;
}

/**
 * Groups and stitches physically connected OSM way segments that belong to the same
 * continuous ski lift (aerialway) or downhill trail run into a single monotonic GeoJSON feature.
 *
 * Unlike undirected BFS (which merges all branches/variants of a Y-fork or across 150m village
 * plazas and creates massive uphill jumps when stitched), this builds the single directed
 * top-to-bottom run passing through the clicked segment while enforcing `maxRunup <= 22m`.
 */
function isUndulatingRouteProps(props: Record<string, any> | undefined): boolean {
  if (!props) return false;
  const cat = String(props.atlas_category || '').toLowerCase();
  const ptype = String(props['piste:type'] || props.type || '').toLowerCase();
  const name = String(props.name || props['piste:name'] || props['name:en'] || '');
  return (
    cat === 'touring' ||
    cat === 'nordic' ||
    ptype === 'skitour' ||
    ptype === 'connection' ||
    ptype === 'nordic' ||
    /\btraverse\b/i.test(name)
  );
}

function reverseDirectedSegment(seg: DirectedSegment): DirectedSegment {
  const revCoords = seg.coords.slice().reverse();
  return {
    ...seg,
    coords: revCoords,
    startPt: seg.endPt,
    endPt: seg.startPt,
    startZ: seg.endZ,
    endZ: seg.startZ,
  };
}

export function aggregateConnectedTrailFeatures(
  selectedFeat: any,
  allFeatures: Iterable<any>,
  clickedLngLat?: [number, number],
  skipUnnamedAbsorb = false
): any {
  if (!selectedFeat || !selectedFeat.geometry) return selectedFeat;
  const allList: any[] = Array.isArray(allFeatures) ? allFeatures : Array.from(allFeatures);

  const geomType = selectedFeat.geometry.type;
  if (geomType !== 'LineString' && geomType !== 'MultiLineString') {
    return selectedFeat;
  }

  const rawSelectedLines = getLineCoordinates(selectedFeat);
  if (!rawSelectedLines.length) return selectedFeat;

  const selectedProps = selectedFeat.properties || {};
  const isLift = selectedProps.kind === 'lift' || !!selectedProps.aerialway;
  const isUndulating = !isLift && isUndulatingRouteProps(selectedProps);
  const selCategory = selectedProps.atlas_category || selectedProps['piste:type'] || '';

  // Decompose downhill runs into clean monotonic directed segments; keep lifts and undulating routes (traverses/tours/connections/nordic) intact
  const seedCandidates: DirectedSegment[] = [];
  let subCounter = 0;
  for (const rawLine of rawSelectedLines) {
    const subLines = (isLift || isUndulating) ? [rawLine] : decomposeLineIntoDownhillSublines(rawLine);
    for (const sl of subLines) {
      const seg = buildDirectedSegment(selectedFeat, sl, subCounter++, isLift);
      if (seg) seedCandidates.push(seg);
    }
  }
  if (seedCandidates.length === 0) return selectedFeat;

  let seedSeg = seedCandidates[0];
  if (seedCandidates.length > 1) {
    if (clickedLngLat) {
      let bestDist = Infinity;
      for (const sc of seedCandidates) {
        const d = distancePointToPolylineMeters(clickedLngLat, sc.coords);
        if (d < bestDist) {
          bestDist = d;
          seedSeg = sc;
        }
      }
    } else {
      // Default to longest downhill branch when no click coordinate was provided
      for (const sc of seedCandidates) {
        if (sc.length2D > seedSeg.length2D) seedSeg = sc;
      }
    }
  }

  // LIFT STITCHING: Directed uphill multi-stage chain (e.g. 2-stage gondolas)
  if (isLift) {
    if (seedSeg.isGeneric) {
      return {
        ...selectedFeat,
        geometry: { type: 'LineString', coordinates: seedSeg.coords },
      };
    }

    const liftPool: DirectedSegment[] = [];
    for (const sc of seedCandidates) {
      if (sc.key !== seedSeg.key) liftPool.push(sc);
    }
    for (const f of allList) {
      if (!f || f === selectedFeat || !f.geometry) continue;
      const fp = f.properties || {};
      const fId = String(fp.id ?? f.id ?? '');
      if (seedSeg.featId && fId === seedSeg.featId) continue;
      const fIsLift = fp.kind === 'lift' || !!fp.aerialway;
      if (!fIsLift) continue;
      const fNorm = normalizeTrailName(fp.name || fp['piste:name'] || fp['name:en'] || '');
      if (fNorm !== seedSeg.normName) continue;
      let idx = 0;
      for (const l of getLineCoordinates(f)) {
        const seg = buildDirectedSegment(f, l, idx++, true);
        if (seg) liftPool.push(seg);
      }
    }

    const usedKeys = new Set<string>([seedSeg.key]);
    const chain: DirectedSegment[] = [seedSeg];

    // Extend uphill
    let growingUp = true;
    while (growingUp) {
      growingUp = false;
      const tail = chain[chain.length - 1];
      let best: DirectedSegment | null = null;
      let bestGap = Infinity;
      for (const cand of liftPool) {
        if (usedKeys.has(cand.key)) continue;
        const gap = fastDist2D(tail.endPt, cand.startPt);
        if (gap > MAX_LIFT_STAGE_JOIN_METERS) continue;
        if (tail.endZ > 0 && cand.startZ > 0 && Math.abs(cand.startZ - tail.endZ) > 35) continue;
        if (tail.endZ > 0 && cand.endZ > 0 && cand.endZ < tail.endZ - 5) continue;
        if (gap < bestGap) {
          bestGap = gap;
          best = cand;
        }
      }
      if (best) {
        usedKeys.add(best.key);
        chain.push(best);
        growingUp = true;
      }
    }

    // Extend downhill to lower lift stage
    let growingDown = true;
    while (growingDown) {
      growingDown = false;
      const head = chain[0];
      let best: DirectedSegment | null = null;
      let bestGap = Infinity;
      for (const cand of liftPool) {
        if (usedKeys.has(cand.key)) continue;
        const gap = fastDist2D(cand.endPt, head.startPt);
        if (gap > MAX_LIFT_STAGE_JOIN_METERS) continue;
        if (cand.endZ > 0 && head.startZ > 0 && Math.abs(head.startZ - cand.endZ) > 35) continue;
        if (cand.startZ > 0 && head.startZ > 0 && cand.startZ > head.startZ + 5) continue;
        if (gap < bestGap) {
          bestGap = gap;
          best = cand;
        }
      }
      if (best) {
        usedKeys.add(best.key);
        chain.unshift(best);
        growingDown = true;
      }
    }

    const stitched = stitchDirectedChainCoords(chain);
    const mergedProps: Record<string, any> = { ...selectedProps };
    for (const s of chain) {
      const fp = s.feat.properties || {};
      for (const k of Object.keys(fp)) {
        if (mergedProps[k] === undefined || mergedProps[k] === '') mergedProps[k] = fp[k];
      }
    }
    mergedProps.id = selectedProps.id ?? selectedFeat.id;
    if (chain.length > 1) {
      mergedProps.is_aggregated = true;
      mergedProps.segment_count = chain.length;
    }
    return {
      type: 'Feature',
      geometry: { type: 'LineString', coordinates: stitched },
      properties: mergedProps,
    };
  }

  // PISTE STITCHING: Build pool of all compatible downhill segments & endpoint index for degree-1 joint checks
  const allPisteSegments: DirectedSegment[] = [];
  const allPisteEndpoints: Array<{ id: string; endpoints: [number, number][] }> = [];

  for (const sc of seedCandidates) {
    if (sc.key !== seedSeg.key) allPisteSegments.push(sc);
  }
  allPisteEndpoints.push({
    id: seedSeg.featId,
    endpoints: getFeatureEndpoints(rawSelectedLines),
  });

  for (const f of allList) {
    if (!f || f === selectedFeat || !f.geometry) continue;
    const fp = f.properties || {};
    if (fp.kind === 'lift' || fp.aerialway) continue;
    const fId = String(fp.id ?? f.id ?? '');
    if (seedSeg.featId && fId === seedSeg.featId) continue;

    const cat = fp.atlas_category || fp['piste:type'] || '';
    if (selCategory && cat && selCategory !== cat) continue;

    const lines = getLineCoordinates(f);
    if (!lines.length) continue;

    allPisteEndpoints.push({ id: fId, endpoints: getFeatureEndpoints(lines) });

    let idx = 0;
    for (const rl of lines) {
      const subLines = isUndulating ? [rl] : decomposeLineIntoDownhillSublines(rl);
      for (const sl of subLines) {
        const seg = buildDirectedSegment(f, sl, idx++, false);
        if (seg) allPisteSegments.push(seg);
      }
    }
  }

  let activeTargetNormName = seedSeg.isGeneric ? '' : seedSeg.normName;
  const usedKeys = new Set<string>([seedSeg.key]);
  const chainFeatIds = new Set<string>(seedSeg.featId ? [seedSeg.featId] : []);
  const chain: DirectedSegment[] = [seedSeg];

  const tryStepDownstream = (): boolean => {
    const tail = chain[chain.length - 1];

    // 1. Prefer same-name downhill continuation when we have a real trail name
    if (activeTargetNormName) {
      let best: DirectedSegment | null = null;
      let bestScore = Infinity;
      for (const cand of allPisteSegments) {
        if (usedKeys.has(cand.key) || cand.normName !== activeTargetNormName) continue;
        let orientedCand = cand;
        let gap: number;
        if (isUndulating) {
          const dStart = fastDist2D(tail.endPt, cand.startPt);
          const dEnd = fastDist2D(tail.endPt, cand.endPt);
          if (dEnd < dStart) {
            orientedCand = reverseDirectedSegment(cand);
            gap = dEnd;
          } else {
            gap = dStart;
          }
          if (gap > MAX_NAMED_PISTE_JOIN_METERS) continue;
        } else {
          const res = canJoinPisteDownhill(tail, cand, MAX_NAMED_PISTE_JOIN_METERS);
          if (!res.ok) continue;
          if (chainExceedsPisteRunup([...chain, cand])) continue;
          gap = res.gap;
        }
        // Prefer tight touching joints first, breaking close ties by longer continuation
        const score = gap - Math.min(8, orientedCand.length2D * 0.01);
        if (score < bestScore) {
          bestScore = score;
          best = orientedCand;
        }
      }
      if (best) {
        usedKeys.add(best.key);
        if (best.featId) chainFeatIds.add(best.featId);
        chain.push(best);
        return true;
      }
    }

    // 2. Simple two-way joint (<= 15m) with an unnamed segment (or unnamed -> named adoption)
    if (skipUnnamedAbsorb && activeTargetNormName) return false;

    const touchingCandidates: DirectedSegment[] = [];
    for (const cand of allPisteSegments) {
      if (usedKeys.has(cand.key)) continue;
      if (activeTargetNormName && !cand.isGeneric) continue; // Do not jump into a DIFFERENT named trail
      const { ok } = canJoinPisteDownhill(tail, cand, GENERIC_JOINT_METERS);
      if (ok) touchingCandidates.push(cand);
    }

    if (touchingCandidates.length === 1) {
      const cand = touchingCandidates[0];
      const exclude = new Set<string>(chainFeatIds);
      if (cand.featId) exclude.add(cand.featId);
      const otherTouching = countTouchingOtherPistes(tail.endPt, allPisteEndpoints, exclude);
      if (otherTouching === 0 && !chainExceedsPisteRunup([...chain, cand])) {
        usedKeys.add(cand.key);
        if (cand.featId) chainFeatIds.add(cand.featId);
        chain.push(cand);
        if (!activeTargetNormName && !cand.isGeneric) {
          activeTargetNormName = cand.normName;
        }
        return true;
      }
    }

    return false;
  };

  const tryStepUpstream = (): boolean => {
    const head = chain[0];

    // 1. Prefer same-name uphill feeder when we have a real trail name
    if (activeTargetNormName) {
      let best: DirectedSegment | null = null;
      let bestScore = Infinity;
      for (const cand of allPisteSegments) {
        if (usedKeys.has(cand.key) || cand.normName !== activeTargetNormName) continue;
        let orientedCand = cand;
        let gap: number;
        if (isUndulating) {
          const dEnd = fastDist2D(cand.endPt, head.startPt);
          const dStart = fastDist2D(cand.startPt, head.startPt);
          if (dStart < dEnd) {
            orientedCand = reverseDirectedSegment(cand);
            gap = dStart;
          } else {
            gap = dEnd;
          }
          if (gap > MAX_NAMED_PISTE_JOIN_METERS) continue;
        } else {
          const res = canJoinPisteDownhill(cand, head, MAX_NAMED_PISTE_JOIN_METERS);
          if (!res.ok) continue;
          if (chainExceedsPisteRunup([cand, ...chain])) continue;
          gap = res.gap;
        }
        const score = gap - Math.min(8, orientedCand.length2D * 0.01);
        if (score < bestScore) {
          bestScore = score;
          best = orientedCand;
        }
      }
      if (best) {
        usedKeys.add(best.key);
        if (best.featId) chainFeatIds.add(best.featId);
        chain.unshift(best);
        return true;
      }
    }

    // 2. Simple two-way joint (<= 15m) with an unnamed feeder (or unnamed -> named adoption)
    if (skipUnnamedAbsorb && activeTargetNormName) return false;

    const touchingCandidates: DirectedSegment[] = [];
    for (const cand of allPisteSegments) {
      if (usedKeys.has(cand.key)) continue;
      if (activeTargetNormName && !cand.isGeneric) continue;
      const { ok } = canJoinPisteDownhill(cand, head, GENERIC_JOINT_METERS);
      if (ok) touchingCandidates.push(cand);
    }

    if (touchingCandidates.length === 1) {
      const cand = touchingCandidates[0];
      const exclude = new Set<string>(chainFeatIds);
      if (cand.featId) exclude.add(cand.featId);
      const otherTouching = countTouchingOtherPistes(head.startPt, allPisteEndpoints, exclude);
      if (otherTouching === 0 && !chainExceedsPisteRunup([cand, ...chain])) {
        usedKeys.add(cand.key);
        if (cand.featId) chainFeatIds.add(cand.featId);
        chain.unshift(cand);
        if (!activeTargetNormName && !cand.isGeneric) {
          activeTargetNormName = cand.normName;
        }
        return true;
      }
    }

    return false;
  };

  let guard = 0;
  while (guard++ < 64) {
    const movedDown = tryStepDownstream();
    const movedUp = tryStepUpstream();
    if (!movedDown && !movedUp) break;
  }

  const stitchedCoords = stitchDirectedChainCoords(chain);
  const mergedProps: Record<string, any> = { ...selectedProps };
  for (const seg of chain) {
    const fp = seg.feat.properties || {};
    for (const k of Object.keys(fp)) {
      if (k === 'id') continue;
      if (
        mergedProps[k] === undefined ||
        mergedProps[k] === '' ||
        (k === 'name' &&
          GENERIC_NAME_RE.test(normalizeTrailName(String(mergedProps[k] || ''))) &&
          !seg.isGeneric)
      ) {
        mergedProps[k] = fp[k];
      }
    }
  }

  mergedProps.id = selectedProps.id ?? selectedFeat.id;
  if (chain.length > 1) {
    mergedProps.is_aggregated = true;
    mergedProps.segment_count = chain.length;
  }

  return {
    type: 'Feature',
    geometry: {
      type: 'LineString',
      coordinates: stitchedCoords,
    },
    properties: mergedProps,
  };
}

export function analyzeTrailFeature(
  feature: any,
  map: maplibregl.Map,
  clickedLngLat: [number, number]
): TrailInspectionData {
  const p = feature.properties || {};
  const geom = feature.geometry || {};
  const exaggeration = (map as any)?.getTerrain?.()?.exaggeration || 0.7;

  const rawName = p.name || p['piste:name'] || '';
  const isLift = p.kind === 'lift' || !!p.aerialway;
  const defaultName = isLift ? 'Mountain Aerialway' : 'Ski Trail';
  const isGeneric = !rawName.trim() || /^(untitled|unnamed|unknown)/i.test(rawName.trim());
  const name = isGeneric ? defaultName : rawName.trim();

  const rawLines: [number, number, number?][][] =
    geom.type === 'LineString'
      ? [geom.coordinates || []]
      : geom.type === 'MultiLineString'
      ? geom.coordinates || []
      : geom.type === 'Polygon'
      ? [geom.coordinates?.[0] || []]
      : geom.type === 'MultiPolygon'
      ? [geom.coordinates?.[0]?.[0] || []]
      : [];

  const isPolygon = geom.type === 'Polygon' || geom.type === 'MultiPolygon';

  // Ensure even direct (un-aggregated) LineString / MultiLineString calls analyze a single clean monotonic path
  let activePath: [number, number, number?][] = [];
  if (isPolygon) {
    activePath = rawLines[0] || [];
  } else if (isLift) {
    const segs = rawLines
      .map((l, idx) => buildDirectedSegment(feature, l, idx, true))
      .filter((s): s is DirectedSegment => s !== null);
    activePath = segs.length > 0 ? stitchDirectedChainCoords(segs) : rawLines[0] || [];
  } else if (isUndulatingRouteProps(p)) {
    activePath = rawLines[0] || [];
  } else {
    const subSegs: DirectedSegment[] = [];
    let idx = 0;
    for (const rl of rawLines) {
      for (const sl of decomposeLineIntoDownhillSublines(rl)) {
        const seg = buildDirectedSegment(feature, sl, idx++, false);
        if (seg) subSegs.push(seg);
      }
    }
    if (subSegs.length === 1) {
      activePath = subSegs[0].coords;
    } else if (subSegs.length > 1) {
      let best = subSegs[0];
      let bestDist = Infinity;
      for (const s of subSegs) {
        const d = distancePointToPolylineMeters(clickedLngLat, s.coords);
        if (d < bestDist) {
          bestDist = d;
          best = s;
        }
      }
      activePath = best.coords;
    } else {
      activePath = rawLines[0] || [];
    }
  }

  // Sample & smooth interior DEM spikes along activePath
  const rawSampledZ = activePath.map((c) => sampleElevation(map, c, exaggeration));
  const smoothedZ = isPolygon ? rawSampledZ : smoothElevations(rawSampledZ);

  let minElev = Infinity;
  let maxElev = -Infinity;
  let topCoord: [number, number] = clickedLngLat;
  let baseCoord: [number, number] = clickedLngLat;

  let totalDist2D = 0;
  let totalDist3D = 0;
  let maxSlopeDeg = 0;

  let prevC: [number, number, number?] | null = null;
  let prevZ = 0;

  for (let i = 0; i < activePath.length; i++) {
    const c = activePath[i];
    const z = smoothedZ[i];

    if (z > maxElev) {
      maxElev = z;
      topCoord = [c[0], c[1]];
    }
    if (z < minElev && z > 0) {
      minElev = z;
      baseCoord = [c[0], c[1]];
    }

    if (prevC && !isPolygon) {
      const d2 = haversineMeters([prevC[0], prevC[1]], [c[0], c[1]]);
      const dz = z > 0 && prevZ > 0 ? Math.abs(z - prevZ) : 0;
      const d3 = Math.hypot(d2, dz);

      totalDist2D += d2;
      totalDist3D += d3;

      if (d2 > 5 && isFinite(dz)) {
        const segDeg = (Math.atan2(dz, d2) * 180) / Math.PI;
        if (segDeg > maxSlopeDeg && segDeg < 75) {
          maxSlopeDeg = segDeg;
        }
      }
    }
    prevC = c;
    prevZ = z;
  }

  if (isPolygon) {
    totalDist2D = haversineMeters(topCoord, baseCoord);
    const drop = isFinite(maxElev) && isFinite(minElev) && maxElev > minElev ? maxElev - minElev : 0;
    totalDist3D = Math.hypot(totalDist2D, drop);
  }

  if (!isFinite(minElev)) minElev = 0;
  if (!isFinite(maxElev) || maxElev <= 0) maxElev = minElev;

  const vertDropM = Math.max(0, maxElev - minElev);
  const verticalDropFt = Math.round(vertDropM * 3.28084);
  const topElevationFt = Math.round(maxElev * 3.28084);
  const baseElevationFt = Math.round(minElev * 3.28084);

  const lengthKm = totalDist3D > 0 ? Math.round((totalDist3D / 1000) * 10) / 10 : undefined;

  let avgSlopeDeg: number | undefined;
  let avgSlopeGrade: number | undefined;

  if (totalDist2D > 10 && vertDropM > 0) {
    avgSlopeDeg = Math.round((Math.atan2(vertDropM, totalDist2D) * 180) / Math.PI);
    avgSlopeGrade = Math.round((vertDropM / totalDist2D) * 100);
  }

  let aspect: string | undefined;
  const dLat = baseCoord[1] - topCoord[1];
  const midLat = ((baseCoord[1] + topCoord[1]) / 2) * (Math.PI / 180);
  const dLng = (baseCoord[0] - topCoord[0]) * Math.cos(midLat);
  const descentBearing = (Math.atan2(dLng, dLat) * 180) / Math.PI;

  if (haversineMeters(topCoord, baseCoord) > 20) {
    aspect = getAspectCardinal(descentBearing);
  }

  // Build distance-indexed elevation profile along activePath
  let profilePoints: Array<[number, number]> | undefined;
  if (!isPolygon) {
    const pts: Array<[number, number]> = [];
    let cum = 0;
    let prev: [number, number, number?] | null = null;
    let lastValidZ = 0;
    for (let i = 0; i < activePath.length; i++) {
      const c = activePath[i];
      const z = smoothedZ[i];
      if (!(z > 0 && isFinite(z))) continue;
      if (prev) {
        const d2 = haversineMeters([prev[0], prev[1]], [c[0], c[1]]);
        cum += Math.hypot(d2, z - lastValidZ);
      }
      pts.push([cum, z]);
      prev = c;
      lastValidZ = z;
    }
    if (pts.length >= 2) {
      const total = pts[pts.length - 1][0];
      let ordered = pts;
      if (isLift) {
        if (pts[0][1] > pts[pts.length - 1][1]) {
          ordered = pts.map(([d, z]) => [total - d, z] as [number, number]).reverse();
        }
      } else {
        const fwdUp = computeMaxRunup(pts.map(([, z]) => z));
        const revPts = pts.map(([d, z]) => [total - d, z] as [number, number]).reverse();
        const revUp = computeMaxRunup(revPts.map(([, z]) => z));
        const zStart = pts[0][1];
        const zEnd = pts[pts.length - 1][1];
        if (zEnd > zStart + 5 || (Math.abs(zEnd - zStart) <= 5 && revUp < fwdUp)) {
          ordered = revPts;
        }
      }
      if (ordered.length > 80) {
        const sampled: Array<[number, number]> = [];
        for (let i = 0; i < 80; i++) {
          sampled.push(ordered[Math.round((i / 79) * (ordered.length - 1))]);
        }
        ordered = sampled;
      }
      profilePoints = ordered;
    }
  }
  const elevationProfile = profilePoints ? profilePoints.map(([, z]) => z) : undefined;

  return {
    id: String(p.id ?? feature.id ?? Math.random()),
    name,
    romaji: typeof p.romaji === 'string' && p.romaji.trim() ? p.romaji.trim() : undefined,
    kind: isLift ? 'lift' : 'piste',
    difficulty: p.difficulty || p['piste:difficulty'],
    difficultyConvention: p.difficultyConvention || 'north_america',
    aerialway: p.aerialway || p.lift_type,
    capacity: p.capacity,
    duration: p.duration,
    occupancy: p.occupancy,
    lit: p.lit === true || p.lit === 'yes',
    gladed: p.gladed === true || p.gladed === 'yes',
    oneway: p.oneway === true || p.oneway === 'yes',
    topElevationFt,
    baseElevationFt,
    verticalDropFt,
    lengthKm,
    avgSlopeDeg,
    avgSlopeGrade,
    maxSlopeDeg: maxSlopeDeg > 0 ? Math.round(maxSlopeDeg) : undefined,
    aspect,
    elevationProfile,
    profilePoints,
    anchorLngLat: clickedLngLat,
    feature,
    segmentCount: p.segment_count,
  };
}
