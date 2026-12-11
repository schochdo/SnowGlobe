import type { Map as MapLibreMap, GeoJSONSource } from 'maplibre-gl';

/**
 * Lazy GeoJSON sources: registered empty and only downloaded the first time
 * their layer is toggled on (or immediately when initially visible).
 */
const registry = new WeakMap<MapLibreMap, Map<string, { url: string; loaded: boolean }>>();

const EMPTY_FC = { type: 'FeatureCollection', features: [] } as const;

export function addLazyGeoJsonSource(
  map: MapLibreMap,
  sourceId: string,
  url: string,
  visibleNow: boolean,
  extra: Record<string, unknown> = {}
): void {
  let entries = registry.get(map);
  if (!entries) {
    entries = new Map();
    registry.set(map, entries);
  }
  entries.set(sourceId, { url, loaded: visibleNow });
  map.addSource(sourceId, {
    type: 'geojson',
    ...extra,
    data: visibleNow ? url : (EMPTY_FC as any),
  } as any);
}

export function ensureLazySourceLoaded(map: MapLibreMap, sourceId: string): void {
  const entry = registry.get(map)?.get(sourceId);
  if (!entry || entry.loaded) return;
  const src = map.getSource(sourceId) as GeoJSONSource | undefined;
  if (!src) return;
  entry.loaded = true;
  src.setData(entry.url);
}
