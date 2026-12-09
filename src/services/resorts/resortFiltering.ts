import type { Map as MapLibreMap, GeoJSONSource } from 'maplibre-gl';
import type { SkiResort, PassNetwork } from '../../types';
import type { ResortFilterCriteria, ResortCatalogSortOptions } from './types';
import { PASS_COLORS, getEquivalentResortSize } from '../../utils/classification';
import { SOURCE_IDS } from '../../layers/types';

/**
 * Filters and sorts the master resort list based on user selections and search criteria
 */
export function filterResortCatalog(
  resorts: SkiResort[],
  criteria: ResortFilterCriteria,
  sortOptions: ResortCatalogSortOptions
): SkiResort[] {
  const {
    showDownhill,
    showNordic,
    showHeliCat,
    showTouring,
    selectedPasses,
    effectiveMinVerticalFt,
    effectiveMinAcreage,
    effectiveMinNordicKm,
    searchQuery,
  } = criteria;

  const { sortBy, sortOrder } = sortOptions;

  const list = resorts.filter((r) => {
    if (r.is_closed) return false;
    const cat = r.category || 'downhill';
    const isDualNordicMatch =
      cat === 'downhill' &&
      !showDownhill &&
      showNordic &&
      (r.nordic_km || 0) >= Math.max(15, effectiveMinNordicKm);
    if (cat === 'downhill' && !showDownhill && !isDualNordicMatch) return false;
    if (cat === 'nordic' && !showNordic) return false;
    if (cat === 'heli_cat' && !showHeliCat) return false;
    if (cat === 'touring' && !showTouring) return false;

    const passMatch = r.pass_networks ? r.pass_networks.some((p) => selectedPasses.includes(p)) : true;
    if (!passMatch) return false;

    // Downhill alpine resorts filtered by vertical drop and equivalent domain size (unless matched via Nordic dual-activity filter)
    if (cat === 'downhill' && !isDualNordicMatch) {
      if (effectiveMinVerticalFt > 0 && (r.vertical_drop_ft === null || r.vertical_drop_ft === undefined || r.vertical_drop_ft < effectiveMinVerticalFt)) return false;
      if (effectiveMinAcreage > 0) {
        const equivSize = getEquivalentResortSize(r);
        if (equivSize < effectiveMinAcreage) return false;
      }
    } else if (cat === 'nordic') {
      // Nordic cross-country networks filtered by trail network length (km)
      if (effectiveMinNordicKm > 0 && ((r.trail_km || 0) < effectiveMinNordicKm)) return false;
    }

    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      const matchesName = r.name.toLowerCase().includes(q);
      const matchesRegion = (r.region || '').toLowerCase().includes(q);
      const matchesCountry = (r.country || '').toLowerCase().includes(q);
      const matchesPass = (r.pass_networks || []).some((pn) => pn.toLowerCase().includes(q));
      if (!matchesName && !matchesRegion && !matchesCountry && !matchesPass) return false;
    }

    return true;
  });

  const multiplier = sortOrder === 'asc' ? 1 : -1;
  list.sort((a, b) => {
    if (sortBy === 'snow') {
      const diff = (a.weather?.snowfall_7d_in ?? 0) - (b.weather?.snowfall_7d_in ?? 0);
      return diff * multiplier;
    } else if (sortBy === 'vert') {
      const diff = (a.vertical_drop_ft || 0) - (b.vertical_drop_ft || 0);
      return diff * multiplier;
    } else if (sortBy === 'acres') {
      const heliOnly = showHeliCat && !showDownhill && !showNordic;
      const valA = heliOnly ? (a.tenure_acres || 0) : getEquivalentResortSize(a);
      const valB = heliOnly ? (b.tenure_acres || 0) : getEquivalentResortSize(b);
      const diff = valA - valB;
      return diff * multiplier;
    } else {
      return a.name.localeCompare(b.name) * multiplier;
    }
  });

  return list;
}

/**
 * Filters resorts within visible map viewport bounding box (handles antimeridian wrapping)
 */
export function filterResortsInBounds(
  resorts: SkiResort[],
  viewportBounds: [number, number, number, number] | null
): SkiResort[] {
  if (!viewportBounds) return resorts;
  const [west, south, east, north] = viewportBounds;

  return resorts.filter((r) => {
    const inLng = west <= east ? r.lng >= west && r.lng <= east : r.lng >= west || r.lng <= east;
    const inLat = r.lat >= south && r.lat <= north;
    return inLng && inLat;
  });
}

