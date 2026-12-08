#!/usr/bin/env node
/**
 * scripts/build_long_distance_trails.mjs
 *
 * Fetches authentic official geometries for curated global long-distance hiking,
 * alpine, national-connector, and pilgrimage trails from official ArcGIS FeatureServers
 * and OpenStreetMap hiking relations via the Waymarked Trails API, simplifies them
 * cleanly, attaches editorial metadata (region, length, summary), and writes
 * `public/data/long_distance_trails.geojson`.
 */

import fs from 'fs';
import path from 'path';
import { execFileSync } from 'child_process';

const ROUTES = [
  // =========================================================================
  // NORTH AMERICA
  // =========================================================================
  {
    name: 'Appalachian Trail',
    short_name: 'AT',
    kind: 'scenic',
    region: 'Eastern United States',
    length_mi: 2197,
    length_km: 3536,
    summary: 'Flagship eastern mountain footpath linking Springer Mountain, Georgia to Mount Katahdin, Maine along the Appalachian crest.',
    url: 'https://services6.arcgis.com/9tSn0MQDcjQ12ht2/arcgis/rest/services/Appalachian_National_Scenic_Trail/FeatureServer',
    offset: 0.0004,
  },
  {
    name: 'Pacific Crest Trail',
    short_name: 'PCT',
    kind: 'scenic',
    region: 'Western United States',
    length_mi: 2653,
    length_km: 4270,
    summary: 'High-alpine spine from the Mexican border in California through the Sierra Nevada and Cascades to Manning Park, BC.',
    url: 'https://services5.arcgis.com/ZldHa25efPFpMmfB/arcgis/rest/services/PCTA_Centerline/FeatureServer',
    offset: 0.0004,
  },
  {
    name: 'Continental Divide Trail',
    short_name: 'CDT',
    kind: 'scenic',
    region: 'Rocky Mountains, US',
    length_mi: 3100,
    length_km: 4989,
    summary: 'North America’s highest national scenic trail, following the hydrographic divide from New Mexico to Glacier National Park.',
    url: 'https://services1.arcgis.com/gGHDlz6USftL5Pau/arcgis/rest/services/ContinentalDivideNST/FeatureServer',
    offset: 0.0004,
  },
  {
    name: 'Pacific Northwest Trail',
    short_name: 'PNT',
    kind: 'scenic',
    region: 'Montana · Idaho · Washington',
    length_mi: 1200,
    length_km: 1931,
    summary: 'East-west mountain traverse from Glacier National Park across the Selkirks, North Cascades, and Olympic Peninsula to the Pacific.',
    url: 'https://services1.arcgis.com/gGHDlz6USftL5Pau/arcgis/rest/services/Pacific_Northwest_National_Scenic_Trail/FeatureServer',
    offset: 0.0004,
  },
  {
    name: 'Colorado Trail',
    short_name: 'Colorado Trail',
    kind: 'scenic',
    region: 'Colorado, US',
    length_mi: 486,
    length_km: 782,
    summary: 'Premier high-altitude route running from Waterton Canyon near Denver across the Collegiate Peaks and San Juans to Durango.',
    wmtId: 3445384,
    offset: 0.0004,
  },
  {
    name: 'Arizona Trail',
    short_name: 'AZT',
    kind: 'scenic',
    region: 'Arizona, US',
    length_mi: 800,
    length_km: 1287,
    summary: 'Sky-island and canyon traverse linking the Mexican border across the Mogollon Rim and Grand Canyon to Utah.',
    url: 'https://services3.arcgis.com/IKBBLZOXy58PXgpl/arcgis/rest/services/Arizona_National_Scenic_Trail_Feature_Layers_view/FeatureServer',
    offset: 0.0004,
  },
  {
    name: 'Long Trail',
    short_name: 'Long Trail',
    kind: 'scenic',
    region: 'Vermont, US',
    length_mi: 272,
    length_km: 438,
    summary: 'America’s oldest long-distance hiking trail (1910), climbing the Green Mountain ridge from Massachusetts to the Canadian border.',
    url: 'https://services1.arcgis.com/YiULsZbgRKmBtdZN/arcgis/rest/services/Long_Trail/FeatureServer',
    offset: 0.0003,
  },
  {
    name: 'American Discovery Trail',
    short_name: 'ADT',
    kind: 'scenic',
    region: 'Transcontinental United States',
    length_mi: 6800,
    length_km: 10944,
    summary: 'Coast-to-coast non-motorized national connector linking Delaware to Point Reyes via the C&O Canal, Great Allegheny Passage, and Rockies.',
    wmtId: 1544944,
    offset: 0.0015,
  },
  {
    name: 'Great Divide Trail',
    short_name: 'GDT',
    kind: 'scenic',
    region: 'Canadian Rockies',
    length_mi: 700,
    length_km: 1127,
    summary: 'Wilderness continuation of the CDT spanning Waterton, Banff, Yoho, and Jasper along the Alberta–BC continental divide.',
    wmtId: 8139599,
    offset: 0.0004,
  },

  // =========================================================================
  // UK & NORDICS
  // =========================================================================
  {
    name: 'Pennine Way',
    short_name: 'Pennine Way',
    kind: 'scenic',
    region: 'England & Scotland',
    length_mi: 268,
    length_km: 431,
    summary: 'Britain’s original National Trail (1965), crossing the rugged gritstone and limestone spine from Edale to Kirk Yetholm.',
    wmtId: 4080347,
    offset: 0.0004,
  },
  {
    name: 'West Highland Way',
    short_name: 'West Highland Way',
    kind: 'scenic',
    region: 'Scottish Highlands',
    length_mi: 96,
    length_km: 154,
    summary: 'Scotland’s premier long-distance footpath from Milngavie along Loch Lomond and Rannoch Moor to Fort William beneath Ben Nevis.',
    wmtId: 16287,
    offset: 0.0003,
  },
  {
    name: 'South West Coast Path',
    short_name: 'SW Coast Path',
    kind: 'scenic',
    region: 'Southwest England',
    length_mi: 630,
    length_km: 1014,
    summary: 'England’s longest National Trail, tracing dramatic sea cliffs and headlands from Minehead through Cornwall to Poole Harbour.',
    wmtId: 2376086,
    offset: 0.0008,
  },
  {
    name: 'Kungsleden',
    short_name: 'Kungsleden',
    kind: 'scenic',
    region: 'Swedish Lapland',
    length_mi: 275,
    length_km: 443,
    summary: 'Sweden’s iconic Arctic King’s Trail linking Abisko to Hemavan across birch valleys, Kebnekaise massifs, and Sarek glaciers.',
    wmtId: 1657661,
    offset: 0.0005,
  },
  {
    name: 'Laugavegur',
    short_name: 'Laugavegur',
    kind: 'scenic',
    region: 'Icelandic Highlands',
    length_mi: 34,
    length_km: 55,
    summary: 'Iceland’s flagship geothermal highland traverse connecting rhyolite ridges of Landmannalaugar to the glacial valley of Þórsmörk.',
    wmtId: 1225037,
    offset: 0.00025,
  },

  // =========================================================================
  // CONTINENTAL EUROPE (ALPS, GERMANY, PYRENEES, PILGRIMAGE)
  // =========================================================================
  {
    name: 'Tour du Mont Blanc',
    short_name: 'TMB',
    kind: 'scenic',
    region: 'France · Italy · Switzerland',
    length_mi: 105,
    length_km: 170,
    summary: 'Classic 3-country circumnavigation of the Mont Blanc massif across high alpine cols between Chamonix, Courmayeur, and Champex.',
    url: 'https://services8.arcgis.com/tYy9jh5OU966zn2n/arcgis/rest/services/Tour_du_Mont_Blanc_Route_Lines/FeatureServer',
    offset: 0.0003,
  },
  {
    name: "Walker's Haute Route",
    short_name: 'Haute Route',
    kind: 'scenic',
    region: 'Valais Alps (France · Switzerland)',
    length_mi: 125,
    length_km: 200,
    summary: 'High-mountain glacier-corridor trek linking Chamonix beneath Mont Blanc to Zermatt beneath the Matterhorn.',
    url: 'https://services8.arcgis.com/tYy9jh5OU966zn2n/arcgis/rest/services/Summer_Haute_Route_Lines/FeatureServer',
    offset: 0.0003,
  },
  {
    name: 'Via Alpina',
    short_name: 'Via Alpina',
    kind: 'scenic',
    region: 'European Alps (8 Countries)',
    length_mi: 1550,
    length_km: 2500,
    summary: 'Trans-Alpine Red Trail spanning the entire Alpine arc from Trieste on the Adriatic to Monaco on the Mediterranean.',
    url: 'https://services.arcgis.com/OLiydejKCZTGhvWg/arcgis/rest/services/Roter_Weg/FeatureServer',
    offset: 0.0005,
  },
  {
    name: 'Alta Via 1',
    short_name: 'Alta Via 1',
    kind: 'scenic',
    region: 'Italian Dolomites',
    length_mi: 75,
    length_km: 120,
    summary: 'Iconic north-south limestone traverse from Lago di Braies past Cortina, Civetta, and Pelmo to Belluno.',
    wmtId: 177743,
    offset: 0.0003,
  },
  {
    name: 'European Path E5',
    short_name: 'E5',
    kind: 'scenic',
    region: 'France · Switzerland · Germany · Austria · Italy',
    length_mi: 1990,
    length_km: 3200,
    summary: 'Trans-European footpath spanning from Brittany across Lake Constance, Oberstdorf, and the Ötztal Alps to Verona.',
    wmtId: 300393,
    offset: 0.0006,
  },
  {
    name: 'Rennsteig',
    short_name: 'Rennsteig',
    kind: 'scenic',
    region: 'Thuringia, Germany',
    length_mi: 105,
    length_km: 170,
    summary: 'Germany’s oldest and most popular ridge trail (1330), following the forested crest of the Thuringian Forest and Slate Mountains.',
    wmtId: 398874,
    offset: 0.0003,
  },
  {
    name: 'GR10',
    short_name: 'GR10',
    kind: 'scenic',
    region: 'French Pyrenees',
    length_mi: 540,
    length_km: 866,
    summary: 'Coast-to-coast Pyrenees mountain traverse linking Hendaye on the Bay of Biscay to Banyuls-sur-Mer on the Mediterranean.',
    wmtId: 7411272,
    offset: 0.0005,
  },
  {
    name: 'GR20',
    short_name: 'GR20',
    kind: 'scenic',
    region: 'Corsica, France',
    length_mi: 112,
    length_km: 180,
    summary: 'Europe’s steepest granite ridge traverse, running diagonally across Corsica’s jagged spine from Calenzana to Conca.',
    url: 'https://services.arcgis.com/for2CDQLY9vTWeDK/arcgis/rest/services/GR20/FeatureServer',
    offset: 0.0003,
  },
  {
    name: 'Camino Francés',
    short_name: 'Camino Francés',
    kind: 'scenic',
    region: 'Northern Spain',
    length_mi: 485,
    length_km: 780,
    summary: 'Historic UNESCO pilgrimage crossing the Pyrenees at Roncesvalles and northern Spain to the Cathedral of Santiago de Compostela.',
    wmtId: 2163573,
    offset: 0.0006,
  },

  // =========================================================================
  // JAPAN
  // =========================================================================
  {
    name: 'Michinoku Coastal Trail',
    short_name: 'Michinoku Trail',
    kind: 'scenic',
    region: 'Tohoku, Japan',
    length_mi: 635,
    length_km: 1025,
    summary: 'Japan’s flagship national long-distance trail along the Pacific coast of Tohoku from Hachinohe to Soma.',
    kmlUrl: 'https://www.google.com/maps/d/kml?mid=1gUdWx_hNctNunDhX2Ft1zS7Mxgs1tdVf&forcekml=1',
    kmlFolderMatch: 'mctmap',
    offset: 0.0005,
  },
  {
    name: 'Kumano Kodo (Nakahechi)',
    short_name: 'Kumano Kodo',
    kind: 'scenic',
    region: 'Kii Peninsula, Japan',
    length_mi: 43,
    length_km: 70,
    summary: 'Millennium-old UNESCO mountain pilgrimage linking Tanabe to the Grand Shrines of Kumano Hongu and Nachi Taisha.',
    wmtId: 17094646,
    offset: 0.0003,
  },

  // =========================================================================
  // NEW ZEALAND, HIMALAYA, TASMANIA & PATAGONIA
  // =========================================================================
  {
    name: 'Te Araroa',
    short_name: 'Te Araroa',
    kind: 'scenic',
    region: 'New Zealand (North & South Islands)',
    length_mi: 1864,
    length_km: 3000,
    summary: 'New Zealand’s continuous national trail stretching from Cape Reinga down the Southern Alps to Bluff.',
    url: 'https://services7.arcgis.com/mOWOr0bFV6IaaFfb/arcgis/rest/services/Te_Araroa_Trail_and_Campsites_WFL1/FeatureServer',
    offset: 0.0005,
  },
  {
    name: 'Milford Track',
    short_name: 'Milford Track',
    kind: 'scenic',
    region: 'Fiordland, New Zealand',
    length_mi: 33,
    length_km: 54,
    summary: 'New Zealand’s most famous Great Walk, traversing Mackinnon Pass and glacially carved Fiordland valleys from Lake Te Anau to Milford Sound.',
    wmtId: 1385121,
    offset: 0.00025,
  },
  {
    name: 'Annapurna Circuit',
    short_name: 'Annapurna Circuit',
    kind: 'scenic',
    region: 'Nepal Himalaya',
    length_mi: 120,
    length_km: 193,
    summary: 'Classic Himalayan trek circling the Annapurna massif over the 5,416 m Thorong La pass between the Marsyangdi and Kali Gandaki valleys.',
    wmtId: 1187310,
    offset: 0.0004,
  },
  {
    name: 'Overland Track',
    short_name: 'Overland Track',
    kind: 'scenic',
    region: 'Tasmania, Australia',
    length_mi: 40,
    length_km: 65,
    summary: 'Australia’s premier alpine wilderness trek through Cradle Mountain–Lake St Clair National Park past Mount Ossa.',
    wmtId: 1673569,
    offset: 0.00025,
  },
  {
    name: 'Torres del Paine O Circuit',
    short_name: 'Paine Circuit',
    kind: 'scenic',
    region: 'Chilean Patagonia',
    length_mi: 75,
    length_km: 120,
    summary: 'Full circumnavigation of the Paine granite massif over John Gardner Pass above the Grey Glacier and French Valley.',
    wmtId: 7705906,
    offset: 0.0003,
  },
];

