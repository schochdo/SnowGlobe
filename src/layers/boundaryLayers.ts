import type { Map as MapLibreMap } from 'maplibre-gl';
import type { BasemapMode } from '../types';
import { SOURCE_IDS, LAYER_IDS } from './types';
import { ISO3_COUNTRY_MATCH_ARGS } from '../data/iso3CountryNames';
import { MAJOR_PASS_NAMES_LOWER } from '../data/majorPassNames';
import { getStaticDataUrl } from '../utils/url';
import { addLazyGeoJsonSource } from './lazySources';

const OPENFREEMAP_SOURCE = 'openfreemap';
const BOUNDARY_SOURCE_LAYER = 'boundary';
const PLACE_SOURCE_LAYER = 'place';
const WATER_NAME_SOURCE_LAYER = 'water_name';
const TRANSPORTATION_SOURCE_LAYER = 'transportation';
const TRANSPORTATION_NAME_SOURCE_LAYER = 'transportation_name';
const MOUNTAIN_PEAK_SOURCE_LAYER = 'mountain_peak';

/**
 * Registers authentic 2x DPI cartographic highway shield sprites on the map:
 * - `highway-shield-interstate`: Classic US Interstate red-crown / blue-body shield
 * - `highway-shield-us`: Classic US Route notched white crest
 * - `highway-shield-oval`: Clean white oval/pill for US State & primary routes
 * - `highway-shield-motorway`: Clean European/international motorway plate
 */
function ensureHighwayShieldImages(map: MapLibreMap): void {
  if (typeof document === 'undefined') return;

  // 1. Classic US Interstate Shield (red crown + blue shield body + white border)
  if (!map.hasImage('highway-shield-interstate')) {
    const w = 48;
    const h = 48;
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      const traceShield = () => {
        ctx.beginPath();
        // Top slightly arched crown
        ctx.moveTo(6, 5);
        ctx.quadraticCurveTo(w / 2, 10, w - 6, 5);
        // Right side curving down to bottom point
        ctx.bezierCurveTo(w - 2, 18, w - 4, 36, w / 2, h - 3);
        // Left side curving up from bottom point
        ctx.bezierCurveTo(4, 36, 2, 18, 6, 5);
        ctx.closePath();
      };

      // Clip to shield shape to paint red crown + blue body
      ctx.save();
      traceShield();
      ctx.clip();

      // Blue lower body
      ctx.fillStyle = '#003F87';
      ctx.fillRect(0, 0, w, h);

      // Red upper crown
      ctx.fillStyle = '#C8102E';
      ctx.fillRect(0, 0, w, 15);

      // White horizontal divider between red crown and blue body
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 14, w, 2);
      ctx.restore();

      // Outer white border + subtle dark hairline for light-basemap contrast
      traceShield();
      ctx.lineWidth = 3.2;
      ctx.strokeStyle = '#FFFFFF';
      ctx.stroke();

      traceShield();
      ctx.lineWidth = 1.0;
      ctx.strokeStyle = 'rgba(15, 23, 42, 0.45)';
      ctx.stroke();

      map.addImage('highway-shield-interstate', ctx.getImageData(0, 0, w, h), {
        pixelRatio: 2,
        stretchX: [[20, 28]],
        stretchY: [[20, 32]],
        content: [9, 17, 39, 39],
      });
    }
  }

  // 2. Classic US Route Shield (notched white crest with dark border)
  if (!map.hasImage('highway-shield-us')) {
    const w = 48;
    const h = 44;
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.beginPath();
      // Top-left crest notch
      ctx.moveTo(10, 4);
      ctx.quadraticCurveTo(17, 7, w / 2, 4);
      ctx.quadraticCurveTo(w - 17, 7, w - 10, 4);
      // Right upper notch
      ctx.lineTo(w - 4, 10);
      ctx.quadraticCurveTo(w - 8, 15, w - 5, 22);
      // Right lower curve to bottom point
      ctx.quadraticCurveTo(w - 4, 34, w / 2, h - 4);
      // Left lower curve
      ctx.quadraticCurveTo(4, 34, 5, 22);
      // Left upper notch
      ctx.quadraticCurveTo(8, 15, 4, 10);
      ctx.closePath();

      ctx.fillStyle = '#FFFFFF';
      ctx.fill();
      ctx.lineWidth = 2.4;
      ctx.strokeStyle = '#1C1B18';
      ctx.stroke();

      map.addImage('highway-shield-us', ctx.getImageData(0, 0, w, h), {
        pixelRatio: 2,
        stretchX: [[20, 28]],
        stretchY: [[16, 28]],
        content: [9, 10, 39, 34],
      });
    }
  }

  // 3. Clean White Oval/Pill (US State Routes & Primary Highways)
  if (!map.hasImage('highway-shield-oval')) {
    const w = 48;
    const h = 34;
    const r = 14;
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      const x = 3;
      const y = 3;
      const rw = w - 6;
      const rh = h - 6;
      ctx.beginPath();
      ctx.moveTo(x + r, y);
      ctx.lineTo(x + rw - r, y);
      ctx.quadraticCurveTo(x + rw, y, x + rw, y + rh / 2);
      ctx.quadraticCurveTo(x + rw, y + rh, x + rw - r, y + rh);
      ctx.lineTo(x + r, y + rh);
      ctx.quadraticCurveTo(x, y + rh, x, y + rh / 2);
      ctx.quadraticCurveTo(x, y, x + r, y);
      ctx.closePath();

      ctx.fillStyle = '#FFFFFF';
      ctx.fill();
      ctx.lineWidth = 2.2;
      ctx.strokeStyle = '#1C1B18';
      ctx.stroke();

      map.addImage('highway-shield-oval', ctx.getImageData(0, 0, w, h), {
        pixelRatio: 2,
        stretchX: [[18, 30]],
        stretchY: [[12, 22]],
        content: [10, 7, 38, 27],
      });
    }
  }

  // 4. International / European Motorway Plate
  if (!map.hasImage('highway-shield-motorway')) {
    const w = 48;
    const h = 32;
    const r = 6;
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      const x = 2;
      const y = 2;
      const rw = w - 4;
      const rh = h - 4;
      ctx.beginPath();
      ctx.moveTo(x + r, y);
      ctx.lineTo(x + rw - r, y);
      ctx.quadraticCurveTo(x + rw, y, x + rw, y + r);
      ctx.lineTo(x + rw, y + rh - r);
      ctx.quadraticCurveTo(x + rw, y + rh, x + rw - r, y + rh);
      ctx.lineTo(x + r, y + rh);
      ctx.quadraticCurveTo(x, y + rh, x, y + rh - r);
      ctx.lineTo(x, y + r);
      ctx.quadraticCurveTo(x, y, x + r, y);
      ctx.closePath();

      ctx.fillStyle = '#00529B';
      ctx.fill();
      ctx.lineWidth = 2.2;
      ctx.strokeStyle = '#FFFFFF';
      ctx.stroke();

      map.addImage('highway-shield-motorway', ctx.getImageData(0, 0, w, h), {
        pixelRatio: 2,
        stretchX: [[14, 34]],
        stretchY: [[10, 22]],
        content: [9, 6, 39, 26],
      });
    }
  }
}

