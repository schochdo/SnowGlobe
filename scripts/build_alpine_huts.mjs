#!/usr/bin/env node
/**
 * scripts/build_alpine_huts.mjs
 *
 * Builds `public/data/alpine_huts.geojson` from:
 *   1. Wikidata global `Q182676` (mountain huts / alpine refuges) with SI-normalized elevation
 *   2. Wikidata club networks (AMC White Mountain High Huts, Alpine Club of Canada, DNT Norway)
 *   3. Official 10th Mountain Division Hut Association directory (`https://huts.org/the-huts/`)
 *      covering Colorado's 10th Mountain, Braun, Summit, and Grand Huts
 *
 * Deduplicates spatially (< 120 m), assigns regional spatial-dominance tiers
 * (Tier 1: 35 km, Tier 2: 10 km, Tier 3: all remaining), and pre-formats
 * unit-aware labels (`label_ft`, `label_m`).
 */

import fs from 'fs';
import path from 'path';
import { execFileSync } from 'child_process';

const SPARQL_ENDPOINT = 'https://query.wikidata.org/sparql';

const EXCLUDE_NAME_RE = /\b(picnic|campground|comfort station|restroom|toilet|power station|power plant|parking|trailhead|bus stop|railway|station)\b/i;

function runSparql(query) {
  const raw = execFileSync(
    'curl',
    [
      '-4',
      '-sS',
      '--compressed',
      '--max-time',
      '45',
      '-H',
      'Accept: application/sparql-results+json',
      '-H',
      'User-Agent: SnowGlobe/1.0',
      '--data-urlencode',
      `query=${query}`,
      SPARQL_ENDPOINT,
    ],
    { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 }
  );
  const parsed = JSON.parse(raw);
  return parsed?.results?.bindings || [];
}

function parseWktPoint(wkt) {
  if (!wkt) return null;
  const m = wkt.match(/Point\(([-\d.]+)\s+([-\d.]+)\)/i);
  if (!m) return null;
  const lng = parseFloat(m[1]);
  const lat = parseFloat(m[2]);
  if (!Number.isFinite(lng) || !Number.isFinite(lat)) return null;
  if (lng < -180 || lng > 180 || lat < -90 || lat > 90) return null;
  return [Math.round(lng * 100000) / 100000, Math.round(lat * 100000) / 100000];
}

function distMeters(a, b) {
  const dLat = (b[1] - a[1]) * 111320;
  const dLng = (b[0] - a[0]) * 111320 * Math.cos(((a[1] + b[1]) / 2) * (Math.PI / 180));
  return Math.hypot(dLat, dLng);
}

function decodeHtml(str) {
  return str
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#0?39;|&apos;/g, "'")
    .replace(/&ndash;/g, '–')
    .replace(/&mdash;/g, '—')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/\s+/g, ' ')
    .trim();
}

function fetchUrl(url) {
  return execFileSync(
    'curl',
    ['-4', '-sS', '-L', '--compressed', '--max-time', '20', '-H', 'User-Agent: SnowGlobe/1.0', url],
    { encoding: 'utf8', maxBuffer: 16 * 1024 * 1024 }
  );
}