const MERCATOR_MAX = 20037508.342789244;

function mercToWgs84(mx, my) {
  const lng = (mx * 180) / MERCATOR_MAX;
  const lat = (2 * Math.atan(Math.exp((my * Math.PI) / MERCATOR_MAX)) - Math.PI / 2) * (180 / Math.PI);
  return [lng, lat];
}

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

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function findLineLayerId(serviceUrl) {
  const res = await fetch(`${serviceUrl}?f=json`);
  const meta = await res.json();
  const layers = meta.layers || [];
  for (const l of layers) {
    if (/polyline|line/i.test(l.geometryType || '')) return l.id;
  }
  return layers[0]?.id ?? 0;
}

function extractOsmLinesFromElements(relId, elements, lines, tol, visitedRels, visitedWays, depth, pendingRels) {
  const nodesById = new Map();
  const waysById = new Map();
  let rootRel = null;
  for (const el of elements || []) {
    if (el.type === 'node') nodesById.set(el.id, [el.lon, el.lat]);
    else if (el.type === 'way') waysById.set(el.id, el);
    else if (el.type === 'relation' && el.id === relId) rootRel = el;
  }
  if (!rootRel || !Array.isArray(rootRel.members)) return;

  for (const m of rootRel.members) {
    const role = String(m.role || '').trim();
    if (/^(alternative|alternate|excursion|approach|side|detour|variant|spur)/i.test(role)) continue;

    if (m.type === 'way' && !visitedWays.has(m.ref)) {
      const w = waysById.get(m.ref);
      if (w && Array.isArray(w.nodes)) {
        visitedWays.add(m.ref);
        const pts = [];
        for (const nid of w.nodes) {
          const coord = nodesById.get(nid);
          if (coord) pts.push(coord);
        }
        const clean = roundLine(pts, tol);
        if (clean) lines.push(clean);
      }
    } else if (m.type === 'relation' && depth < 3 && !visitedRels.has(m.ref)) {
      visitedRels.add(m.ref);
      pendingRels.push(m.ref);
    }
  }
}

