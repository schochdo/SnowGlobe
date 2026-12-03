import fs from 'fs';
import path from 'path';
import { GLOBAL_SKI_ATLAS } from '../src/data/resorts';
import { HELI_CAT_OPERATIONS } from '../src/data/heliCat';
import {
  PASS_COLORS,
  cleanNameForMatching,
  getSignificantTokens,
  getEquivalentResortSize,
} from '../src/utils/classification';
import { isDuplicateAgainstCurated, buildCuratedSeedIndex } from '../src/services/resorts/deduplication';

const GLOBAL_PATH = path.resolve(process.cwd(), 'public/data/global_ski_areas.json');
const raw = JSON.parse(fs.readFileSync(GLOBAL_PATH, 'utf8'));

// Strip any previously merged heli_cat entries so the script is 100% idempotent
const baseFeatures: any[] = raw.features.filter((f: any) => {
  const p = f.properties || {};
  return p.category !== 'heli_cat' && !p._merged_curated_only;
});

let matchedFlagships = 0;
let appendedFlagships = 0;

// 1. Merge GLOBAL_SKI_ATLAS flagship overrides directly onto matching OpenSkiData downhill features
for (const r of GLOBAL_SKI_ATLAS) {
  const seed = buildCuratedSeedIndex([r]);
  const rCat = r.category || 'downhill';

  // Find best matching feature in baseFeatures of the same category
  let bestIdx = -1;
  let bestDist = Infinity;

  for (let i = 0; i < baseFeatures.length; i++) {
    const f = baseFeatures[i];
    const p = f.properties || {};
    if ((p.category || 'downhill') !== rCat) continue;
    const pt = f.geometry?.coordinates;
    if (!Array.isArray(pt) || typeof pt[0] !== 'number') continue;

    const cand = {
      cleanName: cleanNameForMatching(p.name || ''),
      tokens: getSignificantTokens(p.name || ''),
      lat: pt[1],
      lng: pt[0],
      category: rCat,
    };

    if (isDuplicateAgainstCurated(cand, seed)) {
      const d = Math.hypot(pt[1] - r.lat, pt[0] - r.lng);
      if (d < bestDist) {
        bestDist = d;
        bestIdx = i;
      }
    }
  }

  const primaryPass = r.pass_networks?.[0] || 'Independent';
  const passColor = PASS_COLORS[primaryPass as keyof typeof PASS_COLORS] || '#8A847C';

  if (bestIdx >= 0) {
    matchedFlagships++;
    const existing = baseFeatures[bestIdx];
    const p = existing.properties;
    // Use curated base lodge / village coordinates so the area marker sits at the base village
    existing.geometry = { type: 'Point', coordinates: [r.lng, r.lat] };
    // Keep existing OpenSkiData SHA-1 id so public/data/trails/<id>.json links automatically
    existing.properties = {
      ...p,
      curated_id: r.id,
      is_flagship: true,
      name: r.name,
      region: r.region || p.region,
      country: r.country || p.country,
      lng: r.lng,
      lat: r.lat,
      category: rCat,
      vertical_ft: r.vertical_drop_ft || p.vertical_ft || 0,
      summit_elev_ft: r.summit_elev_ft || p.summit_elev_ft || 0,
      base_elev_ft: r.base_elev_ft || p.base_elev_ft || 0,
      skiable_acres: typeof r.skiable_acres === 'number' ? r.skiable_acres : (p.skiable_acres || 0),
      trail_km: typeof r.trail_km === 'number' ? r.trail_km : p.trail_km,
      trail_mi: typeof r.trail_km === 'number' ? Math.round(r.trail_km * 0.621371 * 10) / 10 : p.trail_mi,
      avg_snowfall_in: r.avg_snowfall_in ?? p.avg_snowfall_in ?? null,
      pass_networks: r.pass_networks && r.pass_networks.length > 0 ? r.pass_networks : p.pass_networks,
      primary_pass: primaryPass,
      pass_color: passColor,
      archetype: r.archetype || p.archetype,
      infrastructure: r.infrastructure || p.infrastructure,
      summary: r.summary || p.summary || '',
      website: r.website || p.website || '',
      default_bearing: r.default_bearing ?? p.default_bearing,
    };
    existing.properties.equiv_size_acres = getEquivalentResortSize({
      country: existing.properties.country,
      skiable_acres: existing.properties.skiable_acres || 0,
      trail_km: existing.properties.trail_km,
      run_count: existing.properties.run_count,
      category: existing.properties.category,
    });
  } else {
    appendedFlagships++;
    const equivSize = getEquivalentResortSize({
      skiable_acres: r.skiable_acres || 0,
      trail_km: r.trail_km,
    });
    baseFeatures.push({
      type: 'Feature',
      geometry: { type: 'Point', coordinates: [r.lng, r.lat] },
      properties: {
        id: r.id,
        curated_id: r.id,
        is_flagship: true,
        _merged_curated_only: true,
        name: r.name,
        region: r.region,
        country: r.country,
        lng: r.lng,
        lat: r.lat,
        category: rCat,
        status: 'operating',
        is_closed: false,
        is_private: false,
        vertical_ft: r.vertical_drop_ft || 0,
        summit_elev_ft: r.summit_elev_ft || 0,
        base_elev_ft: r.base_elev_ft || 0,
        skiable_acres: r.skiable_acres || 0,
        trail_km: r.trail_km,
        trail_mi: typeof r.trail_km === 'number' ? Math.round(r.trail_km * 0.621371 * 10) / 10 : undefined,
        equiv_size_acres: equivSize,
        avg_snowfall_in: r.avg_snowfall_in ?? null,
        pass_networks: r.pass_networks || ['Independent'],
        primary_pass: primaryPass,
        pass_color: passColor,
        archetype: r.archetype || 'Alpine Ski Area',
        infrastructure: r.infrastructure || '',
        summary: r.summary || '',
        website: r.website || '',
        default_bearing: r.default_bearing,
      },
    });
  }
}

