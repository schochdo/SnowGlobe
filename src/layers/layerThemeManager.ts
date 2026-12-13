import type { Map as MapLibreMap } from 'maplibre-gl';
import type { BasemapMode, SkiResort } from '../types';
import { LAYER_IDS, SOURCE_IDS } from './types';
import { ensureLazySourceLoaded } from './lazySources';
import { buildMajorPassLabelExpr, buildNationalParkIconExpr, buildPassLabelExpr } from './boundaryLayers';

export interface ResortFilterSyncOptions {
  showDownhill: boolean;
  showNordic: boolean;
  showHeliCat: boolean;
  showTouring?: boolean;
  effectiveMinVerticalFt: number;
  effectiveMinAcreage: number;
  effectiveMinNordicKm: number;
  selectedResort: SkiResort | null;
}

/**
 * Synchronizes borders, places, and labels with basemap light/dark palette and toggle
 */
export function syncGeoReferenceTheme(
  map: MapLibreMap,
  showCountryOutlines: boolean,
  basemapMode: BasemapMode
): void {
  const isDark = basemapMode === 'satellite' || basemapMode === 'cloudless';
  const refVisibility = showCountryOutlines ? 'visible' : 'none';
  const placeVisibility = showCountryOutlines && isDark ? 'visible' : 'none';
  const stateVisibility = showCountryOutlines && basemapMode !== 'topo' ? 'visible' : 'none';
  const lakeVisibility = showCountryOutlines && basemapMode !== 'osm' && basemapMode !== 'topo' ? 'visible' : 'none';

  if (map.getLayer(LAYER_IDS.WORLD_COUNTRY_BORDERS_CASING)) {
    map.setLayoutProperty(LAYER_IDS.WORLD_COUNTRY_BORDERS_CASING, 'visibility', refVisibility);
    map.setPaintProperty(
      LAYER_IDS.WORLD_COUNTRY_BORDERS_CASING,
      'line-color',
      isDark ? 'rgba(15, 23, 42, 0.55)' : 'rgba(250, 248, 243, 0.65)'
    );
  }
  if (map.getLayer(LAYER_IDS.WORLD_COUNTRY_BORDERS)) {
    map.setLayoutProperty(LAYER_IDS.WORLD_COUNTRY_BORDERS, 'visibility', refVisibility);
    map.setPaintProperty(LAYER_IDS.WORLD_COUNTRY_BORDERS, 'line-color', isDark ? '#FAF8F3' : '#334155');
    map.setPaintProperty(
      LAYER_IDS.WORLD_COUNTRY_BORDERS,
      'line-opacity',
      isDark
        ? ['interpolate', ['linear'], ['zoom'], 1, 0.45, 6, 0.72, 10, 0.88]
        : ['interpolate', ['linear'], ['zoom'], 1, 0.40, 6, 0.60, 10, 0.78]
    );
  }
  if (map.getLayer(LAYER_IDS.WORLD_COUNTRY_BORDERS_DISPUTED)) {
    map.setLayoutProperty(LAYER_IDS.WORLD_COUNTRY_BORDERS_DISPUTED, 'visibility', refVisibility);
    map.setPaintProperty(LAYER_IDS.WORLD_COUNTRY_BORDERS_DISPUTED, 'line-color', isDark ? '#FAF8F3' : '#334155');
    map.setPaintProperty(LAYER_IDS.WORLD_COUNTRY_BORDERS_DISPUTED, 'line-opacity', isDark ? 0.62 : 0.52);
  }
  if (map.getLayer(LAYER_IDS.WORLD_STATE_BORDERS)) {
    map.setLayoutProperty(LAYER_IDS.WORLD_STATE_BORDERS, 'visibility', refVisibility);
    map.setPaintProperty(LAYER_IDS.WORLD_STATE_BORDERS, 'line-color', isDark ? '#FAF8F3' : '#475569');
    map.setPaintProperty(LAYER_IDS.WORLD_STATE_BORDERS, 'line-opacity', isDark ? 0.35 : 0.28);
  }
  if (map.getLayer(LAYER_IDS.WORLD_COUNTRY_BORDER_LABELS)) {
    map.setLayoutProperty(LAYER_IDS.WORLD_COUNTRY_BORDER_LABELS, 'visibility', refVisibility);
    map.setPaintProperty(LAYER_IDS.WORLD_COUNTRY_BORDER_LABELS, 'text-color', '#FAF8F3');
    map.setPaintProperty(LAYER_IDS.WORLD_COUNTRY_BORDER_LABELS, 'text-halo-color', 'rgba(28, 27, 24, 0.78)');
  }
  for (const borderLabelId of [
    LAYER_IDS.WORLD_COUNTRY_BORDER_LABELS_LEFT,
    LAYER_IDS.WORLD_COUNTRY_BORDER_LABELS_RIGHT,
    LAYER_IDS.WORLD_COUNTRY_BORDER_LABELS_FALLBACK_LEFT,
    LAYER_IDS.WORLD_COUNTRY_BORDER_LABELS_FALLBACK_RIGHT,
  ]) {
    if (map.getLayer(borderLabelId)) {
      map.setLayoutProperty(borderLabelId, 'visibility', refVisibility);
      map.setPaintProperty(borderLabelId, 'text-color', isDark ? '#FAF8F3' : '#1E293B');
      map.setPaintProperty(
        borderLabelId,
        'text-halo-color',
        isDark ? 'rgba(28, 27, 24, 0.80)' : 'rgba(250, 248, 243, 0.88)'
      );
    }
  }
  if (map.getLayer(LAYER_IDS.WATER_OCEAN_LABELS)) {
    map.setLayoutProperty(LAYER_IDS.WATER_OCEAN_LABELS, 'visibility', refVisibility);
    map.setPaintProperty(LAYER_IDS.WATER_OCEAN_LABELS, 'text-color', isDark ? '#93C5FD' : '#2B5E82');
    map.setPaintProperty(
      LAYER_IDS.WATER_OCEAN_LABELS,
      'text-halo-color',
      isDark ? 'rgba(10, 22, 38, 0.72)' : 'rgba(240, 247, 252, 0.85)'
    );
  }
  if (map.getLayer(LAYER_IDS.WATER_SEA_LABELS)) {
    map.setLayoutProperty(LAYER_IDS.WATER_SEA_LABELS, 'visibility', refVisibility);
    map.setPaintProperty(LAYER_IDS.WATER_SEA_LABELS, 'text-color', isDark ? '#BAE6FD' : '#2E668C');
    map.setPaintProperty(
      LAYER_IDS.WATER_SEA_LABELS,
      'text-halo-color',
      isDark ? 'rgba(10, 22, 38, 0.75)' : 'rgba(240, 247, 252, 0.88)'
    );
  }
  if (map.getLayer(LAYER_IDS.WATER_LAKE_LABELS)) {
    map.setLayoutProperty(
      LAYER_IDS.WATER_LAKE_LABELS,
      'visibility',
      lakeVisibility
    );
    map.setPaintProperty(LAYER_IDS.WATER_LAKE_LABELS, 'text-color', isDark ? '#BAE6FD' : '#2B5E82');
    map.setPaintProperty(
      LAYER_IDS.WATER_LAKE_LABELS,
      'text-halo-color',
      isDark ? 'rgba(10, 22, 38, 0.82)' : 'rgba(240, 247, 252, 0.90)'
    );
  }
  if (map.getLayer(LAYER_IDS.GEO_REFERENCE_STATES)) {
    map.setLayoutProperty(LAYER_IDS.GEO_REFERENCE_STATES, 'visibility', stateVisibility);
    map.setPaintProperty(LAYER_IDS.GEO_REFERENCE_STATES, 'text-color', isDark ? '#E2E8F0' : '#475569');
    map.setPaintProperty(
      LAYER_IDS.GEO_REFERENCE_STATES,
      'text-halo-color',
      isDark ? 'rgba(15, 23, 42, 0.72)' : 'rgba(250, 248, 243, 0.85)'
    );
  }
  if (map.getLayer(LAYER_IDS.GEO_REFERENCE_MEGACITIES)) {
    map.setLayoutProperty(LAYER_IDS.GEO_REFERENCE_MEGACITIES, 'visibility', placeVisibility);
    map.setPaintProperty(LAYER_IDS.GEO_REFERENCE_MEGACITIES, 'text-color', isDark ? '#F8FAFC' : '#334155');
    map.setPaintProperty(LAYER_IDS.GEO_REFERENCE_MEGACITIES, 'text-halo-color', isDark ? '#0F172A' : '#FAF8F3');
  }
  if (map.getLayer(LAYER_IDS.GEO_REFERENCE_MAJOR_CITIES)) {
    map.setLayoutProperty(LAYER_IDS.GEO_REFERENCE_MAJOR_CITIES, 'visibility', placeVisibility);
    map.setPaintProperty(LAYER_IDS.GEO_REFERENCE_MAJOR_CITIES, 'text-color', isDark ? '#E2E8F0' : '#475569');
    map.setPaintProperty(LAYER_IDS.GEO_REFERENCE_MAJOR_CITIES, 'text-halo-color', isDark ? '#1C1B18' : '#FAF8F3');
  }
  if (map.getLayer(LAYER_IDS.GEO_REFERENCE_REGIONAL_CITIES)) {
    map.setLayoutProperty(LAYER_IDS.GEO_REFERENCE_REGIONAL_CITIES, 'visibility', placeVisibility);
    map.setPaintProperty(LAYER_IDS.GEO_REFERENCE_REGIONAL_CITIES, 'text-color', isDark ? '#CBD5E1' : '#64748B');
    map.setPaintProperty(LAYER_IDS.GEO_REFERENCE_REGIONAL_CITIES, 'text-halo-color', isDark ? '#1C1B18' : '#FAF8F3');
  }
  if (map.getLayer(LAYER_IDS.GEO_REFERENCE_ALPINE_HUBS)) {
    map.setLayoutProperty(LAYER_IDS.GEO_REFERENCE_ALPINE_HUBS, 'visibility', placeVisibility);
    map.setPaintProperty(LAYER_IDS.GEO_REFERENCE_ALPINE_HUBS, 'text-color', isDark ? '#F5F5F4' : '#292524');
    map.setPaintProperty(LAYER_IDS.GEO_REFERENCE_ALPINE_HUBS, 'text-halo-color', isDark ? '#1C1917' : '#FAF8F3');
  }
  if (map.getLayer(LAYER_IDS.RESORTS_LABELS)) {
    map.setPaintProperty(LAYER_IDS.RESORTS_LABELS, 'text-color', isDark ? '#FFFFFF' : '#0F172A');
    map.setPaintProperty(LAYER_IDS.RESORTS_LABELS, 'text-halo-color', isDark ? '#0F172A' : '#FAF8F3');
  }
  if (map.getLayer(LAYER_IDS.RESORTS_HELI_CAT_LABELS)) {
    map.setPaintProperty(LAYER_IDS.RESORTS_HELI_CAT_LABELS, 'text-color', isDark ? '#FFFFFF' : '#0F172A');
    map.setPaintProperty(LAYER_IDS.RESORTS_HELI_CAT_LABELS, 'text-halo-color', isDark ? '#0F172A' : '#FAF8F3');
  }
  if (map.getLayer(LAYER_IDS.GLOBAL_UNCLUSTERED_LABEL)) {
    map.setPaintProperty(LAYER_IDS.GLOBAL_UNCLUSTERED_LABEL, 'text-color', isDark ? '#FFFFFF' : '#0F172A');
    map.setPaintProperty(LAYER_IDS.GLOBAL_UNCLUSTERED_LABEL, 'text-halo-color', isDark ? '#0F172A' : '#FAF8F3');
  }
  if (map.getLayer(LAYER_IDS.SELECTED_RESORT_LABEL)) {
    map.setPaintProperty(LAYER_IDS.SELECTED_RESORT_LABEL, 'text-color', isDark ? '#FFFFFF' : '#0F172A');
    map.setPaintProperty(LAYER_IDS.SELECTED_RESORT_LABEL, 'text-halo-color', isDark ? '#0F172A' : '#FAF8F3');
  }
  ['major-peaks-label', 'major-peaks-label-tier1', 'major-peaks-label-tier2', 'major-peaks-label-tier3'].forEach((layerId) => {
    if (map.getLayer(layerId)) {
      map.setPaintProperty(layerId, 'text-color', isDark ? '#FDE68A' : '#852E1C');
      map.setPaintProperty(layerId, 'text-halo-color', isDark ? 'rgba(15, 23, 42, 0.88)' : 'rgba(250, 248, 243, 0.92)');
    }
  });
  if (map.getLayer(LAYER_IDS.FIRE_LOOKOUTS_LABEL)) {
    map.setPaintProperty(LAYER_IDS.FIRE_LOOKOUTS_LABEL, 'text-color', isDark ? '#FDBA74' : '#9A3412');
    map.setPaintProperty(LAYER_IDS.FIRE_LOOKOUTS_LABEL, 'text-halo-color', isDark ? 'rgba(15, 23, 42, 0.88)' : 'rgba(250, 248, 243, 0.92)');
  }
}

