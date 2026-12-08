import dns from 'node:dns';
import fs from 'node:fs/promises';
import path from 'node:path';

dns.setDefaultResultOrder('ipv4first');

const WDQS_ENDPOINT = 'https://query.wikidata.org/sparql';
const USER_AGENT = 'SnowGlobe/1.0 (https://github.com/schochdo/SnowGlobe)';
const OUTPUT_PATH = path.resolve(process.cwd(), 'public/data/major_passes.geojson');

// Administrative municipalities/cities & non-pass infrastructure (intentionally excludes Q486972 & Q130003
// because notable passes like Pordoi Pass carry human-settlement/ski tags for pass-top hamlets).
const BAD_TYPES = new Set([
  'Q515',    // city
  'Q3957',   // town
  'Q15284',  // municipality
  'Q667509', // municipality of Austria
  'Q262166', // municipality of Germany
  'Q747074', // comune of Italy
  'Q484170', // commune of France
  'Q70208',  // municipality of Switzerland
  'Q1802801',// rural municipality of Austria
  'Q44377',  // tunnel
  'Q55488',  // railway station
  'Q12280',  // bridge
  'Q131681', // reservoir
  'Q23397',  // lake
  'Q4022',   // river
  'Q35666',  // glacier
]);

const DISAMBIGUATOR_RE =
  /\s*\((mountain pass|pass|col|saddle|Switzerland|Austria|Italy|France|Colorado|California|Oregon|Washington|Wyoming|Montana|Utah|Canada|Japan|New Zealand|Norway|Spain|India|Nepal|China|Pakistan|Chile|Argentina)\)\s*$/i;

const SPARQL_QUERY = `
SELECT ?item
       (SAMPLE(?labelEn) AS ?en)
       (SAMPLE(?labelDe) AS ?de)
       (SAMPLE(?labelFr) AS ?fr)
       (SAMPLE(?labelIt) AS ?it)
       (SAMPLE(?labelEs) AS ?es)
       (SAMPLE(?labelMul) AS ?mul)
       (SAMPLE(?coord) AS ?c)
       (SAMPLE(?eleNorm) AS ?enorm)
       (SAMPLE(?eleRaw) AS ?eraw)
       (SAMPLE(?sitelinks) AS ?sl)
       (GROUP_CONCAT(DISTINCT REPLACE(STR(?p31), "^.*/", ""); separator=",") AS ?types)
WHERE {
  ?item wdt:P31/wdt:P279* wd:Q133056 ;
        wdt:P625 ?coord ;
        wikibase:sitelinks ?sitelinks .
  FILTER(?sitelinks >= 3)
  OPTIONAL { ?item wdt:P31 ?p31 . }
  OPTIONAL { ?item p:P2044/psn:P2044/wikibase:quantityAmount ?eleNorm . }
  OPTIONAL { ?item wdt:P2044 ?eleRaw . }
  OPTIONAL { ?item rdfs:label ?labelEn FILTER(LANG(?labelEn) = "en") }
  OPTIONAL { ?item rdfs:label ?labelDe FILTER(LANG(?labelDe) = "de") }
  OPTIONAL { ?item rdfs:label ?labelFr FILTER(LANG(?labelFr) = "fr") }
  OPTIONAL { ?item rdfs:label ?labelIt FILTER(LANG(?labelIt) = "it") }
  OPTIONAL { ?item rdfs:label ?labelEs FILTER(LANG(?labelEs) = "es") }
  OPTIONAL { ?item rdfs:label ?labelMul FILTER(LANG(?labelMul) = "mul") }
}
GROUP BY ?item
`;

