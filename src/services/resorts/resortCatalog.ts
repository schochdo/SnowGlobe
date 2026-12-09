import type { SkiResort, PassNetwork, ResortWeatherData } from '../../types';
import type { GlobalSkiAreasResult } from './types';
import { extractPointCoordinates } from '../../utils/geometry';
import {
  cleanResortName,
  classifySkiFeature,
  getEquivalentResortSize,
  PASS_COLORS,
} from '../../utils/classification';
import { getStaticDataUrl } from '../../utils/url';
import { getInitialWeather, getNeutralWeather } from '../weather';
import {
  isDefunctOrClosed,
  isGhostOrZeroInfra,
  sanitizeWebsiteUrl,
} from './deduplication';

/**
 * Initial state before the unified global_ski_areas.json catalog finishes loading.
 */
export function buildInitialResorts(): SkiResort[] {
  return [];
}

/**
 * Ingests the unified global_ski_areas.json catalog (which already includes flagship overrides
 * and heli/cat operations merged at build time) with zero runtime deduplication.
 */
export async function fetchGlobalSkiAreas(): Promise<GlobalSkiAreasResult> {
  // Load local unified JSON first, fallback to CDN
  let data: any = null;
  try {
    const localRes = await fetch(getStaticDataUrl('data/global_ski_areas.json'));
    if (localRes.ok) data = await localRes.json();
  } catch (_) {}

  if (!data) {
    const remoteRes = await fetch('https://tiles.openskimap.org/geojson/ski_areas.geojson');
    if (remoteRes.ok) data = await remoteRes.json();
  }

  if (!data || !data.features) {
    return {
      features: [],
      resorts: [],
      counts: { downhill: 0, nordic: 0, heli_cat: 0, touring: 0 },
    };
  }

  const features: any[] = [];
  let dhTotal = 0;
  let nordTotal = 0;
  let heliCatTotal = 0;

  for (const f of data.features) {
    const pt = extractPointCoordinates(f.geometry);
    if (!pt) continue;
    const p = f.properties;
    if (!p || !p.name) continue;

    const rawName = p.name ? String(p.name).trim() : '';
    const pName = cleanResortName(rawName);
    const pNameLower = pName.toLowerCase();

    // 1. Exclude closed, defunct, or historic areas
    if (isDefunctOrClosed(p, pNameLower)) {
      continue;
    }

    // 2. Exclude zero-infrastructure ghost entries (never drop curated flagships or heli_cat)
    const hasSite = !!p.website && typeof p.website === 'string' && p.website.trim().length > 0;
    if (!p.is_flagship && isGhostOrZeroInfra(p, hasSite)) {
      continue;
    }

    // 3. URL and property classification
    const cleanSite = sanitizeWebsiteUrl(p.website);
    const place = p.places?.[0]?.localized?.en;
    const country = place?.country || p.country || '';
    const region = place?.region || p.region || '';
    const classified = p.category === 'heli_cat'
      ? {
          category: 'heli_cat' as const,
          archetype: p.archetype || 'Cat & Heli',
          infrastructure: p.infrastructure || 'Heli / Cat Operation',
          cleanedVertFt: p.vertical_ft || 0,
          cleanedSummitFt: p.summit_elev_ft || 0,
          cleanedBaseFt: p.base_elev_ft || 0,
        }
      : classifySkiFeature(p, pt);

    const rVert = p.vertical_ft || classified.cleanedVertFt || 0;
    const rAcres = classified.category === 'nordic' || classified.category === 'heli_cat' ? 0 : (p.skiable_acres || 0);
    const equivSizeAcres = getEquivalentResortSize({
      country,
      skiable_acres: rAcres,
      trail_km: p.trail_km || null,
      run_count: p.run_count || null,
      category: classified.category,
    });

    if (classified.category === 'downhill') dhTotal++;
    else if (classified.category === 'nordic') nordTotal++;
    else if (classified.category === 'heli_cat') heliCatTotal++;
    if (classified.category === 'downhill' && (p.nordic_km || 0) >= 15) nordTotal++;

    const rawPassNets = (p.pass_networks && p.pass_networks.length > 0 ? p.pass_networks : ['Independent']) as PassNetwork[];
    const passNets = rawPassNets.length > 1 && rawPassNets.includes('Independent')
      ? rawPassNets.filter((net) => net !== 'Independent')
      : rawPassNets;
    const primaryPass = passNets[0] || 'Independent';
    const passColor = classified.category === 'heli_cat' ? '#C85A32' : (PASS_COLORS[primaryPass] || '#8A847C');

    features.push({
      type: 'Feature',
      geometry: { type: 'Point', coordinates: pt },
      properties: {
        ...p,
        id: p.id,
        curated_id: p.curated_id,
        is_flagship: !!p.is_flagship,
        name: pName,
        country,
        region,
        lng: pt[0],
        lat: pt[1],
        category: classified.category,
        archetype: p.archetype || classified.archetype,
        infrastructure: p.infrastructure || classified.infrastructure || 'Ski area',
        vertical_drop_ft: rVert,
        vertical_ft: rVert,
        summit_elev_ft: p.summit_elev_ft || classified.cleanedSummitFt || 0,
        base_elev_ft: p.base_elev_ft || classified.cleanedBaseFt || 0,
        skiable_acres: rAcres,
        tenure_acres: p.tenure_acres || undefined,
        operation_type: p.operation_type || undefined,
        equiv_size_acres: equivSizeAcres,
        website: cleanSite,
        trail_km: p.trail_km || null,
        trail_mi: p.trail_mi || null,
        nordic_km: p.nordic_km ?? null,
        pass_networks: passNets,
        primary_pass: primaryPass,
        pass_color: passColor,
        avg_snowfall_in: p.avg_snowfall_in || null,
      },
    });
  }

  // Compile typed SkiResort items
  const resorts: SkiResort[] = features.map((f) => {
    const props = f.properties;
    return {
      id: props.id,
      curated_id: props.curated_id,
      is_flagship: !!props.is_flagship,
      name: props.name,
      country: props.country,
      region: props.region,
      lng: props.lng,
      lat: props.lat,
      default_bearing: props.default_bearing || (props.lat < 0 ? 0 : 180),
      category: props.category,
      operation_type: props.operation_type,
      archetype: props.archetype,
      infrastructure: props.infrastructure,
      vertical_drop_ft: props.vertical_ft || 0,
      summit_elev_ft: props.summit_elev_ft || 0,
      base_elev_ft: props.base_elev_ft || 0,
      skiable_acres: props.category === 'nordic' || props.category === 'heli_cat' ? 0 : (props.skiable_acres || 0),
      tenure_acres: props.tenure_acres,
      pass_networks: (props.pass_networks && props.pass_networks.length > 0 ? props.pass_networks : ['Independent']) as PassNetwork[],
      summary: props.summary || '',
      website: props.website || '',
      lift_count: props.lift_count || null,
      run_count: props.run_count || null,
      trail_km: props.trail_km || null,
      trail_mi: props.trail_mi || null,
      nordic_km: props.nordic_km ?? null,
      avg_snowfall_in: props.avg_snowfall_in || null,
    };
  });

  return {
    features,
    resorts,
    counts: {
      downhill: dhTotal,
      nordic: nordTotal,
      heli_cat: heliCatTotal,
      touring: 0,
    },
  };
}

/**
 * Merges freshly ingested unified resorts with existing resorts, preserving cached weather states.
 */
export function mergeResortsWithWeather(
  prevResorts: SkiResort[],
  globalResortItems: SkiResort[]
): SkiResort[] {
  const weatherMap = new Map<string, ResortWeatherData>();
  prevResorts.forEach((r) => {
    if (r.weather) weatherMap.set(r.id, r.weather);
  });

  return globalResortItems.map((r) => ({
    ...r,
    weather: weatherMap.get(r.id) || (r.is_flagship ? getInitialWeather(r) : getNeutralWeather(r)),
  }));
}