/**
 * Synchronizes National Parks evergreen plaque labels with visibility and basemap theme
 */
export function syncNationalParksLayers(
  map: MapLibreMap,
  showNationalParks: boolean,
  basemapMode: BasemapMode
): void {
  const isDark = basemapMode === 'satellite' || basemapMode === 'cloudless';
  const vis = showNationalParks ? 'visible' : 'none';

  if (map.getLayer(LAYER_IDS.MAJOR_NATIONAL_PARKS_LABEL)) {
    map.setLayoutProperty(LAYER_IDS.MAJOR_NATIONAL_PARKS_LABEL, 'visibility', vis);
    map.setPaintProperty(LAYER_IDS.MAJOR_NATIONAL_PARKS_LABEL, 'text-color', isDark ? '#86EFAC' : '#166534');
    map.setPaintProperty(
      LAYER_IDS.MAJOR_NATIONAL_PARKS_LABEL,
      'text-halo-color',
      isDark ? 'rgba(20, 24, 20, 0.85)' : 'rgba(250, 248, 243, 0.90)'
    );
  }
}

/**
 * Synchronizes major highways with visibility and basemap theme
 */
export function syncHighwaysLayers(
  map: MapLibreMap,
  showHighways: boolean,
  basemapMode: BasemapMode
): void {
  const isDark = basemapMode === 'satellite' || basemapMode === 'cloudless';
  const vis = showHighways ? 'visible' : 'none';

  if (map.getLayer(LAYER_IDS.HIGHWAYS_LINES)) {
    map.setLayoutProperty(LAYER_IDS.HIGHWAYS_LINES, 'visibility', vis);
    map.setPaintProperty(LAYER_IDS.HIGHWAYS_LINES, 'line-color', isDark ? '#F5E6C8' : '#64748B');
    map.setPaintProperty(LAYER_IDS.HIGHWAYS_LINES, 'line-opacity', [
      'match', ['get', 'class'],
      'motorway', isDark ? 0.50 : 0.45,
      'trunk', isDark ? 0.40 : 0.36,
      isDark ? 0.30 : 0.28,
    ]);
  }
  if (map.getLayer(LAYER_IDS.HIGHWAYS_LABELS)) {
    map.setLayoutProperty(LAYER_IDS.HIGHWAYS_LABELS, 'visibility', vis);
  }
}

