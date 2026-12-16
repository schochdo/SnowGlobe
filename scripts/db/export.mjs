import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { DB_PATH, DATA_DIR, applyManualOverrides } from './common.mjs';

function writeFc(relPath, features) {
  const outPath = path.join(DATA_DIR, relPath);
  const fc = { type: 'FeatureCollection', features };
  fs.writeFileSync(outPath, JSON.stringify(fc), 'utf8');
  return features.length;
}

function fmtComma(num) {
  return Math.round(num).toLocaleString('en-US');
}

function exportSkiAreas(db) {
  const rows = db.prepare('SELECT * FROM ski_areas').all();
  const features = rows.map((r) => {
    const props = {
      id: r.id,
      name: r.name,
      country: r.country,
      region: r.region,
      lng: r.lng,
      lat: r.lat,
      category: r.category,
      status: r.status,
      is_closed: Boolean(r.is_closed),
      is_private: Boolean(r.is_private),
      archetype: r.archetype,
      infrastructure: r.infrastructure,
      vertical_ft: r.vertical_ft,
      summit_elev_ft: r.summit_elev_ft,
      base_elev_ft: r.base_elev_ft,
      skiable_acres: r.skiable_acres,
      pass_networks: JSON.parse(r.pass_networks_json || '[]'),
      primary_pass: r.primary_pass,
      pass_color: r.pass_color,
      summary: r.summary ?? '',
      avg_snowfall_in: r.avg_snowfall_in ?? null,
      default_bearing: r.default_bearing,
    };
    if (r.website) props.website = r.website;
    if (r.lift_count != null) props.lift_count = r.lift_count;
    if (r.run_count != null) props.run_count = r.run_count;
    if (r.trail_km != null) props.trail_km = r.trail_km;
    if (r.trail_mi != null) props.trail_mi = r.trail_mi;
    if (r.nordic_km != null) props.nordic_km = r.nordic_km;
    if (r.curated_id != null) props.curated_id = r.curated_id;
    if (r.is_flagship) props.is_flagship = true;
    if (r.equiv_size_acres != null) props.equiv_size_acres = r.equiv_size_acres;
    if (r.merged_curated_only) props._merged_curated_only = true;
    if (r.operation_type != null) props.operation_type = r.operation_type;
    if (r.tenure_acres != null) props.tenure_acres = r.tenure_acres;

    return {
      type: 'Feature',
      geometry: { type: 'Point', coordinates: [r.lng, r.lat] },
      properties: props,
    };
  });
  return writeFc('global_ski_areas.json', features);
}

function exportAlpineHuts(db) {
  const rows = db.prepare('SELECT * FROM alpine_huts ORDER BY sort_key DESC, name ASC').all();
  const features = rows.map((r) => {
    const eleM = r.elevation_m != null ? Math.round(r.elevation_m) : null;
    const eleFt = eleM != null ? (r.elevation_ft != null ? Math.round(r.elevation_ft) : Math.round(eleM * 3.28084)) : null;
    const props = {
      name: r.name,
      tier: r.tier,
      sort_key: r.sort_key ?? (eleM ?? 500),
      label_ft: eleFt != null ? `${r.name} · ${fmtComma(eleFt)}'` : r.name,
      label_m: eleM != null ? `${r.name} · ${fmtComma(eleM)} m` : r.name,
    };
    if (eleM != null) props.elevation_m = eleM;
    if (eleFt != null) props.elevation_ft = eleFt;
    if (r.operator) props.operator = r.operator;
    if (r.country) props.country = r.country;
    if (r.website) props.website = r.website;
    if (r.wikipedia) props.wikipedia = r.wikipedia;

    return {
      type: 'Feature',
      geometry: { type: 'Point', coordinates: [r.lng, r.lat] },
      properties: props,
    };
  });
  return writeFc('alpine_huts.geojson', features);
}

function exportMountainPasses(db) {
  const rows = db.prepare('SELECT * FROM mountain_passes ORDER BY sitelinks DESC, COALESCE(ele_m, 0) DESC').all();
  const features = rows.map((r) => {
    const eleM = r.ele_m != null ? Math.round(r.ele_m) : null;
    const eleFt = eleM != null ? (r.ele_ft != null ? Math.round(r.ele_ft) : Math.round(eleM * 3.28084)) : null;
    const props = {
      name: r.name,
      tier: r.tier,
      sl: r.sitelinks ?? 3,
      label_m: eleM != null ? `⤫ ${r.name} · ${eleM}m` : `⤫ ${r.name}`,
      label_ft: eleFt != null ? `⤫ ${r.name} · ${eleFt}'` : `⤫ ${r.name}`,
    };
    if (eleM != null) props.ele = eleM;
    if (eleFt != null) props.ele_ft = eleFt;

    return {
      type: 'Feature',
      geometry: { type: 'Point', coordinates: [r.lng, r.lat] },
      properties: props,
    };
  });
  // Keep src/data/majorPassNames.ts synchronized so OpenFreeMap saddle labels never duplicate curated major passes
  const uniqueNames = [...new Set(rows.map((r) => String(r.name || '').trim().toLowerCase()).filter(Boolean))].sort();
  const tsPath = path.resolve(DATA_DIR, '../../src/data/majorPassNames.ts');
  fs.writeFileSync(
    tsPath,
    `// Auto-generated from data/snowglobe.sqlite mountain_passes (${uniqueNames.length} unique curated pass names)\nexport const MAJOR_PASS_NAMES_LOWER: string[] = ${JSON.stringify(uniqueNames)};\n`,
    'utf8'
  );
  return writeFc('major_passes.geojson', features);
}

