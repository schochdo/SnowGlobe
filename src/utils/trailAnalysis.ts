import * as maplibregl from 'maplibre-gl';
import { TrailInspectionData } from '../types';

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
  map: maplibregl.Map,
  coord: [number, number, number?],
  exaggeration: number = 0.7
): number {
  // If GeoJSON already has 3D coordinate (Z in meters), use it as primary truth
  if (coord.length >= 3 && typeof coord[2] === 'number' && isFinite(coord[2]) && coord[2] > 0) {
    return coord[2];
  }
  // Otherwise sample live DEM mesh
  const dem = map.queryTerrainElevation?.([coord[0], coord[1]]);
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
    .replace(/[\u0300-\u036f]/g, '') // remove diacritics (é -> e, è -> e)
    .replace(/[\u2010-\u2015\u2212]/g, '-') // normalize hyphens, en-dashes, em-dashes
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
      const dLat = (b[1] - a[1]) * 111320;
      const cosLat = Math.cos((((a[1] + b[1]) / 2) * Math.PI) / 180);
      const dLng = (b[0] - a[0]) * 111320 * cosLat;
      const d = Math.hypot(dLat, dLng);
      if (d < minD) minD = d;
    }
  }
  return minD;
}

function minDistancePointToLineMeters(
  pt: [number, number],
  line: [number, number, number?][]
): number {
  let minD = Infinity;
  const cosLat = Math.cos((pt[1] * Math.PI) / 180);
  for (const c of line) {
    const dLat = (c[1] - pt[1]) * 111320;
    const dLng = (c[0] - pt[0]) * 111320 * cosLat;
    const d = Math.hypot(dLat, dLng);
    if (d < minD) minD = d;
  }
  return minD;
}

/**
 * Extracts only the physically connected component of a MultiLineString nearest to `clickedLngLat`,
 * preventing disconnected OSM sub-ways (e.g., separated by parking lots or buildings) from highlighting together.
 */
function isolateConnectedMultiLineComponent(
  lines: [number, number, number?][][],
  clickedLngLat: [number, number],
  connectRadiusMeters = 35
): [number, number, number?][][] {
  if (lines.length <= 1) return lines;

  // 1. Find the sub-line closest to the user's click
  let seedIdx = 0;
  let bestDist = Infinity;
  for (let i = 0; i < lines.length; i++) {
    const d = minDistancePointToLineMeters(clickedLngLat, lines[i]);
    if (d < bestDist) {
      bestDist = d;
      seedIdx = i;
    }
  }

  // 2. BFS across sub-lines whose endpoints are within connectRadiusMeters
  const visited = new Set<number>([seedIdx]);
  const queue: number[] = [seedIdx];
  const endpointsByIdx = lines.map((l) => getFeatureEndpoints([l]));

  while (queue.length > 0) {
    const cur = queue.shift()!;
    const curPts = endpointsByIdx[cur];
    for (let j = 0; j < lines.length; j++) {
      if (visited.has(j)) continue;
      if (minDistanceBetweenEndpoints(curPts, endpointsByIdx[j]) <= connectRadiusMeters) {
        visited.add(j);
        queue.push(j);
      }
    }
  }

  return Array.from(visited).map((idx) => lines[idx]);
}

const GENERIC_NAME_RE = /^(untitled|unnamed|unknown)|^(ski trail|mountain aerialway|lift)$/i;

/**
 * An unnamed piste way is usually one half of a trail whose other half carries the name
 * (OSM mappers split ways and tag only one). Walk outward from the clicked way ONLY through
 * simple two-way joints (exactly one other piste touches that end), so a junction where several
 * runs meet still stops the walk. If the walk reaches a named way, the whole named trail is merged
 * in and its name is adopted.
 */