function haversineKm(lng1, lat1, lng2, lat2) {
  const toRad = (d) => (d * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return 6371 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function pickName(binding) {
  for (const key of ['en', 'de', 'fr', 'it', 'es', 'mul']) {
    const raw = binding[key]?.value?.trim();
    if (!raw || /^Q\d+$/.test(raw)) continue;
    const cleaned = raw.replace(DISAMBIGUATOR_RE, '').trim();
    if (cleaned) return cleaned;
  }
  return null;
}

function parsePointWkt(wkt) {
  const m = /Point\(([-0-9.]+)\s+([-0-9.]+)\)/.exec(wkt || '');
  if (!m) return null;
  const lng = Number(m[1]);
  const lat = Number(m[2]);
  if (!Number.isFinite(lng) || !Number.isFinite(lat)) return null;
  if (lng < -180 || lng > 180 || lat < -90 || lat > 90) return null;
  return [lng, lat];
}

function parseElevationMeters(binding) {
  const norm = binding.enorm?.value != null ? Math.round(Number(binding.enorm.value)) : null;
  if (norm != null && Number.isFinite(norm) && norm > 0 && norm < 7500) {
    return norm;
  }
  const raw = binding.eraw?.value != null ? Math.round(Number(binding.eraw.value)) : null;
  if (raw != null && Number.isFinite(raw) && raw > 0 && raw < 7500) {
    return raw;
  }
  return null;
}

async function fetchWikidataPasses() {
  const url = `${WDQS_ENDPOINT}?format=json&query=${encodeURIComponent(SPARQL_QUERY)}`;
  const res = await fetch(url, {
    headers: {
      'User-Agent': USER_AGENT,
      Accept: 'application/sparql-results+json',
    },
  });
  if (!res.ok) {
    throw new Error(`WDQS HTTP ${res.status}: ${await res.text()}`);
  }
  const json = await res.json();
  return json.results.bindings;
}

async function main() {
  console.log('Querying Wikidata Q133056 (mountain passes)...');
  const bindings = await fetchWikidataPasses();
  console.log(`Fetched ${bindings.length} candidate bindings.`);

  const candidates = [];
  for (const b of bindings) {
    const types = (b.types?.value || '').split(',').filter(Boolean);
    if (types.some((t) => BAD_TYPES.has(t))) continue;

    const coords = parsePointWkt(b.c?.value);
    if (!coords) continue;

    const name = pickName(b);
    if (!name) continue;

    const sl = Number(b.sl?.value || 0);
    if (sl < 3) continue;

    const ele = parseElevationMeters(b);
    candidates.push({
      id: b.item.value.split('/').pop(),
      name,
      lng: coords[0],
      lat: coords[1],
      ele,
      ele_ft: ele != null ? Math.round(ele * 3.28084) : null,
      sl,
    });
  }

  // Sort by sitelinks descending, then elevation descending
  candidates.sort((a, b) => (b.sl - a.sl) || ((b.ele ?? 0) - (a.ele ?? 0)));

  // Spatial deduplication within 150 m
  const deduped = [];
  for (const cand of candidates) {
    const existing = deduped.find((d) => haversineKm(d.lng, d.lat, cand.lng, cand.lat) < 0.15);
    if (existing) {
      if (existing.ele == null && cand.ele != null) {
        existing.ele = cand.ele;
        existing.ele_ft = cand.ele_ft;
      }
      continue;
    }
    deduped.push({ ...cand });
  }

  // Tier assignment (deduped is already sorted by sl desc, ele desc)
  const tier1Placed = [];
  const tier12Placed = [];

  for (const pass of deduped) {
    if (pass.sl >= 20 || (pass.sl >= 10 && !tier1Placed.some((p) => haversineKm(p.lng, p.lat, pass.lng, pass.lat) < 35))) {
      pass.tier = 1;
      tier1Placed.push(pass);
      tier12Placed.push(pass);
    } else if (pass.sl >= 8 || (pass.sl >= 4 && !tier12Placed.some((p) => haversineKm(p.lng, p.lat, pass.lng, pass.lat) < 18))) {
      pass.tier = 2;
      tier12Placed.push(pass);
    } else {
      pass.tier = 3;
    }
  }

  const features = deduped.map((p) => {
    const props = {
      name: p.name,
      tier: p.tier,
      sl: p.sl,
      label_m: p.ele != null ? `⤫ ${p.name} · ${p.ele}m` : `⤫ ${p.name}`,
      label_ft: p.ele_ft != null ? `⤫ ${p.name} · ${p.ele_ft}'` : `⤫ ${p.name}`,
    };
    if (p.ele != null) props.ele = p.ele;
    if (p.ele_ft != null) props.ele_ft = p.ele_ft;

    return {
      type: 'Feature',
      geometry: {
        type: 'Point',
        coordinates: [Number(p.lng.toFixed(4)), Number(p.lat.toFixed(4))],
      },
      properties: props,
    };
  });

  const fc = {
    type: 'FeatureCollection',
    features,
  };

  await fs.mkdir(path.dirname(OUTPUT_PATH), { recursive: true });
  const serialized = JSON.stringify(fc);
  await fs.writeFile(OUTPUT_PATH, serialized, 'utf8');

  const sizeKb = (Buffer.byteLength(serialized, 'utf8') / 1024).toFixed(1);
  const tierCounts = [1, 2, 3].map((t) => deduped.filter((p) => p.tier === t).length);
  const withEle = deduped.filter((p) => p.ele != null).length;
  const alps = deduped.filter((p) => p.lng >= 5 && p.lng <= 16.5 && p.lat >= 43.5 && p.lat <= 48.2);

  console.log(`\nWrote ${deduped.length} passes to ${OUTPUT_PATH} (${sizeKb} KB)`);
  console.log(`Tiers: T1=${tierCounts[0]}, T2=${tierCounts[1]}, T3=${tierCounts[2]}`);
  console.log(`With elevation: ${withEle}/${deduped.length} (${((100 * withEle) / deduped.length).toFixed(1)}%)`);
  console.log(`Alps passes (5..16.5E, 43.5..48.2N): ${alps.length} (with ele: ${alps.filter((p) => p.ele != null).length})`);

  const benchmarks = [
    'Grimsel', 'Furka', 'Gotthard', 'Susten', 'Nufenen', 'Oberalp', 'Klausen', 'Flüela',
    'Bernina', 'Julier', 'Simplon', 'Great St Bernard', 'Little St Bernard', 'San Bernardino',
    'Maloja', 'Splügen', 'Albula', 'Lukmanier', 'Stelvio', 'Gavia', 'Pordoi', 'Gardena',
    'Sella', 'Campolongo', 'Falzarego', 'Giau', 'Mortirolo', 'Tonale', 'Brenner',
    'Timmelsjoch', 'Hochtor', 'Arlberg', 'Fern Pass', 'Reschen', 'Galibier', 'Iseran',
    'Lautaret', 'Izoard', 'Madeleine', 'Croix de Fer', 'Tourmalet',
    'Loveland Pass', 'Independence Pass', 'Tioga Pass',
  ];

  console.log('\nBenchmark pass check:');
  const missingBenchmarks = [];
  for (const bName of benchmarks) {
    const re = new RegExp(bName, 'i');
    const hit = deduped.find((p) => re.test(p.name));
    if (hit) {
      console.log(`  OK   ${bName.padEnd(20)} -> ${hit.name} (${hit.ele ?? '?'}m, T${hit.tier}, sl=${hit.sl})`);
    } else {
      console.log(`  MISS ${bName}`);
      missingBenchmarks.push(bName);
    }
  }

  const requiredCore = [
    'Grimsel', 'Furka', 'Gotthard', 'Susten', 'Nufenen', 'Oberalp',
    'Stelvio', 'Pordoi', 'Gardena', 'Brenner', 'Galibier', 'Iseran',
    'Bernina', 'Simplon', 'Arlberg',
  ];
  const missingCore = requiredCore.filter((name) => missingBenchmarks.includes(name));
  if (missingCore.length > 0) {
    throw new Error(`Missing required core Alpine passes: ${missingCore.join(', ')}`);
  }
  console.log(`\nCore Alpine assertion passed (missing non-core benchmarks: ${missingBenchmarks.length ? missingBenchmarks.join(', ') : 'none'}).`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