/**
 * Registers 2x DPI stretchable NPS-style evergreen plaque badges for National Parks:
 * - `park-badge-dark`: deep evergreen plaque with mint border for satellite/cloudless
 * - `park-badge-light`: soft botanical sage plaque with deep forest border for topo/OSM
 */
function ensureNationalParkBadgeImages(map: MapLibreMap): void {
  if (typeof document === 'undefined') return;

  const variants: Array<{ id: string; fill: string; stroke: string }> = [
    { id: 'park-badge-dark', fill: 'rgba(20, 56, 38, 0.92)', stroke: '#6EE7B7' },
    { id: 'park-badge-light', fill: 'rgba(236, 253, 245, 0.94)', stroke: '#166534' },
  ];

  for (const v of variants) {
    if (map.hasImage(v.id)) continue;
    const w = 48;
    const h = 32;
    const r = 8;
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    if (!ctx) continue;

    const x = 2;
    const y = 2;
    const rw = w - 4;
    const rh = h - 4;
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + rw - r, y);
    ctx.quadraticCurveTo(x + rw, y, x + rw, y + r);
    ctx.lineTo(x + rw, y + rh - r);
    ctx.quadraticCurveTo(x + rw, y + rh, x + rw - r, y + rh);
    ctx.lineTo(x + r, y + rh);
    ctx.quadraticCurveTo(x, y + rh, x, y + rh - r);
    ctx.lineTo(x, y + r);
    ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.closePath();

    ctx.fillStyle = v.fill;
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = v.stroke;
    ctx.stroke();

    map.addImage(v.id, ctx.getImageData(0, 0, w, h), {
      pixelRatio: 2,
      stretchX: [[12, 36]],
      stretchY: [[10, 22]],
      content: [8, 6, 40, 26],
    });
  }
}

export function buildNationalParkIconExpr(isDark: boolean): any {
  const img = isDark ? 'park-badge-dark' : 'park-badge-light';
  return [
    'step', ['zoom'],
    ['case', ['==', ['get', 'tier'], 1], img, ''],
    6.6,
    img,
  ];
}

/**
 * Registers high-resolution OpenStreetMap country/state boundaries (via OpenFreeMap
 * vector tiles), optional highways, passes & gaps, curated long-distance trails,
 * flagship national park labels, and hierarchical place reference labels.
 */