function mergeGenericPisteChain(selectedFeat: any, selectedLines: [number, number, number?][][], all: any[]): any {
  const JOIN_M = 15;
  const selProps = selectedFeat.properties || {};
  const selId = String(selProps.id ?? selectedFeat.id ?? '');
  const selCat = selProps.atlas_category || selProps['piste:type'] || '';

  interface Node { feat: any; id: string; endpoints: [number, number][]; named: boolean }
  const pool: Node[] = [];
  for (const f of all) {
    if (!f || !f.geometry) continue;
    const fid = String(f.properties?.id ?? f.id ?? '');
    if (selId && fid === selId) continue;
    const fp = f.properties || {};
    if (fp.kind === 'lift' || fp.aerialway) continue;
    const cat = fp.atlas_category || fp['piste:type'] || '';
    if (selCat && cat && selCat !== cat) continue;
    const lines = getLineCoordinates(f);
    if (!lines.length) continue;
    const nm = normalizeTrailName(fp.name || fp['piste:name'] || fp['name:en'] || '');
    pool.push({ feat: f, id: fid, endpoints: getFeatureEndpoints(lines), named: !!nm && !GENERIC_NAME_RE.test(nm) });
  }

  const selNode: Node = { feat: selectedFeat, id: selId, endpoints: getFeatureEndpoints(selectedLines), named: false };
  const chain: Node[] = [selNode];
  const inChain = new Set<Node>([selNode]);
  let namedHit: Node | null = null;
  const queue: Node[] = [selNode];

  while (queue.length && !namedHit) {
    const cur = queue.shift()!;
    for (const end of cur.endpoints) {
      const touching = pool.filter((n) => n !== cur && minDistanceBetweenEndpoints([end], n.endpoints) <= JOIN_M);
      // The way we arrived from also touches this end; count it so junctions are never mistaken for joints
      const arrivedFrom = chain.filter((n) => n !== cur && minDistanceBetweenEndpoints([end], n.endpoints) <= JOIN_M);
      const degree = touching.length + arrivedFrom.filter((n) => !touching.includes(n)).length;
      if (degree !== 1) continue;
      const next = touching[0];
      if (!next || inChain.has(next)) continue;
      if (next.named) {
        namedHit = next;
        break;
      }
      inChain.add(next);
      chain.push(next);
      queue.push(next);
    }
  }

  if (chain.length === 1 && !namedHit) return selectedFeat;

  const lines: [number, number, number?][][] = [];
  for (const n of chain) for (const l of getLineCoordinates(n.feat)) if (l && l.length >= 2) lines.push(l);

  const props: Record<string, any> = { ...selProps };
  let segmentCount = chain.length;

  if (namedHit) {
    const named = aggregateConnectedTrailFeatures(namedHit.feat, all, undefined, true);
    for (const l of getLineCoordinates(named)) if (l && l.length >= 2) lines.push(l);
    const np = named.properties || {};
    for (const k of Object.keys(np)) {
      if (k === 'id') continue;
      if (props[k] === undefined || props[k] === '' || (k === 'name' && GENERIC_NAME_RE.test(normalizeTrailName(String(props[k] || ''))))) {
        props[k] = np[k];
      }
    }
    segmentCount += np.segment_count || 1;
  }

  props.id = selProps.id ?? selectedFeat.id;
  props.is_aggregated = true;
  props.segment_count = segmentCount;
  return { type: 'Feature', geometry: { type: 'MultiLineString', coordinates: lines }, properties: props };
}

