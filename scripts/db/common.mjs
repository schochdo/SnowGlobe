import path from 'node:path';

export const ROOT_DIR = process.cwd();
export const DB_PATH = path.resolve(ROOT_DIR, 'data/snowglobe.sqlite');
export const SCHEMA_PATH = path.resolve(ROOT_DIR, 'scripts/db/schema.sql');
export const DATA_DIR = path.resolve(ROOT_DIR, 'public/data');

export const MANAGED_TABLES = [
  'ski_areas',
  'alpine_huts',
  'mountain_passes',
  'mountain_peaks',
  'world_heritage_sites',
  'fire_lookouts',
  'water_bodies',
  'national_parks',
  'long_distance_trails',
  'geo_places',
];

export function stableId(prefix, name, lng, lat, seen) {
  const slug = String(name || 'item')
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48) || 'item';

  let base = `${prefix}-${slug}`;
  if (Number.isFinite(lng) && Number.isFinite(lat)) {
    const lonStr = lng.toFixed(3).replace('-', 'w').replace('.', '_');
    const latStr = lat.toFixed(3).replace('-', 's').replace('.', '_');
    base = `${prefix}-${slug}-${latStr}-${lonStr}`;
  }

  let candidate = base;
  let seq = 2;
  while (seen.has(candidate)) {
    candidate = `${base}-${seq++}`;
  }
  seen.add(candidate);
  return candidate;
}

export function getTableColumnTypes(db, tableName) {
  if (!MANAGED_TABLES.includes(tableName)) {
    throw new Error(`Disallowed table name: ${tableName}`);
  }
  const cols = new Map();
  const rows = db.prepare(`PRAGMA table_info("${tableName}")`).all();
  for (const r of rows) {
    cols.set(r.name, String(r.type || 'TEXT').toUpperCase());
  }
  return cols;
}

export function coerceOverrideValue(raw, sqlType) {
  if (raw === null || raw === undefined || raw === '') return null;
  if (sqlType.includes('INT')) {
    if (raw === 'true') return 1;
    if (raw === 'false') return 0;
    const n = Number(raw);
    return Number.isFinite(n) ? Math.trunc(n) : null;
  }
  if (sqlType.includes('REAL')) {
    const n = Number(raw);
    return Number.isFinite(n) ? n : null;
  }
  return String(raw);
}

export function applyManualOverrides(db) {
  const overrides = db
    .prepare('SELECT table_name, row_id, field_name, override_value FROM manual_overrides ORDER BY table_name, row_id')
    .all();

  if (overrides.length === 0) return 0;

  const colCache = new Map();
  let applied = 0;

  for (const ov of overrides) {
    if (!MANAGED_TABLES.includes(ov.table_name)) {
      console.warn(`Skipping override for unknown table: ${ov.table_name}`);
      continue;
    }
    let colTypes = colCache.get(ov.table_name);
    if (!colTypes) {
      colTypes = getTableColumnTypes(db, ov.table_name);
      colCache.set(ov.table_name, colTypes);
    }
    const sqlType = colTypes.get(ov.field_name);
    if (!sqlType || ov.field_name === 'id') {
      console.warn(`Skipping override for disallowed column: ${ov.table_name}.${ov.field_name}`);
      continue;
    }
    const val = coerceOverrideValue(ov.override_value, sqlType);
    const stmt = db.prepare(
      `UPDATE "${ov.table_name}" SET "${ov.field_name}" = ?, updated_at = datetime('now') WHERE id = ?`
    );
    const info = stmt.run(val, ov.row_id);
    applied += Number(info.changes || 0);
  }
  return applied;
}

export function compactSingleFile(db) {
  try {
    db.exec('PRAGMA wal_checkpoint(TRUNCATE);');
  } catch {
    // Ignore if already in DELETE journal mode
  }
  db.exec('PRAGMA journal_mode = DELETE;');
}
