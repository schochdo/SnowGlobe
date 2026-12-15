import type { BasemapMode } from '../types';

/* =========================================================================
   VECTOR LAYER SYSTEM TYPES & IDENTIFIERS
   ========================================================================= */

export const SOURCE_IDS = {
  LIVE_PISTES: 'live-pistes-vector',
  LIVE_PISTES_LABELS: 'live-pistes-labels-source',
  SELECTED_TRAIL: 'selected-trail-source',
  WORLD_BOUNDARIES: 'world-boundaries-source',
  DE_AT_BORDERS: 'de-at-borders-source',
  MAJOR_WATER_BODIES: 'major-water-bodies-source',
  GEO_REFERENCE: 'geo-reference-source',
  MAJOR_NATIONAL_PARKS: 'major-national-parks-source',
  MAJOR_PASSES: 'major-passes-source',
  LONG_DISTANCE_TRAILS: 'long-distance-trails-source',
  RESORTS: 'resorts-source',
  SELECTED_RESORT: 'selected-resort-source',
  GLOBAL_SKI_AREAS: 'global-ski-areas-source',
  MAJOR_PEAKS: 'major-peaks-source',
  ALPINE_HUTS: 'alpine-huts-source',
  WORLD_HERITAGE: 'world-heritage-source',
  FIRE_LOOKOUTS: 'fire-lookouts-source',
  USER_LOCATION: 'user-location-source',
} as const;