function exportMountainPeaks(db) {
  const rows = db.prepare('SELECT * FROM mountain_peaks ORDER BY elevation_ft DESC, name ASC').all();
  const features = rows.map((r) => {
    const eleM = r.elevation_m != null ? Math.round(r.elevation_m) : null;
    const eleFt = r.elevation_ft != null ? Math.round(r.elevation_ft) : (eleM != null ? Math.round(eleM * 3.28084) : null);
    const fmtFt = eleFt != null ? `${fmtComma(eleFt)}'` : null;
    const fmtM = eleM != null ? `${fmtComma(eleM)} m` : null;
    const props = {
      id: r.id,
      name: r.name,
      elevation_ft: eleFt,
      elevation_m: eleM,
      elevation_formatted_ft: fmtFt,
      elevation_formatted_m: fmtM,
      label_ft: fmtFt ? `▲ ${r.name} · ${fmtFt}` : `▲ ${r.name}`,
      label_m: fmtM ? `▲ ${r.name} · ${fmtM}` : `▲ ${r.name}`,
      label_stacked_ft: fmtFt ? `▲ ${r.name}\n${fmtFt}` : `▲ ${r.name}`,
      label_stacked_m: fmtM ? `▲ ${r.name}\n${fmtM}` : `▲ ${r.name}`,
      sort_key: r.sort_key ?? (50000 - (eleFt ?? 0)),
      continent: r.continent,
      tier: r.tier,
    };
    if (r.geodetic_reconciled) props.geodetic_reconciled = true;
    if (r.dem_elevation_m != null) props.dem_elevation_m = r.dem_elevation_m;
    if (r.dem_elevation_ft != null) props.dem_elevation_ft = r.dem_elevation_ft;

    return {
      type: 'Feature',
      geometry: { type: 'Point', coordinates: [r.lng, r.lat] },
      properties: props,
    };
  });
  return writeFc('major_peaks.geojson', features);
}

function exportWorldHeritage(db) {
  const rows = db.prepare('SELECT * FROM world_heritage_sites ORDER BY sort_key DESC, year ASC').all();
  const features = rows.map((r) => {
    const props = {
      id: r.id,
      name: r.name,
      category: r.category,
      tier: r.tier,
      sort_key: r.sort_key ?? 20,
      url: r.url || `https://whc.unesco.org/en/list/${r.id}`,
    };
    if (r.year != null) props.year = r.year;
    if (r.countries) props.countries = r.countries;
    if (r.summary) props.summary = r.summary;
    if (r.danger) props.danger = true;

    return {
      type: 'Feature',
      geometry: { type: 'Point', coordinates: [r.lng, r.lat] },
      properties: props,
    };
  });
  return writeFc('world_heritage.geojson', features);
}

function exportFireLookouts(db) {
  const rows = db.prepare('SELECT * FROM fire_lookouts ORDER BY name ASC').all();
  const features = rows.map((r) => {
    const eleFt = r.elevation_ft != null ? Math.round(r.elevation_ft) : null;
    const eleM = r.elevation_m != null ? Math.round(r.elevation_m) : (eleFt != null ? Math.round(eleFt * 0.3048) : null);
    const fmtFt = eleFt != null && eleFt > 0 ? `${fmtComma(eleFt)}'` : null;
    const fmtM = eleM != null && eleM > 0 ? `${fmtComma(eleM)} m` : null;
    const props = {
      id: r.id,
      name: r.name,
      elevation_ft: eleFt,
      elevation_m: eleM,
      elevation_formatted_ft: fmtFt,
      elevation_formatted_m: fmtM,
      label_ft: fmtFt ? `⌂ ${r.name} · ${fmtFt}` : `⌂ ${r.name}`,
      label_m: fmtM ? `⌂ ${r.name} · ${fmtM}` : `⌂ ${r.name}`,
      sort_key: r.sort_key ?? (50000 - (eleFt ?? 0)),
      tier: r.tier,
    };
    if (r.agency) props.agency = r.agency;
    props.state = r.state ?? '';
    if (r.status) props.status = r.status;

    return {
      type: 'Feature',
      geometry: { type: 'Point', coordinates: [r.lng, r.lat] },
      properties: props,
    };
  });
  return writeFc('fire_lookouts.geojson', features);
}