// 2. Append all HELI_CAT_OPERATIONS as unified heli_cat records
for (const h of HELI_CAT_OPERATIONS) {
  const primaryPass = h.pass_networks?.[0] || 'Independent';
  const passColor = PASS_COLORS[primaryPass as keyof typeof PASS_COLORS] || '#8A847C';
  baseFeatures.push({
    type: 'Feature',
    geometry: { type: 'Point', coordinates: [h.lng, h.lat] },
    properties: {
      id: h.id,
      curated_id: h.id,
      is_flagship: true,
      name: h.name,
      region: h.region,
      country: h.country,
      lng: h.lng,
      lat: h.lat,
      category: 'heli_cat',
      operation_type: h.operation_type || 'heli_ski',
      status: 'operating',
      is_closed: false,
      is_private: false,
      vertical_ft: h.vertical_drop_ft || 0,
      summit_elev_ft: h.summit_elev_ft || 0,
      base_elev_ft: h.base_elev_ft || 0,
      skiable_acres: 0,
      tenure_acres: h.tenure_acres || 0,
      equiv_size_acres: 0,
      avg_snowfall_in: h.avg_snowfall_in ?? null,
      pass_networks: h.pass_networks || ['Independent'],
      primary_pass: primaryPass,
      pass_color: passColor,
      archetype: h.archetype || 'Cat & Heli',
      infrastructure: h.infrastructure || '',
      summary: h.summary || '',
      website: h.website || '',
      default_bearing: h.default_bearing,
    },
  });
}

fs.writeFileSync(
  GLOBAL_PATH,
  JSON.stringify({ type: 'FeatureCollection', features: baseFeatures })
);

console.log(
  `Unified global_ski_areas.json: ${baseFeatures.length} total features (${matchedFlagships} flagships merged onto OpenSkiData IDs, ${appendedFlagships} standalone flagships appended, ${HELI_CAT_OPERATIONS.length} heli/cat operators appended).`
);
