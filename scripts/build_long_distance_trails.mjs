#!/usr/bin/env node
/**
 * scripts/build_long_distance_trails.mjs
 *
 * Fetches authentic official geometries for curated continental long-distance
 * trails (AT, PCT, CDT, PNT, Long Trail, AZT, Tour du Mont Blanc) and historic
 * overland routes (Oregon Trail, Natchez Trace, Santa Fe Trail, California Trail,
 * Lewis & Clark Trail) from official NPS / USFS / PCTA / UVM ArcGIS FeatureServers,
 * simplifies them for crisp cartographic rendering, and writes
 * `public/data/long_distance_trails.geojson`.
 */

import fs from 'fs';
import path from 'path';

const ROUTES = [
  // Continental & Iconic Long-Distance Scenic Trails
  {
    name: 'Appalachian Trail',
    short_name: 'AT',
    kind: 'scenic',
    url: 'https://services6.arcgis.com/9tSn0MQDcjQ12ht2/arcgis/rest/services/Appalachian_National_Scenic_Trail/FeatureServer',
    offset: 0.0025,
  },
  {
    name: 'Pacific Crest Trail',
    short_name: 'PCT',
    kind: 'scenic',
    url: 'https://services5.arcgis.com/ZldHa25efPFpMmfB/arcgis/rest/services/PCTA_Centerline/FeatureServer',
    offset: 0.0025,
  },
  {
    name: 'Continental Divide Trail',
    short_name: 'CDT',
    kind: 'scenic',
    url: 'https://services1.arcgis.com/gGHDlz6USftL5Pau/arcgis/rest/services/ContinentalDivideNST/FeatureServer',
    offset: 0.0025,
  },
  {
    name: 'Pacific Northwest Trail',
    short_name: 'PNT',
    kind: 'scenic',
    url: 'https://services1.arcgis.com/gGHDlz6USftL5Pau/arcgis/rest/services/Pacific_Northwest_National_Scenic_Trail/FeatureServer',
    offset: 0.0025,
  },
  {
    name: 'Long Trail',
    short_name: 'Long Trail',
    kind: 'scenic',
    url: 'https://services1.arcgis.com/YiULsZbgRKmBtdZN/arcgis/rest/services/Long_Trail/FeatureServer',
    offset: 0.0015,
  },
  {
    name: 'Arizona Trail',
    short_name: 'AZT',
    kind: 'scenic',
    url: 'https://services3.arcgis.com/IKBBLZOXy58PXgpl/arcgis/rest/services/Arizona_National_Scenic_Trail_Feature_Layers_view/FeatureServer',
    offset: 0.0025,
  },
  {
    name: 'Tour du Mont Blanc',
    short_name: 'TMB',
    kind: 'scenic',
    url: 'https://services8.arcgis.com/tYy9jh5OU966zn2n/arcgis/rest/services/Tour_du_Mont_Blanc_Route_Lines/FeatureServer',
    offset: 0.001,
  },

  // Historic Overland Routes
  {
    name: 'Oregon Trail',
    short_name: 'Oregon Trail',
    kind: 'historic',
    url: 'https://services1.arcgis.com/fBc8EJBxQRMcHlei/arcgis/rest/services/OREG_NHT/FeatureServer',
    offset: 0.004,
  },
  {
    name: 'Natchez Trace',
    short_name: 'Natchez Trace',
    kind: 'historic',
    url: 'https://services8.arcgis.com/gChEJJDXE5xyPrQH/arcgis/rest/services/NatchezTraceParkway/FeatureServer',
    offset: 0.0025,
  },
  {
    name: 'Santa Fe Trail',
    short_name: 'Santa Fe Trail',
    kind: 'historic',
    url: 'https://services1.arcgis.com/fBc8EJBxQRMcHlei/arcgis/rest/services/SAFE_NHT/FeatureServer',
    offset: 0.004,
  },
  {
    name: 'California Trail',
    short_name: 'California Trail',
    kind: 'historic',
    url: 'https://services1.arcgis.com/fBc8EJBxQRMcHlei/arcgis/rest/services/CALI_NHT/FeatureServer',
    offset: 0.004,
  },
  {
    name: 'Lewis & Clark Trail',
    short_name: 'Lewis & Clark Trail',
    kind: 'historic',
    url: 'https://services1.arcgis.com/fBc8EJBxQRMcHlei/arcgis/rest/services/Lewis_and_Clark_National_Historic_Trail_Congressionally_Designated_Route/FeatureServer',
    offset: 0.004,
  },
];