/**
 * Synchronizes mountain passes & gaps labels with visibility, units, and basemap theme
 */
export function syncPassesLayers(
  map: MapLibreMap,
  showPasses: boolean,
  unitsMetric: boolean,
  basemapMode: BasemapMode
): void {
  const isDark = basemapMode === 'satellite' || basemapMode === 'cloudless';
  const vis = showPasses ? 'visible' : 'none';
  if (showPasses) ensureLazySourceLoaded(map, SOURCE_IDS.MAJOR_PASSES);
  const color = isDark ? '#A7F3D0' : '#115E59';
  const haloColor = isDark ? 'rgba(15, 23, 42, 0.90)' : 'rgba(250, 248, 243, 0.95)';

  if (map.getLayer(LAYER_IDS.MOUNTAIN_PASSES_LABELS)) {
    map.setLayoutProperty(LAYER_IDS.MOUNTAIN_PASSES_LABELS, 'visibility', vis);
    map.setLayoutProperty(LAYER_IDS.MOUNTAIN_PASSES_LABELS, 'text-field', buildPassLabelExpr(unitsMetric));
    map.setPaintProperty(LAYER_IDS.MOUNTAIN_PASSES_LABELS, 'text-color', color);
    map.setPaintProperty(LAYER_IDS.MOUNTAIN_PASSES_LABELS, 'text-halo-color', haloColor);
  }
  if (map.getLayer(LAYER_IDS.MAJOR_PASSES_LABELS)) {
    map.setLayoutProperty(LAYER_IDS.MAJOR_PASSES_LABELS, 'visibility', vis);
    map.setLayoutProperty(LAYER_IDS.MAJOR_PASSES_LABELS, 'text-field', buildMajorPassLabelExpr(unitsMetric));
    map.setPaintProperty(LAYER_IDS.MAJOR_PASSES_LABELS, 'text-color', color);
    map.setPaintProperty(LAYER_IDS.MAJOR_PASSES_LABELS, 'text-halo-color', haloColor);
  }
}