export function registerBoundaryLayers(
  map: MapLibreMap,
  showCountryOutlines: boolean,
  basemapMode: BasemapMode,
  showHighways: boolean = false,
  showLongTrails: boolean = false,
  unitsMetric: boolean = false,
  showPasses: boolean = false,
  showNationalParks: boolean = false
): void {
  ensureNationalParkBadgeImages(map);
  const isDark = basemapMode === 'satellite' || basemapMode === 'cloudless';
  const visibility = showCountryOutlines ? 'visible' : 'none';
  const placeVisibility = showCountryOutlines && isDark ? 'visible' : 'none';
  const stateVisibility = showCountryOutlines && basemapMode !== 'topo' ? 'visible' : 'none';
  const lakeVisibility = showCountryOutlines && basemapMode !== 'osm' && basemapMode !== 'topo' ? 'visible' : 'none';
  const parksVisibility = showNationalParks ? 'visible' : 'none';
  const highwaysVisibility = showHighways ? 'visible' : 'none';
  const passesVisibility = showPasses ? 'visible' : 'none';
  const longTrailsVisibility = showLongTrails ? 'visible' : 'none';

  // Country International Borders — Subtle contrast casing (keeps ridgeline & river borders crisp on snowfields and valleys)
  map.addLayer({
    id: LAYER_IDS.WORLD_COUNTRY_BORDERS_CASING,
    type: 'line',
    source: OPENFREEMAP_SOURCE,
    'source-layer': BOUNDARY_SOURCE_LAYER,
    filter: [
      'all',
      ['==', ['get', 'admin_level'], 2],
      ['!=', ['get', 'maritime'], 1],
      ['!=', ['get', 'disputed'], 1],
    ],
    layout: {
      visibility,
      'line-cap': 'round',
      'line-join': 'round',
    },
    paint: {
      'line-color': isDark ? 'rgba(15, 23, 42, 0.55)' : 'rgba(250, 248, 243, 0.65)',
      'line-opacity': [
        'interpolate', ['linear'], ['zoom'],
        1, 0.35,
        6, 0.55,
        10, 0.75,
      ],
      'line-width': [
        'interpolate', ['linear'], ['zoom'],
        1, 2.2,
        5, 3.0,
        8, 3.8,
        12, 4.6,
      ],
      'line-blur': 0.6,
    },
  });

  // Country International Borders (Full-resolution OSM vector geometry up to z14+)
  map.addLayer({
    id: LAYER_IDS.WORLD_COUNTRY_BORDERS,
    type: 'line',
    source: OPENFREEMAP_SOURCE,
    'source-layer': BOUNDARY_SOURCE_LAYER,
    filter: [
      'all',
      ['==', ['get', 'admin_level'], 2],
      ['!=', ['get', 'maritime'], 1],
      ['!=', ['get', 'disputed'], 1],
    ],
    layout: {
      visibility,
      'line-cap': 'round',
      'line-join': 'round',
    },
    paint: {
      'line-color': isDark ? '#FAF8F3' : '#334155',
      'line-opacity': isDark
        ? ['interpolate', ['linear'], ['zoom'], 1, 0.45, 6, 0.72, 10, 0.88]
        : ['interpolate', ['linear'], ['zoom'], 1, 0.40, 6, 0.60, 10, 0.78],
      'line-width': [
        'interpolate', ['linear'], ['zoom'],
        1, 1.0,
        5, 1.5,
        8, 2.0,
        12, 2.5,
      ],
    },
  });

  // Disputed International Borders (Dashed cartographic convention, e.g. Mont Blanc summit, Kashmir)
  map.addLayer({
    id: LAYER_IDS.WORLD_COUNTRY_BORDERS_DISPUTED,
    type: 'line',
    source: OPENFREEMAP_SOURCE,
    'source-layer': BOUNDARY_SOURCE_LAYER,
    filter: [
      'all',
      ['==', ['get', 'admin_level'], 2],
      ['!=', ['get', 'maritime'], 1],
      ['==', ['get', 'disputed'], 1],
    ],
    layout: {
      visibility,
      'line-cap': 'round',
      'line-join': 'round',
    },
    paint: {
      'line-color': isDark ? '#FAF8F3' : '#334155',
      'line-opacity': isDark ? 0.62 : 0.52,
      'line-width': [
        'interpolate', ['linear'], ['zoom'],
        1, 0.9,
        5, 1.3,
        8, 1.8,
        12, 2.2,
      ],
      'line-dasharray': [4, 3],
    },
  });

  // State / Province Administrative Borders (Full-resolution OSM admin_level=4)
  map.addLayer({
    id: LAYER_IDS.WORLD_STATE_BORDERS,
    type: 'line',
    source: OPENFREEMAP_SOURCE,
    'source-layer': BOUNDARY_SOURCE_LAYER,
    filter: [
      'all',
      ['==', ['get', 'admin_level'], 4],
      ['!=', ['get', 'maritime'], 1],
    ],
    minzoom: 3.5,
    layout: {
      visibility,
      'line-cap': 'round',
      'line-join': 'round',
    },
    paint: {
      'line-color': isDark ? '#FAF8F3' : '#475569',
      'line-opacity': isDark ? 0.35 : 0.28,
      'line-width': [
        'interpolate', ['linear'], ['zoom'],
        3.5, 0.7,
        7, 1.1,
        11, 1.4,
      ],
      'line-dasharray': [2, 2],
    },
  });

  // Transparent horizontal spacer image keeps fragmented OSM border segments from packing
  // repeating country labels back-to-back without making the label too wide for curved borders.
  if (!map.hasImage('border-h-spacer')) {
    map.addImage('border-h-spacer', { width: 24, height: 1, data: new Uint8Array(24 * 4) }, { pixelRatio: 1 });
  }

  // Flip-invariant Left/Right Country Border Labels:
  // Bound directly to OpenFreeMap's high-resolution `boundary` polylines (`adm0_l` / `adm0_r`)
  // so sovereign names straddle the exact drawn border line at every zoom level and stay locked
  // to their true geometric side across curved borders and 360° camera rotations.
  const borderSides: Array<{
    id: string;
    admKey: 'adm0_l' | 'adm0_r';
    offsetY: number;
  }> = [
    { id: LAYER_IDS.WORLD_COUNTRY_BORDER_LABELS_LEFT, admKey: 'adm0_l', offsetY: -0.95 },
    { id: LAYER_IDS.WORLD_COUNTRY_BORDER_LABELS_RIGHT, admKey: 'adm0_r', offsetY: 0.95 },
  ];

  for (const side of borderSides) {
    map.addLayer({
      id: side.id,
      type: 'symbol',
      source: OPENFREEMAP_SOURCE,
      'source-layer': BOUNDARY_SOURCE_LAYER,
      filter: [
        'all',
        ['==', ['get', 'admin_level'], 2],
        ['!=', ['get', 'maritime'], 1],
        ['!=', ['get', 'disputed'], 1],
        ['has', side.admKey],
      ],
      minzoom: 6.5,
      maxzoom: 14.5,
      layout: {
        visibility,
        'symbol-placement': 'line',
        'symbol-spacing': [
          'interpolate', ['linear'], ['zoom'],
          6.5, 520,
          9.5, 420,
          12, 360,
          14, 320,
        ],
        'symbol-sort-key': 0.5,
        'symbol-avoid-edges': false,
        'text-field': [
          'format',
          ['image', 'border-h-spacer'],
          ['upcase', ['match', ['get', side.admKey], ...ISO3_COUNTRY_MATCH_ARGS, ['get', side.admKey]]],
          ['image', 'border-h-spacer'],
        ] as any,
        'text-font': ['Open Sans Bold'],
        'text-size': [
          'interpolate', ['linear'], ['zoom'],
          6.5, 9,
          9.5, 10,
          13, 10.5,
        ],
        'text-letter-spacing': 0.24,
        'text-offset': [0, side.offsetY],
        'text-max-angle': 65,
        'text-rotation-alignment': 'map',
        'text-pitch-alignment': 'map',
        'text-keep-upright': true,
        'text-padding': 2,
        'text-allow-overlap': false,
      },
      paint: {
        'text-color': isDark ? '#FAF8F3' : '#1E293B',
        'text-halo-color': isDark ? 'rgba(28, 27, 24, 0.80)' : 'rgba(250, 248, 243, 0.88)',
        'text-halo-width': 1.3,
        'text-halo-blur': 0.5,
        'text-opacity': [
          'interpolate', ['linear'], ['zoom'],
          6.5, 0.0,
          6.8, 0.95,
          14.2, 0.95,
          14.5, 0.0,
        ],
      },
    });
  }

  // Targeted DE / AT Border Label Fallback:
  // OpenFreeMap's Planetiler build omits `adm0_l`/`adm0_r` on German and Austrian borders
  // (e.g. DE-AT, DE-FR, AT-IT, AT-LI). Render ONLY the missing `Austria`/`Germany` side
  // from our lightweight GeoJSON slice so neighboring countries are never double-labeled.
  map.addSource(SOURCE_IDS.DE_AT_BORDERS, {
    type: 'geojson',
    data: getStaticDataUrl('data/de_at_border_labels.geojson?v=20261208'),
  });

  const fallbackSides: Array<{
    id: string;
    nameKey: 'name_left' | 'name_right';
    offsetY: number;
  }> = [
    { id: LAYER_IDS.WORLD_COUNTRY_BORDER_LABELS_FALLBACK_LEFT, nameKey: 'name_left', offsetY: -0.95 },
    { id: LAYER_IDS.WORLD_COUNTRY_BORDER_LABELS_FALLBACK_RIGHT, nameKey: 'name_right', offsetY: 0.95 },
  ];

  for (const side of fallbackSides) {
    map.addLayer({
      id: side.id,
      type: 'symbol',
      source: SOURCE_IDS.DE_AT_BORDERS,
      filter: [
        'all',
        ['==', ['get', 'kind'], 'country_border'],
        ['in', ['get', side.nameKey], ['literal', ['Austria', 'Germany']]],
      ],
      minzoom: 6.5,
      maxzoom: 12.2,
      layout: {
        visibility,
        'symbol-placement': 'line',
        'symbol-spacing': [
          'interpolate', ['linear'], ['zoom'],
          6.5, 520,
          9.5, 420,
          12, 360,
        ],
        'symbol-sort-key': 0.7,
        'symbol-avoid-edges': false,
        'text-field': [
          'format',
          ['image', 'border-h-spacer'],
          ['upcase', ['get', side.nameKey]],
          ['image', 'border-h-spacer'],
        ] as any,
        'text-font': ['Open Sans Bold'],
        'text-size': [
          'interpolate', ['linear'], ['zoom'],
          6.5, 9,
          9.5, 10,
          12.0, 10.5,
        ],
        'text-letter-spacing': 0.24,
        'text-offset': [0, side.offsetY],
        'text-max-angle': 65,
        'text-rotation-alignment': 'map',
        'text-pitch-alignment': 'map',
        'text-keep-upright': true,
        'text-padding': 2,
        'text-allow-overlap': false,
      },
      paint: {
        'text-color': isDark ? '#FAF8F3' : '#1E293B',
        'text-halo-color': isDark ? 'rgba(28, 27, 24, 0.80)' : 'rgba(250, 248, 243, 0.88)',
        'text-halo-width': 1.3,
        'text-halo-blur': 0.5,
        'text-opacity': [
          'interpolate', ['linear'], ['zoom'],
          6.5, 0.0,
          6.8, 0.95,
          11.9, 0.95,
          12.2, 0.0,
        ],
      },
    });
  }

  // Major Bodies of Water (Oceans, Major Seas/Gulfs & Regional Lakes — editorial italic cartography)
  map.addSource(SOURCE_IDS.MAJOR_WATER_BODIES, {
    type: 'geojson',
    data: getStaticDataUrl('data/major_water_bodies.geojson?v=20261208'),
  });

  map.addLayer({
    id: LAYER_IDS.WATER_OCEAN_LABELS,
    type: 'symbol',
    source: SOURCE_IDS.MAJOR_WATER_BODIES,
    filter: ['==', ['get', 'kind'], 'ocean'],
    minzoom: 0.5,
    maxzoom: 6.5,
    layout: {
      visibility,
      'text-field': ['upcase', ['get', 'name']],
      'text-font': ['Open Sans Semibold Italic'],
      'text-size': [
        'interpolate', ['linear'], ['zoom'],
        1.0, 9.5,
        3.0, 12.0,
        5.5, 13.5,
      ],
      'text-letter-spacing': 0.28,
      'text-max-width': 10,
      'text-padding': 16,
      'text-rotation-alignment': 'map',
      'text-pitch-alignment': 'map',
      'text-keep-upright': true,
      'text-allow-overlap': false,
    },
    paint: {
      'text-color': isDark ? '#93C5FD' : '#2B5E82',
      'text-halo-color': isDark ? 'rgba(10, 22, 38, 0.72)' : 'rgba(240, 247, 252, 0.85)',
      'text-halo-width': 1.4,
      'text-halo-blur': 0.6,
      'text-opacity': [
        'interpolate', ['linear'], ['zoom'],
        0.8, 0.72,
        2.5, 0.80,
        6.1, 0.80,
        6.5, 0.0,
      ],
    },
  });

  map.addLayer({
    id: LAYER_IDS.WATER_SEA_LABELS,
    type: 'symbol',
    source: SOURCE_IDS.MAJOR_WATER_BODIES,
    filter: ['==', ['get', 'kind'], 'sea'],
    minzoom: 2.2,
    maxzoom: 9.0,
    layout: {
      visibility,
      'symbol-sort-key': ['coalesce', ['get', 'tier'], 2],
      'text-field': [
        'step', ['zoom'],
        ['case', ['==', ['coalesce', ['get', 'tier'], 2], 1], ['get', 'name'], ''],
        4.2,
        ['get', 'name'],
      ],
      'text-font': ['Open Sans Italic'],
      'text-size': [
        'interpolate', ['linear'], ['zoom'],
        2.5, 9.0,
        5.0, 10.5,
        8.0, 11.5,
      ],
      'text-letter-spacing': 0.14,
      'text-max-width': 9,
      'text-padding': 10,
      'text-rotation-alignment': 'map',
      'text-pitch-alignment': 'map',
      'text-keep-upright': true,
      'text-allow-overlap': false,
    },
    paint: {
      'text-color': isDark ? '#BAE6FD' : '#2E668C',
      'text-halo-color': isDark ? 'rgba(10, 22, 38, 0.75)' : 'rgba(240, 247, 252, 0.88)',
      'text-halo-width': 1.4,
      'text-halo-blur': 0.5,
      'text-opacity': [
        'interpolate', ['linear'], ['zoom'],
        2.2, 0.0,
        2.6, 0.80,
        8.6, 0.80,
        9.0, 0.0,
      ],
    },
  });

  map.addLayer({
    id: LAYER_IDS.WATER_LAKE_LABELS,
    type: 'symbol',
    source: OPENFREEMAP_SOURCE,
    'source-layer': WATER_NAME_SOURCE_LAYER,
    filter: [
      'all',
      ['==', ['get', 'class'], 'lake'],
      ['==', ['geometry-type'], 'LineString'],
      ['!=', ['get', 'intermittent'], 1],
      ['any', ['has', 'name:en'], ['has', 'name']],
    ],
    minzoom: 9.5,
    maxzoom: 14.5,
    layout: {
      visibility: lakeVisibility,
      'symbol-placement': 'line-center',
      'text-field': ['coalesce', ['get', 'name:en'], ['get', 'name_en'], ['get', 'name'], ''],
      'text-font': ['Open Sans Italic'],
      'text-size': [
        'interpolate', ['linear'], ['zoom'],
        9.5, 9.5,
        12.0, 11.5,
      ],
      'text-letter-spacing': 0.06,
      'text-max-angle': 40,
      'text-rotation-alignment': 'map',
      'text-pitch-alignment': 'map',
      'text-keep-upright': true,
      'text-allow-overlap': false,
      'text-padding': 6,
    },
    paint: {
      'text-color': isDark ? '#BAE6FD' : '#2B5E82',
      'text-halo-color': isDark ? 'rgba(10, 22, 38, 0.82)' : 'rgba(240, 247, 252, 0.90)',
      'text-halo-width': 1.6,
      'text-halo-blur': 0.4,
      'text-opacity': [
        'interpolate', ['linear'], ['zoom'],
        9.5, 0.0,
        9.8, 0.90,
        14.1, 0.90,
        14.5, 0.0,
      ],
    },
  });

  // State / Province / Prefecture Reference Labels (OpenFreeMap `place` centroids):
  // OpenFreeMap's `admin_level=4` border lines do not carry left/right region names, so
  // centroid labels identify US states, Canadian provinces, European Länder/regions,
  // and Japanese prefectures cleanly inside their borders.
  map.addLayer({
    id: LAYER_IDS.GEO_REFERENCE_STATES,
    type: 'symbol',
    source: OPENFREEMAP_SOURCE,
    'source-layer': PLACE_SOURCE_LAYER,
    filter: ['in', ['get', 'class'], ['literal', ['state', 'province']]],
    minzoom: 4.5,
    maxzoom: 10.5,
    layout: {
      visibility: stateVisibility,
      'text-font': ['Open Sans Semibold'],
      'text-size': [
        'interpolate', ['linear'], ['zoom'],
        4.5, 8.5,
        7.0, 10.0,
        10.0, 11.0,
      ],
      'text-letter-spacing': 0.16,
      'text-max-width': 9,
      'text-rotation-alignment': 'viewport',
      'text-pitch-alignment': 'viewport',
      'text-keep-upright': true,
      'text-allow-overlap': false,
      'text-padding': 8,
    },
    paint: {
      'text-color': isDark ? '#E2E8F0' : '#475569',
      'text-halo-color': isDark ? 'rgba(15, 23, 42, 0.72)' : 'rgba(250, 248, 243, 0.85)',
      'text-halo-width': 1.4,
      'text-halo-blur': 0.5,
      'text-opacity': [
        'interpolate', ['linear'], ['zoom'],
        4.5, 0.0,
        4.8, 0.92,
        9.9, 0.92,
        10.2, 0.0,
      ],
    },
  });

  // Geographic Reference Places: 4-Tier Population & Alpine Horizon Hierarchy
  map.addSource(SOURCE_IDS.GEO_REFERENCE, {
    type: 'geojson',
    data: getStaticDataUrl('data/geo_reference.geojson?v=20261215_no_echo'),
  });

  // Tier 4: Alpine Valley Hubs & Mountain Towns (excludes towns already labeled by an adjacent same-name resort pin)
  map.addLayer({
    id: LAYER_IDS.GEO_REFERENCE_ALPINE_HUBS,
    type: 'symbol',
    source: SOURCE_IDS.GEO_REFERENCE,
    filter: ['all', ['==', ['get', 'tier'], 4], ['!=', ['coalesce', ['get', 'resort_echo'], false], true]],
    minzoom: 6.8,
    maxzoom: 13.5,
    layout: {
      visibility: placeVisibility,
      'symbol-sort-key': ['-', 20000000, ['coalesce', ['get', 'pop'], 0]],
      'text-field': ['get', 'name'],
      'text-font': ['Open Sans Regular'],
      'text-size': [
        'interpolate', ['linear'], ['zoom'],
        6.8, 9.5,
        9.5, 11.0,
        13.0, 13.0,
      ],
      'text-offset': [0, 0.3],
      'text-anchor': 'top',
      'text-rotation-alignment': 'viewport',
      'text-pitch-alignment': 'viewport',
      'text-keep-upright': true,
      'text-allow-overlap': false,
      'text-padding': 4,
    },
    paint: {
      'text-color': isDark ? '#F5F5F4' : '#292524',
      'text-halo-color': isDark ? '#1C1917' : '#FAF8F3',
      'text-halo-width': 1.5,
      'text-halo-blur': 0.8,
    },
  });

  // Tier 3: Regional Cities & Gateways
  map.addLayer({
    id: LAYER_IDS.GEO_REFERENCE_REGIONAL_CITIES,
    type: 'symbol',
    source: SOURCE_IDS.GEO_REFERENCE,
    filter: ['all', ['==', ['get', 'tier'], 3], ['!=', ['coalesce', ['get', 'resort_echo'], false], true]],
    minzoom: 7.0,
    maxzoom: 13.5,
    layout: {
      visibility: placeVisibility,
      'symbol-sort-key': ['-', 20000000, ['coalesce', ['get', 'pop'], 0]],
      'text-field': ['get', 'name'],
      'text-font': ['Open Sans Regular'],
      'text-size': [
        'interpolate', ['linear'], ['zoom'],
        7.0, 8.5,
        9.5, 10.0,
        12.0, 11.5,
      ],
      'text-letter-spacing': 0.01,
      'text-offset': [0, 0.3],
      'text-anchor': 'top',
      'text-rotation-alignment': 'viewport',
      'text-pitch-alignment': 'viewport',
      'text-keep-upright': true,
      'text-allow-overlap': false,
      'text-padding': 4,
    },
    paint: {
      'text-color': isDark ? '#CBD5E1' : '#64748B',
      'text-halo-color': isDark ? '#1C1B18' : '#FAF8F3',
      'text-halo-width': 1.5,
      'text-halo-blur': 0.8,
    },
  });

  // Tier 2: Major Cities & Regional Capitals
  map.addLayer({
    id: LAYER_IDS.GEO_REFERENCE_MAJOR_CITIES,
    type: 'symbol',
    source: SOURCE_IDS.GEO_REFERENCE,
    filter: ['==', ['get', 'tier'], 2],
    minzoom: 5.0,
    maxzoom: 13.5,
    layout: {
      visibility: placeVisibility,
      'symbol-sort-key': ['-', 20000000, ['coalesce', ['get', 'pop'], 0]],
      'text-field': ['get', 'name'],
      'text-font': ['Open Sans Regular'],
      'text-size': [
        'interpolate', ['linear'], ['zoom'],
        5.0, 9.0,
        7.5, 10.5,
        10.0, 12.0,
        13.0, 13.5,
      ],
      'text-letter-spacing': 0.03,
      'text-offset': [0, 0.3],
      'text-anchor': 'top',
      'text-rotation-alignment': 'viewport',
      'text-pitch-alignment': 'viewport',
      'text-keep-upright': true,
      'text-allow-overlap': false,
      'text-padding': 4,
    },
    paint: {
      'text-color': isDark ? '#E2E8F0' : '#475569',
      'text-halo-color': isDark ? '#1C1B18' : '#FAF8F3',
      'text-halo-width': 1.5,
      'text-halo-blur': 0.8,
    },
  });

  // Tier 1: Megacities & World Metros
  map.addLayer({
    id: LAYER_IDS.GEO_REFERENCE_MEGACITIES,
    type: 'symbol',
    source: SOURCE_IDS.GEO_REFERENCE,
    filter: ['==', ['get', 'tier'], 1],
    minzoom: 3.0,
    maxzoom: 13.5,
    layout: {
      visibility: placeVisibility,
      'symbol-sort-key': ['-', 20000000, ['coalesce', ['get', 'pop'], 0]],
      'text-field': ['get', 'name'],
      'text-font': ['Open Sans Semibold'],
      'text-size': [
        'interpolate', ['linear'], ['zoom'],
        3.0, 9.0,
        6.0, 11.0,
        9.0, 13.0,
        12.0, 15.0,
      ],
      'text-letter-spacing': 0.12,
      'text-offset': [0, 0.3],
      'text-anchor': 'top',
      'text-rotation-alignment': 'viewport',
      'text-pitch-alignment': 'viewport',
      'text-keep-upright': true,
      'text-allow-overlap': false,
      'text-padding': 4,
    },
    paint: {
      'text-color': isDark ? '#F8FAFC' : '#334155',
      'text-halo-color': isDark ? '#0F172A' : '#FAF8F3',
      'text-halo-width': 1.5,
      'text-halo-blur': 0.8,
    },
  });

  // Major National Parks Labels (Curated ~84 flagship parks worldwide — independent Landmarks toggle, evergreen plaque style)
  map.addSource(SOURCE_IDS.MAJOR_NATIONAL_PARKS, {
    type: 'geojson',
    data: getStaticDataUrl('data/major_national_parks.geojson?v=20261208'),
  });

  map.addLayer({
    id: LAYER_IDS.MAJOR_NATIONAL_PARKS_LABEL,
    type: 'symbol',
    source: SOURCE_IDS.MAJOR_NATIONAL_PARKS,
    minzoom: 5.0,
    maxzoom: 13.0,
    layout: {
      visibility: parksVisibility,
      'symbol-sort-key': ['coalesce', ['get', 'tier'], 2],
      'text-field': [
        'step', ['zoom'],
        ['case', ['==', ['get', 'tier'], 1], ['get', 'name'], ''],
        6.6,
        ['get', 'name'],
      ],
      'text-font': ['Open Sans Semibold Italic'],
      'text-size': [
        'interpolate', ['linear'], ['zoom'],
        5.0, 9.0,
        8.0, 10.0,
        11.5, 11.0,
      ],
      'text-letter-spacing': 0.03,
      'text-max-width': 13,
      'text-rotation-alignment': 'viewport',
      'text-pitch-alignment': 'viewport',
      'text-keep-upright': true,
      'text-allow-overlap': false,
      'text-padding': 8,
    },
    paint: {
      'text-color': isDark ? '#86EFAC' : '#166534',
      'text-halo-color': isDark ? 'rgba(20, 24, 20, 0.85)' : 'rgba(250, 248, 243, 0.90)',
      'text-halo-width': 1.5,
      'text-halo-blur': 0.4,
      'text-opacity': [
        'interpolate', ['linear'], ['zoom'],
        5.0, 0.0,
        5.4, 0.96,
        12.6, 0.96,
        13.0, 0.0,
      ],
    },
  });

  // Major Highways & Mountain Passes (Very light hairlines + route refs + named passes, OFF by default)
  map.addLayer({
    id: LAYER_IDS.HIGHWAYS_LINES,
    type: 'line',
    source: OPENFREEMAP_SOURCE,
    'source-layer': TRANSPORTATION_SOURCE_LAYER,
    filter: ['in', ['get', 'class'], ['literal', ['motorway', 'trunk', 'primary']]],
    minzoom: 5.5,
    layout: {
      visibility: highwaysVisibility,
      'line-cap': 'round',
      'line-join': 'round',
    },
    paint: {
      'line-color': isDark ? '#F5E6C8' : '#64748B',
      'line-opacity': [
        'match', ['get', 'class'],
        'motorway', isDark ? 0.50 : 0.45,
        'trunk', isDark ? 0.40 : 0.36,
        isDark ? 0.30 : 0.28,
      ],
      'line-width': [
        'interpolate', ['linear'], ['zoom'],
        5.5, ['match', ['get', 'class'], 'motorway', 0.7, 'trunk', 0.55, 0.4],
        9.0, ['match', ['get', 'class'], 'motorway', 1.25, 'trunk', 0.95, 0.7],
        13.0, ['match', ['get', 'class'], 'motorway', 1.9, 'trunk', 1.4, 1.05],
      ],
    },
  });

  ensureHighwayShieldImages(map);

  map.addLayer({
    id: LAYER_IDS.HIGHWAYS_LABELS,
    type: 'symbol',
    source: OPENFREEMAP_SOURCE,
    'source-layer': TRANSPORTATION_NAME_SOURCE_LAYER,
    filter: [
      'all',
      ['in', ['get', 'class'], ['literal', ['motorway', 'trunk', 'primary']]],
      ['has', 'ref'],
      ['<=', ['length', ['get', 'ref']], 12],
    ],
    minzoom: 7.5,
    layout: {
      visibility: highwaysVisibility,
      'symbol-placement': 'line',
      'symbol-spacing': [
        'interpolate', ['linear'], ['zoom'],
        7.5, 520,
        10.5, 760,
        13.5, 1050,
      ],
      'symbol-sort-key': [
        'match', ['get', 'class'],
        'motorway', 1,
        'trunk', 2,
        3,
      ],
      'symbol-avoid-edges': true,
      'icon-image': [
        'case',
        ['==', ['get', 'network'], 'us-interstate'], 'highway-shield-interstate',
        ['==', ['get', 'network'], 'us-highway'], 'highway-shield-us',
        ['==', ['get', 'class'], 'motorway'], 'highway-shield-motorway',
        'highway-shield-oval',
      ],
      'icon-text-fit': 'both',
      'icon-text-fit-padding': [1.5, 3.5, 1.5, 3.5],
      'icon-padding': 42,
      'icon-rotation-alignment': 'viewport',
      'icon-pitch-alignment': 'viewport',
      'text-field': [
        'let',
        'r', ['coalesce', ['get', 'ref'], ''],
        [
          'case',
          ['==', ['index-of', ';', ['var', 'r']], -1],
          ['var', 'r'],
          [
            'let',
            'i1', ['index-of', ';', ['var', 'r']],
            [
              'let',
              'p1', ['slice', ['var', 'r'], 0, ['var', 'i1']],
              'rest', ['slice', ['var', 'r'], ['+', ['var', 'i1'], 1]],
              [
                'let',
                'i2', ['index-of', ';', ['var', 'rest']],
                [
                  'let',
                  'p2', [
                    'case',
                    ['==', ['var', 'i2'], -1],
                    ['var', 'rest'],
                    ['slice', ['var', 'rest'], 0, ['var', 'i2']],
                  ],
                  [
                    'case',
                    [
                      'any',
                      ['==', ['var', 'p1'], ['var', 'p2']],
                      ['==', ['slice', ['var', 'p1'], 1], ['var', 'p2']],
                    ],
                    ['var', 'p1'],
                    ['concat', ['var', 'p1'], '/', ['var', 'p2']],
                  ],
                ],
              ],
            ],
          ],
        ],
      ] as any,
      'text-font': ['Open Sans Bold'],
      'text-size': [
        'interpolate', ['linear'], ['zoom'],
        7.5, 8.5,
        11.0, 9.5,
      ],
      'text-letter-spacing': 0.02,
      'text-rotation-alignment': 'viewport',
      'text-pitch-alignment': 'viewport',
      'text-allow-overlap': false,
      'text-padding': 28,
    },
    paint: {
      'text-color': [
        'case',
        ['==', ['get', 'network'], 'us-interstate'], '#FFFFFF',
        ['==', ['get', 'network'], 'us-highway'], '#1C1B18',
        ['==', ['get', 'class'], 'motorway'], '#FFFFFF',
        '#1C1B18',
      ],
      'text-halo-width': 0,
      'icon-opacity': 0.92,
      'text-opacity': 0.96,
    },
  });

  map.addLayer({
    id: LAYER_IDS.MOUNTAIN_PASSES_LABELS,
    type: 'symbol',
    source: OPENFREEMAP_SOURCE,
    'source-layer': MOUNTAIN_PEAK_SOURCE_LAYER,
    filter: [
      'all',
      ['==', ['get', 'class'], 'saddle'],
      ['any', ['has', 'name'], ['has', 'name:en'], ['has', 'name:de']],
      ['any', ['<=', ['coalesce', ['get', 'rank'], 99], 4], ['has', 'ele']],
      // True name deduplication: suppress raw OSM saddles already present in curated MAJOR_PASSES
      [
        '!',
        [
          'in',
          ['downcase', ['coalesce', ['get', 'name:en'], ['get', 'name_en'], ['get', 'name'], '']],
          ['literal', MAJOR_PASS_NAMES_LOWER],
        ],
      ],
      [
        '!',
        [
          'in',
          ['downcase', ['coalesce', ['get', 'name'], '']],
          ['literal', MAJOR_PASS_NAMES_LOWER],
        ],
      ],
    ],
    minzoom: 12.5,
    layout: {
      visibility: passesVisibility,
      'symbol-sort-key': ['+', 20, ['coalesce', ['get', 'rank'], 10]],
      'text-field': buildPassLabelExpr(unitsMetric),
      'text-font': ['Open Sans Semibold'],
      'text-size': [
        'interpolate', ['linear'], ['zoom'],
        12.5, 9.0,
        14.0, 10.5,
      ],
      'text-offset': [0, 0.2],
      'text-rotation-alignment': 'viewport',
      'text-pitch-alignment': 'viewport',
      'text-keep-upright': true,
      'text-allow-overlap': false,
      'text-padding': 16,
    },
    paint: {
      'text-color': isDark ? '#A7F3D0' : '#115E59',
      'text-halo-color': isDark ? 'rgba(15, 23, 42, 0.90)' : 'rgba(250, 248, 243, 0.95)',
      'text-halo-width': 2.0,
      'text-halo-blur': 0.4,
      'text-opacity': 0.96,
    },
  });

  // Curated Global Major Mountain Passes (Wikidata Q133056, tiered z7.5+)
  // Registered AFTER MOUNTAIN_PASSES_LABELS so major road passes take collision priority over raw OSM saddles.
  addLazyGeoJsonSource(map, SOURCE_IDS.MAJOR_PASSES, getStaticDataUrl('data/major_passes.geojson?v=20261208'), passesVisibility === 'visible');

  map.addLayer({
    id: LAYER_IDS.MAJOR_PASSES_LABELS,
    type: 'symbol',
    source: SOURCE_IDS.MAJOR_PASSES,
    minzoom: 7.5,
    layout: {
      visibility: passesVisibility,
      'symbol-sort-key': ['-', 1000, ['coalesce', ['get', 'sl'], 0]],
      'text-field': buildMajorPassLabelExpr(unitsMetric),
      'text-font': ['Open Sans Semibold'],
      'text-size': [
        'interpolate', ['linear'], ['zoom'],
        7.5, 9.5,
        10.0, 10.5,
        12.5, 11.5,
      ],
      'text-offset': [0, 0.2],
      'text-rotation-alignment': 'viewport',
      'text-pitch-alignment': 'viewport',
      'text-keep-upright': true,
      'text-allow-overlap': false,
      'text-padding': 12,
    },
    paint: {
      'text-color': isDark ? '#A7F3D0' : '#115E59',
      'text-halo-color': isDark ? 'rgba(15, 23, 42, 0.90)' : 'rgba(250, 248, 243, 0.95)',
      'text-halo-width': 2.0,
      'text-halo-blur': 0.4,
      'text-opacity': 0.98,
    },
  });

  // Curated Global Long-Distance Hiking, Alpine, National-Connector & Pilgrimage Trails (OFF by default)
  addLazyGeoJsonSource(map, SOURCE_IDS.LONG_DISTANCE_TRAILS, getStaticDataUrl('data/long_distance_trails.geojson?v=20261208_global_v3'), longTrailsVisibility === 'visible');

  map.addLayer({
    id: LAYER_IDS.LONG_TRAILS_CASING,
    type: 'line',
    source: SOURCE_IDS.LONG_DISTANCE_TRAILS,
    filter: ['==', ['get', 'kind'], 'scenic'],
    minzoom: 3.0,
    layout: {
      visibility: longTrailsVisibility,
      'line-cap': 'round',
      'line-join': 'round',
    },
    paint: {
      'line-color': isDark ? 'rgba(15, 23, 42, 0.65)' : 'rgba(250, 248, 243, 0.75)',
      'line-width': [
        'interpolate', ['linear'], ['zoom'],
        3.5, 2.2,
        8.0, 3.2,
        12.0, 4.0,
      ],
      'line-opacity': 0.65,
    },
  });

  map.addLayer({
    id: LAYER_IDS.LONG_TRAILS_LINES,
    type: 'line',
    source: SOURCE_IDS.LONG_DISTANCE_TRAILS,
    filter: ['==', ['get', 'kind'], 'scenic'],
    minzoom: 3.0,
    layout: {
      visibility: longTrailsVisibility,
      'line-cap': 'round',
      'line-join': 'round',
    },
    paint: {
      'line-color': isDark ? '#E9C46A' : '#9A5B13',
      'line-width': [
        'interpolate', ['linear'], ['zoom'],
        3.5, 1.2,
        8.0, 1.8,
        12.0, 2.3,
      ],
      'line-dasharray': [3, 2.5],
      'line-opacity': 0.88,
    },
  });

  map.addLayer({
    id: LAYER_IDS.LONG_TRAILS_HIT,
    type: 'line',
    source: SOURCE_IDS.LONG_DISTANCE_TRAILS,
    filter: ['==', ['get', 'kind'], 'scenic'],
    minzoom: 3.0,
    layout: {
      visibility: longTrailsVisibility,
      'line-cap': 'round',
      'line-join': 'round',
    },
    paint: {
      'line-color': '#000000',
      'line-width': 14,
      'line-opacity': 0,
    },
  });

  map.addLayer({
    id: LAYER_IDS.LONG_TRAILS_LABELS,
    type: 'symbol',
    source: SOURCE_IDS.LONG_DISTANCE_TRAILS,
    filter: ['==', ['get', 'kind'], 'scenic'],
    minzoom: 4.5,
    maxzoom: 13.5,
    layout: {
      visibility: longTrailsVisibility,
      'symbol-placement': 'line',
      'symbol-sort-key': 0.3,
      'symbol-spacing': [
        'interpolate', ['linear'], ['zoom'],
        4.5, 360,
        8.0, 520,
        12.0, 760,
      ],
      'text-field': ['upcase', ['get', 'name']],
      'text-font': ['Open Sans Bold'],
      'text-size': [
        'interpolate', ['linear'], ['zoom'],
        4.5, 9.5,
        8.5, 11.0,
        12.0, 12.5,
      ],
      'text-letter-spacing': 0.16,
      'text-offset': [0, -0.85],
      'text-max-angle': 40,
      'text-rotation-alignment': 'map',
      'text-pitch-alignment': 'map',
      'text-keep-upright': true,
      'text-allow-overlap': false,
      'text-padding': 4,
    },
    paint: {
      'text-color': isDark ? '#FDE68A' : '#6B3A08',
      'text-halo-color': isDark ? 'rgba(15, 23, 42, 0.88)' : 'rgba(250, 248, 243, 0.94)',
      'text-halo-width': 2.0,
      'text-halo-blur': 0.4,
      'text-opacity': 0.96,
    },
  });
}