function exportWaterBodies(db) {
  const rows = db.prepare('SELECT * FROM water_bodies').all();
  const features = rows.map((r) => ({
    type: 'Feature',
    geometry: { type: 'Point', coordinates: [r.lng, r.lat] },
    properties: { name: r.name, kind: r.kind, tier: r.tier },
  }));
  return writeFc('major_water_bodies.geojson', features);
}

function exportNationalParks(db) {
  const rows = db.prepare('SELECT * FROM national_parks').all();
  const features = rows.map((r) => ({
    type: 'Feature',
    geometry: { type: 'Point', coordinates: [r.lng, r.lat] },
    properties: { name: r.name, tier: r.tier },
  }));
  return writeFc('major_national_parks.geojson', features);
}

function exportLongDistanceTrails(db) {
  const rows = db.prepare('SELECT * FROM long_distance_trails').all();
  const features = rows.map((r) => ({
    type: 'Feature',
    geometry: JSON.parse(r.geometry_json),
    properties: {
      name: r.name,
      short_name: r.short_name,
      kind: r.kind,
      region: r.region,
      length_mi: r.length_mi,
      length_km: r.length_km,
      summary: r.summary,
    },
  }));
  return writeFc('long_distance_trails.geojson', features);
}

function normPlaceKey(s) {
  return String(s || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

function exportGeoPlaces(db) {
  const rows = db.prepare('SELECT * FROM geo_places').all();
  const skiRows = db.prepare('SELECT name, lat, lng FROM ski_areas').all().map((s) => ({
    lat: s.lat,
    lng: s.lng,
    norm: normPlaceKey(s.name),
  }));

  const features = rows.map((r) => {
    const props = {
      name: r.name,
      country: r.country,
      pop: r.pop,
      tier: r.tier,
      kind: r.kind,
      importance: r.importance,
    };
    if (r.state != null) props.state = r.state;

    // Flag Tier 3/4 villages/towns within ~7 km of a ski resort sharing their name
    // so map layers don't print "Vail" + "Vail" or "Kitzbühel" + "Kitzbühel" side-by-side.
    if (r.tier >= 3) {
      const pn = normPlaceKey(r.name);
      if (pn.length >= 3) {
        const isEcho = skiRows.some((s) => {
          if (Math.abs(s.lat - r.lat) > 0.065 || Math.abs(s.lng - r.lng) > 0.09) return false;
          if (s.norm === pn) return true;
          if (r.tier === 4 && pn.length >= 4 && (` ${s.norm} `).includes(` ${pn} `)) return true;
          return false;
        });
        if (isEcho) props.resort_echo = true;
      }
    }

    return {
      type: 'Feature',
      geometry: { type: 'Point', coordinates: [r.lng, r.lat] },
      properties: props,
    };
  });
  return writeFc('geo_reference.geojson', features);
}

const EXPORTERS = {
  ski_areas: exportSkiAreas,
  alpine_huts: exportAlpineHuts,
  mountain_passes: exportMountainPasses,
  mountain_peaks: exportMountainPeaks,
  world_heritage_sites: exportWorldHeritage,
  fire_lookouts: exportFireLookouts,
  water_bodies: exportWaterBodies,
  national_parks: exportNationalParks,
  long_distance_trails: exportLongDistanceTrails,
  geo_places: exportGeoPlaces,
};

function main() {
  if (!fs.existsSync(DB_PATH)) {
    throw new Error(`Database not found at ${DB_PATH}. Run \`npm run db:import\` first.`);
  }
  const onlyArg = process.argv.find((a) => a.startsWith('--only='));
  const onlyTable = onlyArg ? onlyArg.slice('--only='.length).trim() : null;
  if (onlyTable && !EXPORTERS[onlyTable]) {
    throw new Error(`Unknown table "${onlyTable}". Valid choices: ${Object.keys(EXPORTERS).join(', ')}`);
  }

  const db = new DatabaseSync(DB_PATH);
  try {
    const applied = applyManualOverrides(db);
    const targets = onlyTable ? [onlyTable] : Object.keys(EXPORTERS);
    console.log(`Exporting from ${DB_PATH}...`);
    for (const table of targets) {
      const count = EXPORTERS[table](db);
      console.log(`  ${table.padEnd(22)} -> ${String(count).padStart(6)} features`);
    }
    if (applied > 0) {
      console.log(`Ensured ${applied} manual override(s) applied prior to export.`);
    }
  } finally {
    db.close();
  }
}

main();