/**
 * Synchronizes curated long-distance hiking trails with visibility and basemap theme
 */
export function syncLongTrailsLayers(
  map: MapLibreMap,
  showLongTrails: boolean,
  basemapMode: BasemapMode
): void {
  const isDark = basemapMode === 'satellite' || basemapMode === 'cloudless';
  const vis = showLongTrails ? 'visible' : 'none';
  if (showLongTrails) ensureLazySourceLoaded(map, SOURCE_IDS.LONG_DISTANCE_TRAILS);

  if (map.getLayer(LAYER_IDS.LONG_TRAILS_CASING)) {
    map.setLayoutProperty(LAYER_IDS.LONG_TRAILS_CASING, 'visibility', vis);
    map.setPaintProperty(
      LAYER_IDS.LONG_TRAILS_CASING,
      'line-color',
      isDark ? 'rgba(15, 23, 42, 0.65)' : 'rgba(250, 248, 243, 0.75)'
    );
  }
  if (map.getLayer(LAYER_IDS.LONG_TRAILS_LINES)) {
    map.setLayoutProperty(LAYER_IDS.LONG_TRAILS_LINES, 'visibility', vis);
    map.setPaintProperty(LAYER_IDS.LONG_TRAILS_LINES, 'line-color', isDark ? '#E9C46A' : '#9A5B13');
  }
  if (map.getLayer(LAYER_IDS.LONG_TRAILS_HIT)) {
    map.setLayoutProperty(LAYER_IDS.LONG_TRAILS_HIT, 'visibility', vis);
  }
  if (map.getLayer(LAYER_IDS.LONG_TRAILS_LABELS)) {
    map.setLayoutProperty(LAYER_IDS.LONG_TRAILS_LABELS, 'visibility', vis);
    map.setPaintProperty(LAYER_IDS.LONG_TRAILS_LABELS, 'text-color', isDark ? '#FDE68A' : '#6B3A08');
    map.setPaintProperty(
      LAYER_IDS.LONG_TRAILS_LABELS,
      'text-halo-color',
      isDark ? 'rgba(15, 23, 42, 0.88)' : 'rgba(250, 248, 243, 0.94)'
    );
  }
}

