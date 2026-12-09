-- Canonical SQLite authoring schema for SnowGlobe static datasets
-- Maintain and audit datasets here; rebuild public/data/*.geojson|json with `npm run db:export`.

CREATE TABLE IF NOT EXISTS db_meta (
  key TEXT PRIMARY KEY,
  value TEXT
);

CREATE TABLE IF NOT EXISTS manual_overrides (
  table_name TEXT NOT NULL,
  row_id TEXT NOT NULL,
  field_name TEXT NOT NULL,
  override_value TEXT,
  reason TEXT,
  updated_at TEXT DEFAULT (datetime('now')),
  PRIMARY KEY (table_name, row_id, field_name)
);

CREATE TABLE IF NOT EXISTS ski_areas (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  country TEXT,
  region TEXT,
  lng REAL NOT NULL,
  lat REAL NOT NULL,
  category TEXT,
  status TEXT,
  is_closed INTEGER DEFAULT 0,
  is_private INTEGER DEFAULT 0,
  archetype TEXT,
  infrastructure TEXT,
  vertical_ft REAL,
  summit_elev_ft REAL,
  base_elev_ft REAL,
  skiable_acres REAL,
  pass_networks_json TEXT,
  primary_pass TEXT,
  pass_color TEXT,
  summary TEXT,
  website TEXT,
  lift_count INTEGER,
  run_count INTEGER,
  avg_snowfall_in REAL,
  default_bearing REAL,
  trail_km REAL,
  trail_mi REAL,
  nordic_km REAL,
  curated_id TEXT,
  is_flagship INTEGER DEFAULT 0,
  equiv_size_acres REAL,
  merged_curated_only INTEGER DEFAULT 0,
  operation_type TEXT,
  tenure_acres REAL,
  updated_at TEXT DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_ski_areas_name ON ski_areas(name);
CREATE INDEX IF NOT EXISTS idx_ski_areas_country ON ski_areas(country);

CREATE TABLE IF NOT EXISTS alpine_huts (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  lng REAL NOT NULL,
  lat REAL NOT NULL,
  elevation_m INTEGER,
  elevation_ft INTEGER,
  country TEXT,
  operator TEXT,
  website TEXT,
  wikipedia TEXT,
  tier INTEGER NOT NULL,
  sort_key INTEGER,
  updated_at TEXT DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_alpine_huts_name ON alpine_huts(name);
CREATE INDEX IF NOT EXISTS idx_alpine_huts_country ON alpine_huts(country);
CREATE INDEX IF NOT EXISTS idx_alpine_huts_tier ON alpine_huts(tier);

CREATE TABLE IF NOT EXISTS mountain_passes (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  lng REAL NOT NULL,
  lat REAL NOT NULL,
  ele_m INTEGER,
  ele_ft INTEGER,
  tier INTEGER NOT NULL,
  sitelinks INTEGER,
  updated_at TEXT DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_mountain_passes_name ON mountain_passes(name);
CREATE INDEX IF NOT EXISTS idx_mountain_passes_tier ON mountain_passes(tier);

CREATE TABLE IF NOT EXISTS mountain_peaks (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  lng REAL NOT NULL,
  lat REAL NOT NULL,
  elevation_m INTEGER,
  elevation_ft INTEGER,
  continent TEXT,
  tier INTEGER NOT NULL,
  sort_key INTEGER,
  geodetic_reconciled INTEGER DEFAULT 0,
  dem_elevation_m REAL,
  dem_elevation_ft REAL,
  updated_at TEXT DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_mountain_peaks_name ON mountain_peaks(name);
CREATE INDEX IF NOT EXISTS idx_mountain_peaks_tier ON mountain_peaks(tier);

CREATE TABLE IF NOT EXISTS world_heritage_sites (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  lng REAL NOT NULL,
  lat REAL NOT NULL,
  category TEXT NOT NULL,
  year INTEGER,
  countries TEXT,
  summary TEXT,
  url TEXT,
  danger INTEGER DEFAULT 0,
  tier INTEGER NOT NULL,
  sort_key INTEGER,
  updated_at TEXT DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_world_heritage_name ON world_heritage_sites(name);
CREATE INDEX IF NOT EXISTS idx_world_heritage_tier ON world_heritage_sites(tier);

CREATE TABLE IF NOT EXISTS fire_lookouts (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  lng REAL NOT NULL,
  lat REAL NOT NULL,
  elevation_m INTEGER,
  elevation_ft INTEGER,
  agency TEXT,
  state TEXT,
  status TEXT,
  tier INTEGER NOT NULL,
  sort_key INTEGER,
  updated_at TEXT DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_fire_lookouts_name ON fire_lookouts(name);
CREATE INDEX IF NOT EXISTS idx_fire_lookouts_tier ON fire_lookouts(tier);

CREATE TABLE IF NOT EXISTS water_bodies (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  lng REAL NOT NULL,
  lat REAL NOT NULL,
  kind TEXT NOT NULL,
  tier INTEGER NOT NULL,
  updated_at TEXT DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_water_bodies_name ON water_bodies(name);

CREATE TABLE IF NOT EXISTS national_parks (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  lng REAL NOT NULL,
  lat REAL NOT NULL,
  tier INTEGER NOT NULL,
  updated_at TEXT DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_national_parks_name ON national_parks(name);

CREATE TABLE IF NOT EXISTS long_distance_trails (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  short_name TEXT,
  kind TEXT NOT NULL,
  region TEXT,
  length_mi INTEGER,
  length_km INTEGER,
  summary TEXT,
  geometry_json TEXT NOT NULL,
  segment_count INTEGER,
  point_count INTEGER,
  updated_at TEXT DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_long_distance_trails_name ON long_distance_trails(name);

CREATE TABLE IF NOT EXISTS geo_places (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  country TEXT,
  state TEXT,
  lng REAL NOT NULL,
  lat REAL NOT NULL,
  pop INTEGER,
  tier INTEGER NOT NULL,
  kind TEXT,
  importance INTEGER,
  updated_at TEXT DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_geo_places_name ON geo_places(name);
CREATE INDEX IF NOT EXISTS idx_geo_places_country ON geo_places(country);
CREATE INDEX IF NOT EXISTS idx_geo_places_tier ON geo_places(tier);

-- Auditing & Inspection Views
CREATE VIEW IF NOT EXISTS v_dataset_summary AS
SELECT 'ski_areas' AS table_name, COUNT(*) AS row_count FROM ski_areas
UNION ALL SELECT 'alpine_huts', COUNT(*) FROM alpine_huts
UNION ALL SELECT 'mountain_passes', COUNT(*) FROM mountain_passes
UNION ALL SELECT 'mountain_peaks', COUNT(*) FROM mountain_peaks
UNION ALL SELECT 'world_heritage_sites', COUNT(*) FROM world_heritage_sites
UNION ALL SELECT 'fire_lookouts', COUNT(*) FROM fire_lookouts
UNION ALL SELECT 'water_bodies', COUNT(*) FROM water_bodies
UNION ALL SELECT 'national_parks', COUNT(*) FROM national_parks
UNION ALL SELECT 'long_distance_trails', COUNT(*) FROM long_distance_trails
UNION ALL SELECT 'geo_places', COUNT(*) FROM geo_places;

CREATE VIEW IF NOT EXISTS v_huts_missing_links AS
SELECT id, name, country, operator, elevation_m, tier
FROM alpine_huts
WHERE (website IS NULL OR TRIM(website) = '')
  AND (wikipedia IS NULL OR TRIM(wikipedia) = '');

CREATE VIEW IF NOT EXISTS v_passes_missing_elevation AS
SELECT id, name, lng, lat, tier, sitelinks
FROM mountain_passes
WHERE ele_m IS NULL;

CREATE VIEW IF NOT EXISTS v_heritage_by_category AS
SELECT category, COUNT(*) AS site_count, SUM(CASE WHEN danger = 1 THEN 1 ELSE 0 END) AS danger_count
FROM world_heritage_sites
GROUP BY category;
