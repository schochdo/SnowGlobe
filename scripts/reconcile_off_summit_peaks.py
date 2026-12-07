#!/usr/bin/env python3
"""
scripts/reconcile_off_summit_peaks.py

Audits all peaks in public/data/major_peaks.geojson against the exact Mapterhorn z=12 DEM
used by Snow Globe's 3D terrain renderer:
1. Identifies every peak where |elevation_m - dem_elevation_m| > 100m (or not on a local summit).
2. Queries Wikipedia/Wikidata API for authoritative geodetic coordinates (P625) when a peak's
   current coordinate is far off-summit (>150m elevation mismatch).
3. Snaps every off-summit peak onto the true 2D local-maximum summit pixel in Mapterhorn DEM
   with strict anti-hijack bounds (never jumps onto a higher neighboring peak).
4. Saves updated public/data/major_peaks.geojson and prints a full before/after audit report.
"""

import json
import math
import os
import time
import urllib.parse
import urllib.request
from PIL import Image

GEOJSON_PATH = 'public/data/major_peaks.geojson'
CACHE_DIR = '/tmp/mapterhorn_cache'
ZOOM = 12
N = 2.0 ** ZOOM
TILE_SIZE = 512

tile_cache = {}


def get_tile(tx, ty):
    key = (tx, ty)
    if key in tile_cache:
        return tile_cache[key]
    os.makedirs(CACHE_DIR, exist_ok=True)
    cache_path = os.path.join(CACHE_DIR, f'{ZOOM}_{tx}_{ty}.webp')
    if not os.path.exists(cache_path):
        url = f'https://tiles.mapterhorn.com/{ZOOM}/{tx}/{ty}.webp'
        try:
            req = urllib.request.Request(url, headers={'User-Agent': 'SnowGlobe/1.0 (peak-reconcile)'})
            with urllib.request.urlopen(req, timeout=10) as resp, open(cache_path, 'wb') as f:
                f.write(resp.read())
        except Exception:
            tile_cache[key] = None
            return None
    if os.path.exists(cache_path):
        try:
            img = Image.open(cache_path).convert('RGB')
            raw = img.tobytes()
            tile_cache[key] = raw
            return raw
        except Exception:
            pass
    tile_cache[key] = None
    return None


def deg_to_global_px(lon, lat):
    gx = (lon + 180.0) / 360.0 * N * TILE_SIZE
    lat_rad = math.radians(max(-85.0, min(85.0, lat)))
    gy = (1.0 - math.asinh(math.tan(lat_rad)) / math.pi) / 2.0 * N * TILE_SIZE
    return gx, gy


def global_px_to_deg(gx, gy):
    lon_deg = (gx / (N * TILE_SIZE)) * 360.0 - 180.0
    y_norm = 1.0 - 2.0 * (gy / (N * TILE_SIZE))
    lat_rad = math.atan(math.sinh(math.pi * y_norm))
    return round(lon_deg, 6), round(math.degrees(lat_rad), 6)


