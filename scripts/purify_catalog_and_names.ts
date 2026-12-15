import { DatabaseSync } from 'node:sqlite';
import path from 'node:path';
import { cleanResortName, getEquivalentResortSize } from '../src/utils/classification';

const DRY_RUN = process.argv.includes('--dry-run');
const SQLITE_PATH = path.resolve(process.cwd(), 'data/snowglobe.sqlite');
const TRAILS_DB_PATH = path.resolve(process.cwd(), 'data_pipeline/trails.db');

function stripDiacritics(s: string): string {
  return String(s || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[łŁ]/g, 'l');
}

/**
 * Computes a normalized canonical identity stem for peer duplicate detection,
 * stripping generic ski-resort nouns while keeping distinguishing sector words
 * (e.g. "tubing", "nakazato", "park", "west", "east", "jafferau", "cos").
 */
function peerIdentityKey(name: string): string {
  return stripDiacritics(name)
    .toLowerCase()
    .replace(
      /\b(ski|skis|skiing|area|areal|skiareal|resort|resorts|hill|station|stacja|narciarska|osrodek|narciarski|skigebiet|center|centre|centrum|nordic|nordique|domaine|estacion|de|esqui|y|montana|cross|country|trails|trail|stok|panorama|arena|golf|les|le|la|der|die|das|and)\b/g,
      ' '
    )
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
    .replace(/\s+/g, ' ');
}

function haversineKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLng = ((lng2 - lng1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((lat1 * Math.PI) / 180) * Math.cos((lat2 * Math.PI) / 180) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function infraScore(r: any): number {
  return (
    (r.is_flagship ? 10000 : 0) +
    (r.lift_count || 0) * 15 +
    (r.run_count || 0) * 2 +
    (r.trail_km ? 10 : 0) +
    (r.nordic_km ? 10 : 0) +
    (r.vertical_ft ? 5 : 0) +
    (r.website ? 3 : 0)
  );
}

function main() {
  const sdb = new DatabaseSync(SQLITE_PATH, { readOnly: DRY_RUN });
  const tdb = new DatabaseSync(TRAILS_DB_PATH, { readOnly: true });

  const rows: any[] = sdb.prepare('SELECT * FROM ski_areas').all();
  const byId = new Map<string, any>(rows.map((r) => [r.id, r]));
  const toDelete = new Set<string>();
  const updates = new Map<string, Record<string, any>>();

  const markUpdate = (id: string, patch: Record<string, any>) => {
    const cur = updates.get(id) || {};
    updates.set(id, { ...cur, ...patch });
    const row = byId.get(id);
    if (row) Object.assign(row, patch);
  };

  // 1. Merge orphaned flagship twins (`merged_curated_only = 1` within 1.5 km of matching OpenSkiData SHA-1 row)
  const mergedFlagships: string[] = [];
  for (const f of rows.filter((r) => r.merged_curated_only === 1)) {
    const fStem = stripDiacritics(f.name).toLowerCase().replace(/[^a-z0-9]/g, '');
    let bestPeer: any = null;
    let bestD = Infinity;
    for (const p of rows) {
      if (p.id === f.id || p.is_flagship || p.category !== f.category) continue;
      const d = haversineKm(f.lat, f.lng, p.lat, p.lng);
      if (d > 1.5) continue;
      const pStem = stripDiacritics(p.name).toLowerCase().replace(/[^a-z0-9]/g, '');
      const match =
        fStem === pStem ||
        (Math.min(fStem.length, pStem.length) >= 3 && (fStem.includes(pStem) || pStem.includes(fStem))) ||
        (fStem.length >= 4 && pStem.length >= 4 && fStem.slice(0, 4) === pStem.slice(0, 4));
      if (match && d < bestD) {
        bestD = d;
        bestPeer = p;
      }
    }
    if (bestPeer) {
      mergedFlagships.push(`${f.name} (${f.id}) -> ${bestPeer.name} (${bestPeer.id}, lifts=${bestPeer.lift_count})`);
      markUpdate(bestPeer.id, {
        curated_id: f.curated_id || f.id,
        is_flagship: 1,
        merged_curated_only: 0,
        name: f.name,
        country: f.country || bestPeer.country,
        region: f.region || bestPeer.region,
        lat: f.lat,
        lng: f.lng,
        vertical_ft: f.vertical_ft || bestPeer.vertical_ft,
        summit_elev_ft: f.summit_elev_ft || bestPeer.summit_elev_ft,
        base_elev_ft: f.base_elev_ft || bestPeer.base_elev_ft,
        skiable_acres: f.skiable_acres || bestPeer.skiable_acres,
        trail_km: f.trail_km || bestPeer.trail_km,
        trail_mi: f.trail_mi || bestPeer.trail_mi,
        avg_snowfall_in: f.avg_snowfall_in ?? bestPeer.avg_snowfall_in,
        pass_networks_json: f.pass_networks_json || bestPeer.pass_networks_json,
        primary_pass: f.primary_pass || bestPeer.primary_pass,
        pass_color: f.pass_color || bestPeer.pass_color,
        archetype: f.archetype || bestPeer.archetype,
        summary: f.summary || bestPeer.summary,
        website: f.website || bestPeer.website,
        default_bearing: f.default_bearing ?? bestPeer.default_bearing,
      });
      toDelete.add(f.id);
    }
  }

  // 2. Drop disconnected multi-valley regional tariff federations (lift geographic span > 35 km)
  const liftsBboxStmt = tdb.prepare(
    `SELECT MIN(t.min_lng) as minLng, MAX(t.max_lng) as maxLng, MIN(t.min_lat) as minLat, MAX(t.max_lat) as maxLat, COUNT(*) as n
     FROM resort_trails rt JOIN trails t ON t.id = rt.trail_id
     WHERE rt.resort_id = ? AND t.kind = 'lift'`
  );
  const droppedTariffUmbrellas: string[] = [];
  for (const r of rows) {
    if (toDelete.has(r.id) || r.is_flagship || r.category !== 'downhill') continue;
    const b: any = liftsBboxStmt.get(r.id);
    if (!b || !b.n || b.n < 10) continue;
    const spanKm = haversineKm(b.minLat, b.minLng, b.maxLat, b.maxLng);
    if (spanKm > 35) {
      // Verify >= 3 constituent resorts already exist inside its envelope
      const constituents = rows.filter(
        (c) =>
          c.id !== r.id &&
          !toDelete.has(c.id) &&
          c.category === 'downhill' &&
          c.lat >= b.minLat &&
          c.lat <= b.maxLat &&
          c.lng >= b.minLng &&
          c.lng <= b.maxLng
      );
      if (constituents.length >= 3) {
        droppedTariffUmbrellas.push(`${r.name} (span=${Math.round(spanKm)}km, lifts=${b.n}, constituents=${constituents.length})`);
        toDelete.add(r.id);
      }
    }
  }

  // 3. Drop commercial rental storefronts & pure sled/nursery sub-pins sitting inside active multi-lift resorts
  const droppedSubClutter: string[] = [];
  for (const r of rows) {
    if (toDelete.has(r.id) || r.is_flagship || r.category !== 'downhill') continue;
    const low = r.name.toLowerCase();
    const isRentalShop = /\b(wypożyczalnia|wypozyczalnia|ski[-\s]+rental)\b/i.test(low) && !r.lift_count;
    const isSledOrNurserySubPin = /\b(schlittelpiste|pista\s+slittini|przedszkole\s+narciarskie)\b/i.test(low);
    if (isRentalShop) {
      droppedSubClutter.push(`${r.name} (commercial rental storefront, 0 lifts)`);
      toDelete.add(r.id);
      continue;
    }
    if (isSledOrNurserySubPin) {
      const parent = rows.find(
        (p) =>
          p.id !== r.id &&
          !toDelete.has(p.id) &&
          p.category === 'downhill' &&
          (p.lift_count || 0) >= 3 &&
          haversineKm(r.lat, r.lng, p.lat, p.lng) <= 3.5
      );
      if (parent) {
        droppedSubClutter.push(`${r.name} (sub-pin inside ${parent.name})`);
        toDelete.add(r.id);
      }
    }
  }

  // 4. Clean comma-joined / echoed resort names across all surviving rows BEFORE peer duplicate check
  const renamedResorts: string[] = [];
  for (const r of rows) {
    if (toDelete.has(r.id)) continue;
    const cleaned = cleanResortName(r.name, r.country);
    if (cleaned && cleaned !== r.name) {
      renamedResorts.push(`"${r.name}" -> "${cleaned}"`);
      markUpdate(r.id, { name: cleaned });
    }
  }

  // 5. Reclassify zero-lift downhill rows whose trails.db geometry is strictly Nordic
  const rtStmt = tdb.prepare(
    'SELECT t.kind, t.geojson FROM resort_trails rt JOIN trails t ON t.id = rt.trail_id WHERE rt.resort_id = ?'
  );
  const reclassifiedNordic: string[] = [];
  for (const r of rows) {
    if (toDelete.has(r.id) || r.is_flagship || r.category !== 'downhill') continue;
    if ((r.lift_count || 0) > 0) continue;
    const trs: any[] = rtStmt.all(r.id);
    let dh = 0;
    let nord = 0;
    let lifts = 0;
    for (const t of trs) {
      if (t.kind === 'lift') lifts++;
      else {
        const p = JSON.parse(t.geojson).properties || {};
        const pt = p['piste:type'];
        if (pt === 'nordic') nord++;
        else if (pt === 'downhill' || pt === 'snow_park') dh++;
      }
    }
    if (lifts === 0 && dh === 0 && nord >= 3) {
      // Only reclassify if there isn't already an alpine twin with the same stem within 2km
      const rKey = peerIdentityKey(r.name);
      const alpineTwin = rows.find(
        (p) =>
          p.id !== r.id &&
          !toDelete.has(p.id) &&
          p.category === 'downhill' &&
          (p.lift_count || 0) >= 2 &&
          haversineKm(r.lat, r.lng, p.lat, p.lng) <= 2.5 &&
          peerIdentityKey(p.name) === rKey
      );
      if (alpineTwin) {
        // It's a Nordic split-relation of an existing alpine resort right next door; merge nordic_km or drop duplicate
        droppedSubClutter.push(`${r.name} (0-lift split relation next to alpine ${alpineTwin.name})`);
        toDelete.add(r.id);
      } else {
        reclassifiedNordic.push(`${r.name} (${nord} nordic segments, 0 lifts) -> nordic`);
        const equiv = getEquivalentResortSize({
          country: r.country,
          skiable_acres: 0,
          trail_km: r.trail_km,
          run_count: nord,
          category: 'nordic',
        });
        markUpdate(r.id, {
          category: 'nordic',
          skiable_acres: 0,
          archetype: 'Cross-Country Ski Center',
          infrastructure: `${nord} trails`,
          run_count: nord,
          equiv_size_acres: equiv,
        });
      }
    }
  }

  // 6. Peer-to-Peer Exact Same-Identity Deduplication (< 10 km exact identity stem, or < 0.6 km zero-lift sub-pin)
  const peerDupesDropped: string[] = [];
  const activeRows = rows.filter((r) => !toDelete.has(r.id));
  for (let i = 0; i < activeRows.length; i++) {
    const a = activeRows[i];
    if (toDelete.has(a.id)) continue;
    for (let j = i + 1; j < activeRows.length; j++) {
      const b = activeRows[j];
      if (toDelete.has(b.id) || a.category !== b.category) continue;
      const dKm = haversineKm(a.lat, a.lng, b.lat, b.lng);
      if (dKm > 10) continue;

      const ka = peerIdentityKey(a.name);
      const kb = peerIdentityKey(b.name);
      if (!ka || !kb || ka.length < 3 || kb.length < 3) continue;

      const exactStemMatch = ka === kb;
      const zeroLiftSubsumedMatch =
        dKm <= 1.5 &&
        ((a.lift_count || 0) === 0 || (b.lift_count || 0) === 0) &&
        ((a.lift_count || 0) >= 2 || (b.lift_count || 0) >= 2) &&
        Math.min(ka.length, kb.length) >= 5 &&
        (ka.includes(kb) || kb.includes(ka));
      // Also handle Severak (0 lifts) inside Skiarena Jizerky (< 500m, 18 lifts)
      const severakSubPin =
        dKm <= 0.5 &&
        a.category === 'downhill' &&
        (((a.lift_count || 0) === 0 && (b.lift_count || 0) >= 10 && (a.nordic_km || 0) > 50) ||
          ((b.lift_count || 0) === 0 && (a.lift_count || 0) >= 10 && (b.nordic_km || 0) > 50));

      if (exactStemMatch || zeroLiftSubsumedMatch || severakSubPin) {
        const keep = infraScore(a) >= infraScore(b) ? a : b;
        const drop = keep === a ? b : a;
        if (drop.is_flagship) continue; // Never drop a curated flagship

        // Backfill missing metadata onto survivor
        const patch: Record<string, any> = {};
        if (!keep.website && drop.website) patch.website = drop.website;
        if (!keep.vertical_ft && drop.vertical_ft) {
          patch.vertical_ft = drop.vertical_ft;
          patch.summit_elev_ft = drop.summit_elev_ft;
          patch.base_elev_ft = drop.base_elev_ft;
        }
        if (!keep.nordic_km && drop.nordic_km) patch.nordic_km = drop.nordic_km;
        if (Object.keys(patch).length > 0) markUpdate(keep.id, patch);

        peerDupesDropped.push(
          `DROP "${drop.name}" (lifts=${drop.lift_count}, d=${dKm.toFixed(2)}km) -> KEEP "${keep.name}" (lifts=${keep.lift_count})`
        );
        toDelete.add(drop.id);
      }
    }
  }

  console.log(`=== Catalog Purification Summary (${DRY_RUN ? 'DRY RUN' : 'COMMIT'}) ===`);
  console.log(`Flagship twins merged (${mergedFlagships.length}):`, mergedFlagships);
  console.log(`Tariff umbrellas dropped (${droppedTariffUmbrellas.length}):`, droppedTariffUmbrellas);
  console.log(`Storefronts/sled sub-pins dropped (${droppedSubClutter.length}):`, droppedSubClutter);
  console.log(`Nordic reclassifications (${reclassifiedNordic.length}):`, reclassifiedNordic);
  console.log(`Peer duplicates merged (${peerDupesDropped.length}):`, peerDupesDropped);
  console.log(`Resort titles de-concatenated (${renamedResorts.length}):`, renamedResorts);
  console.log(`Total deleted: ${toDelete.size}, Total updated: ${[...updates.keys()].filter((k) => !toDelete.has(k)).length}`);

  if (!DRY_RUN) {
    sdb.exec('BEGIN');
    const delStmt = sdb.prepare('DELETE FROM ski_areas WHERE id = ?');
    for (const id of toDelete) {
      delStmt.run(id);
    }
    for (const [id, patch] of updates.entries()) {
      if (toDelete.has(id)) continue;
      const cols = Object.keys(patch);
      if (cols.length === 0) continue;
      const sql = `UPDATE ski_areas SET ${cols.map((c) => `"${c}" = ?`).join(', ')} WHERE id = ?`;
      sdb.prepare(sql).run(...cols.map((c) => patch[c]), id);
    }
    sdb.exec('COMMIT');
    console.log('SQLite updates committed.');
  }

  sdb.close();
  tdb.close();
}

main();