export function buildPassLabelExpr(unitsMetric: boolean): any {
  const baseName = ['coalesce', ['get', 'name:en'], ['get', 'name_en'], ['get', 'name'], ['get', 'name:de'], ''];
  if (unitsMetric) {
    return [
      'case',
      ['has', 'ele'],
      ['concat', '⤫ ', baseName, ' · ', ['to-string', ['round', ['get', 'ele']]], 'm'],
      ['concat', '⤫ ', baseName],
    ];
  }
  return [
    'case',
    ['has', 'ele_ft'],
    ['concat', '⤫ ', baseName, ' · ', ['to-string', ['round', ['get', 'ele_ft']]], "'"],
    ['has', 'ele'],
    ['concat', '⤫ ', baseName, ' · ', ['to-string', ['round', ['*', ['get', 'ele'], 3.28084]]], "'"],
    ['concat', '⤫ ', baseName],
  ];
}

export function buildMajorPassLabelExpr(unitsMetric: boolean): any {
  const field = unitsMetric ? 'label_m' : 'label_ft';
  return [
    'step', ['zoom'],
    ['case', ['==', ['coalesce', ['get', 'tier'], 3], 1], ['get', field], ''],
    9.0,
    ['case', ['<=', ['coalesce', ['get', 'tier'], 3], 2], ['get', field], ''],
    10.5,
    ['get', field],
  ];
}