function perpDistSq(p, a, b) {
  let x = a[0], y = a[1];
  let dx = b[0] - x, dy = b[1] - y;
  if (dx !== 0 || dy !== 0) {
    const t = ((p[0] - x) * dx + (p[1] - y) * dy) / (dx * dx + dy * dy);
    if (t > 1) { x = b[0]; y = b[1]; }
    else if (t > 0) { x += dx * t; y += dy * t; }
  }
  dx = p[0] - x; dy = p[1] - y;
  return dx * dx + dy * dy;
}

function simplifyRDP(pts, tol) {
  if (pts.length <= 2) return pts;
  const sqTol = tol * tol;
  const keep = new Uint8Array(pts.length);
  keep[0] = 1;
  keep[pts.length - 1] = 1;
  const stack = [[0, pts.length - 1]];
  while (stack.length) {
    const [first, last] = stack.pop();
    let maxD = 0, idx = 0;
    for (let i = first + 1; i < last; i++) {
      const d = perpDistSq(pts[i], pts[first], pts[last]);
      if (d > maxD) { maxD = d; idx = i; }
    }
    if (maxD > sqTol) {
      keep[idx] = 1;
      stack.push([first, idx], [idx, last]);
    }
  }
  const out = [];
  for (let i = 0; i < pts.length; i++) if (keep[i]) out.push(pts[i]);
  return out;
}

function roundLine(line, tol) {
  const simplified = simplifyRDP(line, tol);
  const out = [];
  for (const c of simplified) {
    const x = Math.round(c[0] * 10000) / 10000;
    const y = Math.round(c[1] * 10000) / 10000;
    if (!out.length || out[out.length - 1][0] !== x || out[out.length - 1][1] !== y) {
      out.push([x, y]);
    }
  }
  return out.length >= 2 ? out : null;
}

async function findLineLayerId(serviceUrl) {
  const res = await fetch(`${serviceUrl}?f=json`);
  const meta = await res.json();
  const layers = meta.layers || [];
  // Prefer polyline layers
  for (const l of layers) {
    if (/polyline|line/i.test(l.geometryType || '')) return l.id;
  }
  return layers[0]?.id ?? 0;
}

async function fetchRouteLines(route) {
  const layerId = await findLineLayerId(route.url);
  const lines = [];
  let offset = 0;
  const pageSize = 1000;

  while (true) {
    const params = new URLSearchParams({
      where: '1=1',
      outFields: '',
      returnGeometry: 'true',
      outSR: '4326',
      maxAllowableOffset: String(route.offset),
      resultOffset: String(offset),
      resultRecordCount: String(pageSize),
      f: 'json',
    });
    const url = `${route.url}/${layerId}/query?${params.toString()}`;
    const res = await fetch(url);
    if (!res.ok) throw new Error(`HTTP ${res.status} for ${route.name}`);
    const data = await res.json();
    if (data.error) throw new Error(`ArcGIS error for ${route.name}: ${data.error.message || JSON.stringify(data.error)}`);
    const feats = data.features || [];
    for (const f of feats) {
      const paths = f.geometry?.paths;
      if (!paths) continue;
      for (const part of paths) {
        const clean = roundLine(part, route.offset * 0.7);
        if (clean) lines.push(clean);
      }
    }
    if (!data.exceededTransferLimit && feats.length < pageSize) break;
    if (feats.length === 0) break;
    offset += feats.length;
  }

  return lines;
}

async function main() {
  const features = [];
  for (const route of ROUTES) {
    try {
      process.stdout.write(`Fetching ${route.name}... `);
      const lines = await fetchRouteLines(route);
      const pts = lines.reduce((sum, l) => sum + l.length, 0);
      console.log(`OK (${lines.length} segments, ${pts} pts)`);
      if (lines.length > 0) {
        features.push({
          type: 'Feature',
          properties: {
            name: route.name,
            short_name: route.short_name,
            kind: route.kind,
          },
          geometry: {
            type: 'MultiLineString',
            coordinates: lines,
          },
        });
      }
    } catch (err) {
      console.log(`FAILED: ${err.message}`);
    }
  }

  const outPath = path.resolve('public/data/long_distance_trails.geojson');
  const fc = { type: 'FeatureCollection', features };
  const json = JSON.stringify(fc);
  fs.writeFileSync(outPath, json);
  console.log(`\nWrote ${features.length} routes to ${outPath} (${(json.length / 1024).toFixed(1)} KB)`);
}

main();