async function fetchOsmRelationJson(relId) {
  const url = `https://api.openstreetmap.org/api/0.6/relation/${relId}/full.json`;
  let lastErr = null;
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const raw = execFileSync(
        'curl',
        ['-4', '-sS', '--compressed', '--max-time', '45', '-H', 'User-Agent: SnowGlobe/1.0', url],
        { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 }
      );
      return JSON.parse(raw);
    } catch (err) {
      lastErr = err;
      await sleep(1000);
    }
  }
  throw lastErr || new Error(`Failed OSM 0.6 relation ${relId}`);
}

async function fetchWaymarkedTrailsLines(route) {
  const lines = [];
  const visitedRels = new Set([route.wmtId]);
  const visitedWays = new Set();
  const queue = [{ id: route.wmtId, depth: 0 }];

  while (queue.length > 0) {
    const { id, depth } = queue.shift();
    const data = await fetchOsmRelationJson(id);
    const nextIds = [];
    extractOsmLinesFromElements(id, data.elements, lines, route.offset * 0.7, visitedRels, visitedWays, depth, nextIds);
    for (const nid of nextIds) {
      queue.push({ id: nid, depth: depth + 1 });
    }
    if (queue.length > 0) await sleep(120);
  }
  return lines;
}

function fetchKmlLines(route) {
  const kml = execFileSync(
    'curl',
    ['-4', '-sS', '-L', '--compressed', '--max-time', '30', '-H', 'User-Agent: SnowGlobe/1.0', route.kmlUrl],
    { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 }
  );

  let scope = kml;
  if (route.kmlFolderMatch) {
    const folders = [...kml.matchAll(/<Folder>([\s\S]*?)<\/Folder>/gi)];
    const matched = folders.find((m) => {
      const nameMatch = m[1].match(/<name>([^<]+)<\/name>/i);
      return nameMatch && nameMatch[1].toLowerCase().includes(route.kmlFolderMatch.toLowerCase());
    });
    if (matched) scope = matched[1];
  }

  const lines = [];
  const lineBlocks = [...scope.matchAll(/<LineString>[\s\S]*?<coordinates>([\s\S]*?)<\/coordinates>[\s\S]*?<\/LineString>/gi)];
  for (const m of lineBlocks) {
    const pts = [];
    for (const tok of m[1].trim().split(/\s+/)) {
      const parts = tok.split(',');
      const lng = parseFloat(parts[0]);
      const lat = parseFloat(parts[1]);
      if (Number.isFinite(lng) && Number.isFinite(lat)) {
        pts.push([lng, lat]);
      }
    }
    const clean = roundLine(pts, route.offset * 0.7);
    if (clean) lines.push(clean);
  }
  return lines;
}