/**
 * Groups and stitches physically connected OSM way segments that belong to the same
 * continuous ski lift (aerialway) or named trail run into a single composite GeoJSON feature.
 *
 * OSM mappers frequently split continuous lifts and pistes at intermediate stations,
 * passing loops, road crossings, or bridges. This function performs a graph connectivity
 * traversal starting from the clicked feature, discovering all adjoining segments that share
 * the same normalized name and facility kind (lift vs piste).
 */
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

  let selectedLines = getLineCoordinates(selectedFeat);
  if (!selectedLines.length) return selectedFeat;

  // Isolate the clicked connected component if OpenSkiData packed disconnected segments into one MultiLineString
  if (geomType === 'MultiLineString' && selectedLines.length > 1 && clickedLngLat) {
    const isolated = isolateConnectedMultiLineComponent(selectedLines, clickedLngLat);
    if (isolated.length < selectedLines.length) {
      selectedLines = isolated;
      selectedFeat = {
        ...selectedFeat,
        geometry:
          isolated.length === 1
            ? { type: 'LineString', coordinates: isolated[0] }
            : { type: 'MultiLineString', coordinates: isolated },
      };
    }
  }

  const selectedProps = selectedFeat.properties || {};
  const isLift = selectedProps.kind === 'lift' || !!selectedProps.aerialway;
  const rawName = selectedProps.name || selectedProps['piste:name'] || selectedProps['name:en'] || '';
  const normName = normalizeTrailName(rawName);

  const isGeneric =
    !normName ||
    GENERIC_NAME_RE.test(normName);

  // If generic, only merge strictly touching segments (<= 15m)
  // If named, allow up to 150m to bridge intermediate stations and road crossings
  const maxGapMeters = isGeneric ? 15 : 150;

  const startId = String(selectedProps.id ?? selectedFeat.id ?? '');
  const visitedIds = new Set<string>();
  if (startId) visitedIds.add(startId);

  // Never aggregate unnamed/generic trails via open BFS — otherwise clicking one unnamed run
  // at a lift junction chains into every unnamed trail across the entire ski area (e.g. Pirika).
  // Instead, only walk through simple two-way joints and adopt the name of a named continuation.
  if (isGeneric) {
    return isLift ? selectedFeat : mergeGenericPisteChain(selectedFeat, selectedLines, allList);
  }

  // Filter relevant candidates
  interface Candidate {
    feat: any;
    id: string;
    lines: [number, number, number?][][];
    endpoints: [number, number][];
  }

  const candidates: Candidate[] = [];
  for (const f of allList) {
    if (!f || f === selectedFeat) continue;
    const fid = String(f.properties?.id ?? f.id ?? '');
    if (startId && fid === startId) continue;

    const fp = f.properties || {};
    const fIsLift = fp.kind === 'lift' || !!fp.aerialway;
    if (fIsLift !== isLift) continue;

    // Pistes must share the same discipline/category (downhill, nordic, touring)
    if (!isLift) {
      const catA = selectedProps.atlas_category || selectedProps['piste:type'] || '';
      const catB = fp.atlas_category || fp['piste:type'] || '';
      if (catA && catB && catA !== catB) continue;
    }

    const fRawName = fp.name || fp['piste:name'] || fp['name:en'] || '';
    const fNormName = normalizeTrailName(fRawName);

    let isMatch = false;
    if (isGeneric) {
      isMatch = !fNormName || GENERIC_NAME_RE.test(fNormName);
      if (isMatch && !isLift) {
        // For unnamed pistes, difficulty must also match
        const diffA = selectedProps.difficulty || selectedProps['piste:difficulty'] || '';
        const diffB = fp.difficulty || fp['piste:difficulty'] || '';
        if (diffA !== diffB) isMatch = false;
      }
    } else {
      isMatch = fNormName === normName;
    }

    if (isMatch) {
      const lines = getLineCoordinates(f);
      if (lines.length) {
        candidates.push({
          feat: f,
          id: fid,
          lines,
          endpoints: getFeatureEndpoints(lines),
        });
      }
    }
  }

  // BFS connectivity traversal from clicked feature across same-name candidates
  const connectedFeatures: any[] = [selectedFeat];
  if (candidates.length > 0) {
    const queue: Candidate[] = [
      {
        feat: selectedFeat,
        id: startId,
        lines: selectedLines,
        endpoints: getFeatureEndpoints(selectedLines),
      },
    ];

    while (queue.length > 0) {
      const current = queue.shift()!;
      for (let i = candidates.length - 1; i >= 0; i--) {
        const cand = candidates[i];
        if (cand.id && visitedIds.has(cand.id)) {
          candidates.splice(i, 1);
          continue;
        }

        const d = minDistanceBetweenEndpoints(current.endpoints, cand.endpoints);
        if (d <= maxGapMeters) {
          if (cand.id) visitedIds.add(cand.id);
          connectedFeatures.push(cand.feat);
          queue.push(cand);
          candidates.splice(i, 1);
        }
      }
    }
  }

  // Named trail -> also absorb unnamed halves that join it at a simple two-way joint
  // (mirror of the unnamed -> named walk, so both halves of a split trail select as one).
  const extraLines: [number, number, number?][][] = [];
  let extraSegments = 0;
  if (!isLift && !skipUnnamedAbsorb) {
    const connEnds = connectedFeatures.flatMap((f) => getFeatureEndpoints(getLineCoordinates(f)));
    const selCat = selectedProps.atlas_category || selectedProps['piste:type'] || '';
    for (const f of allList) {
      if (!f || !f.geometry) continue;
      const fid = String(f.properties?.id ?? f.id ?? '');
      if (fid && visitedIds.has(fid)) continue;
      const fp = f.properties || {};
      if (fp.kind === 'lift' || fp.aerialway) continue;
      const cat = fp.atlas_category || fp['piste:type'] || '';
      if (selCat && cat && selCat !== cat) continue;
      const fNorm = normalizeTrailName(fp.name || fp['piste:name'] || fp['name:en'] || '');
      if (fNorm && !GENERIC_NAME_RE.test(fNorm)) continue;
      const lines = getLineCoordinates(f);
      if (!lines.length) continue;
      if (minDistanceBetweenEndpoints(connEnds, getFeatureEndpoints(lines)) > 15) continue;
      const m = mergeGenericPisteChain(f, lines, allList);
      if (m.properties?.is_aggregated && normalizeTrailName(m.properties.name || '') === normName) {
        for (const l of getLineCoordinates(m)) if (l && l.length >= 2) extraLines.push(l);
        extraSegments += (m.properties.segment_count || 1) - 1;
        if (fid) visitedIds.add(fid);
      }
    }
  }

  if (connectedFeatures.length <= 1 && extraLines.length === 0) {
    return selectedFeat;
  }

  // Combine line geometries into a MultiLineString (deduplicated by endpoints)
  const combinedLines: [number, number, number?][][] = [];
  const seenLineKeys = new Set<string>();
  const pushLine = (l: [number, number, number?][]) => {
    if (!l || l.length < 2) return;
    const key = `${l[0][0]},${l[0][1]}|${l[l.length - 1][0]},${l[l.length - 1][1]}|${l.length}`;
    if (seenLineKeys.has(key)) return;
    seenLineKeys.add(key);
    combinedLines.push(l);
  };
  for (const f of connectedFeatures) {
    for (const l of getLineCoordinates(f)) pushLine(l);
  }
  for (const l of extraLines) pushLine(l);

  // Merge metadata properties, preserving selected feature's primary identity
  const mergedProps: Record<string, any> = { ...selectedProps };
  for (const f of connectedFeatures) {
    const fp = f.properties || {};
    for (const k of Object.keys(fp)) {
      if (mergedProps[k] === undefined || mergedProps[k] === '') {
        mergedProps[k] = fp[k];
      }
    }
  }

  mergedProps.id = selectedProps.id ?? selectedFeat.id;
  mergedProps.is_aggregated = true;
  mergedProps.segment_count = connectedFeatures.length + extraSegments;

  return {
    type: 'Feature',
    geometry: {
      type: 'MultiLineString',
      coordinates: combinedLines,
    },
    properties: mergedProps,
  };
}

