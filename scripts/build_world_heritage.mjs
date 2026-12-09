import dns from 'node:dns';
import fs from 'node:fs/promises';
import path from 'node:path';

dns.setDefaultResultOrder('ipv4first');

const UNESCO_API_URL =
  'https://data.unesco.org/api/explore/v2.1/catalog/datasets/whc001/exports/json?select=id_no,name_en,category,date_inscribed,states_names,short_description_en,geo_point_2d,coordinates,danger,area_hectares';
const USER_AGENT = 'SnowGlobe/1.0 (https://github.com/schochdo/SnowGlobe)';
const OUTPUT_PATH = path.resolve(process.cwd(), 'public/data/world_heritage.geojson');

function haversineKm(lng1, lat1, lng2, lat2) {
  const toRad = (d) => (d * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return 6371 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function extractCoordinates(row) {
  if (
    row.geo_point_2d &&
    typeof row.geo_point_2d.lon === 'number' &&
    typeof row.geo_point_2d.lat === 'number' &&
    Number.isFinite(row.geo_point_2d.lon) &&
    Number.isFinite(row.geo_point_2d.lat)
  ) {
    return [row.geo_point_2d.lon, row.geo_point_2d.lat];
  }

  const geom = row.coordinates?.geometry;
  if (!geom || !geom.coordinates) return null;

  if (geom.type === 'Point' && Array.isArray(geom.coordinates) && geom.coordinates.length >= 2) {
    const [lon, lat] = geom.coordinates;
    if (typeof lon === 'number' && typeof lat === 'number' && Number.isFinite(lon) && Number.isFinite(lat)) {
      return [lon, lat];
    }
  }

  if (geom.type === 'MultiPoint' && Array.isArray(geom.coordinates) && geom.coordinates.length > 0) {
    let sumLon = 0;
    let sumLat = 0;
    let count = 0;
    for (const pt of geom.coordinates) {
      if (Array.isArray(pt) && typeof pt[0] === 'number' && typeof pt[1] === 'number' && Number.isFinite(pt[0]) && Number.isFinite(pt[1])) {
        sumLon += pt[0];
        sumLat += pt[1];
        count++;
      }
    }
    if (count > 0) return [sumLon / count, sumLat / count];
  }

  return null;
}

function normalizeCategory(raw) {
  const s = String(raw || '').trim().toLowerCase();
  if (s === 'natural') return 'Natural';
  if (s === 'mixed') return 'Mixed';
  return 'Cultural';
}

function formatCountries(statesNames) {
  if (!Array.isArray(statesNames) || statesNames.length === 0) return '';
  const cleaned = statesNames.map((s) => String(s || '').trim()).filter(Boolean);
  if (cleaned.length <= 3) return cleaned.join(', ');
  return `${cleaned.slice(0, 2).join(', ')} & ${cleaned.length - 2} more`;
}

function buildSummary(rawDesc) {
  if (!rawDesc) return '';
  const clean = String(rawDesc)
    .replace(/<[^>]*>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (!clean) return '';

  const sentences = clean.match(/[^.!?]+[.!?]+/g);
  if (sentences && sentences.length > 0) {
    let out = sentences[0].trim();
    if (sentences.length > 1 && `${out} ${sentences[1].trim()}`.length <= 220) {
      out = `${out} ${sentences[1].trim()}`;
    }
    if (out.length <= 220) return out;
    // Trim cleanly at word boundary if first sentence alone exceeds 220 chars
    const slice = out.slice(0, 220);
    const lastSpace = slice.lastIndexOf(' ');
    return `${(lastSpace > 120 ? slice.slice(0, lastSpace) : slice).trim()}…`;
  }

  if (clean.length <= 220) return clean;
  const slice = clean.slice(0, 220);
  const lastSpace = slice.lastIndexOf(' ');
  return `${(lastSpace > 120 ? slice.slice(0, lastSpace) : slice).trim()}…`;
}

async function main() {
  console.log('Fetching UNESCO World Heritage Sites (whc001)...');
  const res = await fetch(UNESCO_API_URL, {
    headers: {
      'User-Agent': USER_AGENT,
      Accept: 'application/json',
    },
  });
  if (!res.ok) {
    throw new Error(`UNESCO Open Data HTTP ${res.status}: ${await res.text()}`);
  }
  const rows = await res.json();
  console.log(`Fetched ${rows.length} records.`);

  const sites = [];
  for (const row of rows) {
    const coords = extractCoordinates(row);
    if (!coords) continue;
    const [lon, lat] = coords;
    if (lon < -180 || lon > 180 || lat < -90 || lat > 90) continue;

    const name = String(row.name_en || '').trim();
    const id = String(row.id_no || '').trim();
    if (!name || !id) continue;

    const category = normalizeCategory(row.category);
    const parsedYear = Number(row.date_inscribed);
    const year = Number.isInteger(parsedYear) && parsedYear > 1900 && parsedYear < 2100 ? parsedYear : null;
    const countries = formatCountries(row.states_names);
    const summary = buildSummary(row.short_description_en);
    const danger = String(row.danger || '').toLowerCase() === 'true';
    const areaHa = Number(row.area_hectares) || 0;

    const sortKey =
      (category === 'Natural' ? 40 : category === 'Mixed' ? 35 : 20) +
      Math.max(0, 2030 - (year || 2026)) +
      (areaHa >= 100000 ? 25 : areaHa >= 10000 ? 12 : 0);

    sites.push({
      id,
      name,
      category,
      year,
      countries,
      summary,
      url: `https://whc.unesco.org/en/list/${id}`,
      danger,
      sort_key: sortKey,
      lng: Number(lon.toFixed(4)),
      lat: Number(lat.toFixed(4)),
    });
  }

  // Sort by prominence descending before spatial tier assignment
  sites.sort((a, b) => (b.sort_key - a.sort_key) || ((a.year || 9999) - (b.year || 9999)));

  const tier1Placed = [];
  const tier12Placed = [];

  for (const s of sites) {
    if (!tier1Placed.some((p) => haversineKm(p.lng, p.lat, s.lng, s.lat) < 250)) {
      s.tier = 1;
      tier1Placed.push(s);
      tier12Placed.push(s);
    } else if (!tier12Placed.some((p) => haversineKm(p.lng, p.lat, s.lng, s.lat) < 75)) {
      s.tier = 2;
      tier12Placed.push(s);
    } else {
      s.tier = 3;
    }
  }

  const features = sites.map((s) => {
    const props = {
      id: s.id,
      name: s.name,
      category: s.category,
      tier: s.tier,
      sort_key: s.sort_key,
      url: s.url,
    };
    if (s.year != null) props.year = s.year;
    if (s.countries) props.countries = s.countries;
    if (s.summary) props.summary = s.summary;
    if (s.danger) props.danger = true;

    return {
      type: 'Feature',
      geometry: {
        type: 'Point',
        coordinates: [s.lng, s.lat],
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
  const catCounts = {
    Cultural: sites.filter((s) => s.category === 'Cultural').length,
    Natural: sites.filter((s) => s.category === 'Natural').length,
    Mixed: sites.filter((s) => s.category === 'Mixed').length,
  };
  const tierCounts = [1, 2, 3].map((t) => sites.filter((s) => s.tier === t).length);
  const dangerCount = sites.filter((s) => s.danger).length;

  console.log(`\nWrote ${sites.length} World Heritage Sites to ${OUTPUT_PATH} (${sizeKb} KB)`);
  console.log(`Categories: Cultural=${catCounts.Cultural}, Natural=${catCounts.Natural}, Mixed=${catCounts.Mixed}, InDanger=${dangerCount}`);
  console.log(`Tiers: T1=${tierCounts[0]}, T2=${tierCounts[1]}, T3=${tierCounts[2]}`);

  const benchmarks = [
    'Swiss Alps Jungfrau-Aletsch',
    'The Dolomites',
    'Yellowstone National Park',
    'Yosemite National Park',
    'Grand Canyon National Park',
    'Historic Sanctuary of Machu Picchu',
    'Angkor',
    'Fujisan',
    'Rhaetian Railway',
    'Historic Villages of Shirakawa-go and Gokayama',
  ];

  console.log('\nBenchmark site check:');
  for (const b of benchmarks) {
    const hit = sites.find((s) => s.name.toLowerCase().includes(b.toLowerCase()));
    console.log(`  ${hit ? 'OK  ' : 'MISS'} ${b.padEnd(46)} -> ${hit ? `${hit.name} (${hit.category}, ${hit.year}, T${hit.tier})` : 'MISSING'}`);
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
