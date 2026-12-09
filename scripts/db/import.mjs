import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import {
  DB_PATH,
  SCHEMA_PATH,
  DATA_DIR,
  stableId,
  applyManualOverrides,
  compactSingleFile,
} from './common.mjs';

function readJson(relPath) {
  return JSON.parse(fs.readFileSync(path.join(DATA_DIR, relPath), 'utf8'));
}

function countTrailGeom(geom) {
  if (!geom || !geom.coordinates) return { segmentCount: 0, pointCount: 0 };
  if (geom.type === 'LineString') {
    return { segmentCount: 1, pointCount: geom.coordinates.length };
  }
  if (geom.type === 'MultiLineString') {
    let points = 0;
    for (const seg of geom.coordinates) points += seg.length;
    return { segmentCount: geom.coordinates.length, pointCount: points };
  }
  return { segmentCount: 0, pointCount: 0 };
}

function importSkiAreas(db) {
  const fc = readJson('global_ski_areas.json');
  db.exec('DELETE FROM ski_areas;');
  const stmt = db.prepare(`
    INSERT INTO ski_areas (
      id, name, country, region, lng, lat, category, status, is_closed, is_private,
      archetype, infrastructure, vertical_ft, summit_elev_ft, base_elev_ft, skiable_acres,
      pass_networks_json, primary_pass, pass_color, summary, website, lift_count, run_count,
      avg_snowfall_in, default_bearing, trail_km, trail_mi, nordic_km, curated_id, is_flagship,
      equiv_size_acres, merged_curated_only, operation_type, tenure_acres
    ) VALUES (
      ?, ?, ?, ?, ?, ?, ?, ?, ?, ?,
      ?, ?, ?, ?, ?, ?,
      ?, ?, ?, ?, ?, ?, ?,
      ?, ?, ?, ?, ?, ?, ?,
      ?, ?, ?, ?
    )
  `);
  const seen = new Set();
  for (const f of fc.features) {
    const p = f.properties || {};
    const [glng, glat] = f.geometry?.coordinates || [p.lng, p.lat];
    const lng = p.lng ?? glng;
    const lat = p.lat ?? glat;
    const id = p.id && !seen.has(p.id) ? (seen.add(p.id), String(p.id)) : stableId('ski', p.name, lng, lat, seen);
    stmt.run(
      id,
      String(p.name || 'Unnamed Ski Area'),
      p.country ?? null,
      p.region ?? null,
      Number(lng),
      Number(lat),
      p.category ?? null,
      p.status ?? null,
      p.is_closed ? 1 : 0,
      p.is_private ? 1 : 0,
      p.archetype ?? null,
      p.infrastructure ?? null,
      p.vertical_ft ?? null,
      p.summit_elev_ft ?? null,
      p.base_elev_ft ?? null,
      p.skiable_acres ?? null,
      JSON.stringify(p.pass_networks || []),
      p.primary_pass ?? null,
      p.pass_color ?? null,
      p.summary ?? null,
      p.website ?? null,
      p.lift_count ?? null,
      p.run_count ?? null,
      p.avg_snowfall_in ?? null,
      p.default_bearing ?? null,
      p.trail_km ?? null,
      p.trail_mi ?? null,
      p.nordic_km ?? null,
      p.curated_id ?? null,
      p.is_flagship ? 1 : 0,
      p.equiv_size_acres ?? null,
      p._merged_curated_only ? 1 : 0,
      p.operation_type ?? null,
      p.tenure_acres ?? null
    );
  }
  return fc.features.length;
}