/**
 * Orders a trail's constituent ways into one continuous path by joining the nearest endpoints
 * (starting from a true path end), so the elevation profile can be plotted against distance.
 */
function stitchLinesIntoPath(lines: [number, number, number?][][]): [number, number, number?][] {
  const valid = lines.filter((l) => l && l.length >= 2);
  if (valid.length === 0) return [];
  if (valid.length === 1) return valid[0];

  const ends = (l: [number, number, number?][]) => [l[0] as number[], l[l.length - 1] as number[]] as const;
  const dist = (a: readonly number[], b: readonly number[]) => haversineMeters([a[0], a[1]], [b[0], b[1]]);

  // Start from a way end that no other way touches (a true end of the trail)
  let startIdx = 0;
  let startReversed = false;
  outer: for (let i = 0; i < valid.length; i++) {
    for (const rev of [false, true]) {
      const pt = rev ? ends(valid[i])[1] : ends(valid[i])[0];
      const touched = valid.some((o, j) => j !== i && (dist(pt, ends(o)[0]) < 15 || dist(pt, ends(o)[1]) < 15));
      if (!touched) {
        startIdx = i;
        startReversed = rev;
        break outer;
      }
    }
  }

  const used = new Set<number>([startIdx]);
  let path = startReversed ? [...valid[startIdx]].reverse() : [...valid[startIdx]];

  while (used.size < valid.length) {
    const tail = path[path.length - 1];
    let best = -1;
    let bestRev = false;
    let bestD = Infinity;
    for (let i = 0; i < valid.length; i++) {
      if (used.has(i)) continue;
      const [a, b] = ends(valid[i]);
      const dA = dist(tail as number[], a);
      const dB = dist(tail as number[], b);
      if (dA < bestD) { bestD = dA; best = i; bestRev = false; }
      if (dB < bestD) { bestD = dB; best = i; bestRev = true; }
    }
    if (best < 0) break;
    used.add(best);
    path = path.concat(bestRev ? [...valid[best]].reverse() : valid[best]);
  }
  return path;
}

