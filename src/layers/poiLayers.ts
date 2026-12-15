import type { Map as MapLibreMap } from 'maplibre-gl';
import type { BasemapMode } from '../types';
import { SOURCE_IDS, LAYER_IDS } from './types';
import { getStaticDataUrl } from '../utils/url';
import { addLazyGeoJsonSource } from './lazySources';

/**
 * Registers mountain summits (major peaks), alpine huts, and historic fire lookouts
 */
export function registerPoiLayers(
  map: MapLibreMap,
  showPeaks: boolean,
  showLookouts: boolean,
  unitsMetric: boolean,
  basemapMode: BasemapMode,
  showHuts: boolean = false,
  showHeritage: boolean = false
): void {
  const isDark = basemapMode === 'satellite' || basemapMode === 'cloudless';
  const peakVisibility = showPeaks ? 'visible' : 'none';
  const hutVisibility = showHuts ? 'visible' : 'none';
  const heritageVisibility = showHeritage ? 'visible' : 'none';
  const lookoutVisibility = showLookouts ? 'visible' : 'none';

  // 1. Major Mountain Summits Source
  map.addSource(SOURCE_IDS.MAJOR_PEAKS, {
    type: 'geojson',
    generateId: true,
    data: getStaticDataUrl('data/major_peaks.geojson?v=20261208_spatial_tiers'),
  });

  // Markers: Tier 3 -> Tier 2 -> Tier 1
  map.addLayer({
    id: LAYER_IDS.MAJOR_PEAKS_TIER3,
    type: 'circle',
    source: SOURCE_IDS.MAJOR_PEAKS,
    minzoom: 10.0,
    filter: ['==', ['coalesce', ['get', 'tier'], 3], 3],
    layout: {
      visibility: peakVisibility,
    },
    paint: {
      'circle-radius': [
        'interpolate', ['linear'], ['zoom'],
        10.0, 2.0,
        12.0, 3.0,
        14.0, 4.0,
      ],
      'circle-color': '#B84A39',
      'circle-stroke-width': 1.5,
      'circle-stroke-color': '#FAF8F3',
    },
  });

  map.addLayer({
    id: LAYER_IDS.MAJOR_PEAKS_TIER2,
    type: 'circle',
    source: SOURCE_IDS.MAJOR_PEAKS,
    minzoom: 8.0,
    filter: ['==', ['coalesce', ['get', 'tier'], 3], 2],
    layout: {
      visibility: peakVisibility,
    },
    paint: {
      'circle-radius': [
        'interpolate', ['linear'], ['zoom'],
        8.0, 2.0,
        11.0, 2.8,
        14.0, 4.0,
      ],
      'circle-color': '#B84A39',
      'circle-stroke-width': 1.5,
      'circle-stroke-color': '#FAF8F3',
    },
  });

  map.addLayer({
    id: LAYER_IDS.MAJOR_PEAKS_TIER1,
    type: 'circle',
    source: SOURCE_IDS.MAJOR_PEAKS,
    minzoom: 6.0,
    filter: ['==', ['coalesce', ['get', 'tier'], 3], 1],
    layout: {
      visibility: peakVisibility,
    },
    paint: {
      'circle-radius': [
        'interpolate', ['linear'], ['zoom'],
        6.0, 2.0,
        9.0, 3.0,
        14.0, 4.2,
      ],
      'circle-color': '#B84A39',
      'circle-stroke-width': 1.5,
      'circle-stroke-color': '#FAF8F3',
    },
  });

  // Unified Mountain Peak Labels
  map.addLayer({
    id: LAYER_IDS.MAJOR_PEAKS_LABEL,
    type: 'symbol',
    source: SOURCE_IDS.MAJOR_PEAKS,
    minzoom: 6.0,
    layout: {
      'visibility': peakVisibility,
      // viewport-y: foreground features (lower on screen at pitch) always render in front of horizon clutter
      'symbol-z-order': 'viewport-y',
      'symbol-sort-key': ['-', 50000, ['coalesce', ['get', 'elevation_ft'], 0]],
      'text-field': [
        'step', ['zoom'],
        ['case', ['==', ['coalesce', ['get', 'tier'], 3], 1], ['get', unitsMetric ? 'label_m' : 'label_ft'], ''],
        8.0,
        ['case', ['<=', ['coalesce', ['get', 'tier'], 3], 2], ['get', unitsMetric ? 'label_m' : 'label_ft'], ''],
        10.0,
        ['get', unitsMetric ? 'label_m' : 'label_ft'],
      ],
      'text-font': ['Open Sans Bold Italic'],
      'text-size': [
        'interpolate', ['linear'], ['zoom'],
        6.0, 9.0,
        9.0, 10.5,
        12.0, 12.0,
        15.0, 14.0,
      ],
      'text-max-width': 26,
      'text-variable-anchor': ['bottom', 'top', 'right', 'left', 'bottom-right', 'bottom-left', 'top-right', 'top-left'],
      'text-radial-offset': 0.85,
      'text-justify': 'auto',
      'text-letter-spacing': 0.04,
      'text-keep-upright': true,
      'text-pitch-alignment': 'viewport',
      'text-rotation-alignment': 'viewport',
      // Wider padding at low zoom so horizon clusters auto-drop lower-priority labels via collision
      'text-padding': [
        'interpolate', ['linear'], ['zoom'],
        5, 12,
        9, 8,
        13, 4,
      ],
      'text-optional': true,
    },
    paint: {
      'text-color': isDark ? '#FDE68A' : '#852E1C',
      'text-halo-color': isDark ? 'rgba(15, 23, 42, 0.88)' : 'rgba(250, 248, 243, 0.92)',
      'text-halo-width': 1.5,
      'text-halo-blur': 0.8,
    },
  });

  // 2. Fire Lookouts & Watchtowers Source
  addLazyGeoJsonSource(map, SOURCE_IDS.FIRE_LOOKOUTS, getStaticDataUrl('data/fire_lookouts.geojson?v=20261108_v4'), lookoutVisibility === 'visible', { generateId: true });

  // Markers: Tier 3 -> Tier 2 -> Tier 1
  map.addLayer({
    id: LAYER_IDS.FIRE_LOOKOUTS_TIER3,
    type: 'circle',
    source: SOURCE_IDS.FIRE_LOOKOUTS,
    minzoom: 8.0,
    filter: ['==', ['coalesce', ['get', 'tier'], 3], 3],
    layout: {
      visibility: lookoutVisibility,
    },
    paint: {
      'circle-radius': [
        'interpolate', ['linear'], ['zoom'],
        8.0, 1.8,
        11.0, 2.8,
        14.0, 4.0,
      ],
      'circle-color': '#D96B27',
      'circle-stroke-width': 1.5,
      'circle-stroke-color': '#FAF8F3',
    },
  });

  map.addLayer({
    id: LAYER_IDS.FIRE_LOOKOUTS_TIER2,
    type: 'circle',
    source: SOURCE_IDS.FIRE_LOOKOUTS,
    minzoom: 6.5,
    filter: ['==', ['coalesce', ['get', 'tier'], 3], 2],
    layout: {
      visibility: lookoutVisibility,
    },
    paint: {
      'circle-radius': [
        'interpolate', ['linear'], ['zoom'],
        6.5, 1.8,
        9.0, 2.6,
        14.0, 4.0,
      ],
      'circle-color': '#D96B27',
      'circle-stroke-width': 1.5,
      'circle-stroke-color': '#FAF8F3',
    },
  });

  map.addLayer({
    id: LAYER_IDS.FIRE_LOOKOUTS_TIER1,
    type: 'circle',
    source: SOURCE_IDS.FIRE_LOOKOUTS,
    minzoom: 4.8,
    filter: ['==', ['coalesce', ['get', 'tier'], 3], 1],
    layout: {
      visibility: lookoutVisibility,
    },
    paint: {
      'circle-radius': [
        'interpolate', ['linear'], ['zoom'],
        4.8, 1.8,
        7.0, 2.4,
        10.0, 3.2,
        14.0, 4.2,
      ],
      'circle-color': '#D96B27',
      'circle-stroke-width': 1.5,
      'circle-stroke-color': '#FAF8F3',
    },
  });

  // Fire Lookout Labels
  map.addLayer({
    id: LAYER_IDS.FIRE_LOOKOUTS_LABEL,
    type: 'symbol',
    source: SOURCE_IDS.FIRE_LOOKOUTS,
    minzoom: 5.8,
    layout: {
      'visibility': lookoutVisibility,
      'symbol-z-order': 'viewport-y',
      'symbol-sort-key': ['coalesce', ['get', 'sort_key'], 0],
      'text-field': [
        'step', ['zoom'],
        ['case', ['==', ['coalesce', ['get', 'tier'], 3], 1], ['get', unitsMetric ? 'label_m' : 'label_ft'], ''],
        7.8,
        ['case', ['<=', ['coalesce', ['get', 'tier'], 3], 2], ['get', unitsMetric ? 'label_m' : 'label_ft'], ''],
        9.5,
        ['get', unitsMetric ? 'label_m' : 'label_ft'],
      ],
      'text-font': ['Open Sans Bold Italic'],
      'text-size': [
        'interpolate', ['linear'], ['zoom'],
        5.8, 8.5,
        8.0, 10.0,
        11.0, 11.5,
        14.0, 13.5,
      ],
      'text-max-width': 26,
      'text-variable-anchor': ['bottom', 'top', 'right', 'left', 'bottom-right', 'bottom-left', 'top-right', 'top-left'],
      'text-radial-offset': 0.85,
      'text-justify': 'auto',
      'text-letter-spacing': 0.04,
      'text-keep-upright': true,
      'text-pitch-alignment': 'viewport',
      'text-rotation-alignment': 'viewport',
      'text-padding': 4,
      'text-optional': true,
    },
    paint: {
      'text-color': isDark ? '#FDBA74' : '#9A3412',
      'text-halo-color': isDark ? 'rgba(15, 23, 42, 0.88)' : 'rgba(250, 248, 243, 0.92)',
      'text-halo-width': 1.5,
      'text-halo-blur': 0.8,
    },
  });

  // 3. Global Alpine Huts & Refuges Source (OFF by default)
  addLazyGeoJsonSource(map, SOURCE_IDS.ALPINE_HUTS, getStaticDataUrl('data/alpine_huts.geojson?v=20261208_global_v4'), hutVisibility === 'visible', { generateId: true });

  // Markers: Tier 3 -> Tier 2 -> Tier 1
  map.addLayer({
    id: LAYER_IDS.ALPINE_HUTS_TIER3,
    type: 'circle',
    source: SOURCE_IDS.ALPINE_HUTS,
    minzoom: 11.5,
    filter: ['==', ['coalesce', ['get', 'tier'], 3], 3],
    layout: {
      visibility: hutVisibility,
    },
    paint: {
      'circle-radius': [
        'interpolate', ['linear'], ['zoom'],
        11.5, 2.0,
        13.0, 3.0,
        15.0, 4.0,
      ],
      'circle-color': '#2B5B84',
      'circle-stroke-width': 1.5,
      'circle-stroke-color': '#FAF8F3',
    },
  });

  map.addLayer({
    id: LAYER_IDS.ALPINE_HUTS_TIER2,
    type: 'circle',
    source: SOURCE_IDS.ALPINE_HUTS,
    minzoom: 10.0,
    filter: ['==', ['coalesce', ['get', 'tier'], 3], 2],
    layout: {
      visibility: hutVisibility,
    },
    paint: {
      'circle-radius': [
        'interpolate', ['linear'], ['zoom'],
        10.0, 2.0,
        12.0, 3.0,
        15.0, 4.2,
      ],
      'circle-color': '#2B5B84',
      'circle-stroke-width': 1.5,
      'circle-stroke-color': '#FAF8F3',
    },
  });

  map.addLayer({
    id: LAYER_IDS.ALPINE_HUTS_TIER1,
    type: 'circle',
    source: SOURCE_IDS.ALPINE_HUTS,
    minzoom: 8.0,
    filter: ['==', ['coalesce', ['get', 'tier'], 3], 1],
    layout: {
      visibility: hutVisibility,
    },
    paint: {
      'circle-radius': [
        'interpolate', ['linear'], ['zoom'],
        8.0, 2.2,
        11.0, 3.2,
        15.0, 4.4,
      ],
      'circle-color': '#2B5B84',
      'circle-stroke-width': 1.5,
      'circle-stroke-color': '#FAF8F3',
    },
  });

  // Alpine Hut Labels
  map.addLayer({
    id: LAYER_IDS.ALPINE_HUTS_LABEL,
    type: 'symbol',
    source: SOURCE_IDS.ALPINE_HUTS,
    minzoom: 8.0,
    layout: {
      'visibility': hutVisibility,
      'symbol-z-order': 'viewport-y',
      'symbol-sort-key': ['-', 10000, ['coalesce', ['get', 'sort_key'], 0]],
      'text-field': [
        'step', ['zoom'],
        ['case', ['==', ['coalesce', ['get', 'tier'], 3], 1], ['get', unitsMetric ? 'label_m' : 'label_ft'], ''],
        10.0,
        ['case', ['<=', ['coalesce', ['get', 'tier'], 3], 2], ['get', unitsMetric ? 'label_m' : 'label_ft'], ''],
        11.5,
        ['get', unitsMetric ? 'label_m' : 'label_ft'],
      ],
      'text-font': ['Open Sans Semibold Italic'],
      'text-size': [
        'interpolate', ['linear'], ['zoom'],
        8.0, 9.0,
        10.5, 10.5,
        13.0, 12.0,
      ],
      'text-max-width': 24,
      'text-variable-anchor': ['bottom', 'top', 'right', 'left', 'bottom-right', 'bottom-left', 'top-right', 'top-left'],
      'text-radial-offset': 0.8,
      'text-justify': 'auto',
      'text-letter-spacing': 0.03,
      'text-keep-upright': true,
      'text-pitch-alignment': 'viewport',
      'text-rotation-alignment': 'viewport',
      'text-padding': 4,
      'text-optional': true,
    },
    paint: {
      'text-color': isDark ? '#BAE6FD' : '#1E3A5F',
      'text-halo-color': isDark ? 'rgba(15, 23, 42, 0.88)' : 'rgba(250, 248, 243, 0.92)',
      'text-halo-width': 1.5,
      'text-halo-blur': 0.8,
    },
  });

  // 4. UNESCO World Heritage Sites Source (OFF by default)
  addLazyGeoJsonSource(map, SOURCE_IDS.WORLD_HERITAGE, getStaticDataUrl('data/world_heritage.geojson?v=20261208'), heritageVisibility === 'visible', { generateId: true });

  const heritageMarkerColor: any = [
    'match',
    ['get', 'category'],
    'Natural', '#15803D',
    'Mixed', '#B45309',
    '#7C3AED',
  ];

  map.addLayer({
    id: LAYER_IDS.WORLD_HERITAGE_TIER3,
    type: 'circle',
    source: SOURCE_IDS.WORLD_HERITAGE,
    minzoom: 9.0,
    filter: ['==', ['coalesce', ['get', 'tier'], 3], 3],
    layout: {
      visibility: heritageVisibility,
    },
    paint: {
      'circle-radius': [
        'interpolate', ['linear'], ['zoom'],
        9.0, 2.4,
        12.0, 3.4,
        15.0, 4.4,
      ],
      'circle-color': heritageMarkerColor,
      'circle-stroke-width': 1.5,
      'circle-stroke-color': '#FAF8F3',
    },
  });

  map.addLayer({
    id: LAYER_IDS.WORLD_HERITAGE_TIER2,
    type: 'circle',
    source: SOURCE_IDS.WORLD_HERITAGE,
    minzoom: 6.5,
    filter: ['==', ['coalesce', ['get', 'tier'], 3], 2],
    layout: {
      visibility: heritageVisibility,
    },
    paint: {
      'circle-radius': [
        'interpolate', ['linear'], ['zoom'],
        6.5, 2.4,
        10.0, 3.4,
        14.0, 4.6,
      ],
      'circle-color': heritageMarkerColor,
      'circle-stroke-width': 1.5,
      'circle-stroke-color': '#FAF8F3',
    },
  });

  map.addLayer({
    id: LAYER_IDS.WORLD_HERITAGE_TIER1,
    type: 'circle',
    source: SOURCE_IDS.WORLD_HERITAGE,
    minzoom: 3.5,
    filter: ['==', ['coalesce', ['get', 'tier'], 3], 1],
    layout: {
      visibility: heritageVisibility,
    },
    paint: {
      'circle-radius': [
        'interpolate', ['linear'], ['zoom'],
        3.5, 2.6,
        8.0, 3.6,
        13.0, 4.8,
      ],
      'circle-color': heritageMarkerColor,
      'circle-stroke-width': 1.5,
      'circle-stroke-color': '#FAF8F3',
    },
  });

  map.addLayer({
    id: LAYER_IDS.WORLD_HERITAGE_LABEL,
    type: 'symbol',
    source: SOURCE_IDS.WORLD_HERITAGE,
    minzoom: 3.5,
    layout: {
      visibility: heritageVisibility,
      'symbol-z-order': 'viewport-y',
      'symbol-sort-key': ['-', 1000, ['coalesce', ['get', 'sort_key'], 0]],
      'text-field': [
        'step', ['zoom'],
        ['case', ['==', ['coalesce', ['get', 'tier'], 3], 1], ['get', 'name'], ''],
        6.5,
        ['case', ['<=', ['coalesce', ['get', 'tier'], 3], 2], ['get', 'name'], ''],
        9.0,
        ['get', 'name'],
      ],
      'text-font': ['Open Sans Semibold Italic'],
      'text-size': [
        'interpolate', ['linear'], ['zoom'],
        3.5, 8.5,
        7.0, 10.0,
        11.0, 11.5,
      ],
      'text-max-width': 18,
      'text-variable-anchor': ['bottom', 'top', 'right', 'left', 'bottom-right', 'bottom-left', 'top-right', 'top-left'],
      'text-radial-offset': 0.8,
      'text-justify': 'auto',
      'text-letter-spacing': 0.02,
      'text-keep-upright': true,
      'text-pitch-alignment': 'viewport',
      'text-rotation-alignment': 'viewport',
      'text-padding': [
        'interpolate', ['linear'], ['zoom'],
        3.5, 10,
        8.0, 6,
        12.0, 4,
      ],
      'text-optional': true,
    },
    paint: {
      'text-color': isDark ? '#E9D5FF' : '#5B21B6',
      'text-halo-color': isDark ? 'rgba(15, 23, 42, 0.88)' : 'rgba(250, 248, 243, 0.92)',
      'text-halo-width': 1.5,
      'text-halo-blur': 0.8,
    },
  });
}