/**
 * Synchronizes major mountain summit layers with visibility toggle and unit system
 */
export function syncPeakLayers(
  map: MapLibreMap,
  showPeaks: boolean,
  unitsMetric: boolean
): void {
  const visibility = showPeaks ? 'visible' : 'none';
  const peakLayers = [
    'major-peaks-marker-tier1', 'major-peaks-marker-tier2', 'major-peaks-marker-tier3', 'major-peaks-marker',
    'major-peaks-label-tier1', 'major-peaks-label-tier2', 'major-peaks-label-tier3', 'major-peaks-label'
  ];

  peakLayers.forEach((layerId) => {
    if (map.getLayer(layerId)) {
      map.setLayoutProperty(layerId, 'visibility', visibility);
      if (layerId === 'major-peaks-label') {
        map.setLayoutProperty(layerId, 'text-field', [
          'step', ['zoom'],
          ['case', ['==', ['coalesce', ['get', 'tier'], 3], 1], ['get', unitsMetric ? 'label_m' : 'label_ft'], ''],
          8.0,
          ['case', ['<=', ['coalesce', ['get', 'tier'], 3], 2], ['get', unitsMetric ? 'label_m' : 'label_ft'], ''],
          10.0,
          ['get', unitsMetric ? 'label_m' : 'label_ft'],
        ]);
      } else if (layerId.includes('label')) {
        map.setLayoutProperty(layerId, 'text-field', ['get', unitsMetric ? 'label_m' : 'label_ft']);
      }
    }
  });
}

/**
 * Synchronizes fire lookout layers with visibility toggle and unit system
 */
export function syncLookoutLayers(
  map: MapLibreMap,
  showLookouts: boolean,
  unitsMetric: boolean,
  lookoutPopupRef?: { current: any }
): void {
  if (showLookouts) ensureLazySourceLoaded(map, SOURCE_IDS.FIRE_LOOKOUTS);
  if (!showLookouts && lookoutPopupRef?.current) {
    lookoutPopupRef.current.remove();
    lookoutPopupRef.current = null;
  }

  const visibility = showLookouts ? 'visible' : 'none';
  const lookoutLayers = [
    'fire-lookouts-marker-tier1', 'fire-lookouts-marker-tier2', 'fire-lookouts-marker-tier3',
    'fire-lookouts-label'
  ];

  lookoutLayers.forEach((layerId) => {
    if (map.getLayer(layerId)) {
      map.setLayoutProperty(layerId, 'visibility', visibility);
      if (layerId === 'fire-lookouts-label') {
        map.setLayoutProperty(layerId, 'text-field', [
          'step', ['zoom'],
          ['case', ['==', ['coalesce', ['get', 'tier'], 3], 1], ['get', unitsMetric ? 'label_m' : 'label_ft'], ''],
          7.8,
          ['case', ['<=', ['coalesce', ['get', 'tier'], 3], 2], ['get', unitsMetric ? 'label_m' : 'label_ft'], ''],
          9.5,
          ['get', unitsMetric ? 'label_m' : 'label_ft'],
        ]);
      }
    }
  });
}

/**
 * Synchronizes global alpine hut layers with visibility, units, and basemap theme
 */
export function syncAlpineHutsLayers(
  map: MapLibreMap,
  showHuts: boolean,
  unitsMetric: boolean,
  basemapMode: BasemapMode
): void {
  const isDark = basemapMode === 'satellite' || basemapMode === 'cloudless';
  const visibility = showHuts ? 'visible' : 'none';
  if (showHuts) ensureLazySourceLoaded(map, SOURCE_IDS.ALPINE_HUTS);
  const hutLayers = [
    LAYER_IDS.ALPINE_HUTS_TIER1,
    LAYER_IDS.ALPINE_HUTS_TIER2,
    LAYER_IDS.ALPINE_HUTS_TIER3,
    LAYER_IDS.ALPINE_HUTS_LABEL,
  ];

  hutLayers.forEach((layerId) => {
    if (!map.getLayer(layerId)) return;
    map.setLayoutProperty(layerId, 'visibility', visibility);
    if (layerId === LAYER_IDS.ALPINE_HUTS_LABEL) {
      map.setLayoutProperty(layerId, 'text-field', [
        'step', ['zoom'],
        ['case', ['==', ['coalesce', ['get', 'tier'], 3], 1], ['get', unitsMetric ? 'label_m' : 'label_ft'], ''],
        10.0,
        ['case', ['<=', ['coalesce', ['get', 'tier'], 3], 2], ['get', unitsMetric ? 'label_m' : 'label_ft'], ''],
        11.5,
        ['get', unitsMetric ? 'label_m' : 'label_ft'],
      ]);
      map.setPaintProperty(layerId, 'text-color', isDark ? '#BAE6FD' : '#1E3A5F');
      map.setPaintProperty(layerId, 'text-halo-color', isDark ? '#1C1B18' : '#FAF8F3');
    }
  });
}

