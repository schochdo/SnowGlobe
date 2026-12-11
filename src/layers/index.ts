import type { Map as MapLibreMap } from 'maplibre-gl';
import type { VectorLayerRegistrationOptions } from './types';
import { SOURCE_IDS, LAYER_IDS } from './types';
import { registerTrailLayers } from './trailLayers';
import { registerBoundaryLayers } from './boundaryLayers';
import { registerResortLayers } from './resortLayers';
import { registerPoiLayers } from './poiLayers';

export * from './types';
export * from './trailLayers';
export * from './boundaryLayers';
export * from './resortLayers';
export * from './poiLayers';
export * from './layerThemeManager';

/**
 * Registers all vector sources and layers onto the MapLibre map in strict draw order:
 * 1. Trails & Aerialways (live-pistes-vector, selected-trail-source)
 * 2. Country & State Boundaries (world-boundaries-source)
 * 3. Geographic Reference Places (geo-reference-source)
 * 4. Curated Resorts & Clusters (resorts-source, selected-resort-source, global-ski-areas-source)
 * 5. Mountain Summits & Fire Lookouts (major-peaks-source, fire-lookouts-source)
 */
export function registerAllVectorLayers(
  map: MapLibreMap,
  options: VectorLayerRegistrationOptions
): void {
  // 1. Trails & Aerialway Infrastructure
  registerTrailLayers(map, options.showDownhill);

  // 2. World Boundaries, Geographic Reference Places, Highways, Passes & Long-Distance Trails
  registerBoundaryLayers(
    map,
    options.showCountryOutlines,
    options.basemapMode,
    options.showHighways ?? false,
    options.showLongTrails ?? false,
    options.unitsMetric,
    options.showPasses ?? false,
    options.showNationalParks ?? false
  );

  // 3. Curated Flagship Resorts & Clustered Global Points
  registerResortLayers(map, options.curatedFeatures, options.globalFeatures, options.basemapMode);

  // 4. Mountain Summits, Alpine Huts & Historic Fire Lookouts
  registerPoiLayers(
    map,
    options.showPeaks,
    options.showLookouts,
    options.unitsMetric,
    options.basemapMode,
    options.showHuts ?? false,
    options.showHeritage ?? false
  );

  // 4b. Elevate OpenFreeMap vector labels and Pass/Notch/Gap labels above pistes, lifts, and long-distance trails
  for (const labelId of [
    'osm-vector-road-label',
    'osm-vector-water-label',
    'osm-vector-place-label',
    LAYER_IDS.MOUNTAIN_PASSES_LABELS,
    LAYER_IDS.MAJOR_PASSES_LABELS,
  ]) {
    if (map.getLayer(labelId)) {
      map.moveLayer(labelId);
    }
  }

  // 5. User GPS Location (native WebGL circle layers draped onto 3D DEM terrain)
  if (!map.getSource(SOURCE_IDS.USER_LOCATION)) {
    map.addSource(SOURCE_IDS.USER_LOCATION, {
      type: 'geojson',
      data: { type: 'FeatureCollection', features: [] },
    });
  }

  if (!map.getLayer(LAYER_IDS.USER_LOCATION_HALO)) {
    map.addLayer({
      id: LAYER_IDS.USER_LOCATION_HALO,
      type: 'circle',
      source: SOURCE_IDS.USER_LOCATION,
      paint: {
        'circle-radius': 14,
        'circle-color': '#2B5B84',
        'circle-opacity': 0.18,
        'circle-stroke-width': 1,
        'circle-stroke-color': '#2B5B84',
        'circle-stroke-opacity': 0.4,
      },
    });
  }

  if (!map.getLayer(LAYER_IDS.USER_LOCATION_DOT)) {
    map.addLayer({
      id: LAYER_IDS.USER_LOCATION_DOT,
      type: 'circle',
      source: SOURCE_IDS.USER_LOCATION,
      paint: {
        'circle-radius': 7,
        'circle-color': '#2B5B84',
        'circle-stroke-width': 2.5,
        'circle-stroke-color': '#FAF8F3',
      },
    });
  }
}