export function analyzeTrailFeature(
  feature: any,
  map: maplibregl.Map,
  clickedLngLat: [number, number]
): TrailInspectionData {
  const p = feature.properties || {};
  const geom = feature.geometry || {};
  const exaggeration = (map as any).getTerrain?.()?.exaggeration || 0.7;

  const rawName = p.name || p['piste:name'] || '';
  const isLift = p.kind === 'lift' || !!p.aerialway;
  const defaultName = isLift ? 'Mountain Aerialway' : 'Ski Trail';
  const isGeneric = !rawName.trim() || /^(untitled|unnamed|unknown)/i.test(rawName.trim());
  const name = isGeneric ? defaultName : rawName.trim();

  // Extract all constituent coordinate lines for LineString, MultiLineString, and polygons
  const lines: [number, number, number?][][] =
    geom.type === 'LineString'
      ? [geom.coordinates || []]
      : geom.type === 'MultiLineString'
      ? geom.coordinates || []
      : geom.type === 'Polygon'
      ? [geom.coordinates?.[0] || []]
      : geom.type === 'MultiPolygon'
      ? [geom.coordinates?.[0]?.[0] || []]
      : [];

  let minElev = Infinity;
  let maxElev = -Infinity;
  let topCoord: [number, number] = clickedLngLat;
  let baseCoord: [number, number] = clickedLngLat;

  let totalDist2D = 0;
  let totalDist3D = 0;
  let maxSlopeDeg = 0;

  for (const line of lines) {
    if (!line || line.length === 0) continue;
    let prevC: [number, number, number?] | null = null;
    let prevZ = 0;

    for (let i = 0; i < line.length; i++) {
      const c = line[i];
      const z = sampleElevation(map, c, exaggeration);

      if (z > maxElev) {
        maxElev = z;
        topCoord = [c[0], c[1]];
      }
      if (z < minElev && z > 0) {
        minElev = z;
        baseCoord = [c[0], c[1]];
      }

      if (prevC) {
        const d2 = haversineMeters([prevC[0], prevC[1]], [c[0], c[1]]);
        const dz = Math.abs(z - prevZ);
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
  }

  // Handle flat or single-point geometries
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

  // Calculate fall-line aspect (from top to base)
  let aspect: string | undefined;
  const dLat = baseCoord[1] - topCoord[1];
  const midLat = ((baseCoord[1] + topCoord[1]) / 2) * (Math.PI / 180);
  const dLng = (baseCoord[0] - topCoord[0]) * Math.cos(midLat);
  const descentBearing = (Math.atan2(dLng, dLat) * 180) / Math.PI;

  if (haversineMeters(topCoord, baseCoord) > 20) {
    aspect = getAspectCardinal(descentBearing);
  }

  // Elevation profile against distance along the (stitched) trail, oriented downhill for pistes
  // and uphill for lifts. Distance is 3D, matching the Len stat.
  let profilePoints: Array<[number, number]> | undefined;
  {
    const path = stitchLinesIntoPath(lines);
    const pts: Array<[number, number]> = [];
    let cum = 0;
    let prev: [number, number, number?] | null = null;
    let prevZ = 0;
    for (const c of path) {
      const z = sampleElevation(map, c, exaggeration);
      if (!(z > 0 && isFinite(z))) continue;
      if (prev) {
        const d2 = haversineMeters([prev[0], prev[1]], [c[0], c[1]]);
        cum += Math.hypot(d2, z - prevZ);
      }
      pts.push([cum, z]);
      prev = c;
      prevZ = z;
    }
    if (pts.length >= 2) {
      const total = pts[pts.length - 1][0];
      const startsLower = pts[0][1] < pts[pts.length - 1][1];
      let ordered = pts;
      if ((!isLift && startsLower) || (isLift && !startsLower)) {
        ordered = pts.map(([d, z]) => [total - d, z] as [number, number]).reverse();
      }
      if (ordered.length > 80) {
        const sampled: Array<[number, number]> = [];
        for (let i = 0; i < 80; i++) sampled.push(ordered[Math.round((i / 79) * (ordered.length - 1))]);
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
    segmentCount: p.segment_count || (lines.length > 1 ? lines.length : undefined),
  };
}