/**
 * Synchronizes global UNESCO World Heritage Sites with visibility and basemap theme
 */
export function syncWorldHeritageLayers(
  map: MapLibreMap,
  showHeritage: boolean,
  basemapMode: BasemapMode
): void {
  const isDark = basemapMode === 'satellite' || basemapMode === 'cloudless';
  const visibility = showHeritage ? 'visible' : 'none';
  if (showHeritage) ensureLazySourceLoaded(map, SOURCE_IDS.WORLD_HERITAGE);
  const heritageLayers = [
    LAYER_IDS.WORLD_HERITAGE_TIER1,
    LAYER_IDS.WORLD_HERITAGE_TIER2,
    LAYER_IDS.WORLD_HERITAGE_TIER3,
    LAYER_IDS.WORLD_HERITAGE_LABEL,
  ];

  heritageLayers.forEach((layerId) => {
    if (!map.getLayer(layerId)) return;
    map.setLayoutProperty(layerId, 'visibility', visibility);
    if (layerId === LAYER_IDS.WORLD_HERITAGE_LABEL) {
      map.setPaintProperty(layerId, 'text-color', isDark ? '#E9D5FF' : '#5B21B6');
      map.setPaintProperty(layerId, 'text-halo-color', isDark ? '#1C1B18' : '#FAF8F3');
    }
  });
}

/**
 * Synchronizes ski trails and lifts with active discipline filters (Downhill / Nordic / HeliCat)
 */