function fetchColoradoHuts() {
  const huts = [];
  let html = '';
  try {
    html = fetchUrl('https://huts.org/the-huts/');
  } catch (err) {
    console.warn('Warning: failed to fetch huts.org index:', err.message);
    return huts;
  }

  const urls = Array.from(
    new Set(
      (html.match(/https:\/\/huts\.org\/hut\/[a-z0-9\-/]+\//gi) || []).filter(
        (u) => !u.endsWith('/hut/')
      )
    )
  );

  for (const url of urls) {
    try {
      const page = fetchUrl(url);
      const coordMatch = page.match(/class="copy-me">\s*([-\d.]+)\s*,\s*([-\d.]+)\s*<\/span>/i);
      if (!coordMatch) continue;
      const lat = parseFloat(coordMatch[1]);
      const lng = parseFloat(coordMatch[2]);
      if (!Number.isFinite(lat) || !Number.isFinite(lng)) continue;

      const titleMatch = page.match(/<title>([^<]+)<\/title>/i);
      let name = titleMatch ? decodeHtml(titleMatch[1].split(' - 10th Mountain')[0]) : '';
      if (!name || /page not found/i.test(name)) continue;

      const eleMatch = page.match(/Hut Elevation[\s\S]{0,180}?<p[^>]*>\s*([\d,]+)\s*'/i);
      const elevFt = eleMatch ? parseInt(eleMatch[1].replace(/,/g, ''), 10) : null;
      const elevM = elevFt && Number.isFinite(elevFt) ? Math.round(elevFt * 0.3048) : null;

      huts.push({
        id: `hutsorg:${url.replace(/^https:\/\/huts\.org\/hut\/|\/$/g, '')}`,
        name,
        coords: [Math.round(lng * 100000) / 100000, Math.round(lat * 100000) / 100000],
        elevation_m: elevM,
        elevation_ft: elevFt,
        operator: '10th Mountain Division Hut Association',
        country: 'United States',
        website: url,
      });
    } catch (_) {
      // skip individual timeout
    }
  }
  return huts;
}

async function main() {
  const candidates = new Map();

  const upsertCandidate = (rec) => {
    if (!rec.name || /^Q\d+$/.test(rec.name) || EXCLUDE_NAME_RE.test(rec.name)) return;
    if (!rec.coords) return;
    const prev = candidates.get(rec.id);
    if (!prev) {
      candidates.set(rec.id, rec);
      return;
    }
    if (!prev.elevation_m && rec.elevation_m) {
      prev.elevation_m = rec.elevation_m;
      prev.elevation_ft = rec.elevation_ft;
    }
    if (!prev.operator && rec.operator) prev.operator = rec.operator;
    if (!prev.country && rec.country) prev.country = rec.country;
    if (!prev.website && rec.website) prev.website = rec.website;
  };

  // 1. Global Wikidata Q182676 (Mountain huts / alpine refuges)
  process.stdout.write('Querying Wikidata global alpine huts (Q182676)... ');
  const q1 = `
    SELECT ?item ?itemLabel ?coord ?eleNorm ?opLabel ?countryLabel ?website WHERE {
      ?item wdt:P31/wdt:P279* wd:Q182676 ;
            wdt:P625 ?coord .
      OPTIONAL { ?item p:P2044/psn:P2044/wikibase:quantityAmount ?eleNorm . }
      OPTIONAL { ?item wdt:P137 ?op . }
      OPTIONAL { ?item wdt:P17 ?country . }
      OPTIONAL { ?item wdt:P856 ?website . }
      SERVICE wikibase:label { bd:serviceParam wikibase:language "en,de,fr,it,es,no,sv,ja". }
    }
  `;
  const rows1 = runSparql(q1);
  console.log(`${rows1.length} bindings`);
  for (const r of rows1) {
    const id = (r.item?.value || '').split('/').pop();
    const coords = parseWktPoint(r.coord?.value);
    const eleRaw = r.eleNorm?.value ? parseFloat(r.eleNorm.value) : null;
    const elevM = eleRaw !== null && Number.isFinite(eleRaw) && eleRaw >= -100 && eleRaw <= 7500 ? Math.round(eleRaw) : null;
    const elevFt = elevM !== null ? Math.round(elevM * 3.28084) : null;
    upsertCandidate({
      id: `wd:${id}`,
      name: (r.itemLabel?.value || '').trim(),
      coords,
      elevation_m: elevM,
      elevation_ft: elevFt,
      operator: (r.opLabel?.value || '').trim() || undefined,
      country: (r.countryLabel?.value || '').trim() || undefined,
      website: (r.website?.value || '').trim() || undefined,
    });
  }

  // 2. Club Networks (AMC White Mountain High Huts, ACC Canada, DNT Norway)
  process.stdout.write('Querying Wikidata club hut networks (AMC, ACC, DNT)... ');
  const q2 = `
    SELECT ?item ?itemLabel ?coord ?eleNorm ?netLabel ?countryLabel ?website WHERE {
      VALUES ?net { wd:Q14705333 wd:Q2543081 wd:Q1186804 }
      ?item (wdt:P137|wdt:P361|wdt:P127) ?net ;
            wdt:P625 ?coord .
      OPTIONAL { ?item p:P2044/psn:P2044/wikibase:quantityAmount ?eleNorm . }
      OPTIONAL { ?item wdt:P17 ?country . }
      OPTIONAL { ?item wdt:P856 ?website . }
      SERVICE wikibase:label { bd:serviceParam wikibase:language "en,no,fr". }
    }
  `;
  const rows2 = runSparql(q2);
  console.log(`${rows2.length} bindings`);
  for (const r of rows2) {
    const id = (r.item?.value || '').split('/').pop();
    const name = (r.itemLabel?.value || '').trim();
    const netName = (r.netLabel?.value || '').trim();
    const coords = parseWktPoint(r.coord?.value);
    const eleRaw = r.eleNorm?.value ? parseFloat(r.eleNorm.value) : null;
    const elevM = eleRaw !== null && Number.isFinite(eleRaw) && eleRaw >= -100 && eleRaw <= 7500 ? Math.round(eleRaw) : null;
    const elevFt = elevM !== null ? Math.round(elevM * 3.28084) : null;
    const defaultCountry = netName.includes('White Mountains')
      ? 'United States'
      : netName.includes('Canada')
        ? 'Canada'
        : netName.includes('Norwegian')
          ? 'Norway'
          : undefined;
    const opLabel = netName.includes('White Mountains') ? 'Appalachian Mountain Club' : netName;
    upsertCandidate({
      id: `wd:${id}`,
      name,
      coords,
      elevation_m: elevM,
      elevation_ft: elevFt,
      operator: opLabel || undefined,
      country: (r.countryLabel?.value || '').trim() || defaultCountry,
      website: (r.website?.value || '').trim() || undefined,
    });
  }

  // 3. Colorado 10th Mountain Division / Braun / Summit / Grand Huts
  process.stdout.write('Fetching Colorado backcountry huts from huts.org... ');
  const coHuts = fetchColoradoHuts();
  console.log(`${coHuts.length} huts`);
  for (const h of coHuts) {
    upsertCandidate(h);
  }

  // 4. Spatial deduplication (< 120 m, preferring higher metadata richness)
  const rawList = Array.from(candidates.values()).sort((a, b) => {
    const scoreA = (a.elevation_m ? 4 : 0) + (a.operator ? 2 : 0) + (a.website ? 1 : 0);
    const scoreB = (b.elevation_m ? 4 : 0) + (b.operator ? 2 : 0) + (b.website ? 1 : 0);
    if (scoreB !== scoreA) return scoreB - scoreA;
    return (b.elevation_m || 0) - (a.elevation_m || 0);
  });

  const grid = new Map();
  const cellOf = (lng, lat) => `${Math.floor(lng * 250)}:${Math.floor(lat * 250)}`;
  const deduped = [];

  for (const item of rawList) {
    const [lng, lat] = item.coords;
    const cx = Math.floor(lng * 250);
    const cy = Math.floor(lat * 250);
    let duplicate = false;
    for (let dx = -1; dx <= 1 && !duplicate; dx++) {
      for (let dy = -1; dy <= 1 && !duplicate; dy++) {
        const bucket = grid.get(`${cx + dx}:${cy + dy}`);
        if (!bucket) continue;
        for (const existing of bucket) {
          if (distMeters(item.coords, existing.coords) < 120) {
            duplicate = true;
            break;
          }
        }
      }
    }
    if (!duplicate) {
      deduped.push(item);
      const k = cellOf(lng, lat);
      if (!grid.has(k)) grid.set(k, []);
      grid.get(k).push(item);
    }
  }

  // 5. Assign regional spatial-dominance tiers (sorted highest-first)
  deduped.sort((a, b) => {
    const eDiff = (b.elevation_m || 0) - (a.elevation_m || 0);
    if (eDiff !== 0) return eDiff;
    return (b.operator ? 1 : 0) - (a.operator ? 1 : 0);
  });

  const t1Pts = [];
  const t2Pts = [];
  const tierCounts = { 1: 0, 2: 0, 3: 0 };
  const countryCounts = {};

  const features = deduped.map((h) => {
    let tier = 3;
    if (!t1Pts.some((p) => distMeters(h.coords, p) < 35000)) {
      tier = 1;
      t1Pts.push(h.coords);
    } else if (!t2Pts.some((p) => distMeters(h.coords, p) < 10000) && !t1Pts.some((p) => distMeters(h.coords, p) < 10000)) {
      tier = 2;
      t2Pts.push(h.coords);
    }
    tierCounts[tier]++;
    const cKey = h.country || 'Unknown';
    countryCounts[cKey] = (countryCounts[cKey] || 0) + 1;

    const label_ft = h.elevation_ft ? `${h.name} · ${h.elevation_ft.toLocaleString('en-US')}'` : h.name;
    const label_m = h.elevation_m ? `${h.name} · ${h.elevation_m.toLocaleString('en-US')} m` : h.name;

    return {
      type: 'Feature',
      properties: {
        name: h.name,
        tier,
        sort_key: (h.elevation_m || 0) + (h.operator ? 500 : 0),
        elevation_m: h.elevation_m ?? undefined,
        elevation_ft: h.elevation_ft ?? undefined,
        operator: h.operator ?? undefined,
        country: h.country ?? undefined,
        website: h.website ?? undefined,
        label_ft,
        label_m,
      },
      geometry: {
        type: 'Point',
        coordinates: h.coords,
      },
    };
  });

  const outPath = path.resolve('public/data/alpine_huts.geojson');
  const fc = { type: 'FeatureCollection', features };
  const json = JSON.stringify(fc);
  fs.writeFileSync(outPath, json);

  console.log(`\nWrote ${features.length} alpine huts to ${outPath} (${(json.length / 1024).toFixed(1)} KB)`);
  console.log('Tiers:', tierCounts);
  const topCountries = Object.entries(countryCounts).sort((a, b) => b[1] - a[1]).slice(0, 18);
  console.log('Top countries:', Object.fromEntries(topCountries));
}

main();