function importAlpineHuts(db) {
  const fc = readJson('alpine_huts.geojson');
  db.exec('DELETE FROM alpine_huts;');
  const stmt = db.prepare(`
    INSERT INTO alpine_huts (
      id, name, lng, lat, elevation_m, elevation_ft, country, operator, website, wikipedia, tier, sort_key
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  const seen = new Set();
  for (const f of fc.features) {
    const p = f.properties || {};
    const [lng, lat] = f.geometry.coordinates;
    const id = stableId('hut', p.name, lng, lat, seen);
    stmt.run(
      id,
      String(p.name || ''),
      Number(lng),
      Number(lat),
      p.elevation_m ?? null,
      p.elevation_ft ?? null,
      p.country ?? null,
      p.operator ?? null,
      p.website ?? null,
      p.wikipedia ?? null,
      Number(p.tier ?? 3),
      p.sort_key ?? null
    );
  }
  return fc.features.length;
}

function importMountainPasses(db) {
  const fc = readJson('major_passes.geojson');
  db.exec('DELETE FROM mountain_passes;');
  const stmt = db.prepare(`
    INSERT INTO mountain_passes (id, name, lng, lat, ele_m, ele_ft, tier, sitelinks)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `);
  const seen = new Set();
  for (const f of fc.features) {
    const p = f.properties || {};
    const [lng, lat] = f.geometry.coordinates;
    const id = stableId('pass', p.name, lng, lat, seen);
    stmt.run(
      id,
      String(p.name || ''),
      Number(lng),
      Number(lat),
      p.ele ?? null,
      p.ele_ft ?? null,
      Number(p.tier ?? 3),
      p.sl ?? null
    );
  }
  return fc.features.length;
}

function importMountainPeaks(db) {
  const fc = readJson('major_peaks.geojson');
  db.exec('DELETE FROM mountain_peaks;');
  const stmt = db.prepare(`
    INSERT INTO mountain_peaks (
      id, name, lng, lat, elevation_m, elevation_ft, continent, tier, sort_key,
      geodetic_reconciled, dem_elevation_m, dem_elevation_ft
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  const seen = new Set();
  for (const f of fc.features) {
    const p = f.properties || {};
    const [lng, lat] = f.geometry.coordinates;
    const id = p.id && !seen.has(p.id) ? (seen.add(p.id), String(p.id)) : stableId('peak', p.name, lng, lat, seen);
    stmt.run(
      id,
      String(p.name || ''),
      Number(lng),
      Number(lat),
      p.elevation_m ?? null,
      p.elevation_ft ?? null,
      p.continent ?? null,
      Number(p.tier ?? 3),
      p.sort_key ?? null,
      p.geodetic_reconciled ? 1 : 0,
      p.dem_elevation_m ?? null,
      p.dem_elevation_ft ?? null
    );
  }
  return fc.features.length;
}

function importWorldHeritage(db) {
  const fc = readJson('world_heritage.geojson');
  db.exec('DELETE FROM world_heritage_sites;');
  const stmt = db.prepare(`
    INSERT INTO world_heritage_sites (
      id, name, lng, lat, category, year, countries, summary, url, danger, tier, sort_key
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  const seen = new Set();
  for (const f of fc.features) {
    const p = f.properties || {};
    const [lng, lat] = f.geometry.coordinates;
    const id = p.id && !seen.has(String(p.id)) ? (seen.add(String(p.id)), String(p.id)) : stableId('whc', p.name, lng, lat, seen);
    stmt.run(
      id,
      String(p.name || ''),
      Number(lng),
      Number(lat),
      String(p.category || 'Cultural'),
      p.year ?? null,
      p.countries ?? null,
      p.summary ?? null,
      p.url ?? null,
      p.danger ? 1 : 0,
      Number(p.tier ?? 3),
      p.sort_key ?? null
    );
  }
  return fc.features.length;
}

function importFireLookouts(db) {
  const fc = readJson('fire_lookouts.geojson');
  db.exec('DELETE FROM fire_lookouts;');
  const stmt = db.prepare(`
    INSERT INTO fire_lookouts (
      id, name, lng, lat, elevation_m, elevation_ft, agency, state, status, tier, sort_key
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  const seen = new Set();
  for (const f of fc.features) {
    const p = f.properties || {};
    const [lng, lat] = f.geometry.coordinates;
    const id = p.id && !seen.has(p.id) ? (seen.add(p.id), String(p.id)) : stableId('lookout', p.name, lng, lat, seen);
    stmt.run(
      id,
      String(p.name || ''),
      Number(lng),
      Number(lat),
      p.elevation_m ?? null,
      p.elevation_ft ?? null,
      p.agency ?? null,
      p.state ?? null,
      p.status ?? null,
      Number(p.tier ?? 3),
      p.sort_key ?? null
    );
  }
  return fc.features.length;
}

function importWaterBodies(db) {
  const fc = readJson('major_water_bodies.geojson');
  db.exec('DELETE FROM water_bodies;');
  const stmt = db.prepare(`
    INSERT INTO water_bodies (id, name, lng, lat, kind, tier) VALUES (?, ?, ?, ?, ?, ?)
  `);
  const seen = new Set();
  for (const f of fc.features) {
    const p = f.properties || {};
    const [lng, lat] = f.geometry.coordinates;
    const id = stableId('water', p.name, lng, lat, seen);
    stmt.run(id, String(p.name || ''), Number(lng), Number(lat), String(p.kind || 'sea'), Number(p.tier ?? 1));
  }
  return fc.features.length;
}

function importNationalParks(db) {
  const fc = readJson('major_national_parks.geojson');
  db.exec('DELETE FROM national_parks;');
  const stmt = db.prepare(`
    INSERT INTO national_parks (id, name, lng, lat, tier) VALUES (?, ?, ?, ?, ?)
  `);
  const seen = new Set();
  for (const f of fc.features) {
    const p = f.properties || {};
    const [lng, lat] = f.geometry.coordinates;
    const id = stableId('park', p.name, lng, lat, seen);
    stmt.run(id, String(p.name || ''), Number(lng), Number(lat), Number(p.tier ?? 1));
  }
  return fc.features.length;
}

function importLongDistanceTrails(db) {
  const fc = readJson('long_distance_trails.geojson');
  db.exec('DELETE FROM long_distance_trails;');
  const stmt = db.prepare(`
    INSERT INTO long_distance_trails (
      id, name, short_name, kind, region, length_mi, length_km, summary, geometry_json, segment_count, point_count
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  const seen = new Set();
  for (const f of fc.features) {
    const p = f.properties || {};
    const id = stableId('trail', p.short_name || p.name, null, null, seen);
    const { segmentCount, pointCount } = countTrailGeom(f.geometry);
    stmt.run(
      id,
      String(p.name || ''),
      p.short_name ?? null,
      String(p.kind || 'scenic'),
      p.region ?? null,
      p.length_mi ?? null,
      p.length_km ?? null,
      p.summary ?? null,
      JSON.stringify(f.geometry),
      segmentCount,
      pointCount
    );
  }
  return fc.features.length;
}

function importGeoPlaces(db) {
  const fc = readJson('geo_reference.geojson');
  db.exec('DELETE FROM geo_places;');
  const stmt = db.prepare(`
    INSERT INTO geo_places (id, name, country, state, lng, lat, pop, tier, kind, importance)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  const seen = new Set();
  for (const f of fc.features) {
    const p = f.properties || {};
    const [lng, lat] = f.geometry.coordinates;
    const id = stableId('place', p.name, lng, lat, seen);
    stmt.run(
      id,
      String(p.name || ''),
      p.country ?? null,
      p.state ?? null,
      Number(lng),
      Number(lat),
      p.pop ?? null,
      Number(p.tier ?? 3),
      p.kind ?? null,
      p.importance ?? null
    );
  }
  return fc.features.length;
}

function main() {
  fs.mkdirSync(path.dirname(DB_PATH), { recursive: true });
  const schemaSql = fs.readFileSync(SCHEMA_PATH, 'utf8');
  const db = new DatabaseSync(DB_PATH);

  try {
    db.exec(schemaSql);
    db.exec('BEGIN;');
    const counts = {
      ski_areas: importSkiAreas(db),
      alpine_huts: importAlpineHuts(db),
      mountain_passes: importMountainPasses(db),
      mountain_peaks: importMountainPeaks(db),
      world_heritage_sites: importWorldHeritage(db),
      fire_lookouts: importFireLookouts(db),
      water_bodies: importWaterBodies(db),
      national_parks: importNationalParks(db),
      long_distance_trails: importLongDistanceTrails(db),
      geo_places: importGeoPlaces(db),
    };
    const overridesApplied = applyManualOverrides(db);
    db.prepare(`INSERT OR REPLACE INTO db_meta (key, value) VALUES (?, ?)`).run('last_import_at', new Date().toISOString());
    db.prepare(`INSERT OR REPLACE INTO db_meta (key, value) VALUES (?, ?)`).run('schema_version', '1');
    db.exec('COMMIT;');

    compactSingleFile(db);

    const bytes = fs.statSync(DB_PATH).size;
    console.log(`Imported into ${DB_PATH} (${(bytes / (1024 * 1024)).toFixed(2)} MB)`);
    for (const [table, count] of Object.entries(counts)) {
      console.log(`  ${table.padEnd(22)} ${String(count).padStart(6)} rows`);
    }
    if (overridesApplied > 0) {
      console.log(`Re-applied ${overridesApplied} manual override(s).`);
    }
  } catch (err) {
    try {
      db.exec('ROLLBACK;');
    } catch {}
    throw err;
  } finally {
    db.close();
  }
}

main();