export function syncTrailFilterAndVisibility(
  map: MapLibreMap,
  showDownhill: boolean,
  showNordic: boolean,
  showHeliCat: boolean,
  showTouring: boolean = true
): void {
  const anyTrails = showDownhill || showNordic || showHeliCat || showTouring;
  const allowedConditions: any[] = [];

  if (showDownhill) {
    allowedConditions.push([
      'all',
      ['==', ['get', 'atlas_category'], 'downhill'],
      ['!=', ['get', 'atlas_category'], 'touring'],
    ]);
    // Also include old-style features without atlas_category for backward compat
    allowedConditions.push([
      'all',
      ['!', ['has', 'atlas_category']],
      ['!=', ['get', 'kind'], 'lift'],
      ['any', ['==', ['get', 'piste:type'], 'downhill'], ['==', ['get', 'piste:type'], 'connection'], ['==', ['get', 'piste:type'], 'freeride']],
      ['!=', ['coalesce', ['get', 'is_touring'], false], true],
      ['!=', ['get', 'piste:type'], 'nordic'],
      ['!=', ['get', 'piste:type'], 'skitour'],
      ['!', ['in', 'skitour', ['downcase', ['coalesce', ['get', 'piste:type'], '']]]],
    ]);
  }

  if (showNordic) {
    allowedConditions.push([
      'all',
      ['==', ['get', 'atlas_category'], 'nordic'],
      ['!=', ['get', 'atlas_category'], 'touring'],
    ]);
    allowedConditions.push([
      'all',
      ['!', ['has', 'atlas_category']],
      ['any', ['==', ['get', 'piste:type'], 'nordic'], ['==', ['get', 'resort_category'], 'nordic']],
      ['!=', ['coalesce', ['get', 'is_touring'], false], true],
      ['!=', ['get', 'piste:type'], 'skitour'],
    ]);
  }

  if (showTouring) {
    allowedConditions.push(['==', ['get', 'atlas_category'], 'touring']);
    allowedConditions.push([
      'all',
      ['!', ['has', 'atlas_category']],
      ['any',
        ['==', ['get', 'piste:type'], 'skitour'],
        ['==', ['get', 'resort_category'], 'touring'],
        ['==', ['coalesce', ['get', 'is_touring'], false], true],
      ],
    ]);
  }

  const nonSkiExclusion = [
    '!',
    ['in', ['coalesce', ['get', 'piste:type'], ''], ['literal', ['fatbike', 'hike', 'sled', 'sleigh', 'ice_skate', 'playground', 'other']]],
  ];

  const isLineGeom = ['any', ['==', ['geometry-type'], 'LineString'], ['==', ['geometry-type'], 'MultiLineString']];
  const isPolyGeom = ['any', ['==', ['geometry-type'], 'Polygon'], ['==', ['geometry-type'], 'MultiPolygon']];

  // When Touring toggle is OFF, strictly enforce zero touring bleed-through
  const commonFilters: any[] = [['!=', ['get', 'kind'], 'lift'], isLineGeom, nonSkiExclusion];
  if (!showTouring) {
    commonFilters.push([
      'all',
      ['!=', ['coalesce', ['get', 'atlas_category'], ''], 'touring'],
      ['!=', ['coalesce', ['get', 'resort_category'], ''], 'touring'],
      ['!=', ['coalesce', ['get', 'is_touring'], false], true],
      ['!=', ['coalesce', ['get', 'piste:type'], ''], 'skitour'],
      ['!', ['in', 'skitour', ['downcase', ['coalesce', ['get', 'piste:type'], '']]]],
    ]);
  }

  const polyCommonFilters: any[] = [isPolyGeom, nonSkiExclusion];
  if (!showTouring) {
    polyCommonFilters.push([
      'all',
      ['!=', ['coalesce', ['get', 'atlas_category'], ''], 'touring'],
      ['!=', ['coalesce', ['get', 'resort_category'], ''], 'touring'],
      ['!=', ['coalesce', ['get', 'is_touring'], false], true],
      ['!=', ['coalesce', ['get', 'piste:type'], ''], 'skitour'],
      ['!', ['in', 'skitour', ['downcase', ['coalesce', ['get', 'piste:type'], '']]]],
    ]);
  }

  let pisteFilter: any;
  if (allowedConditions.length === 0) {
    pisteFilter = ['==', '1', '0'];
  } else if (allowedConditions.length === 1) {
    pisteFilter = ['all', ...commonFilters, allowedConditions[0]];
  } else {
    pisteFilter = ['all', ...commonFilters, ['any', ...allowedConditions]];
  }

  let polyPisteFilter: any;
  if (allowedConditions.length === 0) {
    polyPisteFilter = ['==', '1', '0'];
  } else if (allowedConditions.length === 1) {
    polyPisteFilter = ['all', ...polyCommonFilters, allowedConditions[0]];
  } else {
    polyPisteFilter = ['all', ...polyCommonFilters, ['any', ...allowedConditions]];
  }

  const labelFilter: any = [
    'all',
    pisteFilter,
    ['has', 'name'],
    ['!=', ['coalesce', ['get', 'name'], ''], ''],
    ['!', ['in', 'unnamed', ['downcase', ['coalesce', ['get', 'name'], '']]]],
    ['!', ['in', 'unknown', ['downcase', ['coalesce', ['get', 'name'], '']]]],
    ['!', ['in', 'untitled', ['downcase', ['coalesce', ['get', 'name'], '']]]],
  ];

  const polyLabelFilter: any = [
    'all',
    polyPisteFilter,
    ['has', 'name'],
    ['!=', ['coalesce', ['get', 'name'], ''], ''],
    ['!', ['in', 'unnamed', ['downcase', ['coalesce', ['get', 'name'], '']]]],
    ['!', ['in', 'unknown', ['downcase', ['coalesce', ['get', 'name'], '']]]],
    ['!', ['in', 'untitled', ['downcase', ['coalesce', ['get', 'name'], '']]]],
  ];

  ['live-pistes-casing', 'live-pistes-lines', 'live-pistes-hit-target'].forEach((id) => {
    if (map.getLayer(id)) {
      map.setLayoutProperty(id, 'visibility', anyTrails ? 'visible' : 'none');
      if (anyTrails) map.setFilter(id, pisteFilter);
    }
  });

  ['live-pistes-polygons-fill', 'live-pistes-polygons-outline'].forEach((id) => {
    if (map.getLayer(id)) {
      map.setLayoutProperty(id, 'visibility', anyTrails ? 'visible' : 'none');
      if (anyTrails) map.setFilter(id, polyPisteFilter);
    }
  });

  if (map.getLayer('live-pistes-labels')) {
    map.setLayoutProperty('live-pistes-labels', 'visibility', anyTrails ? 'visible' : 'none');
    if (anyTrails) map.setFilter('live-pistes-labels', labelFilter);
  }

  if (map.getLayer('live-pistes-polygons-labels')) {
    map.setLayoutProperty('live-pistes-polygons-labels', 'visibility', anyTrails ? 'visible' : 'none');
    if (anyTrails) map.setFilter('live-pistes-polygons-labels', polyLabelFilter);
  }

  const liftVisible = showDownhill;
  const baseLiftConditions: any[] = [
    ['==', ['get', 'kind'], 'lift'],
    ['==', ['coalesce', ['get', 'status'], 'operating'], 'operating'],
  ];
  const liftFilter: any = ['all', ...baseLiftConditions];

  const liftLabelFilter: any = [
    'all',
    ...baseLiftConditions,
    ['has', 'name'],
    ['!=', ['coalesce', ['get', 'name'], ''], ''],
    ['!', ['in', 'unnamed', ['downcase', ['coalesce', ['get', 'name'], '']]]],
    ['!', ['in', 'unknown', ['downcase', ['coalesce', ['get', 'name'], '']]]],
    ['!', ['in', 'untitled', ['downcase', ['coalesce', ['get', 'name'], '']]]],
    ['!', ['in', 'proposed', ['downcase', ['coalesce', ['get', 'name'], '']]]],
    ['!', ['in', 'planned', ['downcase', ['coalesce', ['get', 'name'], '']]]],
    ['!', ['in', 'abandoned', ['downcase', ['coalesce', ['get', 'name'], '']]]],
    ['!', ['in', 'disused', ['downcase', ['coalesce', ['get', 'name'], '']]]],
  ];

  ['live-pistes-lifts', 'live-pistes-lifts-hit-target'].forEach((id) => {
    if (map.getLayer(id)) {
      map.setLayoutProperty(id, 'visibility', liftVisible ? 'visible' : 'none');
      if (liftVisible) map.setFilter(id, liftFilter);
    }
  });
  if (map.getLayer('live-pistes-lifts-labels')) {
    map.setLayoutProperty('live-pistes-lifts-labels', 'visibility', liftVisible ? 'visible' : 'none');
    if (liftVisible) map.setFilter('live-pistes-lifts-labels', liftLabelFilter);
  }
}

