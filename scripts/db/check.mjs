import fs from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { DB_PATH } from './common.mjs';

function main() {
  if (!fs.existsSync(DB_PATH)) {
    console.error(`Database not found at ${DB_PATH}. Run \`npm run db:import\` first.`);
    process.exit(1);
  }

  const db = new DatabaseSync(DB_PATH, { readOnly: true });
  try {
    const bytes = fs.statSync(DB_PATH).size;
    console.log(`SQLite Authoring DB: ${DB_PATH} (${(bytes / (1024 * 1024)).toFixed(2)} MB)\n`);

    console.log('=== Table Summary (v_dataset_summary) ===');
    const summary = db.prepare('SELECT table_name, row_count FROM v_dataset_summary').all();
    let totalRows = 0;
    for (const row of summary) {
      totalRows += Number(row.row_count);
      console.log(`  ${row.table_name.padEnd(22)} ${String(row.row_count).padStart(6)}`);
    }
    console.log(`  ${'TOTAL'.padEnd(22)} ${String(totalRows).padStart(6)}\n`);

    const overridesCount = db.prepare('SELECT COUNT(*) AS n FROM manual_overrides').get().n;
    console.log(`Active manual overrides: ${overridesCount}\n`);

    // Hard Integrity Checks
    const hardErrors = [];

    const emptyNameTables = [
      'ski_areas', 'alpine_huts', 'mountain_passes', 'mountain_peaks',
      'world_heritage_sites', 'fire_lookouts', 'water_bodies', 'national_parks',
      'long_distance_trails', 'geo_places',
    ];
    for (const t of emptyNameTables) {
      const n = db.prepare(`SELECT COUNT(*) AS n FROM "${t}" WHERE name IS NULL OR TRIM(name) = ''`).get().n;
      if (n > 0) hardErrors.push(`${t}: ${n} row(s) with empty name`);
    }

    const coordTables = [
      'ski_areas', 'alpine_huts', 'mountain_passes', 'mountain_peaks',
      'world_heritage_sites', 'fire_lookouts', 'water_bodies', 'national_parks', 'geo_places',
    ];
    for (const t of coordTables) {
      const n = db.prepare(
        `SELECT COUNT(*) AS n FROM "${t}" WHERE lng IS NULL OR lat IS NULL OR lng < -180 OR lng > 180 OR lat < -90 OR lat > 90`
      ).get().n;
      if (n > 0) hardErrors.push(`${t}: ${n} row(s) with out-of-range coordinates`);
    }

    const badHutWeb = db.prepare(
      `SELECT COUNT(*) AS n FROM alpine_huts WHERE website IS NOT NULL AND TRIM(website) != '' AND website NOT GLOB 'http*://*'`
    ).get().n;
    if (badHutWeb > 0) hardErrors.push(`alpine_huts: ${badHutWeb} invalid website scheme(s)`);

    const badHutWiki = db.prepare(
      `SELECT COUNT(*) AS n FROM alpine_huts WHERE wikipedia IS NOT NULL AND TRIM(wikipedia) != '' AND wikipedia NOT GLOB 'http*://*'`
    ).get().n;
    if (badHutWiki > 0) hardErrors.push(`alpine_huts: ${badHutWiki} invalid wikipedia scheme(s)`);

    const badWhcUrl = db.prepare(
      `SELECT COUNT(*) AS n FROM world_heritage_sites WHERE url IS NULL OR url NOT GLOB 'http*://*'`
    ).get().n;
    if (badWhcUrl > 0) hardErrors.push(`world_heritage_sites: ${badWhcUrl} invalid url scheme(s)`);

    for (const r of db.prepare('SELECT id, geometry_json FROM long_distance_trails').all()) {
      try {
        const g = JSON.parse(r.geometry_json);
        if (!g || !g.type || !g.coordinates) hardErrors.push(`long_distance_trails(${r.id}): malformed geometry`);
      } catch {
        hardErrors.push(`long_distance_trails(${r.id}): invalid JSON geometry`);
      }
    }

    for (const r of db.prepare('SELECT id, pass_networks_json FROM ski_areas').all()) {
      try {
        const arr = JSON.parse(r.pass_networks_json || '[]');
        if (!Array.isArray(arr)) hardErrors.push(`ski_areas(${r.id}): pass_networks_json not array`);
      } catch {
        hardErrors.push(`ski_areas(${r.id}): invalid pass_networks_json`);
      }
    }

    // Commercial-grade catalog hygiene assertions
    const skiRows = db.prepare('SELECT id, name, category, lat, lng, lift_count, infrastructure, is_flagship, merged_curated_only FROM ski_areas').all();
    for (const r of skiRows) {
      // No uncleaned top-level comma-joined alias lists (commas inside parentheses are allowed)
      const withoutParens = String(r.name || '').replace(/\([^)]*\)/g, '');
      if (withoutParens.includes(',')) {
        hardErrors.push(`ski_areas(${r.id}): uncleaned comma-concatenated resort name "${r.name}"`);
      }
      if (/\b(wypożyczalnia|wypozyczalnia|ski[-\s]+rental)\b/i.test(r.name) && !r.lift_count) {
        hardErrors.push(`ski_areas(${r.id}): commercial rental storefront ghost "${r.name}"`);
      }
      if ((!r.lift_count || r.lift_count === 0) && r.infrastructure === 'Alpine lift network') {
        hardErrors.push(`ski_areas(${r.id}): 0-lift entry falsely labeled "Alpine lift network" ("${r.name}")`);
      }
    }

    // Zero pure non-Latin unromanized labels across all 10 tables
    const nonLatinRe = /[\u0400-\u04FF\u4E00-\u9FFF\u3040-\u30FF\uAC00-\uD7AF\u0370-\u03FF\u10A0-\u10FF\u0600-\u06FF\u0590-\u05FF\u0530-\u058F]/;
    const latinWordRe = /[A-Za-z]{2,}/;
    for (const t of emptyNameTables) {
      for (const r of db.prepare(`SELECT name FROM "${t}"`).all()) {
        if (nonLatinRe.test(r.name) && !latinWordRe.test(r.name)) {
          hardErrors.push(`${t}: unromanized pure non-Latin label "${r.name}"`);
        }
      }
    }

    // Zero exact same-name same-category duplicate pins within 10 km
    for (let i = 0; i < skiRows.length; i++) {
      for (let j = i + 1; j < skiRows.length; j++) {
        const a = skiRows[i], b = skiRows[j];
        if (a.category !== b.category) continue;
        if (a.name.trim().toLowerCase() !== b.name.trim().toLowerCase()) continue;
        const dKm = Math.hypot((a.lat - b.lat) * 111, (a.lng - b.lng) * 111 * Math.cos((a.lat * Math.PI) / 180));
        if (dKm <= 10) {
          hardErrors.push(`ski_areas: duplicate same-name pin "${a.name}" within ${dKm.toFixed(2)} km (${a.id} vs ${b.id})`);
        }
      }
    }

    // Advisory Data-Quality Metrics
    console.log('=== Advisory Quality Metrics ===');
    const hutLinks = db.prepare(`
      SELECT
        SUM(CASE WHEN website IS NOT NULL AND TRIM(website) != '' THEN 1 ELSE 0 END) AS official,
        SUM(CASE WHEN (website IS NULL OR TRIM(website) = '') AND wikipedia IS NOT NULL AND TRIM(wikipedia) != '' THEN 1 ELSE 0 END) AS wiki_only,
        SUM(CASE WHEN (website IS NULL OR TRIM(website) = '') AND (wikipedia IS NULL OR TRIM(wikipedia) = '') THEN 1 ELSE 0 END) AS unlinked
      FROM alpine_huts
    `).get();
    console.log(`  Alpine Huts links       official=${hutLinks.official}, wiki_only=${hutLinks.wiki_only}, unlinked=${hutLinks.unlinked}`);

    const passesMissingEle = db.prepare('SELECT COUNT(*) AS n FROM v_passes_missing_elevation').get().n;
    console.log(`  Passes missing ele_m    ${passesMissingEle}`);

    const peaksMissingEle = db.prepare('SELECT COUNT(*) AS n FROM mountain_peaks WHERE elevation_m IS NULL OR elevation_ft IS NULL').get().n;
    const lookoutsMissingEle = db.prepare('SELECT COUNT(*) AS n FROM fire_lookouts WHERE elevation_ft IS NULL OR elevation_ft <= 0').get().n;
    console.log(`  Peaks missing ele       ${peaksMissingEle}`);
    console.log(`  Lookouts missing ele    ${lookoutsMissingEle}`);

    const heritageCats = db.prepare('SELECT * FROM v_heritage_by_category ORDER BY site_count DESC').all();
    console.log(
      `  UNESCO breakdown        ${heritageCats.map((c) => `${c.category}=${c.site_count} (danger=${c.danger_count})`).join(', ')}`
    );

    const htmlEntityCheck = db.prepare(`
      SELECT
        (SELECT COUNT(*) FROM ski_areas WHERE name LIKE '%&amp;%' OR summary LIKE '%&amp;%') +
        (SELECT COUNT(*) FROM fire_lookouts WHERE agency LIKE '%&amp;%' OR name LIKE '%&amp;%') +
        (SELECT COUNT(*) FROM alpine_huts WHERE name LIKE '%&amp;%' OR operator LIKE '%&amp;%') +
        (SELECT COUNT(*) FROM world_heritage_sites WHERE name LIKE '%&amp;%' OR summary LIKE '%&amp;%') AS n
    `).get().n;
    console.log(`  Records w/ HTML "&amp;" ${htmlEntityCheck}\n`);
    if (htmlEntityCheck > 0) {
      hardErrors.push(`${htmlEntityCheck} record(s) still contain raw HTML "&amp;" entities`);
    }

    if (hardErrors.length > 0) {
      console.error('HARD INTEGRITY FAILURES:');
      for (const err of hardErrors) console.error('  -', err);
      process.exit(1);
    }

    console.log('Integrity check PASSED (0 hard errors).');
  } finally {
    db.close();
  }
}

main();