/**
 * Synchronizes dynamic GeoJSON data sources for global clusters and curated seed resorts
 */
export function syncDynamicMapSources(
  map: MapLibreMap,
  options: {
    allGlobalFeatures: any[];
    showDownhill: boolean;
    showNordic: boolean;
    showHeliCat: boolean;
    showTouring?: boolean;
    effectiveMinVerticalFt: number;
    effectiveMinAcreage: number;
    effectiveMinNordicKm: number;
    selectedPasses: PassNetwork[];
    searchQuery: string;
  }
): void {
  const {
    allGlobalFeatures,
    showDownhill,
    showNordic,
    showHeliCat,
    showTouring = true,
    effectiveMinVerticalFt,
    effectiveMinAcreage,
    effectiveMinNordicKm,
    selectedPasses,
    searchQuery,
  } = options;

  const allowedCats = new Set<string>();
  if (showDownhill) allowedCats.add('downhill');
  if (showNordic) allowedCats.add('nordic');
  if (showHeliCat) allowedCats.add('heli_cat');
  if (showTouring) allowedCats.add('touring');

  // 1. Sync global clustered ski areas source
  const globalSrc = map.getSource(SOURCE_IDS.GLOBAL_SKI_AREAS) as GeoJSONSource;
  if (globalSrc && allGlobalFeatures.length > 0) {
    const filteredFeatures = allGlobalFeatures.filter((f) => {
      const p = f.properties;
      const cat = p.category || 'downhill';
      const isDualNordicMatch =
        cat === 'downhill' &&
        !showDownhill &&
        showNordic &&
        (p.nordic_km || 0) >= Math.max(15, effectiveMinNordicKm);
      if (!allowedCats.has(cat) && !isDualNordicMatch) return false;

      const passes: PassNetwork[] = p.pass_networks && p.pass_networks.length > 0 ? p.pass_networks : ['Independent'];
      const passMatch = passes.some((pn) => selectedPasses.includes(pn));
      if (!passMatch) return false;

      if (cat === 'downhill' && !isDualNordicMatch) {
        const vert = p.vertical_ft || p.vertical_drop_ft || 0;
        if (effectiveMinVerticalFt > 0 && vert < effectiveMinVerticalFt) return false;
        if (effectiveMinAcreage > 0) {
          const equivSize = p.equiv_size_acres ?? getEquivalentResortSize(p);
          if (equivSize < effectiveMinAcreage) return false;
        }
      } else if (cat === 'nordic') {
        if (effectiveMinNordicKm > 0 && ((p.trail_km || 0) < effectiveMinNordicKm)) return false;
      }

      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const matchName = (p.name || '').toLowerCase().includes(q);
        const matchReg = (p.region || '').toLowerCase().includes(q);
        const matchCountry = (p.country || '').toLowerCase().includes(q);
        const matchPass = passes.some((pn) => pn.toLowerCase().includes(q));
        if (!matchName && !matchReg && !matchCountry && !matchPass) return false;
      }
      return true;
    });

    globalSrc.setData({
      type: 'FeatureCollection',
      features: filteredFeatures.filter((f) => !f.properties?.is_flagship),
    });

    const curatedSrc = map.getSource(SOURCE_IDS.RESORTS) as GeoJSONSource;
    if (curatedSrc) {
      curatedSrc.setData({
        type: 'FeatureCollection',
        features: filteredFeatures.filter((f) => !!f.properties?.is_flagship),
      });
    }
  }
}

/**
 * Updates the active selected resort pin and target pulse layer
 */
export function updateSelectedResortPin(
  map: MapLibreMap,
  selectedResort: SkiResort | null
): void {
  const src = map.getSource(SOURCE_IDS.SELECTED_RESORT) as GeoJSONSource;
  if (!src) return;

  if (selectedResort && selectedResort.lng != null && selectedResort.lat != null) {
    const pass = selectedResort.pass_networks?.[0] || 'Independent';
    const passColor = selectedResort.category === 'heli_cat' ? '#C85A32' : (PASS_COLORS[pass] || '#8A847C');
    src.setData({
      type: 'FeatureCollection',
      features: [
        {
          type: 'Feature',
          geometry: {
            type: 'Point',
            coordinates: [selectedResort.lng, selectedResort.lat],
          },
          properties: {
            id: selectedResort.id,
            name: selectedResort.name,
            category: selectedResort.category,
            primary_pass: pass,
            pass_color: passColor,
          },
        },
      ],
    });
  } else {
    src.setData({ type: 'FeatureCollection', features: [] });
  }
}