/**
 * Synchronizes GPU map points with category and slider thresholds
 */
export function syncResortPointFilters(
  map: MapLibreMap,
  options: ResortFilterSyncOptions
): void {
  const {
    showDownhill,
    showNordic,
    showHeliCat,
    showTouring = true,
    effectiveMinVerticalFt,
    effectiveMinAcreage,
    effectiveMinNordicKm,
    selectedResort,
  } = options;

  const allowedCats: string[] = [];
  if (showDownhill) allowedCats.push('downhill');
  if (showNordic) allowedCats.push('nordic');
  if (showHeliCat) allowedCats.push('heli_cat');
  if (showTouring) allowedCats.push('touring');

  const downhillConditions: any[] = ['all'];
  if (effectiveMinVerticalFt > 0) {
    downhillConditions.push(['>=', ['coalesce', ['get', 'vertical_ft'], ['get', 'vertical_drop_ft'], 0], effectiveMinVerticalFt]);
  }
  if (effectiveMinAcreage > 0) {
    downhillConditions.push([
      '>=',
      ['coalesce', ['get', 'equiv_size_acres'], ['get', 'skiable_acres'], 0],
      effectiveMinAcreage,
    ]);
  }

  const nordicConditions: any[] = ['all'];
  if (effectiveMinNordicKm > 0) {
    nordicConditions.push(['>=', ['coalesce', ['get', 'trail_km'], 0], effectiveMinNordicKm]);
  }

  const dualNordicMatch: any = showNordic
    ? ['all', ['==', ['get', 'category'], 'downhill'], ['>=', ['coalesce', ['get', 'nordic_km'], 0], Math.max(15, effectiveMinNordicKm)]]
    : false;

  const filterExpr: any[] = [
    'any',
    dualNordicMatch,
    [
      'all',
      ['in', ['get', 'category'], ['literal', allowedCats]],
      [
        'case',
        ['==', ['get', 'category'], 'downhill'],
        downhillConditions,
        ['==', ['get', 'category'], 'nordic'],
        nordicConditions,
        true,
      ],
    ],
  ];

  const notSelected: any = selectedResort?.id
    ? ['!=', ['coalesce', ['get', 'id'], ''], selectedResort.id]
    : true;

  ['resorts-outer-ring', 'resorts-inner-dot'].forEach((layerId) => {
    if (map.getLayer(layerId)) {
      map.setFilter(layerId, ['all', ['!=', ['get', 'category'], 'heli_cat'], filterExpr] as any);
    }
  });
  if (map.getLayer('resorts-labels')) {
    map.setFilter('resorts-labels', ['all', ['!=', ['get', 'category'], 'heli_cat'], notSelected, filterExpr] as any);
  }

  ['resorts-heli-cat-ring', 'resorts-heli-cat-dot'].forEach((layerId) => {
    if (map.getLayer(layerId)) {
      map.setLayoutProperty(layerId, 'visibility', showHeliCat ? 'visible' : 'none');
      map.setFilter(layerId, ['all', ['==', ['get', 'category'], 'heli_cat'], filterExpr] as any);
    }
  });
  if (map.getLayer('resorts-heli-cat-labels')) {
    map.setLayoutProperty('resorts-heli-cat-labels', 'visibility', showHeliCat ? 'visible' : 'none');
    map.setFilter('resorts-heli-cat-labels', ['all', ['==', ['get', 'category'], 'heli_cat'], notSelected, filterExpr] as any);
  }

  const unclusteredFilter: any = ['all', ['!', ['has', 'point_count']], filterExpr];
  if (map.getLayer('global-unclustered-outer-ring')) {
    map.setFilter('global-unclustered-outer-ring', unclusteredFilter);
  }
  if (map.getLayer('global-unclustered-point')) {
    map.setFilter('global-unclustered-point', unclusteredFilter);
  }
  if (map.getLayer('global-unclustered-label')) {
    map.setFilter('global-unclustered-label', ['all', unclusteredFilter, notSelected] as any);
  }
}
