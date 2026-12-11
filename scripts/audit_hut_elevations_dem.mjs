import fs from 'node:fs';
import zlib from 'node:zlib';

const GEOJSON_PATH = 'public/data/alpine_huts.geojson';
const ZOOM = 12;
const DIFF_THRESHOLD_M = 400;

function lngLatToTilePixel(lng, lat, z) {
  const n = 2 ** z;
  const xFloat = ((lng + 180) / 360) * n;
  const latRad = (lat * Math.PI) / 180;
  const yFloat = ((1 - Math.log(Math.tan(latRad) + 1 / Math.cos(latRad)) / Math.PI) / 2) * n;
  const tx = Math.floor(xFloat);
  const ty = Math.floor(yFloat);
  const px = Math.min(255, Math.max(0, Math.floor((xFloat - tx) * 256)));
  const py = Math.min(255, Math.max(0, Math.floor((yFloat - ty) * 256)));
  return { tx, ty, px, py };
}

function decodePngRgb(buf) {
  let offset = 8; // skip PNG signature
  let width = 0, height = 0, bitDepth = 8, colorType = 2;
  const idatChunks = [];
  while (offset < buf.length) {
    const len = buf.readUInt32BE(offset);
    const type = buf.toString('ascii', offset + 4, offset + 8);
    const data = buf.subarray(offset + 8, offset + 8 + len);
    if (type === 'IHDR') {
      width = data.readUInt32BE(0);
      height = data.readUInt32BE(4);
      bitDepth = data[8];
      colorType = data[9];
    } else if (type === 'IDAT') {
      idatChunks.push(data);
    } else if (type === 'IEND') {
      break;
    }
    offset += 12 + len;
  }
  const raw = zlib.inflateSync(Buffer.concat(idatChunks));
  const bpp = colorType === 6 ? 4 : 3;
  const stride = width * bpp;
  const pixels = Buffer.alloc(height * stride);
  const paeth = (a, b, c) => {
    const p = a + b - c;
    const pa = Math.abs(p - a), pb = Math.abs(p - b), pc = Math.abs(p - c);
    return pa <= pb && pa <= pc ? a : pb <= pc ? b : c;
  };
  for (let y = 0; y < height; y++) {
    const filter = raw[y * (stride + 1)];
    const rowStart = y * (stride + 1) + 1;
    const outStart = y * stride;
    for (let x = 0; x < stride; x++) {
      const val = raw[rowStart + x];
      const a = x >= bpp ? pixels[outStart + x - bpp] : 0;
      const b = y > 0 ? pixels[outStart - stride + x] : 0;
      const c = x >= bpp && y > 0 ? pixels[outStart - stride + x - bpp] : 0;
      let recon = val;
      if (filter === 1) recon = (val + a) & 0xff;
      else if (filter === 2) recon = (val + b) & 0xff;
      else if (filter === 3) recon = (val + ((a + b) >> 1)) & 0xff;
      else if (filter === 4) recon = (val + paeth(a, b, c)) & 0xff;
      pixels[outStart + x] = recon;
    }
  }
  return { width, height, bpp, pixels };
}

async function fetchTile(tx, ty) {
  const url = `https://s3.amazonaws.com/elevation-tiles-prod/terrarium/${ZOOM}/${tx}/${ty}.png`;
  const res = await fetch(url);
  if (!res.ok) return null;
  const buf = Buffer.from(await res.arrayBuffer());
  return decodePngRgb(buf);
}

const data = JSON.parse(fs.readFileSync(GEOJSON_PATH, 'utf8'));
const tileGroups = new Map();

for (let i = 0; i < data.features.length; i++) {
  const f = data.features[i];
  const [lng, lat] = f.geometry.coordinates;
  const { tx, ty, px, py } = lngLatToTilePixel(lng, lat, ZOOM);
  const key = `${tx}/${ty}`;
  if (!tileGroups.has(key)) tileGroups.set(key, { tx, ty, items: [] });
  tileGroups.get(key).items.push({ i, px, py });
}

console.log(`Sampling ${data.features.length} huts across ${tileGroups.size} z${ZOOM} DEM tiles...`);

let backfilled = 0;
let replaced = 0;
let failed = 0;

const keys = [...tileGroups.keys()];
const CONCURRENCY = 12;
for (let c = 0; c < keys.length; c += CONCURRENCY) {
  const batch = keys.slice(c, c + CONCURRENCY);
  await Promise.all(
    batch.map(async (key) => {
      const group = tileGroups.get(key);
      try {
        const img = await fetchTile(group.tx, group.ty);
        if (!img) { failed += group.items.length; return; }
        for (const { i, px, py } of group.items) {
          const idx = (py * img.width + px) * img.bpp;
          const r = img.pixels[idx], g = img.pixels[idx + 1], b = img.pixels[idx + 2];
          const demM = Math.round((r * 256 + g + b / 256) - 32768);
          if (demM <= 0 || demM > 8849) continue;
          const p = data.features[i].properties;
          const storedM = p.elevation_m;
          if (storedM == null) {
            p.elevation_m = demM;
            p.elevation_ft = Math.round(demM * 3.28084);
            p.label_m = `${p.name} · ${p.elevation_m.toLocaleString('en-US')} m`;
            p.label_ft = `${p.name} · ${p.elevation_ft.toLocaleString('en-US')}'`;
            backfilled++;
          } else if (Math.abs(storedM - demM) > DIFF_THRESHOLD_M) {
            p.elevation_m = demM;
            p.elevation_ft = Math.round(demM * 3.28084);
            p.label_m = `${p.name} · ${p.elevation_m.toLocaleString('en-US')} m`;
            p.label_ft = `${p.name} · ${p.elevation_ft.toLocaleString('en-US')}'`;
            replaced++;
          }
        }
      } catch {
        failed += group.items.length;
      }
    })
  );
}

fs.writeFileSync(GEOJSON_PATH, JSON.stringify(data));
console.log(`Done! Backfilled: ${backfilled}, Replaced (>${DIFF_THRESHOLD_M}m off): ${replaced}, Failed tiles: ${failed}`);