def get_elev_px(gx, gy):
    tx = int(gx // TILE_SIZE)
    ty = int(gy // TILE_SIZE)
    raw = get_tile(tx, ty)
    if raw is None:
        return None
    idx = (int(gy % TILE_SIZE) * TILE_SIZE + int(gx % TILE_SIZE)) * 3
    return (raw[idx] * 256 + raw[idx + 1] + raw[idx + 2] / 256.0) - 32768.0


def get_elev_deg(lon, lat):
    gx, gy = deg_to_global_px(lon, lat)
    return get_elev_px(int(round(gx)), int(round(gy)))


def haversine_m(lon1, lat1, lon2, lat2):
    dlat = math.radians(lat2 - lat1)
    dlon = math.radians(lon2 - lon1)
    a = math.sin(dlat / 2) ** 2 + math.cos(math.radians(lat1)) * math.cos(math.radians(lat2)) * math.sin(dlon / 2) ** 2
    return 6371000.0 * 2 * math.atan2(math.sqrt(a), math.sqrt(1 - a))


def is_local_max(gx, gy, c_elev):
    for dx in (-1, 0, 1):
        for dy in (-1, 0, 1):
            if dx == 0 and dy == 0:
                continue
            ne = get_elev_px(gx + dx, gy + dy)
            if ne is None or ne > c_elev:
                return False
    return True


def find_dem_summit(lon, lat, stated_m, max_radius_m=1500.0, max_overshoot_m=90.0):
    gx0_f, gy0_f = deg_to_global_px(lon, lat)
    gx0, gy0 = int(round(gx0_f)), int(round(gy0_f))
    lat_rad = math.radians(max(-84.0, min(84.0, lat)))
    m_per_px = 40075016.686 * math.cos(lat_rad) / (N * TILE_SIZE)
    radius_px = max(8, min(140, int(round(max_radius_m / max(1.0, m_per_px)))))

    curr_elev = get_elev_px(gx0, gy0)
    best = None  # (cost, gx, gy, elev, dist_m)

    for dx in range(-radius_px, radius_px + 1):
        gx = gx0 + dx
        tx = gx // TILE_SIZE
        lx = gx % TILE_SIZE
        max_dy = int(math.isqrt(radius_px * radius_px - dx * dx))
        for dy in range(-max_dy, max_dy + 1):
            gy = gy0 + dy
            raw = get_tile(tx, gy // TILE_SIZE)
            if raw is None:
                continue
            idx = ((gy % TILE_SIZE) * TILE_SIZE + lx) * 3
            pe = (raw[idx] * 256 + raw[idx + 1] + raw[idx + 2] / 256.0) - 32768.0
            # Never hijack onto a much taller neighboring peak!
            if pe - stated_m > max_overshoot_m:
                continue
            elev_err = abs(stated_m - pe)
            if best is not None and elev_err >= best[0]:
                continue
            dist_m = math.hypot(dx, dy) * m_per_px
            cost = elev_err + 0.035 * dist_m
            if best is not None and cost >= best[0]:
                continue
            if not is_local_max(gx, gy, pe):
                continue
            best = (cost, gx, gy, pe, dist_m)

    if best is None:
        return None
    _, bgx, bgy, belev, bdist = best
    blon, blat = global_px_to_deg(bgx, bgy)
    return (blon, blat, belev, bdist, curr_elev)


# Clean Wikipedia/Wikidata search aliases for known spelling discrepancies in major_peaks.geojson
WIKI_TITLE_OVERRIDES = {
    'peak-294': 'Saipal',
    'peak-73': 'Mount Gongga',
    'peak-333': 'Shispare',
    'peak-15': "M'Goun",
    'peak-90': 'Namcha Barwa',
    'peak-307': 'Saser Kangri',  # verify if Bei Tip is something else!
    'peak-2916': 'Ampato',
    'peak-755': 'Tebulosmta',
    'peak-62': 'Gangkhar Puensum',
    'peak-2929': 'Jirishanca',
    'peak-756': 'Tetnuldi',
    'peak-743': 'Ailama',
    'peak-57': 'Mount Vinson',
    'peak-320': 'Khunyang Chhish',
    'peak-84': 'Lhotse',
    'peak-1254': 'Rotstock (Eiger)',
    'peak-511': 'Puncak Trikora',
    'peak-1596': 'Mount Hood (Alberta)',
    'peak-914': 'Mont Brouillard',
    'peak-745': 'Chanchakhi',
    'peak-250': 'Annapurna',
    'peak-746': 'Chatini',
    'peak-264': 'Jannu',
    'peak-2827': 'Cerro El Plata',
    'peak-2657': 'Mount St. Helens',
    'peak-2813': 'Cerro Torre',
    'peak-747': 'Dombai-Ulgen',
    'peak-328': 'Nanga Parbat',
    'peak-283': 'Makalu',
    'peak-52': 'Mount Kirkpatrick',
    'peak-686': 'Dôme du Goûter',
    'peak-2920': 'Chopicalqui',
    'peak-279': 'Lhotse',
    'peak-1059': 'Dykh-Tau',
    'peak-757': 'Ushba',
}


def fetch_wiki_coords(query_title):
    """Fetch exact geodetic coordinates from English Wikipedia API (MediaWiki GeoData)."""
    params = urllib.parse.urlencode({
        'action': 'query',
        'format': 'json',
        'prop': 'coordinates',
        'titles': query_title,
        'redirects': 1,
    })
    url = f'https://en.wikipedia.org/w/api.php?{params}'
    try:
        req = urllib.request.Request(url, headers={'User-Agent': 'SnowGlobe/1.0 (https://github.com/schochdo/SnowGlobe)'})
        with urllib.request.urlopen(req, timeout=8) as resp:
            data = json.loads(resp.read().decode('utf-8'))
        pages = data.get('query', {}).get('pages', {})
        for page in pages.values():
            coords = page.get('coordinates')
            if coords and len(coords) > 0:
                return (coords[0]['lon'], coords[0]['lat'], page.get('title', query_title))
    except Exception:
        pass
    return None


def main():
    with open(GEOJSON_PATH, 'r', encoding='utf-8') as f:
        data = json.load(f)

    features = data['features']
    candidates = []
    for feat in features:
        p = feat['properties']
        em = p.get('elevation_m') or (p.get('elevation_ft', 0) / 3.28084)
        dm = p.get('dem_elevation_m')
        if dm is None or abs(em - dm) > 100:
            candidates.append(feat)

    print(f'Found {len(candidates)} peaks with |elevation_m - dem_elevation_m| > 100m (out of {len(features)} total).')

    updated = 0
    report = []

    for ci, feat in enumerate(candidates):
        if (ci + 1) % 25 == 0 or ci == 0:
            print(f'  Processing {ci + 1}/{len(candidates)}...', flush=True)
        pid = feat['id']
        p = feat['properties']
        name = p['name']
        lon, lat = feat['geometry']['coordinates']
        stated_m = p.get('elevation_m') or (p.get('elevation_ft', 0) / 3.28084)
        old_dem = p.get('dem_elevation_m') or 0
        old_err = abs(stated_m - old_dem)

        best_lon, best_lat, best_dem = lon, lat, old_dem
        source_note = 'kept'

        # 1. Try local Mapterhorn DEM summit search around current coordinate (up to 1.8 km)
        local_res = find_dem_summit(lon, lat, stated_m, max_radius_m=1800.0, max_overshoot_m=85.0)
        if local_res:
            llon, llat, ldem, ldist, _ = local_res
            if abs(stated_m - ldem) + 15 < abs(stated_m - best_dem):
                best_lon, best_lat, best_dem = llon, llat, ldem
                source_note = f'local_dem({round(ldist)}m)'

        # 2. If still > 110m off (or listed in WIKI_TITLE_OVERRIDES and still > 60m off), query Wikipedia GeoData!
        if abs(stated_m - best_dem) > 110 or (pid in WIKI_TITLE_OVERRIDES and abs(stated_m - best_dem) > 60):
            title = WIKI_TITLE_OVERRIDES.get(pid, name)
            # Skip generic colliding names like 'Mount Washington' unless overridden
            if pid in WIKI_TITLE_OVERRIDES or name not in ('Mount Washington', 'Mount Hood', 'Mount Baldy'):
                wres = fetch_wiki_coords(title)
                if wres:
                    wlon, wlat, wtitle = wres
                    # Sanity check: Wikipedia coordinate should be within 450km of existing coordinate
                    # (catches 150-315km wrong-province errors like Ampato/Saipal/Gongga without jumping continents!)
                    wdist_km = haversine_m(lon, lat, wlon, wlat) / 1000.0
                    if wdist_km <= 450.0:
                        wsnap = find_dem_summit(wlon, wlat, stated_m, max_radius_m=1200.0, max_overshoot_m=85.0)
                        if wsnap:
                            slon, slat, sdem, sdist, _ = wsnap
                            if abs(stated_m - sdem) + 15 < abs(stated_m - best_dem):
                                best_lon, best_lat, best_dem = slon, slat, sdem
                                source_note = f'wiki({wtitle}, {wdist_km:.1f}km)+dem({round(sdist)}m)'
                        else:
                            wdem = get_elev_deg(wlon, wlat)
                            if wdem is not None and abs(stated_m - wdem) + 15 < abs(stated_m - best_dem):
                                best_lon, best_lat, best_dem = round(wlon, 6), round(wlat, 6), wdem
                                source_note = f'wiki({wtitle}, {wdist_km:.1f}km)'

        new_err = abs(stated_m - best_dem)
        if source_note != 'kept':
            shift_km = haversine_m(lon, lat, best_lon, best_lat) / 1000.0
            feat['geometry']['coordinates'] = [best_lon, best_lat]
            p['dem_elevation_m'] = round(best_dem, 1)
            p['dem_elevation_ft'] = round(best_dem * 3.28084)
            p['geodetic_reconciled'] = True
            updated += 1
            report.append((old_err, new_err, pid, name, round(stated_m), round(old_dem), round(best_dem), f'{shift_km:.2f}km', source_note))

    report.sort(key=lambda r: r[0], reverse=True)
    print(f'\nUpdated {updated} off-summit peaks:')
    for r in report[:45]:
        print(f'  {r[2]:10s} {r[3]:24s} stated={r[4]:4d}m  DEM: {r[5]:4d}m -> {r[6]:4d}m (err {round(r[0]):4d}m -> {round(r[1]):3d}m)  shift={r[7]:>8s}  [{r[8]}]')

    # Remaining > 150m mismatches
    still_bad = []
    for feat in features:
        p = feat['properties']
        em = p.get('elevation_m') or (p.get('elevation_ft', 0) / 3.28084)
        dm = p.get('dem_elevation_m') or 0
        if abs(em - dm) > 150:
            still_bad.append((abs(em - dm), feat['id'], p['name'], p.get('tier'), round(em), round(dm), feat['geometry']['coordinates']))
    still_bad.sort(reverse=True)
    print(f'\nRemaining peaks with |elevM - demM| > 150m: {len(still_bad)}')
    for sb in still_bad[:25]:
        print(f'  {sb[1]:10s} T{sb[3]} {sb[2]:24s} stated={sb[4]:4d}m  dem={sb[5]:4d}m  gap={round(sb[0]):4d}m  coords={sb[6]}')

    with open(GEOJSON_PATH, 'w', encoding='utf-8') as f:
        json.dump(data, f, ensure_ascii=False)
    print(f'\nSaved {GEOJSON_PATH}')


if __name__ == '__main__':
    main()