async function fetchRouteLines(route) {
  if (route.kmlUrl) {
    return fetchKmlLines(route);
  }
  if (route.wmtId) {
    return fetchWaymarkedTrailsLines(route);
  }
  const layerId = await findLineLayerId(route.url);
  const lines = [];
  let offset = 0;
  const pageSize = 1000;

  while (true) {
    const params = new URLSearchParams({
      where: route.where || '1=1',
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
  const onlyArg = process.argv.find((a) => a.startsWith('--only='));
  const onlyFilter = onlyArg ? onlyArg.slice('--only='.length).toLowerCase() : null;
  const outPath = path.resolve('public/data/long_distance_trails.geojson');

  let existingByName = new Map();
  if (onlyFilter && fs.existsSync(outPath)) {
    const existing = JSON.parse(fs.readFileSync(outPath, 'utf8'));
    for (const f of existing.features || []) {
      existingByName.set(f.properties?.name, f);
    }
  }

  const features = [];
  const warnings = [];
  for (const route of ROUTES) {
    const shouldFetch = !onlyFilter || route.name.toLowerCase().includes(onlyFilter);
    if (!shouldFetch) {
      // Preserve existing geometry while syncing updated metadata (e.g. E5 rename)
      const prev =
        existingByName.get(route.name) ||
        (route.short_name === 'E5' ? existingByName.get('E5 Alpine Crossing') : null);
      if (prev) {
        features.push({
          ...prev,
          properties: {
            name: route.name,
            short_name: route.short_name,
            kind: route.kind,
            region: route.region,
            length_mi: route.length_mi,
            length_km: route.length_km,
            summary: route.summary,
          },
        });
      }
      continue;
    }

    try {
      process.stdout.write(`Fetching ${route.name}... `);
      const lines = await fetchRouteLines(route);
      const pts = lines.reduce((sum, l) => sum + l.length, 0);
      console.log(`OK (${lines.length} segments, ${pts} pts)`);
      if (pts < 40) {
        warnings.push(`${route.name}: only ${pts} pts (${lines.length} segments)`);
      }
      if (lines.length > 0) {
        features.push({
          type: 'Feature',
          properties: {
            name: route.name,
            short_name: route.short_name,
            kind: route.kind,
            region: route.region,
            length_mi: route.length_mi,
            length_km: route.length_km,
            summary: route.summary,
          },
          geometry: {
            type: 'MultiLineString',
            coordinates: lines,
          },
        });
      }
    } catch (err) {
      console.log(`FAILED: ${err.message}`);
      warnings.push(`${route.name}: FAILED (${err.message})`);
    }
    if (route.wmtId) {
      await sleep(400);
    }
  }

  const fc = { type: 'FeatureCollection', features };
  const json = JSON.stringify(fc);
  fs.writeFileSync(outPath, json);
  console.log(`\nWrote ${features.length}/${ROUTES.length} routes to ${outPath} (${(json.length / 1024).toFixed(1)} KB)`);
  if (warnings.length > 0) {
    console.log('\nWARNINGS (need attention):');
    for (const w of warnings) console.log(' - ' + w);
  }
}

main();