export const LAYER_IDS = {
  // Pistes & Trails
  PISTES_POLYGONS_FILL: 'live-pistes-polygons-fill',
  PISTES_POLYGONS_OUTLINE: 'live-pistes-polygons-outline',
  PISTES_CASING: 'live-pistes-casing',
  PISTES_LINES: 'live-pistes-lines',
  PISTES_HIT_TARGET: 'live-pistes-hit-target',
  PISTES_LIFTS: 'live-pistes-lifts',
  PISTES_LIFTS_HIT_TARGET: 'live-pistes-lifts-hit-target',
  PISTES_POLYGONS_LABELS: 'live-pistes-polygons-labels',
  PISTES_LABELS: 'live-pistes-labels',
  PISTES_LIFTS_LABELS: 'live-pistes-lifts-labels',

  // Selected Trail Highlight
  SELECTED_TRAIL_CASING: 'selected-trail-casing',
  SELECTED_TRAIL_LINE: 'selected-trail-line',
  SELECTED_TRAIL_POLYGON_FILL: 'selected-trail-polygon-fill',
  SELECTED_TRAIL_POLYGON_OUTLINE: 'selected-trail-polygon-outline',

  // Boundaries & Reference
  WORLD_COUNTRY_BORDERS_CASING: 'world-country-borders-casing',
  WORLD_COUNTRY_BORDERS: 'world-country-borders',
  WORLD_COUNTRY_BORDERS_DISPUTED: 'world-country-borders-disputed',
  WORLD_STATE_BORDERS: 'world-state-borders',
  WORLD_COUNTRY_BORDER_LABELS: 'world-country-border-labels',
  WORLD_COUNTRY_BORDER_LABELS_LEFT: 'world-country-border-labels-left',
  WORLD_COUNTRY_BORDER_LABELS_RIGHT: 'world-country-border-labels-right',
  WORLD_COUNTRY_BORDER_LABELS_FALLBACK_LEFT: 'world-country-border-labels-fallback-left',
  WORLD_COUNTRY_BORDER_LABELS_FALLBACK_RIGHT: 'world-country-border-labels-fallback-right',
  WATER_OCEAN_LABELS: 'water-ocean-labels',
  WATER_SEA_LABELS: 'water-sea-labels',
  WATER_LAKE_LABELS: 'water-lake-labels',
  GEO_REFERENCE_STATES: 'geo-reference-states',
  MAJOR_NATIONAL_PARKS_LABEL: 'major-national-parks-label',
  HIGHWAYS_LINES: 'highways-lines',
  HIGHWAYS_LABELS: 'highways-labels',
  MAJOR_PASSES_LABELS: 'major-passes-labels',
  MOUNTAIN_PASSES_LABELS: 'mountain-passes-labels',
  LONG_TRAILS_CASING: 'long-trails-casing',
  LONG_TRAILS_LINES: 'long-trails-lines',
  LONG_TRAILS_HIT: 'long-trails-hit',
  LONG_TRAILS_LABELS: 'long-trails-labels',
  GEO_REFERENCE_MEGACITIES: 'geo-reference-megacities',
  GEO_REFERENCE_MAJOR_CITIES: 'geo-reference-major-cities',
  GEO_REFERENCE_REGIONAL_CITIES: 'geo-reference-regional-cities',
  GEO_REFERENCE_ALPINE_HUBS: 'geo-reference-alpine-hubs',

  // Curated Flagship Resorts
  RESORTS_OUTER_RING: 'resorts-outer-ring',
  RESORTS_INNER_DOT: 'resorts-inner-dot',
  RESORTS_LABELS: 'resorts-labels',
  RESORTS_HELI_CAT_RING: 'resorts-heli-cat-ring',
  RESORTS_HELI_CAT_DOT: 'resorts-heli-cat-dot',
  RESORTS_HELI_CAT_LABELS: 'resorts-heli-cat-labels',

  // Selected Resort Marker
  SELECTED_RESORT_PULSE: 'selected-resort-pulse',
  SELECTED_RESORT_DOT: 'selected-resort-dot',
  SELECTED_RESORT_LABEL: 'selected-resort-label',

  // Global OpenSkiData Clusters & Points
  GLOBAL_CLUSTERS: 'global-clusters',
  GLOBAL_CLUSTER_COUNT: 'global-cluster-count',
  GLOBAL_UNCLUSTERED_OUTER_RING: 'global-unclustered-outer-ring',
  GLOBAL_UNCLUSTERED_POINT: 'global-unclustered-point',
  GLOBAL_UNCLUSTERED_LABEL: 'global-unclustered-label',

  // Major Summits
  MAJOR_PEAKS_TIER3: 'major-peaks-marker-tier3',
  MAJOR_PEAKS_TIER2: 'major-peaks-marker-tier2',
  MAJOR_PEAKS_TIER1: 'major-peaks-marker-tier1',
  MAJOR_PEAKS_LABEL: 'major-peaks-label',

  // Alpine Huts
  ALPINE_HUTS_TIER3: 'alpine-huts-marker-tier3',
  ALPINE_HUTS_TIER2: 'alpine-huts-marker-tier2',
  ALPINE_HUTS_TIER1: 'alpine-huts-marker-tier1',
  ALPINE_HUTS_LABEL: 'alpine-huts-label',

  // Fire Lookouts
  FIRE_LOOKOUTS_TIER3: 'fire-lookouts-marker-tier3',
  FIRE_LOOKOUTS_TIER2: 'fire-lookouts-marker-tier2',
  FIRE_LOOKOUTS_TIER1: 'fire-lookouts-marker-tier1',
  FIRE_LOOKOUTS_LABEL: 'fire-lookouts-label',

  // UNESCO World Heritage Sites
  WORLD_HERITAGE_TIER3: 'world-heritage-marker-tier3',
  WORLD_HERITAGE_TIER2: 'world-heritage-marker-tier2',
  WORLD_HERITAGE_TIER1: 'world-heritage-marker-tier1',
  WORLD_HERITAGE_LABEL: 'world-heritage-label',

  // User GPS Location (WebGL terrain-draped)
  USER_LOCATION_HALO: 'user-location-halo',
  USER_LOCATION_DOT: 'user-location-dot',
} as const;

export interface VectorLayerRegistrationOptions {
  showDownhill: boolean;
  showTouring?: boolean;
  showCountryOutlines: boolean;
  showNationalParks?: boolean;
  showHighways?: boolean;
  showPasses?: boolean;
  showLongTrails?: boolean;
  showPeaks: boolean;
  showHuts?: boolean;
  showHeritage?: boolean;
  showLookouts: boolean;
  unitsMetric: boolean;
  basemapMode: BasemapMode;
  curatedFeatures: any[];
  globalFeatures: any[];
}
