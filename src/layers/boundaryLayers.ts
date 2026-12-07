import type { Map as MapLibreMap } from 'maplibre-gl';
import type { BasemapMode } from '../types';
import { SOURCE_IDS, LAYER_IDS } from './types';
import { getStaticDataUrl } from '../utils/url';
import { ISO3_COUNTRY_MATCH_ARGS } from '../data/iso3CountryNames';

const OPENFREEMAP_SOURCE = 'openfreemap';
const BOUNDARY_SOURCE_LAYER = 'boundary';

/**
 * Registers high-resolution OpenStreetMap country/state boundaries (via OpenFreeMap
 * vector tiles) and hierarchical place reference labels.
 */
export function registerBoundaryLayers(
  map: MapLibreMap,
  showCountryOutlines: boolean,
  basemapMode: BasemapMode
): void {
  const isDark = basemapMode === 'satellite' || basemapMode === 'cloudless';
  const visibility = showCountryOutlines ? 'visible' : 'none';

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

  // Flip-invariant Left/Right Country Border Labels:
  // Bound directly to OpenFreeMap's high-resolution `boundary` polylines (`adm0_l` / `adm0_r`)
  // so sovereign names stay locked to their true side along rivers and mountain ridges across
  // 360° camera rotations even when upright-flipped.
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
      minzoom: 9,
      maxzoom: 14.5,
      layout: {
        visibility,
        'symbol-placement': 'line',
        'symbol-spacing': [
          'interpolate', ['linear'], ['zoom'],
          8, 450,
          11, 800,
          14, 1300,
        ],
        'symbol-sort-key': 0.5,
        'symbol-avoid-edges': false,
        'text-field': [
          'upcase',
          ['match', ['get', side.admKey], ...ISO3_COUNTRY_MATCH_ARGS, ['get', side.admKey]],
        ] as any,
        'text-font': ['Open Sans Bold'],
        'text-size': 10,
        'text-letter-spacing': 0.25,
        'text-offset': [0, side.offsetY],
        'text-max-angle': 20,
        'text-rotation-alignment': 'map',
        'text-pitch-alignment': 'map',
        'text-keep-upright': true,
        'text-padding': 2,
        'text-allow-overlap': false,
      },
      paint: {
        'text-color': '#FAF8F3',
        'text-halo-color': 'rgba(28, 27, 24, 0.78)',
        'text-halo-width': 1.25,
        'text-halo-blur': 0.5,
        'text-opacity': [
          'interpolate', ['linear'], ['zoom'],
          9.0, 0.85,
          10.0, 0.95,
          14.0, 0.95,
          14.5, 0.70,
        ],
      },
    });
  }

  // Geographic Reference Places: 4-Tier Population & Alpine Horizon Hierarchy
  map.addSource(SOURCE_IDS.GEO_REFERENCE, {
    type: 'geojson',
    data: getStaticDataUrl('data/geo_reference.geojson?v=20261106_hierarchy'),
  });

  // Tier 4: Alpine Valley Hubs & Mountain Towns
  map.addLayer({
    id: LAYER_IDS.GEO_REFERENCE_ALPINE_HUBS,
    type: 'symbol',
    source: SOURCE_IDS.GEO_REFERENCE,
    filter: ['==', ['get', 'tier'], 4],
    minzoom: 6.8,
    maxzoom: 13.5,
    layout: {
      visibility,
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
      'text-halo-width': 2.6,
      'text-halo-blur': 0.5,
    },
  });

  // Tier 3: Regional Cities & Gateways
  map.addLayer({
    id: LAYER_IDS.GEO_REFERENCE_REGIONAL_CITIES,
    type: 'symbol',
    source: SOURCE_IDS.GEO_REFERENCE,
    filter: ['==', ['get', 'tier'], 3],
    minzoom: 7.0,
    maxzoom: 13.5,
    layout: {
      visibility,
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
      'text-halo-width': 2.0,
      'text-halo-blur': 0.5,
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
      visibility,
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
      'text-halo-width': 2.2,
      'text-halo-blur': 0.5,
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
      visibility,
      'symbol-sort-key': ['-', 20000000, ['coalesce', ['get', 'pop'], 0]],
      'text-field': ['get', 'name'],
      'text-font': ['Open Sans Semibold'],
      'text-transform': 'uppercase',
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
      'text-halo-width': 2.4,
      'text-halo-blur': 0.5,
    },
  });
}
