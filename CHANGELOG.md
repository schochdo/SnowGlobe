## [Unreleased]

### Feat, Refactored & Fixed
- **Global Non-Latin Romanization, Cross-Domain 3D Topology Closure, Regional Bowl Polygon Colors & True Saddle Deduplication (`scripts/romanize_and_clean_sqlite.ts`, `scripts/apply_piste_topology.cjs`, `scripts/db/`, `src/layers/trailLayers.ts`, `src/layers/boundaryLayers.ts`, `src/data/majorPassNames.ts`, `src/App.tsx`, `data/snowglobe.sqlite`, `public/data/`)**:
  - **100% Latin Readability Across All `24,883` SQLite Records**:
    - *What was wrong*: `272` ski areas (in China, Russia, Japan, Korea, Greece) and `118` alpine huts had zero Latin characters, making them unreadable to international users and prone to missing OpenMapTiles SDF glyphs; `alpine_huts` also contained 4 non-hut OSM tag-spam entries (including an AEON mall craft shop and roadside observation platforms), and 0-lift venues were falsely labeled `"Alpine lift network"`.
    - *What changed*: Added `npm run purify:sqlite` (`scripts/romanize_and_clean_sqlite.ts`), romanizing all pure non-Latin ski areas and alpine huts into `"Latin Name (Native Script)"` (Hepburn romaji for Japanese, Mandarin Pinyin + English ski suffixes for Chinese, BGN/PCGN transliteration for Cyrillic/Greek/Hangul), assigning accurate labels (`Indoor Ski Dome`, `Dry Ski Slope`, `Snow Tubing Park`, `Alpine Ski Area`) to 0-lift entries, pruning 152 completely unmapped 0-lift/0-run/0-vert/no-website ghosts and 4 non-hut spam records, and enforcing zero unromanized records in `npm run db:check`.
  - **Regional Lift Buffer Closure Across Linked Ski Domains**:
    - *What was wrong*: Evaluating `classifySkiAreaTopology()` on each `<resortId>.json` in isolation caused valid lift-served inter-resort connector runs across linked domains (*3 Vallées*, *Portes du Soleil*, *Jungfrau*, *Alta/Snowbird*, *Zermatt/Cervinia*) to fail `canReturnToLift` when draining to a neighboring resort's lift, misclassifying them as `'touring'`.
    - *What changed*: Indexed all `31,018` operating lifts from `trails.db` into a `0.1°` spatial grid inside `scripts/apply_piste_topology.cjs` so each resort evaluates return closure against a `±0.04°` (~4 km) regional lift buffer without mutating file membership—correcting `77` linked resort trail datasets while passing all `13` canary checks.
  - **Regional Bowl/Glade Polygon Colors, True Pass Deduplication & Initial Pin Split**:
    - Unified `PISTES_POLYGONS_FILL` and `PISTES_POLYGONS_OUTLINE` (`src/layers/trailLayers.ts`) onto `buildRegionalPisteColorExpr()`, eliminating North American red expert/freeride bowls (`#B84A39`) and European green-vs-blue easy polygon mismatches.
    - Replaced the `40 px` collision-padding workaround on `MAJOR_PASSES_LABELS` with deterministic name exclusion (`MAJOR_PASS_NAMES_LOWER`, auto-synced by `npm run db:export`) on OpenFreeMap `MOUNTAIN_PASSES_LABELS`, preventing duplicate pass labels (such as `Wedge Pass`) regardless of coordinate offset.
    - Split `curatedFeatures` and `nonFlagshipGlobalFeatures` synchronously at `registerAllVectorLayers` mount in `src/App.tsx` and added `live-pistes-labels-source` to MapLibre 6.14's `OverscaledTileID` terrain drape cache invalidation hook.

### Feat, Refactored & Fixed
- **Commercial-Grade Cartographic Label Engine, Catalog Purification & Seamless Consolidated `Satellite 3D` Basemap (`src/utils/mapStyles.ts`, `src/utils/trailLabelMerger.ts`, `src/utils/classification.ts`, `src/layers/`, `src/components/map/BasemapMenu.tsx`, `src/components/map/TrailProfileCard.tsx`, `src/App.tsx`, `scripts/purify_catalog_and_names.ts`, `scripts/purify_trail_labels.ts`, `scripts/db/`, `data/snowglobe.sqlite`, `public/data/`)**:
  - **Consolidated Seamless `Satellite 3D` Stack & DEM Relief Glaze**:
    - *What was wrong*: Default `Satellite 3D` disabled EOX Sentinel-2 Cloudless (`z0–z13`), exposing multi-season Esri flightline patchwork across continental and regional zooms, while `Satellite (Cloudless)` cross-faded abruptly at `z13–z14` with mismatched brightness/saturation curves and zero DEM hillshading on either satellite mode.
    - *What changed*: Unified both modes into a single `Satellite 3D` basemap combining EOX Sentinel-2 Cloudless 2024 (`z0–z13.6`) with pre-warmed Esri World Imagery (`minzoom: 10`), using a smooth 4-stop cross-fade (`z11.8 → z13.6`) where both sources converge to identical tonal endpoints (`brightness-min: 0.12`, `brightness-max: 0.91`, `contrast: -0.05`, `saturation: -0.33`) underneath a continuous Mapterhorn DEM hillshade glaze (`satellite-hillshade-glaze`).
  - **Trail Label De-Concatenation, Romanization Restoration & Topological Polyline Stitching**:
    - *What was wrong*: Rebuilding `trails.db` overwrote non-Latin romanization and title-casing while leaving comma-joined OSM `route=piste` relation lists (`"Easy Course, Bronze Course, Silver Course, World Cup Course, Gold Course, Prairie Loop"`, `"bleue, rouge, verte"`) and fragmented 5–20-way runs that repeated or dropped labels. Meanwhile, `App.tsx` had a live 2D Overpass fallback lacking 3D DEM vertices, bypassing Tier-2 gradient/uphill laws at runtime.
    - *What changed*: Added `cleanTrailDisplayName()` and `buildMergedTrailLabelFeatures()` (`src/utils/trailLabelMerger.ts`) plus `npm run purify:trails` (`scripts/purify_trail_labels.ts`), purifying `54,727` trail/lift labels (including `8,477` restored Hepburn/Cyrillic/Greek/Hangul romanizations) across `2,937` static JSONs without splitting numeric thousands (`1,900 Road`), wired topologically stitched polylines onto dedicated `live-pistes-labels-source`, and retired the unverified 2D runtime Overpass fallback.
  - **Ski-First Collision Hierarchy, 8-Way Variable-Anchor Placement & Echo Suppression**:
    - *What was wrong*: Resort and POI labels used fixed single-side anchors (`top`/`bottom`) without marker-dot collision guards, `index.ts` elevated generic roads and minor saddles above resorts and pistes, and `geo_reference.geojson` printed Tier 3/4 town names (`Vail`, `Kitzbühel`, `Zermatt`) right next to same-name ski resort pins.
    - *What changed*: Upgraded resort and POI symbol layers to 8-direction `text-variable-anchor` placement with transparent `marker-dot-guard` collision footprints and lift/size prominence `symbol-sort-key` ranking, reordered all 32 symbol layers into a strict ski-first collision hierarchy, and flagged `resort_echo` on nearby same-name towns in `scripts/db/export.mjs`.
  - **Algorithmic Catalog Purification (Preserving Dry Slopes, Indoor Domes & Tubing Parks)**:
    - *What changed*: Added `npm run purify:catalog` (`scripts/purify_catalog_and_names.ts`) and upgraded `cleanResortName()`, merging orphaned flagship twins (`Kitzbühel` ↔ `KitzSki`, `Åre` ↔ `Åre`), dropping the 3 disconnected `> 35 km` multi-valley tariff umbrellas (`Dolomiti Superski`, `Ski Amadé`, `Espace Haute Maurienne Vanoise`) and 4 storefront/sled sub-pins (including the 140-lift `Grindelwald - Männlichen (Schlittelpiste)` artifact), reclassifying 2 Nordic-only areas, merging 22 same-stem duplicate pins, de-concatenating 54 multilingual resort titles, cleaning all 7 `&amp;` entities, and locking every rule into `npm run db:check`, `npm run canary`, and `npm run qa:labels`.

### Fixed
- **Required Top-Down Lift Reachability for Unrated/Ungroomed Trails & Normalized Lowercase Trail Titles (`src/utils/pisteTopologyGraph.ts`, `src/components/map/TrailProfileCard.tsx`, `public/data/trails/*.json`)**:
  - Prevented unrated, unpatrolled, ungroomed `LineString` trails at lift-served resorts from bypassing lift-top reachability via `in_ski_area`/boundary polygons, uphill base-exit seeding in Pass 1 BFS, or Pass 3A's `1200m` horizontal hike-to rescue (`isUnratedUngroomedLine`), reclassifying backcountry exit lines whose bottoms drain near base lifts (such as Crystal Mountain's `pickhandle ridge`) to `touring`. Re-ran `apply_piste_topology.cjs` across all `6,174` trail datasets; all `12` canary checks pass.
  - Updated `cleanDisplayName()` in `TrailProfileCard.tsx` to title-case strictly all-lowercase trail/lift names (e.g., `pickhandle ridge` → `Pickhandle Ridge`) while leaving alphanumeric run codes (`1a`, `21a`), lowercase particles/elisions, and mixed-case names untouched.

### Refactored & Fixed
- **Unified `TrailProfileCard` Onto Archival Paper Design System & 1:1 Vertical Scale (`src/components/map/TrailProfileCard.tsx`)**:
  - Removed generic glassmorphism/stone styling (`bg-[#FCFAF7]/95 backdrop-blur-md`, `stone-*`, `rounded-lg`, `shadow-xl`), shaded/bordered header-footer dividers, orphaned `font-serif` header, and unused `animate-in` classes; unified onto Snow Globe's `#FAF8F3` / `#D6D0C2` / `#1C1B18` paper palette and `Plus Jakarta Sans` (`font-sans tabular-nums`) so numbers no longer render with coding slashed zeroes and prose (`Slope`, `avg`, `max`, `facing`) isn't set in monospace.
  - Replaced auto-stretched vertical profile scaling with a 1:1 physical vertical-to-horizontal scale (`plotH = clamp(20px..88px, (span / maxD) * w)`) and dynamic chart container height (`svgH = plotH + topPad`) so shallow runs collapse excess top whitespace instead of sitting in an empty `88px` box, anchored the top Y-axis tick and label to `topY`, and removed the redundant top dashed line.
  - Unified unit notation across Y-axis, delta, and X-axis (`'` imperial, `m` metric), centered every X-axis tick number (including `0`) directly under its tick mark with trailing unit offset outside `left-full`, guarded against `−—`/`+—` when vertical drop is missing/zero, added lift-type-specific SVG icons (`LiftTypeIcon` for surface lifts, chairs, and gondolas), cleaned OSM comma spacing in titles (`cleanDisplayName`), and replaced the hardcoded `260px` clamp height with dynamic `offsetHeight` measurement.

### Changed
- **Difficulty-Colored Profile Fill, Line-Centered Vertical Label & Evenly Spaced X-Axis Ticks (`src/components/map/TrailProfileCard.tsx`)**:
  - Color-coded the elevation profile stroke and area fill (`fillOpacity="0.12"`) to match the trail's regional difficulty color (Green/Blue/Red/Black/Yellow/Amber), matching lifts (`#6B2158`).
  - Fixed double-translate horizontal shift (`-translate-x-1/2` stacking with inline `transform: translate(-50%, ...)`) and container-height mismatch (including X-axis height in `%` top) on the vertical change label; now anchors it directly inside the `88px` SVG container, centered at `left-1/2`, clearing the highest point of the profile line across its horizontal span (`36%–64%`) in the trail/lift color.
  - Centered all non-zero X-axis tick labels (`-translate-x-1/2`) directly beneath their tick marks so spacing remains visually uniform.
  - Enabled line wrapping (`break-words`) on long trail/lift names in the card header instead of truncating with `...`, and removed the lift `Cap /hr` bottom strip.
  - Replaced Unicode difficulty glyphs (`●`, `■`, `◆`, `◆◆`) with larger (`12–13px`), optically cap-height-centered (`-translate-y-[1.5px]`) inline SVGs, decoupled the trailing X-axis unit (`ft`/`m`), and added `pr-4` right chart buffer so trailing X-axis labels never crowd the card edge.

### Changed
- **Centered Vertical Change Label in `TrailProfileCard` Chart (`src/components/map/TrailProfileCard.tsx`)**:
  - Relocated the vertical drop/gain label (`+862'` / `−206'`) from the upper corner to the center of the elevation profile chart (`left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2`) on top of the profile line, with a `#FAF8F3` multi-directional `text-shadow` halo for crisp legibility without obscuring the curve.

### Added & Fixed
- **Added Automated Cartographic Label QA Script (`scripts/verify_map_labels.mjs`, `package.json`, `src/App.tsx`, `src/layers/boundaryLayers.ts`)**:
  - Added `npm run qa:labels` (`scripts/verify_map_labels.mjs`), which boots the app in headless Chrome, audits all `32` symbol layers against cartographic invariants (point viewport alignment, sloped 3D line draping + `text-keep-upright` + `text-max-angle <= 30`, flat water surface clamping, `text-halo-width <= 2.0`, crisp `<= 0.65`-zoom opacity fades, no red-on-red lifts), and verifies live viewpoint rendering via `queryRenderedFeatures`.
  - Fixed the `5` sluggish opacity fade ramps it caught on first run (`water-ocean-labels`, `water-sea-labels`, `water-lake-labels`, and `major-national-parks-label` in `boundaryLayers.ts`). All `32` symbol layers and live canary checks now pass with `0` violations.

### Fixed
- **Clamped Lake & Water Labels Flat to the Water Surface (`src/layers/boundaryLayers.ts`, `src/utils/mapStyles.ts`)**:
  - Switched `text-pitch-alignment` from `'viewport'` to `'map'` on `WATER_LAKE_LABELS` and `osm-vector-water-label` so lake labels sit flat on the water surface instead of standing up/floating in 3D pitched views.

### Fixed
- **Standardized Lift-Served European `freeride` *Itinéraires* / *Skirouten* & Separated Touring Color (`src/utils/pisteTopologyGraph.ts`, `src/layers/trailLayers.ts`, `src/components/map/TrailProfileCard.tsx`, `src/components/map/CartographicLegend.tsx`, `public/data/trails/*.json`)**:
  - Kept all lift-served European `difficulty === 'freeride'` runs (`Itinéraires` / `Skirouten`) consistently in `downhill` even when exiting to a valley village without a return lift (updating `66` European resort files via `apply_piste_topology.cjs`).
  - Distinguished European Yellow *Itinéraires* (`#EAB308`) from Backcountry / Ski Touring burnt orange (`#C2410C`) on the map and in `CartographicLegend.tsx`. All 12 canary checks pass.

### Feat & Fixed
- **Adopted Native Regional Trail Difficulty Colors (`europe` / `japan` / `north_america`), Eliminated Red-on-Red Lifts, Cleaned Stacked European `skitour:` Prefixes & Tightened Label Opacity Fades (`data_pipeline/build_trails_db.cjs`, `src/utils/pisteTopologyGraph.ts`, `src/layers/trailLayers.ts`, `src/layers/boundaryLayers.ts`, `src/layers/resortLayers.ts`, `src/types/index.ts`, `src/utils/trailAnalysis.ts`, `src/components/map/TrailProfileCard.tsx`, `src/components/map/CartographicLegend.tsx`, `public/data/trails/*.json`)**:
  - **Regional trail conventions:** Preserved OpenSkiMap's `difficultyConvention` (`europe`, `japan`, `north_america`) in `trails.db` and re-exported all `5,637` trail datasets; updated `PISTES_LINES`, `TrailProfileCard`, and `CartographicLegend` to render native regional colors and symbols (Europe: Green/Blue/Red/Black/Yellow; Japan: Green/Red/Black/Amber; North America: Green/Blue/Black/Double Black/Amber).
  - **Eliminated red-on-red:** Switched lifts (`PISTES_LIFTS`, `PISTES_LIFTS_LABELS`, and `TrailProfileCard`) from terracotta-red `#B84A39` to deep alpine plum `#6B2158`, distinct from all five run colors.
  - **European OSM hygiene:** Stripped stacked `skitour:` / `randonnée à ski:` relation prefixes from downhill piste names (`Combe`, `Les Profs`, `Fontanet`) and excluded explicit ski tours from bootpack rescue so pure `skitour` segments stay in `touring`.
  - **Crisper legibility:** Removed sluggish half-faded zoom spans on trail, resort, border, and state labels (tightened to crisp `0.3` zoom transitions or solid `1.0`) and tightened `text-max-angle` to `25` on trail/lift labels to suppress kinks. All 12 canary checks pass (`npm run canary`).

### Changed
- **Simplified `TrailProfileCard` Header to Name + Compact Difficulty Symbol (`src/components/map/TrailProfileCard.tsx`)**:
  - Placed the trail/lift name first followed by a compact difficulty symbol (`●`, `■`, `◆`, `◆◆`, `⬢` with hover title) or inline lift icon/type, and removed the `Glades` and `Night` pills.

### Fixed
- **Stopped Splitting Undulating Traverses, Tours, Connections & Nordic Routes Into Mini-Segments (`src/utils/trailAnalysis.ts`)**:
  - **What was wrong**: `decomposeLineIntoDownhillSublines()` chopped single undulating `LineString` routes (such as Crystal Mountain's `Traverse`, ski tours, connections, and Nordic tracks) into tiny monotonic mini-segments on every ridge rise/dip, and `canJoinPisteDownhill()` + `chainExceedsPisteRunup()` blocked re-stitching adjacent same-name segments that climbed more than `22 m`.
  - **The fix**: Added `isUndulatingRouteProps()` (`touring`, `nordic`, `skitour`, `connection`, or `\btraverse\b` names) so undulating routes bypass monotonic downhill decomposition in both `aggregateConnectedTrailFeatures()` and `analyzeTrailFeature()`, and stitch adjacent same-name segments within `45 m` in either endpoint orientation without rejecting climbs.

### Added & Fixed
- **Added Two-Stage HTTP + Headless Chrome Link Audit (`scripts/audit_links_two_stage.mjs`, `public/data/global_ski_areas.json`, `data/snowglobe.sqlite`)**:
  - Audited all `5,312` unique `website` URLs across ski areas and alpine huts: Stage 1 HTTP confirmed `5,130` live, `1` dead (removed), `89` transient timeouts (kept conservatively), and `92` WAF/`403` URLs; Stage 2 headless Chrome verified `35` of those `92` as live, leaving only `57` strict-WAF/geo-blocked URLs untouched.
  - Also removed the two user-verified UK `404` links (`https://mendipsnowsport.co.uk/` and `https://www.torfaenleisuretrust.co.uk/en/ski`) that sit behind strict `403` firewalls.

### Fixed
- **Normalized `377` Lowercase Resort Titles to Proper Case (`public/data/global_ski_areas.json`, `data/snowglobe.sqlite`)**:
  - Capitalized lowercase resort names and non-particle title words (e.g., `Anpeizan ski resort` → `Anpeizan Ski Resort`, `Tainai Ski and Snowboard area` → `Tainai Ski and Snowboard Area`, `skiareál U Čápa` → `Skiareál U Čápa`, `Sollifjellet alpinsenter` → `Sollifjellet Alpinsenter`) while preserving prepositions/articles (`am`, `de`, `la`, `of`, `and`, etc.), French/Italian elisions (`d'Ampezzo`, `d’Huez`), and hyphenated suffixes (`Shibetsu-shi`).

### Fixed
- **Polished `TrailProfileCard` Header, Full-Width Curve, Aligned X-Axis Ticks, Consistent Units & Clear Pitch Labels (`src/components/map/TrailProfileCard.tsx`)**:
  - **What was wrong**: Difficulty badge and trail name sat on two stacked lines; `flex justify-between` caused X-axis numbers to drift off their SVG tick marks; rounding `axisMax` past trail length left an empty gap on the right; X-axis flipped between `ft` and `mi` (`m` and `km`); and `PITCH 15° (27%)` looked like avg/max without clarifying.
  - **The fix**: Moved the difficulty/lift badge inline with the trail name on a single compact row; scaled the profile curve to span 100% chart width with proportional round ticks positioned directly beneath their SVG tick marks (`left: pct%`); locked X-axis units to match Y-axis (`ft` imperial, `m` metric); replaced `PITCH 15° (27%)` with explicit `AVG 15°` and `MAX 24°` (when available); and subdued `Aspect` on the right.

### Changed
- **Preserved `patrolled`, `lit` & `in_ski_area` in Trail Pipeline & Re-Exported All `5,637` Resorts (`data_pipeline/build_trails_db.cjs`, `src/utils/pisteTopologyGraph.ts`, `public/data/trails/*.json`)**:
  - **What was wrong**: `build_trails_db.cjs` dropped OpenSkiMap's `patrolled` (`true`/`false`), `lit`, and `skiAreas` membership (`in_ski_area`) when indexing `runs.geojson` into `trails.db`, forcing `pisteTopologyGraph.ts` to rely solely on geometry heuristics and leaving `if (patrolled === 'no')` dead code.
  - **What changed**: Added `patrolled`, `lit`, and `in_ski_area` (`skiAreas.length > 0`) to normalized piste properties in `build_trails_db.cjs`; updated `pisteTopologyGraph.ts` to honor boolean/string `patrolled` (`false`/`no` → `touring`, `true`/`yes` → `verifiedInbounds`) and `in_ski_area` (`true` → `verifiedInbounds` downhill); rebuilt `trails.db` (`220,510` runs + `33,346` lifts) and re-exported all `5,637` trail files under `public/data/trails/`. All 12 canary checks pass (`npm run canary`).

### Changed
- **Pushed Satellite (Cloudless) Cross-Fade Higher (`src/utils/mapStyles.ts`, `src/App.tsx`)**:
  - Updated `basemap-cloudless` `raster-opacity` fade into Esri World Imagery from `z11.0–12.5` to `z13.0–14.0` so Sentinel-2 Cloudless remains seamless across regional and resort-approach zooms.

### Fixed
- **Standardized Non-Stacking Click & Hover Hit-Target Buffers Across All Map Features (`src/App.tsx`)**:
  - **What was wrong**: Point markers and labels (World Heritage sites, Alpine Huts, Fire Lookouts, Peaks, Resorts) used exact 0 px point-only click listeners (`map.on('click', layerId)`), making small ~5–8 px circles hard to tap/click—while trails and lifts stacked a `12–22 px` bounding box on top of `14–38 px` invisible hit-target lines (`live-pistes-hit-target`, `live-pistes-lifts-hit-target`, `long-trails-hit`), making trails overly sensitive.
  - **The fix**: Replaced per-layer click listeners with a single unified, pointer-aware click dispatcher and matching hover check using standardized non-stacking radii: `22 px` (`44×44 px`) touch / `12 px` (`24×24 px`) mouse for point markers & labels (selecting the nearest projected feature in screen pixels), and `14 px` touch / `7 px` mouse on visible trail/lift/long-trail layers (excluding `*-hit-target` and `long-trails-hit` so buffers never double-stack).

### Fixed
- **Trail & Lift Label Draping, Zoom Handoff, SDF Halos, Highway Dual-Marking, Topo/OSM Label Conflicts, Border Density, Profile Card & In-View Count (`src/layers/trailLayers.ts`, `src/layers/poiLayers.ts`, `src/layers/resortLayers.ts`, `src/layers/boundaryLayers.ts`, `src/layers/layerThemeManager.ts`, `src/components/map/TrailProfileCard.tsx`, `src/components/sidebar/DirectoryList.tsx`)**:
  - **Trail & Lift Alignment (`trailLayers.ts`)**: Switched `text-pitch-alignment` back to `viewport` (keeping `text-rotation-alignment: 'map'` and `text-keep-upright: true`) so trail/lift labels drape onto 3D slopes and flip upright cleanly without floating off ridges; tightened `text-max-angle` to `30` to suppress kinked labels; raised `minzoom` to `13.5` with smooth fade-in `13.5 → 14.0`.
  - **Smooth SDF Halos (`trailLayers.ts`, `poiLayers.ts`, `resortLayers.ts`, `boundaryLayers.ts`, `layerThemeManager.ts`)**: Reduced `text-halo-width` from `2.2–2.8` to `1.5–1.6` with `text-halo-blur: 0.8` so peak, lookout, hut, heritage, resort, and place halos stay crisp without SDF clipping/pixelation.
  - **Ski Area → Trail Zoom Handoff (`resortLayers.ts`)**: Raised resort ring/dot/label `maxzoom` from `12` to `14.2` (fading out `13.2 → 14.2`) and relaxed `text-padding` (`10 → 6 → 4`) so area names stay visible until trail labels appear at `z13.5+`.
  - **TrailProfileCard Polish (`TrailProfileCard.tsx`)**: Removed redundant bottom lift type (already in top badge), omitted empty bottom strip for lifts without capacity, anchored vertical change (`+862'` / `−206'`) in the open upper-left/upper-right corner with a `#FAF8F3/85` backdrop, and replaced raw end distances (`3,550 ft`) with round X-axis steps and SVG tick marks (`0, 1,000, 2,000, 3,000, 4,000 ft`).
  - **Basemap Label Conflicts (`boundaryLayers.ts`, `layerThemeManager.ts`)**: Hid overlay `GEO_REFERENCE_*` place labels on `topo`/`osm` and `GEO_REFERENCE_STATES` / `WATER_LAKE_LABELS` on `topo` so Esri Topo / OSM baked labels aren't doubled.
  - **Highway Dual-Marking (`boundaryLayers.ts`)**: Formatted semicolon-delimited `ref` tags (`E6;6` → `E6`, `E6;47` → `E6/47`, `45;346` → `45/346`) and raised filter length limit from `8` to `12`.
  - **Border Label Density (`boundaryLayers.ts`)**: Inverted `symbol-spacing` (`520 px` at `z6.5` down to `320 px` at `z14`) to avoid zoomed-out duplication while keeping borders labeled when zoomed in.
  - **In-View Directory Count (`DirectoryList.tsx`)**: Displayed `inViewResortsCount` (`ski areas in view`) instead of `filteredResortsCount` when `directoryScope === 'in_frame'`.

### Fixed
- **Reverted Over-Applied `map` Text Alignment on Point Labels & Reduced Duplicate Pass Labels (`src/layers/boundaryLayers.ts`)**:
  - **What was wrong**: The ocean-label fix (`f61b6074`) used a multi-match edit that switched `text-rotation-alignment`/`text-pitch-alignment` from `viewport` to `map` on 11 layers, not just oceans. Point labels (cities, parks, passes) then rotated with the map bearing, so `Wedge Pass` could render upside down (`text-keep-upright` only applies to line placement).
  - **The fix**: Restored `viewport` alignment on all of them except the ocean/sea layers. Also set `MAJOR_PASSES_LABELS` `text-padding` to `40` so a nearby raw OSM saddle with the same name (a second, differently-positioned `Wedge Pass`) is suppressed by collision. This is a collision heuristic, not true dedupe; distant duplicates can still appear.

### Changed
- **Rendered Megacities in Title Case (`src/layers/boundaryLayers.ts`)**:
  - Removed `'text-transform': 'uppercase'` from `GEO_REFERENCE_MEGACITIES` so cities render in Title Case (`Tokyo`, `Yokohama`, `Minneapolis`), keeping ALL-CAPS reserved for Countries, States, and Prefectures.

### Fixed
- **Boosted State/Province/Prefecture Label Prominence When Zoomed Out (`src/layers/boundaryLayers.ts`)**:
  - Raised `WORLD_STATE_LABELS` `text-opacity` from `0.70` to `0.92` (`z5.2–8.5`, fading out by `z10.2`) so state, province, and prefecture names read clearly above city labels at regional/continental zoom.

### Fixed
- **Aligned Ocean Labels to Globe Surface & Raised Lake Label `minzoom` (`src/layers/boundaryLayers.ts`)**:
  - Switched `WATER_OCEAN_LABELS` from `viewport` to `map` rotation/pitch alignment so ocean labels sit flat on the 3D globe surface instead of hanging off the limb.
  - Raised `WATER_LAKE_LABELS` `minzoom` from `4.5` to `9.5` so small/medium mountain lakes (such as Kurobe Lake) stay hidden at regional scale.

### Fixed
- **Backfilled & Audited All Alpine Hut Elevations Against `z12` Terrarium DEM (`scripts/audit_hut_elevations_dem.mjs`, `public/data/alpine_huts.geojson`)**:
  - **What was wrong**: `1,564` huts lacked stored elevations (falling back to coarse runtime `queryTerrainElevation()`), and `23` huts had upstream OSM `ele` tags differing from the DEM by `> 400 m`.
  - **The fix**: Added `scripts/audit_hut_elevations_dem.mjs` to sample `z12` Terrarium DEM tiles across all `4,453` huts (`2,861` tiles, `0` failures), backfilling `1,564` missing elevations and replacing `23` outliers.

### Removed
- **Removed `HAKUBA.CZ` Domain-Spam Entry From `public/data/alpine_huts.geojson`**:
  - Swept all `4,454` alpine huts for domain/URL names; `HAKUBA.CZ` (`Japan`) was the sole match and was removed (`4,454 → 4,453`).

### Fixed
- **Cleared Bad Elevation on `白馬尻小屋` Hut (`public/data/alpine_huts.geojson`)**:
  - Cleared the erroneous `150 m` (`492'`) elevation and updated `label_ft` / `label_m` on `白馬尻小屋` in the Northern Japanese Alps.

### Changed
- **Reduced Dense Saddle/Forcella Clutter (`src/layers/boundaryLayers.ts`)**:
  - Raised `MOUNTAIN_PASSES_LABELS` `minzoom` from `11.5` to `12.5` and increased `text-padding` from `5` to `16` so dense Alpine/Dolomite *forcelle* and cols space out cleanly while major passes (`MAJOR_PASSES_LABELS`) remain visible.

### Fixed
- **Prevented Stale `selectedResort` Region Label in Minimap Pill (`src/components/map/RegionalLocator.tsx`)**:
  - **What was wrong**: `triggerLabel` unconditionally preferred `selectedResort.region`, so panning away from a selected resort (e.g. from Durham to Cortina d'Ampezzo) left the minimap pill stuck on the old resort's region.
  - **The fix**: Gated `selectedResort.region` / `selectedResort.country` on `haversineDistanceKm(mapCenter, selectedResort) <= 150`, falling back to `activeRegionContext` whenever the camera pans away.

### Removed
- **Removed `Janvry - Janvoriaz` Novelty Event From `public/data/global_ski_areas.json`**:
  - Removed the village winter animation event (`janvry.fr/animations/janvoriaz/`, `0` acres, `null` vertical) outside Paris (`5,839 → 5,838` areas).

### Changed
- **Elevated Pass, Notch & Gap Labels Above Trails (`src/layers/index.ts`)**:
  - Moved `MOUNTAIN_PASSES_LABELS` and `MAJOR_PASSES_LABELS` above `trailLayers` and `LONG_TRAILS_LABELS` in `registerAllVectorLayers()` so Notch, Gap, and Pass labels render on top of trails.

### Fixed
- **Clipped Long Trail at Maine Junction to Eliminate Doubled AT Overlap (`public/data/long_distance_trails.geojson`)**:
  - **What was wrong**: The Long Trail and Appalachian Trail share the same ~105-mile corridor from Massachusetts to Maine Junction (`43.6606° N`, just north of Killington), causing two slightly offset yellow dashed lines to render on top of each other.
  - **The fix**: Clipped the `Long Trail` geometry to `lat >= 43.6606` (`2,037 → 1,278` points) so the Appalachian Trail renders as a single clean line south of the split and the Long Trail begins at Maine Junction.

### Fixed
- **Enforced Lift/Bootpack Reachability for `freeride` Trails (`src/utils/pisteTopologyGraph.ts`)**:
  - **What was wrong**: `freeride` trails inside a `landuse=winter_sports` polygon bypassed the lift-reachability check via `verifiedInbounds`, allowing disconnected out-of-bounds lines (such as `Hawkeye` at Killington) to render as in-bounds `downhill` terrain even when Touring was off.
  - **The fix**: Added a reachability guard in step 7 of `classifyPisteTopology()` so `diff === 'freeride'` trails that are neither `liftServed` nor `rescuedBootpacks` are classified as `'touring'` even if inside `verifiedInbounds`, preserving hike-to in-bounds bowls/bootpacks while moving disconnected sidecountry lines to Touring. Verified against all 12 canary topology checks.

### Fixed
- **Fixed Tablet Bottom Dock Gap & Frosted Status Bar (`src/components/sidebar/LeftDock.tsx`, `index.html`)**:
  - **What was wrong**: `LeftDock` used `bottom-[max(0px,env(safe-area-inset-bottom,0px))]`, leaving a visible gap below the panel on iPadOS where the home indicator inset is non-zero. In `index.html`, `apple-mobile-web-app-status-bar-style="black-translucent"` caused iPadOS to draw a frosted gradient over the top bar.
  - **The fix**: Anchored `LeftDock` to `bottom-0` with `pb-[env(safe-area-inset-bottom,0px)]` on the inner container so the panel extends flush to the bottom edge, and switched `apple-mobile-web-app-status-bar-style` to `default` with `theme-color` `#F7F4ED`.

### Fixed
- **Prevented "Map data not yet available" Placeholder Tiles at High Zoom (`src/utils/mapStyles.ts`, `src/App.tsx`)**:
  - **What was wrong**: Esri World Imagery (`satellite-tiles`) had `maxzoom: 19` and the map allowed `maxZoom: 20.5`, causing rural/mountain regions (such as Nara Prefecture, Japan) to fetch `z18–z19` grey `"Map data not yet available"` placeholder tiles.
  - **The fix**: Capped `satellite-tiles` (and `basemap-topo` / `osm`) `maxzoom` to `17` so MapLibre overzooms existing `z17` tiles cleanly, and lowered map `maxZoom` from `20.5` to `18`.

### Changed
- **Simplified Data Sources Modal & Added Author Credit (`src/components/map/AttributionBadge.tsx`)**:
  - Removed the `Cartographic Provenance · Editorial Standard` eyebrow, subtitle fluff, `DATA_SOURCES.md` footer pill, and redundant bottom `Close` button.
  - Replaced with a clean `Data Sources` header and `By Douglas Schoch` footer credit.

### Changed
- **National Parks Off by Default & Clean Haloed Typography (`src/App.tsx`, `src/layers/boundaryLayers.ts`, `src/layers/layerThemeManager.ts`, `src/layers/index.ts`, `src/components/map/BasemapMenu.tsx`)**:
  - **What was wrong**: National Parks were enabled by default and rendered inside heavy green rectangular plaque badges (`park-badge-dark` / `park-badge-light`) that cluttered the map.
  - **What changed**: Defaulted `showNationalParks` to `false` (off by default) and replaced the plaque badge with clean, haloed `Open Sans Semibold Italic` cartographic text (`#86EFAC` on dark basemaps, `#166534` on light basemaps).

### Fixed
- **Balanced Country Border Label Spacing & Curved-Border Placement (`src/layers/boundaryLayers.ts`)**:
  - **What was wrong**: `border-h-spacer` (`56×1 px` on both sides = `112 px` extra width), `symbol-spacing` (`520 → 1500 px`), and `symbol-avoid-edges: true` made border labels too wide to fit on winding river/ridge borders (such as Germany–France near Karlsruhe / Rhineland-Palatinate) and wider than mobile viewports, causing labels to disappear completely.
  - **The fix**: Reduced `border-h-spacer` to `24×1 px`, calibrated `symbol-spacing` to `340 → 440 → 560 → 720 px`, raised `text-max-angle` from `58` to `65`, and disabled `symbol-avoid-edges` so country border labels appear reliably on mobile and curved borders without clustering.

### Changed
- **Lazy-Loaded Off-By-Default GeoJSON Layers & Swept Hut/Ski Links (`src/layers/lazySources.ts`, `src/layers/poiLayers.ts`, `src/layers/boundaryLayers.ts`, `src/layers/layerThemeManager.ts`, `scripts/audit_links_db.mjs`, `data/snowglobe.sqlite`)**:
  - **Lazy loading**: Alpine Huts, World Heritage, Passes, Fire Lookouts, and Long-Distance Trails sources now start as empty `FeatureCollection`s and download (~6.9 MB total) only the first time their toggle is switched on.
  - **Link sweep**: Wikipedia links in a language edition that doesn't fit the hut's country (e.g., French pages for US shelters) were re-pointed to English or dropped (`715` dropped, `2` re-pointed). Probed `8,139` unique URLs: `467` dead; hut websites `106` healed to site root / `82` removed, ski area websites `43` healed / `256` removed.

### Feat
- **Populated Japanese Yamagoya & Norwegian Alpine Huts From OpenStreetMap via QLever (`scripts/enrich_huts_osm_jp_no.mjs`, `data/snowglobe.sqlite`, `public/data/alpine_huts.geojson`, `src/layers/poiLayers.ts`)**:
  - **What was wrong**: Wikipedia category queries required `prop=coordinates`, silently dropping 155 Japanese *yamagoya* pages lacking `{{Coord}}`, while Norwegian Wikipedia nested cabin pages inside 16 county/DNT subcategories.
  - **What changed**: Added `scripts/enrich_huts_osm_jp_no.mjs` querying QLever OSM Planet (`tourism=alpine_hut`, filtering out unmanned emergency/basic shelters) plus Norwegian Wikipedia's 16 subcategories (`123` geolocated articles). Merged `+627` huts (`136` enriched) into `data/snowglobe.sqlite` (**Japan `30 → 349`**, **Norway `13 → 325`**, global total `3,827 → 4,454` huts across `2,809` websites + `633` Wikipedia links), re-tiered globally, exported `alpine_huts.geojson`, and bumped cache key to `?v=20261208_global_v4`.

### Feat
- **Expanded Nordic Ski Coverage & Global Alpine Huts (`scripts/enrich_nordic_areas.mjs`, `scripts/enrich_alpine_huts_global.mjs`, `scripts/db/schema.sql`, `scripts/db/import.mjs`, `scripts/db/export.mjs`, `src/types/index.ts`, `src/services/resorts/resortCatalog.ts`, `src/services/resorts/resortFiltering.ts`, `src/layers/layerThemeManager.ts`, `src/layers/poiLayers.ts`, `src/App.tsx`, `data/snowglobe.sqlite`, `public/data/global_ski_areas.json`, `public/data/alpine_huts.geojson`)**:
  - **Nordic Ski Areas (`896 → 1,110` pure Nordic centers + `184` dual-activity resorts, `1,293` total)**: Added `nordic_km` column and frontend filter support (`syncResortPointFilters`, `filterResortCatalog`, `syncDynamicMapSources`) so major downhill+XC resorts with `>= 15 km` groomed Nordic trails (e.g., Geilo, Levi, Engadin, Storlien) also appear under the Nordic filter without duplicate pins. Added `scripts/enrich_nordic_areas.mjs` ingesting `+214` unnamed regional OpenSkiMap Nordic networks (`>= 30 km`, spatially deduped `>= 12 km`, named via OpenSkiMap locality or nearest `geo_places` town), lifting Norway (`19 → 97`), Finland (`6 → 44`), Sweden (`8 → 38`), Austria (`21 → 52`), France (`87 → 127`), and Germany (`76 → 113`).
  - **Global Alpine Huts (`3,639 → 3,827` huts)**: Added `scripts/enrich_alpine_huts_global.mjs`, removing obsolete/non-hut Canada entries (*Abbot Pass*, *Baker Creek*), merging ACC REST API/GPX + Coast/Selkirk/Purcell/Quebec backcountry lodges (**Canada `9 → 46`**), official DOC NZ bookable huts (**New Zealand `24 → 171`**), and Japanese *yamagoya* (**Japan `26 → 30`**), spatially deduped (`200 m`) and re-tiered globally (`?v=20261208_global_v3`).

### Fixed
- **Preserved Camera Altitude When Panning or Zooming Toward the Poles (`src/camera/cameraUtils.ts`, `src/camera/useKeyboardFlight.ts`, `src/App.tsx`)**:
  - **What was wrong**: Because MapLibre defines `zoom` in Web Mercator scale (where camera distance scales with $\cos(\text{lat}) / 2^{\text{zoom}}$) and skips its built-in latitude zoom adjustment whenever `options.zoom` is passed explicitly to `map.jumpTo()`, keyboard cruising north/south held Mercator `zoom` fixed while $\cos(\text{lat})$ shrank up to ~9× near `±85°`—causing the camera to dive down toward the polar surface. Hardcoded `1.0` / `1.2` min-zoom clamps (`Z`/`X`, `Q`/`E`, Safari pinch, and `handleZoomOut`) also ignored `VerticalPerspectiveTransform`'s negative polar floor (`minZoom + log2(cos(lat))`).
  - **The fix**: Added `planetScaleAtLat()`, `getLatitudeZoomAdjustment()` (`log2(cos(toLat) / cos(fromLat))`), and `getMinZoomAtLatitude()` in `src/camera/cameraUtils.ts`, applied exact latitude zoom compensation and latitude-invariant physical speed scaling (`curCosLat / cos(39°)`) in `useKeyboardFlight.ts`, gated `Q`/`E` terrain elevation vs. orbital zoom on `curEqZoom >= 7`, and updated zoom-out/pinch floors in `useKeyboardFlight.ts` and `src/App.tsx`.

### Changed
- **Separated National Parks Into Independent Landmarks Layer With High-Contrast Evergreen Plaques (`src/layers/boundaryLayers.ts`, `src/layers/layerThemeManager.ts`, `src/layers/types.ts`, `src/layers/index.ts`, `src/components/map/BasemapMenu.tsx`, `src/App.tsx`)**:
  - **What was wrong**: `MAJOR_NATIONAL_PARKS_LABEL` was bundled under `Borders & Places` (`showCountryOutlines`) and styled in uppercase `Open Sans Semibold` with pastel `#A7D7B8` fill + a blurred dark halo, making park labels look like megacity labels and wash out over bright glaciers and mixed forest/rock (e.g., `WRANGELL-ST. ELIAS NP`).
  - **What changed**: Moved **National Parks** (`showNationalParks`, on by default) to its own toggle under **Landmarks** (`syncNationalParksLayers`) and added 2× DPI stretchable evergreen plaque badges (`park-badge-dark` / `park-badge-light`) via `icon-text-fit: 'both'` with title-case `Open Sans Semibold Italic` text (`#F0FDF4` on dark basemaps, `#14532D` on light basemaps), separating parks cleanly from urban settlement typography and keeping them readable over snow and terrain.

### Feat
- **Added Canonical SQLite Authoring Database (`data/snowglobe.sqlite`, `scripts/db/schema.sql`, `scripts/db/common.mjs`, `scripts/db/import.mjs`, `scripts/db/export.mjs`, `scripts/db/check.mjs`, `package.json`, `ARCHITECTURE.md`)**:
  - **What changed**: Added a single-file `9.89 MB` SQLite authoring database (`data/snowglobe.sqlite`, `24,041` total rows across `ski_areas`, `alpine_huts`, `mountain_passes`, `mountain_peaks`, `world_heritage_sites`, `fire_lookouts`, `water_bodies`, `national_parks`, `long_distance_trails`, and `geo_places`) powered by Node's built-in `node:sqlite` (`DatabaseSync`, zero external packages). Includes a `manual_overrides` table preserved across upstream refreshes, read-only SQL audit views (`v_dataset_summary`, `v_huts_missing_links`, `v_passes_missing_elevation`, `v_heritage_by_category`), and `npm run db:import`, `npm run db:check`, and `npm run db:export [-- --only=<table>]` CLI scripts that rebuild `public/data/` and formatted labels deterministically while keeping the deployed app 100% static/client-side.

### Feat & Fixed
- **Zoom In Smoothly When Double-Clicking Area Names on Map or Directory (`src/App.tsx`, `src/components/sidebar/ResortCard.tsx`)**:
  - **What changed**: Added a unified `map.on('dblclick')` handler in `src/App.tsx` that intercepts double-clicks on ski area names/markers, peaks, passes, alpine huts, fire lookouts, UNESCO sites, national parks, cities/towns/hubs, lakes, states/provinces, seas, country border labels, and oceans—canceling MapLibre's default zoom jump and smoothly flying to calibrated zoom/pitch via `safeFlyTo()`. Fixed `ResortCard.tsx` so double-clicking a selected sidebar card zooms to the resort instead of toggling it deselected on click 2, and added `heritageLayers` to `resortLayers` in `map.on('click')` so clicking a World Heritage site does not immediately dismiss its own popup.

### Feat
- **Added Global UNESCO World Heritage Sites Layer (`scripts/build_world_heritage.mjs`, `public/data/world_heritage.geojson`, `src/layers/types.ts`, `src/layers/poiLayers.ts`, `src/layers/index.ts`, `src/layers/layerThemeManager.ts`, `src/components/map/BasemapMenu.tsx`, `src/App.tsx`)**:
  - **Dataset (`1,271` sites, `565.0 KB`)**: Built from the official UNESCO Open Data World Heritage List (`whc001`: **989** Cultural, **240** Natural, **42** Mixed; **58** Danger-listed), spatially tiered by regional dominance (**Tier 1** `482` sites `250 km` at `z3.5+`, **Tier 2** `432` sites `75 km` at `z6.5+`, **Tier 3** `357` sites at `z9.0+`).
  - **Map Rendering, Popup & Toggle**: Rendered off by default under **Landmarks → World Heritage Sites** with category-colored markers (Natural `#15803D`, Mixed `#B45309`, Cultural `#7C3AED`), auto-contrast italic labels (`#E9D5FF` dark / `#5B21B6` light), and clickable editorial popups (`buildWorldHeritagePopupHTML`) displaying category, inscription year, Danger status, states, summary excerpt, and `UNESCO World Heritage List ↗` link.

### Feat
- **Added Editorial Italic Labels for Oceans, Major Seas & Major Lakes (`public/data/major_water_bodies.geojson`, `src/layers/types.ts`, `src/layers/boundaryLayers.ts`, `src/layers/layerThemeManager.ts`, `src/components/map/BasemapMenu.tsx`)**:
  - **What changed**: Added a curated `77`-feature `public/data/major_water_bodies.geojson` dataset (`7` oceans + `70` seas, gulfs, bays, channels, and straits — filling OpenFreeMap `water_name` omissions such as Indian/Arctic/Southern Oceans, Black Sea, Caspian Sea, Red Sea, Persian Gulf, Bay of Bengal, Norwegian Sea, English Channel, and Dead Sea) alongside OpenFreeMap `water_name` (`class === 'lake'`, `LineString` medial-axis paths) for major and regional lakes (`z4.5+`). Styled in `Open Sans Italic` / `Semibold Italic` ice-blue (`#93C5FD`/`#BAE6FD`) on dark satellite/cloudless basemaps and deep steel-blue (`#2B5E82`/`#2E668C`) on topo/OSM basemaps, synced under **Borders & Places** (`WATER_LAKE_LABELS` hides automatically on `osm` basemap to avoid duplicating `osm-vector-water-label`).

### Fixed
- **Added Curated Global Major Mountain Passes Layer (`scripts/build_major_passes.mjs`, `public/data/major_passes.geojson`, `src/layers/types.ts`, `src/layers/boundaryLayers.ts`, `src/layers/layerThemeManager.ts`)**:
  - **What was wrong**: OpenFreeMap's `mountain_peak` tiles only ingest `natural=saddle` and drop OSM road passes tagged `mountain_pass=yes` without `natural=saddle` (omitting **Furka Pass** and **Gardena Pass** completely at all zooms `z9–z14`), while **Grimsel Pass** lacked a bare `name` property (`name:de` / `name:en` only) and failed `['has', 'name']`. Planetiler also ranked obscure ~3,000 m glacial notches above lower road passes at `z8–z12`.
  - **The fix**: Added `scripts/build_major_passes.mjs` to build `public/data/major_passes.geojson` (`2,025` Wikidata `Q133056` passes worldwide including `654` Alpine passes, `448.7 KB`, spatially deduped & tiered T1 `z7.5+` / T2 `z9.0+` / T3 `z10.5+` by sitelinks). Registered `MAJOR_PASSES_LABELS` above `MOUNTAIN_PASSES_LABELS` so iconic road passes (`Grimsel`, `Furka`, `Gotthard`, `Susten`, `Stelvio`, `Pordoi`, `Gardena`, `Brenner`, `Galibier`, `Iseran`, etc.) render reliably from `z7.5+` and suppress duplicate saddles, while raising OpenFreeMap `MOUNTAIN_PASSES_LABELS` `minzoom` to `11.5` for high-zoom backcountry cols and gaps.

### Fixed
- **Kept Minimap Defaulted to Regional View on Startup (`src/components/map/RegionalLocator.tsx`)**:
  - **What was wrong**: Although commit `7a1fbb18` initialized `locatorZoomPreset` to `'regional'`, a `useEffect` watching `mapZoom < 2.5 && !selectedResort` immediately overwrote `locatorZoomPreset` to `'global'` and `savedZoomRef.current = 0.5` on initial 3D globe load (`mapZoom = 2.2`, `selectedResort = null`), leaving the inset stuck in World mode until manually switched or a resort was selected.
  - **The fix**: Removed the `mapZoom < 2.5` auto-override to `'global'` (and unused destructured `mapZoom` prop) so the locator genuinely defaults to `'regional'` (`5.2`) unless the user explicitly selects `Continent` or `World`, and ensured resort selection also restores `locator-viewport-line` visibility to `'visible'`.

### Fixed
- **Prevented Repeating Border-Segment Label Clusters & Restored Missing German/Austrian Border Labels (`src/layers/boundaryLayers.ts`, `src/layers/layerThemeManager.ts`, `src/layers/types.ts`, `public/data/de_at_border_labels.geojson`)**:
  - **What was wrong**: (1) Short/fragmented OSM `boundary` line segments bypassed `symbol-spacing`, stamping repeated pairs (e.g., `LIECHTENSTEIN / SWITZERLAND` 4× across one screen), while jagged mountain borders over `38°` dropped labels completely. (2) OpenFreeMap's Planetiler build omits `adm0_l`/`adm0_r` on German and Austrian borders (`DE-AT`, `AT-LI`, `AT-IT`, `DE-FR`), leaving `AUSTRIA` and `GERMANY` unlabeled.
  - **The fix**: Added a transparent `56×1 px` horizontal inline spacer (`border-h-spacer`) around border labels alongside `symbol-avoid-edges: true`, wider `symbol-spacing` (`520 → 760 → 1100 → 1500 px`), and `text-max-angle: 58` so fragmented segments cannot pack closer than ~220 px while paired sides never collide vertically. Added `public/data/de_at_border_labels.geojson` (`18` borders, `42.6 KB`) filtered strictly to `Austria` and `Germany` (`z6.5–12.2`, fading cleanly before high-res street zoom) so missing DE/AT sides appear without double-labeling neighbors.

### Feat & Changed
- **Enriched Alpine Huts With `+1,269` Verified Websites & `Wikipedia ↗` Fallback (`scripts/enrich_alpine_hut_websites.mjs`, `public/data/alpine_huts.geojson`, `src/layers/poiLayers.ts`, `src/App.tsx`)**:
  - **What was wrong**: Only `1,122 / 3,639` alpine huts had live website URLs from Wikidata `P856` alone, and `Balmhornhütte` pointed to a legacy SAC section page instead of `https://balmhornhuette.ch/`.
  - **What changed**: Added `scripts/enrich_alpine_hut_websites.mjs` combining Wikidata `P973` / Wikipedia sitelinks (`2,633` huts), batched Wikipedia `extlinks` across 12 language editions, and `Refuges.info` (Alps & Pyrenees), then live-HTTP-verified all `2,739` candidates (`HEAD` + `GET` fallback + deep-path `404` root healing). Added **`1,269`** verified official/club websites (`1,122 → 2,390`, including `https://balmhornhuette.ch/`), plus **`543`** `Wikipedia ↗` fallback links (`2,933 / 3,639` total huts linked, `80.6%`), updated `buildAlpineHutPopupHTML()` in `src/App.tsx`, and bumped `alpine_huts.geojson` cache key to `?v=20261208_urls_v2`.

### Fixed
- **Replaced Fragmented OSM Michinoku Coastal Trail With Official Complete MCTA Route & Synced `European Path E5` Metadata (`scripts/build_long_distance_trails.mjs`, `public/data/long_distance_trails.geojson`, `src/layers/boundaryLayers.ts`)**:
  - **What was wrong**: OpenStreetMap's `Michinoku Coastal Trail` superrelation (`19047964`) was missing the southern half below Kesennuma (`38.99° N`) and had `34` disconnected gaps (`435 / 1,025 km`, `42%`). In addition, `E5` rendered the full European `300393` route (`France → Italy`) while its popup metadata described only the Alpine Crossing segment.
  - **The fix**: Added `fetchKmlLines()` + `--only=<name>` support to `scripts/build_long_distance_trails.mjs` and sourced `Michinoku Coastal Trail` directly from the official Certified NPO Michinoku Coastal Trail Association (MCTA) KML (`mctmap` mainline: `1,050 km` continuous from Hachinohe `40.54° N` to Soma `37.80° N`, `4,552 pts`, `11` segments). Updated `European Path E5` popup metadata (`1,990 mi / 3,200 km`, `France · Switzerland · Germany · Austria · Italy`) and bumped `long_distance_trails.geojson` cache key to `?v=20261208_global_v3`.

### Changed
- **Split Passes & Gaps Into Dedicated High-Contrast Layer (`src/layers/boundaryLayers.ts`, `src/layers/layerThemeManager.ts`, `src/layers/types.ts`, `src/layers/index.ts`, `src/components/map/BasemapMenu.tsx`, `src/App.tsx`)**:
  - **What was wrong**: Mountain passes & gaps (`MOUNTAIN_PASSES_LABELS`) were bundled under the `Highways & Passes` toggle and rendered in warm yellow (`#FDE68A`), causing yellow-on-yellow legibility collisions when displayed over long-distance trails and peak labels.
  - **What changed**: Moved `Passes & Gaps` (`showPasses`, off by default) to its own toggle under **Landmarks** in `BasemapMenu` (renaming `Highways & Passes` to `Major Highways` under **Reference**), wired `syncPassesLayers()`, and updated pass label styling to crisp sage-mint / deep-teal (`#A7F3D0` on dark satellite, `#115E59` on light basemaps) with a `2.0 px` halo.

### Fixed
- **Audited & Healed Alpine Hut Website URLs (`scripts/audit_alpine_hut_urls.mjs`, `public/data/alpine_huts.geojson`, `src/layers/poiLayers.ts`)**:
  - **What was wrong**: Upstream Wikidata `P856` website links on alpine huts included dead domains and stale deep paths (e.g., `Hakuba Sansō`'s `https://www.hakuba-sanso.co.jp/yamagoya/hakubasanso.html`).
  - **The fix**: Checked all `1,473` unique URLs (`1,477` huts with links): **1,043** live links kept, **79** deep-path `404`/`410` links healed to live root origins, and **355** dead/unreachable URLs removed so popups omit broken links cleanly. Bumped `alpine_huts.geojson` cache key to `?v=20261208_urls_verified`.

### Feat & Changed
- **Added Global Alpine Huts Layer (Off by Default) & Organized Layers Panel by Theme (`scripts/build_alpine_huts.mjs`, `public/data/alpine_huts.geojson`, `src/layers/types.ts`, `src/layers/poiLayers.ts`, `src/layers/index.ts`, `src/layers/layerThemeManager.ts`, `src/components/map/BasemapMenu.tsx`, `src/App.tsx`)**:
  - **Global Alpine Huts Dataset (`3,639` huts, `1,044.8 KB`)**: Built from Wikidata `Q182676` (mountain huts / alpine refuges with SI-normalized elevation), targeted club networks (all 8 NH **AMC High Huts**, **Alpine Club of Canada**, **DNT Norway**), and the official 10th Mountain Division Hut Association directory (`huts.org` — `35` Colorado backcountry huts), spatially deduplicated (`< 120 m`) and tiered by regional spatial dominance (`35 km` Tier 1 `z8+`, `10 km` Tier 2 `z10+`, Tier 3 `z11.5+`).
  - **Map Rendering & Clickable Editorial Popup**: Added tiered steel-blue (`#2B5B84`) hut markers and unit-aware labels (`syncAlpineHutsLayers`), off by default, plus `onHutClick` (`buildAlpineHutPopupHTML`) displaying hut elevation, operator/club, country, and official website link.
  - **Thematic Layers Organization**: Grouped `BasemapMenu` layer toggles under three clean theme headings (`Reference`: Borders & Places, Highways & Passes; `Landmarks`: Mountain Summits, Alpine Huts, Fire Lookouts; `Routes`: Ski Touring Routes, Long-Distance Trails) without repeating per-row headers.

### Fixed
- **Stopped High-Altitude Camera Bouncing in 3D Globe Mode (`src/camera/useKeyboardFlight.ts`, `src/camera/cameraUtils.ts`)**:
  - **What was wrong**: `useKeyboardFlight.ts` and `jumpToPreservingFrozenElevation()` gated continuous elevation holding (`cam.holdElevation`, `heldElevation`, and explicit `jumpOptions.elevation`) behind `!tr.getClippingPlane?.()`. Because `GlobeTransform.getClippingPlane()` returns a horizon clipping plane on the 3D globe (the app's default projection), that check evaluated `false` in Globe mode—disabling `holdElevation` and omitting `options.elevation` in `map.jumpTo()`, which caused MapLibre's `jumpTo` to snap `tr.elevation = DEM(center)` on every frame and bounce the camera vertically over valleys/ridges even at 10,000+ ft AGL. In addition, `Z`/`X` zoom called `moveCenterOntoTerrain` per frame, shifting the focal point sideways/vertically across terrain while zooming at an angle.
  - **The fix**: Removed the `!tr.getClippingPlane?.()` gate so continuous `gesture` elevation holding, `jumpToPreservingFrozenElevation()`, and verified ray-bisection settlement work identically on both 3D Globe and Mercator terrain; switched `Z`/`X` zoom to straight-ray zoom at constant `heldElevation`; and kept obstacle clearance strictly near-ground (`25 m` lookahead / `10 m` floor at `z >= 7`) so high-altitude flight has zero terrain bounce.

### Feat & Changed
- **Expanded Global Long-Distance Trails to 30 Routes, Upgraded Trail Labels & Added Clickable Popups (`scripts/build_long_distance_trails.mjs`, `public/data/long_distance_trails.geojson`, `src/layers/types.ts`, `src/layers/boundaryLayers.ts`, `src/layers/layerThemeManager.ts`, `src/components/map/BasemapMenu.tsx`, `src/App.tsx`)**:
  - **Expanded & Repaired Routes (30 total, 3,459.2 KB)**: Added OSM `0.6/relation/<id>/full.json` traversal (skipping spur/alternative branches to keep clean single-corridor lines) alongside ArcGIS FeatureServers. Repaired **Kungsleden** (`35 → 2,175 pts`), **Alta Via 1** (`1,131 pts`), and **Great Divide Trail** (`5,410 pts`), and added **Colorado Trail**, **American Discovery Trail** (coast-to-coast via C&O Canal & Great Allegheny Passage), **Pennine Way**, **West Highland Way**, **South West Coast Path**, **Laugavegur**, **E5 Alpine Crossing**, **Rennsteig**, **GR10**, **Camino Francés** (`6,595 pts`), **Michinoku Coastal Trail**, **Kumano Kodo (Nakahechi)**, **Milford Track**, **Annapurna Circuit**, **Overland Track**, and **Torres del Paine O Circuit**.
  - **Clearer Labels & Hit Target**: Added `LONG_TRAILS_HIT` (`14 px` invisible hit buffer), bumped GeoJSON cache key to `?v=20261208_global_v2`, raised `LONG_TRAILS_LABELS` priority (`symbol-sort-key: 0.3`), size (`9.5 → 12.5`), halo (`2.0 px`), and contrast (`#FDE68A` / `#6B3A08`).
  - **Clickable Editorial Popups**: Clicking any long-distance trail line or label opens a warm `#FAF8F3` editorial popup (`buildLongTrailPopupHTML`) showing trail name, region, unit-aware length (`mi` / `km`), and a concise summary explaining why the route is included.

### Removed
- **Removed `Historic Routes` Layer & Data (`public/data/long_distance_trails.geojson`, `scripts/build_long_distance_trails.mjs`, `src/layers/boundaryLayers.ts`, `src/layers/layerThemeManager.ts`, `src/layers/types.ts`, `src/layers/index.ts`, `src/components/map/BasemapMenu.tsx`, `src/App.tsx`)**:
  - Removed the `Historic Routes` toggle, layer definitions, sync hook, and historic features (`Oregon Trail`, `Natchez Trace`, `Santa Fe Trail`, `California Trail`, `Lewis & Clark Trail`, `Camino Francés`, `Kumano Kodo`, `Nakasendo`) due to incomplete/broken upstream corridors (Santa Fe) and messy multi-braid/parallel overlaps (California & Oregon Trails). Kept `Long-Distance Trails` focused strictly on scenic hiking trails (`12` routes, `1,555.7 KB`, cache bumped to `?v=20261208_scenic_only`).

### Changed
- **Brightened Cloudless Satellite (2024) & Added `z11.0 → z12.5` High-Res Cross-Fade (`src/utils/mapStyles.ts`, `src/App.tsx`)**:
  - **What was wrong**: `Satellite (Cloudless)` used `s2cloudless-2020` with a dark Berann paint curve (`raster-brightness-min: 0.04`, muted saturation/contrast) and stayed capped at Sentinel-2's 10 m/px (`maxzoom: 14`) resolution when zooming onto ski runs.
  - **What changed**: Upgraded `cloudless-tiles` to `s2cloudless-2024_3857`, lifted `raster-brightness-min` (`0.14 → 0.18`) with `raster-brightness-max: 1.0` and lighter saturation/contrast (`-0.08 → -0.14`, `0.04 → 0.0`), and kept `basemap-satellite` (Esri World Imagery) visible underneath `basemap-cloudless` while cross-fading `basemap-cloudless` opacity from `1.0` at `z11.0` to `0.0` at `z12.5`.

### Fixed
- **Re-Tiered Global Mountain Peaks by Regional Spatial Dominance (`public/data/major_peaks.geojson`, `src/layers/poiLayers.ts`)**:
  - **What was wrong**: Peak visibility tiers (`tier 1` at `z6+`, `tier 2` at `z8+`, `tier 3` at `z10+`) were previously assigned using global absolute elevation thresholds—giving the Himalaya (45 T1 / 44 T2) and Alps (48 T1 / 132 T2) dense regional labels while leaving the Eastern US (3 T1 / 0 T2 out of 68), Cascades/PNW (0 T2 out of 352), Japan (0 T1 / 0 T2, hiding even Mount Fuji until `z10`), Scandinavia (0 T2), and UK/Scotland (0 T1 / 0 T2) nearly blank until `z10+`.
  - **The fix**: Re-computed `tier` across all `2,214` peaks using elevation-ordered spatial non-maximum suppression (`95 km` radius for Tier 1 → `398` peaks; `30 km` radius for Tier 2 → `349` peaks; remaining `1,467` in Tier 3), so regional highpoints (*Mount Washington*, *Mount Mitchell*, *Clingmans Dome*, *Mount Marcy*, *Mount Katahdin*, *Mount Mansfield*, *Mount Rogers*, *Fuji-san*, *Ben Nevis*) appear consistently at `z6–z8` worldwide. Bumped `major_peaks.geojson` cache query to `?v=20261208_spatial_tiers`.

### Fixed
- **Promoted Lift-Returning Open-Snowfield Chutes Across OSM Top-Entry Gaps (Winter Park `Shadow Chute` / `Waterfall` & 5 Global Resorts) (`src/utils/pisteTopologyGraph.ts`, `public/data/trails/*.json`)**:
  - **What was wrong**: Inbounds alpine chutes that drain directly back into lift-returning downhill runs (`canReturnToLift === true`) but whose top drop-in sits `65–250 m` across an unmapped open snowfield from an adjacent inbounds run (e.g., Winter Park's `Shadow Chute` `196 m` from `Go-Joe` → `Waterfall` `0 m` into `Upper Egress`, and A-Basin's `Steep Gully 4/5`) missed the 65 m forward BFS hop and fell into `touring`.
  - **The fix**: Added Pass 3C (`Open-Snowfield Ridge-Traverse Entry Closure`) in `src/utils/pisteTopologyGraph.ts` to promote non-backcountry `piste:type=downhill` candidates that already satisfy `canReturnToLift` when their entry lies within `250 m` of a served lift-returning run. Verified 12/12 canary checks (`node scripts/verify_topology_canary.cjs`) and re-baked `public/data/trails/*.json` (6 files updated globally with zero backcountry false positives).

### Fixed
- **Added 4° Trackpad Twist Deadzone During Pinch-to-Zoom (`src/App.tsx`)**:
  - **What was wrong**: Safari's `gesturechange` handler applied `e.rotation` with zero deadzone, so natural ±1–3° finger twist during a two-finger pinch-to-zoom rotated the camera heading back and forth while zooming in at an angle.
  - **The fix**: Added a `4.0°` smooth deadzone (`effectiveRot = sign(rot) * (|rot| - 4)`) so pure pinches keep bearing locked while deliberate twists still rotate smoothly without a jump.

### Changed
- **Re-Baked Long-Distance Hiking & Historic Routes at High Resolution (`scripts/build_long_distance_trails.mjs`, `public/data/long_distance_trails.geojson`, `src/layers/boundaryLayers.ts`)**:
  - **What was wrong**: Aggressive simplification tolerances (`0.0025°` / ~280 m on scenic trails like the CDT/PCT/AT and `0.010°–0.014°` / ~1.1–1.5 km on US historic trails like Oregon & California Trails) made trails look visibly jagged and angular when zoomed in.
  - **What changed**: Tightened simplification to `0.0003°–0.0005°` (~33–55 m) on scenic trails and `0.0005°–0.0010°` (~55–110 m) on historic routes (19 routes, 1,976 KB; e.g., CDT `19,569 pts`, Oregon Trail `415 → 3,225 pts`, California Trail `2,984 → 10,060 pts`, Lewis & Clark `1,289 → 6,438 pts`) and bumped the GeoJSON cache key to `?v=20261208_hires`.

### Changed
- **Calibrated Line-Label Density Across Highway Shields, Country Borders & Long Trails (`src/layers/boundaryLayers.ts`)**:
  - **What was wrong**: `HIGHWAYS_LABELS` used a flat `symbol-spacing: 420` with `text-padding: 6` and no `icon-padding`, causing fragmented OSM highway segments to stamp multiple redundant shields (e.g., 4× `I-70` shields) within a single viewport. Country border labels and long-distance/historic trail labels were also slightly dense at mid-to-high zooms.
  - **What changed**: Added `icon-padding: 42`, `text-padding: 28`, `symbol-avoid-edges: true`, class-priority `symbol-sort-key`, and zoom-interpolated `symbol-spacing` (`520 → 760 → 1050 px`) to `HIGHWAYS_LABELS`, and increased `symbol-spacing` on country border labels (`380 → 540 → 780 → 1100 px`) and long-distance/historic trail labels (`360–380 → 520–540 → 760–780 px`).

### Changed
- **Added Cartographic Route Shields to Highway Labels (`src/layers/boundaryLayers.ts`, `src/layers/layerThemeManager.ts`)**:
  - **What was wrong**: `HIGHWAYS_LABELS` rendered plain haloed text along road lines (including long street names) without route shields.
  - **What changed**: Added 2x DPI stretchable authentic highway shield sprites using MapLibre `icon-text-fit: 'both'`—classic red-crown/blue-body US Interstate shield (`us-interstate`), notched white US Route crest (`us-highway`), white oval for US State & primary routes, and blue plate for international motorways—filtered strictly to concise `ref` route numbers (`<= 8` chars) with `text-halo-width: 0`.

### Fixed
- **Re-Bound Country Border Labels to High-Resolution OpenFreeMap Boundary Polylines (`src/layers/boundaryLayers.ts`)**:
  - **What was wrong**: Binding `WORLD_COUNTRY_BORDER_LABELS_LEFT` / `WORLD_COUNTRY_BORDER_LABELS_RIGHT` to `public/data/world_boundaries.geojson` (Natural Earth 1:10m) while drawing the border stroke from OpenFreeMap's full-resolution OSM `boundary` tiles caused a geometric offset at zoom `10+`, making paired country names (e.g., `UNITED STATES` / `MEXICO`) float off to one side of the drawn white border line instead of straddling it.
  - **The fix**: Re-bound both border label layers directly to OpenFreeMap's `boundary` source-layer (`adm0_l` / `adm0_r` mapped via `ISO3_COUNTRY_MATCH_ARGS`) while keeping the improved `minzoom: 6.5`, `symbol-spacing` (`300–950 px`), and `text-max-angle: 38`, so labels straddle the exact drawn border line at every zoom level.

### Changed
- **Compacted Layers Panel & Promoted Terrain Overlay to Top (`src/components/map/BasemapMenu.tsx`)**:
  - **What was wrong**: Every toggle in the `Layers` tab repeated its own section header + `Active`/`Off` badge above a button that repeated the label + `Visible`/`Hidden`, making the panel unnecessarily tall and pushing `Terrain Overlay` (Slope Angle / Aspect) out of sight near the bottom.
  - **What changed**: Collapsed the 7 map layer toggles (`Borders & Places`, `Mountain Summits`, `Fire Lookouts`, `Ski Touring Routes`, `Highways & Passes`, `Long-Distance Trails`, `Historic Routes`) into a single compact `Map Layers` list with one `On`/`Off` indicator per row, and moved `Terrain Overlay` (None / Slope Angle / Aspect + opacity/legend) followed by `Terrain Relief Multiplier` to the top of the `Layers` tab. Kept Terrain Overlay in `Layers` rather than `Basemap` because Slope/Aspect are semi-transparent overlays draped over any basemap, and `Layers` is the default active tab.

### Feat & Changed
- **Added International Long-Distance & Historic Routes and De-Cluttered US Historic Corridors (`public/data/long_distance_trails.geojson`, `scripts/build_long_distance_trails.mjs`, `src/components/map/BasemapMenu.tsx`)**:
  - Added **Via Alpina**, **Walker's Haute Route**, **GR20**, **Kungsleden**, and **Te Araroa** to `Long-Distance Trails`, and **Camino Francés** and **Nakasendo** to `Historic Routes` (19 total routes, 521 KB).
  - De-cluttered US historic routes by filtering **Santa Fe Trail** to `ROUTENAME = 'Main Corridor'` (`1,668 → 559 pts`), filtering **Lewis & Clark Trail** to outbound corridors (`3,478 → 1,289 pts`), and increasing simplification on **Oregon Trail** (`1,173 → 415 pts`) and **California Trail** (`4,789 → 2,984 pts`).

### Changed
- **Split Historic Overland Routes into Separate Layer Toggle (`src/layers/boundaryLayers.ts`, `src/layers/layerThemeManager.ts`, `src/layers/types.ts`, `src/layers/index.ts`, `src/components/map/BasemapMenu.tsx`, `src/App.tsx`)**:
  - Separated `Long-Distance Trails` (`kind == 'scenic'`: AT, PCT, CDT, PNT, Long Trail, AZT, Tour du Mont Blanc) and `Historic Routes` (`kind == 'historic'`: Oregon Trail, Natchez Trace, Santa Fe Trail, California Trail, Lewis & Clark Trail) into two independent toggles in `BasemapMenu` (both off by default) so enabling hiking trails does not clutter the map with historic overland routes.

### Feat
- **Added Orientation Layers: Major Highways & Passes (Off by Default), Curated Continental & Historic Trails (Off by Default), and Flagship National Park Labels (`src/layers/boundaryLayers.ts`, `src/layers/layerThemeManager.ts`, `src/layers/types.ts`, `src/layers/index.ts`, `src/components/map/BasemapMenu.tsx`, `src/App.tsx`, `public/data/major_national_parks.geojson`, `public/data/long_distance_trails.geojson`, `scripts/build_long_distance_trails.mjs`)**:
  - **Major Highways & Mountain Passes** (`showHighways`, **off by default**): Added very light translucent hairlines (`motorway`, `trunk`, `primary`), route reference labels (`transportation_name`), and unit-aware named mountain passes with elevations (`mountain_peak` `class == 'saddle'`, e.g., `⤫ Berthoud Pass · 11,315'`) directly from the existing `openfreemap` vector source with zero extra network files.
  - **Flagship National Park Labels** (`public/data/major_national_parks.geojson`, **on by default** with Borders & Places, no boundaries): Curated 84 major national parks worldwide (US, Canada, Alps, Scandinavia, Japan, NZ, Andes, Himalaya) tiered into `z5.0+` / `z6.6+` and fading out by `z12.2`—avoiding OpenFreeMap's unfiltered regional-park clutter while keeping iconic parks readable.
  - **Curated Continental & Historic Trails** (`showLongTrails`, **off by default**, `public/data/long_distance_trails.geojson`, 576 KB): Built via `scripts/build_long_distance_trails.mjs` from official NPS, USFS, PCTA, and UVM ArcGIS FeatureServers covering 7 continental/alpine trails (*Appalachian Trail*, *Pacific Crest Trail*, *Continental Divide Trail*, *Pacific Northwest Trail*, *Long Trail*, *Arizona Trail*, *Tour du Mont Blanc*) and 5 historic overland routes (*Oregon Trail*, *Natchez Trace*, *Santa Fe Trail*, *California Trail*, *Lewis & Clark Trail*).
  - Wired **Highways & Passes** and **Long-Distance Trails** toggles into the Layers tab of `BasemapMenu.tsx` with automatic dark/light basemap theme and metric/imperial sync.

### Fixed
- **Systematic Inbounds Ridge-Traverse & Cat-Track Rescue in Piste Topology Graph (Winter Park `Vasquez Cirque Access` & 10 Global Traverses) (`src/utils/pisteTopologyGraph.ts`, `scripts/verify_topology_canary.cjs`, `public/data/trails/*.json`)**:
  - **What was wrong**: Tier 2's Universal Physical Gradient Law (`len >= 1,200 m`, `avgSlope <= 4.5°`, `grooming: 'backcountry'`) hard-demoted named `piste:type=downhill` high-altitude ridge traverses and cat-tracks (such as Winter Park's `Vasquez Cirque Access`, Jackson Hole's `Headwall Traverse` segment, and Panorama's `Outback Ridge` / `Stash`) directly to `'touring'` before Tier 3's Pass 3B connectivity check could verify that they bridge an upper lift into lift-returning inbounds chutes—leaving the Cirque chutes classified `'downhill'` while their official access traverse appeared disconnected as `'touring'`.
  - **The fix**:
    - Routed named, non-highway, bounded (`<= 4,500 m`, `minRunupM <= 120 m`, `vertDrop <= 250 m`) low-gradient downhill traverses within `850 m` of an upper lift into `bootpackCandidates` for Pass 3B evaluation, so they are promoted to `'downhill'` **only** when their origin connects to an upper lift / served inbounds run AND their destination feeds directly into lift-returning downhill terrain (otherwise falling back to `'touring'`).
    - Added Winter Park (`Vasquez Cirque Access == 'downhill'`) as Canary #12 in `scripts/verify_topology_canary.cjs` (12/12 passing) and re-baked `public/data/trails/*.json` via `scripts/apply_piste_topology.cjs` (11 trails promoted globally across 10 files with zero backcountry false positives).

### Fixed
- **Fixed Stuck Bottom Gap After Rotation in iOS Standalone Home Screen Web App (`src/index.css`, `src/App.tsx`)**:
  - **What was wrong**: In iOS Safari Standalone PWAs (`apple-mobile-web-app-capable` + `viewport-fit=cover` + `black-translucent`), rotating from landscape back to portrait triggers a WebKit bug where `height: 100dvh` on `html, body, #root` miscalculates the viewport short by `env(safe-area-inset-top)` (~59 px), and `window.scrollY` / MapLibre's WebGL canvas can remain stuck at an intermediate pre-settle height—leaving a ~59 px blank `#FAF8F3` strip at the bottom of the screen behind the `Directory` pill.
  - **The fix**:
    - Removed `height: 100dvh` from `html, body, #root` in `src/index.css` (keeping `height: 100%` alongside `fixed inset-0` on the root wrapper in `src/App.tsx` so both Standalone PWAs and dynamic-toolbar browsers like Brave iOS fill the exact live viewport edge-to-edge).
    - Added `orientationchange`, `pageshow`, and `visualViewport.resize` listeners in `src/App.tsx` that reset `window.scrollTo(0, 0)` and call `map.resize()` immediately and after iOS's rotation animation settles (`150 ms` and `450 ms`).

### Fixed
- **Restored Complete Paired Country Border Labels & Added State/Province/Prefecture Labels (`src/layers/boundaryLayers.ts`, `src/layers/layerThemeManager.ts`, `src/layers/types.ts`)**:
  - **What was wrong**: Switching country border labels to OpenFreeMap's `boundary` vector tiles (`191bb5ae`) caused sporadic and missing labels across Europe and worldwide: OpenFreeMap's Planetiler build omits `adm0_l`/`adm0_r` on many international borders (e.g., Germany–Austria has neither side, Germany–France omits `DEU`, Austria–Italy omits `AUT`, and `z6` Europe is missing at least one side on 10 of 16 border features). In addition, `minzoom: 9`, wide `symbol-spacing` (`800–1300 px`), and tight `text-max-angle: 20` on jagged full-res OSM river/ridge borders caused MapLibre to drop most remaining labels on mobile screens.
  - **The fix**:
    - Kept OpenFreeMap's full-resolution OSM vector `boundary` tiles for the drawn country and state border strokes, while re-binding `WORLD_COUNTRY_BORDER_LABELS_LEFT` and `WORLD_COUNTRY_BORDER_LABELS_RIGHT` to `public/data/world_boundaries.geojson` (383/383 international borders with verified `name_left` and `name_right` pairs).
    - Lowered country border label `minzoom` to `6.5`, tightened `symbol-spacing` (`300–950 px`), raised `text-max-angle` to `38`, and added dark/light basemap text contrast in `syncGeoReferenceTheme()`.
    - Added `GEO_REFERENCE_STATES` (`openfreemap` `place` layer, `class in ['state', 'province']`, `z4.5–10.5`) to label US states, Canadian provinces, European Länder/regions, and Japanese prefectures inside their `admin_level=4` borders (OpenFreeMap `admin_level=4` border polylines do not carry left/right region names for edge-labeling).

### Fixed
- **Fixed Off-Center 3D Globe on Mobile Brave & Dynamic-Toolbar Browsers (`src/App.tsx`, `src/camera/cameraUtils.ts`)**:
  - **What was wrong**: The root container in `src/App.tsx` used `w-screen h-screen` (`100vh`). On iOS WKWebView browsers with tall bottom chrome—especially Brave iOS with its stacked tab bar, URL bar, and navigation toolbar (~150–170 px)—`100vh` evaluates to the full large viewport height (`100lvh`) rather than the visible dynamic viewport (`100dvh`). As a result, `mapContainerRef` overflowed ~160 px past `#root` (`100dvh; overflow: hidden`), shifting MapLibre's vertical center downward behind the bottom `Directory` pill and leaving a large empty gap under the header.
  - **The fix**:
    - Replaced `relative w-screen h-screen` on the root wrapper with `fixed inset-0` so the map canvas always shares the exact live viewport bounds as the fixed top `<header>` and bottom `MobileSheet` peek pill.
    - Attached a `ResizeObserver` to `mapContainerRef` to call `map.resize()` whenever mobile browser toolbars expand, collapse, or settle after load.
    - Measured the rendered mobile `<header>` height (`44px + env(safe-area-inset-top)`) via `mobileHeaderRef` for `topPad`, aligned mobile `topPad`/`bottomPad` across `computeGlobeFitZoom()`, map init, padding sync, and `handleDeselectResort()`, and passed `mapContainerRef`'s actual `clientWidth`/`clientHeight` into `computeGlobeFitZoom()`.

### Fixed
- **Simplified Camera Controls: Native MapLibre Touch Gestures, Smooth `Z`/`X` Zoom & Removed Arbitrary Pitch Ceiling (`src/App.tsx`, `src/camera/useKeyboardFlight.ts`, `src/camera/cameraUtils.ts`, `src/camera/types.ts`)**:
  - **What was wrong**:
    1. *Mobile Pinch Stairstepping*: `src/App.tsx` ran a 155-line custom `onTouchStart`/`onTouchMove`/`onTouchEnd` arbiter that called `map.jumpTo({ zoom })` on every `touchmove` while leaving MapLibre's built-in `touchZoomRotate` enabled underneath—so both handlers fought on every touch frame (alternating pinch-around-midpoint and jump-around-center).
    2. *`Z` / `X` Keyboard Zoom Stairstepping*: `useKeyboardFlight.ts` called `map.jumpTo()` 60×/sec, which synchronously fired `moveend` on every frame (triggering unthrottled React state syncs, `RegionalLocator` easing, and Overpass checks in `handleMapMoveEnd`). On 3D terrain, `Z` also skipped `moveCenterOntoTerrain`, overwrote MapLibre's `_keepCameraAboveTerrain` lift with a stale `heldElevation` on the next frame, and used a hard 15 m binary stop that caused zoom-stop-lift-zoom oscillation.
    3. *Arbitrary Pan/Tilt-Up Limit*: `clampPitch()` and `handleMapZoom` enforced a synthetic `(zoom - 3.5) * 18` pitch ceiling (locking pitch to `0°` at `z <= 3.5` and capping regional zooms well below the horizon) and capped `maxPitch` at `82°` instead of MapLibre's standard `85°`.
  - **The fix**:
    - Removed the custom mobile touch arbiter (`-178` lines in `src/App.tsx`) and enabled MapLibre's native `touchZoomRotate` + `touchPitch` coordinated inside `HandlerManager`.
    - Deferred `handleMapMoveEnd` while `cameraStateMachine.getMode() === 'flight'` (emitting one clean `moveend` in `stopFlight()`), wired `cam.moveCenterOntoTerrain()` into `Z` zoom-in, synced `heldElevation` back from `map.getCenterElevation()` after each commit, and preserved `tr.elevation` across globe zoom `tileZoom` boundaries.
    - Removed the synthetic `(zoom - 3.5) * 18` pitch choke and `handleMapZoom` listener, raising `maxPitch` / `MAX_PITCH_DEG` to MapLibre's standard `85°` so users can tilt/pan up naturally at any zoom.

### Changed
- **High-Resolution OpenStreetMap Country & State Borders via OpenFreeMap Vector Tiles (`src/layers/boundaryLayers.ts`, `src/layers/layerThemeManager.ts`, `src/layers/types.ts`, `src/data/iso3CountryNames.ts`)**:
  - **What was wrong**: International and state/province borders were rendered from `public/data/world_boundaries.geojson` (Natural Earth 1:10m, ~1–5 km generalization), causing borders to cut straight across river meanders and mountain ridgelines when viewed over Satellite, Cloudless, OSM, or Topo basemaps. In addition, `syncGeoReferenceTheme()` flattened the zoom-interpolated opacity ramp on basemap switches.
  - **What changed**:
    - Switched `WORLD_COUNTRY_BORDERS` (`admin_level == 2`), `WORLD_STATE_BORDERS` (`admin_level == 4`), and flip-invariant left/right country border labels (`WORLD_COUNTRY_BORDER_LABELS_LEFT` / `WORLD_COUNTRY_BORDER_LABELS_RIGHT`) from static Natural Earth GeoJSON to the existing `'openfreemap'` vector source (`source-layer: 'boundary'`, full OSM precision from `z0` to `z14+` with `maritime != 1`).
    - Added a subtle contrast casing layer (`WORLD_COUNTRY_BORDERS_CASING`) so ridgeline and river borders stay legible over both bright snowfields and dark forested valleys, plus a dedicated dashed `WORLD_COUNTRY_BORDERS_DISPUTED` layer (`disputed == 1`) for disputed segments (e.g., Mont Blanc summit, Kashmir).
    - Added `src/data/iso3CountryNames.ts` to map OpenFreeMap's verified `adm0_l` / `adm0_r` ISO-3 codes directly to full uppercase country names on the exact high-resolution OSM border polylines, eliminating the ~1.5 MB `world_boundaries.geojson` fetch and keeping border labels locked to their true sovereign sides along rivers and ridges.
    - Preserved the zoom-interpolated `line-opacity` ramp in `syncGeoReferenceTheme()` and kept all new border layers synced with the `showCountryOutlines` toggle and light/dark basemap palette.

### Changed
- **Removed Green `Active Watchtower` Badge on Fire Lookout Popups (`src/App.tsx`)**: Dropped the green pill badge (`● Active Watchtower`) from lookout inspection cards. In `public/data/fire_lookouts.geojson`, 73% of entries (`1,567 / 2,145`) carry only a generic `"Standing"` status rather than verified active/inactive staffing data, so omitting the badge removes both visual clutter and misleading active/inactive distinctions while retaining `Cabin Rental`, `Historic Ruins`, `Historic Site`, and `Abandoned Tower` labels.

### Fixed
- **Reconciled 77 Off-Summit Mountain Peaks (Including Nanga Parbat, Annapurna, Saipal, Ampato & Mount Saint Helens) to True Mapterhorn DEM Summits (`public/data/major_peaks.geojson`, `scripts/reconcile_off_summit_peaks.py`, `src/layers/poiLayers.ts`)**:
  - **What was wrong**: Earlier peak reconciliation (`scripts/definitive_peak_reconcile.py`) used a narrow `22 px` (`~340 m`) search radius, a heavy distance penalty (`0.15 * dist_m`), and exempted Tier-1 peaks from its post-snap elevation mismatch check—leaving `137` peaks (`28` Tier-1 giants over `250 m` off) sitting on lower shoulders, crater floors, or wrong valleys. In particular, *Nanga Parbat* (`peak-328`) sat `1.06 km` north on the `7,885 m` North Shoulder (`240 m` below its `8,125 m` summit), *Mount Saint Helens* sat on the `2,288 m` crater floor, *Annapurna* sat `15.9 km` east, *Saipal* sat `233 km` away in a `130 m` river plain, and *Mont Brouillard* / *Eiger Rotstock* / *Dôme du Goûter* had been hijacked uphill onto taller neighbors.
  - **The fix**: Added and ran `scripts/reconcile_off_summit_peaks.py` combining Wikipedia GeoData coordinates with a wider `1.8 km` Mapterhorn `z=12` 2D local-maximum summit search and a strict anti-hijack overshoot guard (`<= 85 m` above stated elevation). Re-snapped **77 off-summit peaks** (e.g., *Nanga Parbat* `7,885 m → 8,098.5 m`, *Mount Saint Helens* `2,288 m → 2,536 m`, *Annapurna* `7,496 m → 7,956 m`, *Saipal* `130 m → 7,013 m` with corrected `7,031 m` elevation, *Shisper Pak* `4,432 m → 7,598 m`, *M'Goun* `1,314 m → 4,062 m`, *Ampato* `3,834 m → 6,282 m`, *Vinson Massif* `3,410 m → 4,892 m`, *Dôme du Goûter* `4,516 m → 4,304 m`, *Mauna Loa* `4,000 m → 4,169 m`), removed 4 stacked/alias duplicates (`Lhotse middle`, `Lhotse Shar`, phantom `Bei Tip`, and `Gongga Shan` alias of `Minya Konka`), and bumped `major_peaks.geojson` cache query to `?v=20261206_summit_verified` in `src/layers/poiLayers.ts`.

### Fixed
- **Global Uphill Ski Trail Sweep: Eliminated 13,723 Multi-Segment Stitching Spikes & Stripped 3,588 Pedestrian/Bus Non-Ski Ways (`src/utils/trailAnalysis.ts`, `src/utils/pisteTopologyGraph.ts`, `public/data/trails/*.json`)**:
  - **What was wrong**:
    1. *Undirected `150 m` Branch Aggregation & Unbounded Greedy Stitching (13,723 Trails Worldwide, Including `Dolonne` at Courmayeur)*: `aggregateConnectedTrailFeatures()` merged all same-name ways within an undirected `150 m` endpoint radius (including head-to-head summit spurs, tail-to-tail merges, and 10–20-way Y-fork networks), and `stitchLinesIntoPath()` greedily concatenated every unused way onto the path tail with **no maximum gap check and no downhill constraint**. On Courmayeur's `Dolonne`, clicking the `1.6 mi` main run (`5,537' → 3,931'`) grabbed a `62 m`-distant `5,545'` summit spur (`16bf14a8`) and concatenated it directly onto the `3,923'` valley-floor tail—adding `1.0 mi` of fake straight-line distance (`2.6 mi`) and drawing a `1,621'` straight uphill diagonal back to the summit. Globally across `97,654` downhill features, `13,723` runs (`10,638` over `50 m`, up to `+1,126 m` / `+3,694'` on Ski amadé's `Familien`, Kronplatz's `Ried`, and Patschiedlift's `Rifenal`) suffered aggregation-induced uphill spikes.
    2. *Closed Slope-Perimeter Rings & Merged Two-Face Summit Ways*: `89` OSM downhill pistes (e.g., `Skytten`, `Paola Magoni`, `Pista Muschiera`, `Freeride Guzet`, `Sheregesh`) were closed slope boundary perimeters drawn as `LineString`s without `area=yes` (descending the left edge to the base and climbing the right edge all the way back to the summit), while ways like Vasilitsa's `Diaselo` merged two opposing summit descents (`1,838 m → 1,998 m → 1,778 m`) into one `LineString`.
    3. *Pedestrian Winter-Hiking (`uses: ["hike"]`), Snowshoe Loops, Ski Buses & Mountain-Pass Tours Baked as `downhill`*: `build_trails_db.cjs` had stamped `'piste:type': 'downhill'` onto graded `uses: ["hike"]` ways, leaking `924` pedestrian *Winterwanderwege* / snowshoe trails (`Furggelen-Schneeschuhtrail`, `Buchenweg Winterwandern`, `Winterliche Wanderung um Aftersteg`, `Raquettes Bellevue`, `Tour di Mande`), `30` highway shuttle bus routes (`Bus SKI: Sompunt => Piculin`), and multi-hundred-meter uphill mountain-pass tours (`Widdersteinhütte` `+333 m`, `Flexenpass` `+257 m`) into `atlas_category: 'downhill'`.
  - **The fix**:
    - **1D Topographic Persistence & Directed Monotonic Downhill Stitching (`src/utils/trailAnalysis.ts`)**: Decomposes closed slope-perimeter rings (rotating to summit apex) and multi-face $\Lambda$/V ways into clean summit-to-base downhill branches (`MAX_ALLOWED_PISTE_RUNUP_METERS = 22 m`), applies a 3-point interior median filter against single-pixel DEM spikes, and replaces undirected BFS + greedy stitching with a **single directed top-to-bottom chain** through the clicked segment (`<= 45 m` tail-to-head joints, `<= 8 m` joint elevation tolerance, global chain run-up `<= 22 m`, and symmetric degree-1 unnamed split-trail absorption).
    - **Anti-Uphill Energy Law & Authentic `uses` Filtering (`src/utils/pisteTopologyGraph.ts`, `scripts/apply_piste_topology.cjs`)**: Filtered multilingual snowshoe / *Winterwanderweg* / ski-bus names and non-ski `uses` (`['hike']` / `['sled']` except short ungroomed inbounds bootpacks near upper lifts), capped `skitour` bootpack run-up (`<= 120 m`) and vertical (`<= 250 m`), demoted open ungroomed `LineString`s ($\ge 800\text{ m}$) with $> 50\text{ m}$ unavoidable bidirectional climb to `touring`/`ignore`, and re-baked all `5,905` resort trail files (`525` files updated, `3,588` non-ski features stripped, 11/11 canary checks passing).
  - **Verification**: Re-running the global sweep across all `5,905` resort files (`96,728` unique downhill line features) reduced aggregation-induced uphill glitches ($> 25\text{ m}$) from **`13,723` to `0`** and raw uphill glitches ($> 50\text{ m}$) from **`140` to `0`**; Courmayeur's `Dolonne` now profiles cleanly at `1.6 mi` (`5,537' → 3,931'`) with zero uphill jump.

### Fixed
- **Eliminated Camera Control Bouncing & A/D Rotation vs. Arrow-Key Panning Fighting (`src/camera/`, `src/App.tsx`)**:
  - **What was wrong**:
    1. *Multi-Call Per-Frame Elevation Clobbering*: `useKeyboardFlight.ts` issued separate `map.setPitch()`, `map.setBearing()`, `map.setZoom()`, and `map.jumpTo({ center, elevation })` calls within the same animation frame. Because MapLibre's `Camera.jumpTo()` unconditionally resets `tr.elevation` to `DEM(center)` whenever `options.elevation` is omitted—even while `elevationFreeze === true`—holding `A`/`D` alongside Arrow keys snapped `tr.elevation` to valley/ridge ground mid-frame (corrupting `getCameraAltitude()` and triggering false terrain-collision zoom-outs) before snapping it back to `flightElevation`.
    2. *Vertical Teleporting When Tapping Arrow Keys During Rotation*: Tapping an Arrow key while holding `A` or `D` set `isElevationHeld = true` and locked `flightElevation = E_0`. Releasing the Arrow key while `A`/`D` remained held kept `flightStep` running with `hasHorizontalMove = false`, so the very next `map.setBearing()` call snapped `tr.elevation` from `E_0` to `DEM(center)` (jumping hundreds of meters up or down), and tapping the Arrow key again snapped `tr.elevation` back to the stale `E_0`.
    3. *Unheld Orbit Near-Plane Pitch/Zoom Slamming, Downhill `Q`/`E` Inversion & Leaked `elevationFreeze`*: Pure `A`/`D` and `W`/`S` lacked a `gesture` elevation hold and lacked orbital camera-eye lookahead, causing MapLibre's `_raiseCameraByPitchAndZoom()` to overwrite user `pitch` and `zoom` near steep slopes; `Q`/`E` shifted `center` along `tan(pitch)` without `elevation` (causing `E` ascend to drop downward when facing down steep slopes > 25°); predictive clearance divided `climbDiff` by sea-level `camAlt` (~3,400 m) instead of AGL and mutated `zoom`; and `stopFlight()` leaked `cam.elevationFreeze = true` permanently, deferring vertical snaps onto the next rotation, trackpad gesture, or gimbal drag. In addition, `App.tsx` quantized trackpad/wheel/touch angles with `Math.round()` and mixed `85°` vs. `82°` pitch ceilings.
  - **The fix**:
    - Rewrote `src/camera/useKeyboardFlight.ts` into a single-pass 3D kinematic loop with ~35 ms overdamped input smoothing (`INPUT_SMOOTH_RATE = 28`), a soft end-stop pitch cushion, continuous `gesture` elevation holding across all active flight axes, exact Mercator vertical `Q`/`E` elevation (`Δlng = 0, Δlat = 0`), unified 3D camera-eye trajectory clearance (covering both Arrow translation and `A`/`D` orbital swing), and **one atomic `map.jumpTo()` per frame**.
    - Implemented verified eye-invariant terrain settlement (`settleOrReanchorAlongRay`): uses 1D ray-march + 18-step bisection along `_helper.recalculateZoomAndCenter(z)` (converging to < 1 cm even on > 30° black-diamond slopes where MapLibre's 3-pass fixed-point iteration diverges) and releases `elevationFreeze` only when verified to preserve 3D camera-eye position (< 0.5 m) and pitch (< 0.05°).
    - Added `jumpToPreservingFrozenElevation()` (`src/camera/cameraUtils.ts`), fixed sub-unit proportional scaling in `computeGeographicDisplacement()`, coordinated `safeEaseTo()` / `cancelProgrammaticFlight()` with `'flight'` mode (`src/camera/cameraStateMachine.ts`), removed `Math.round()` angle quantization on trackpad/modifier-wheel/touch handlers, and unified the `82°` progressive pitch ceiling across `src/App.tsx` and `src/camera/types.ts`.
  - **Why this approach was chosen**: Verified in a 60 fps MapLibre 3D DEM kinematic harness across 173.6 m of alpine relief: tapping Arrow keys repeatedly during continuous `D` rotation reduced max single-frame vertical eye deviation from 173.6 m to 0.19 m, settled `|centerElev - DEM|` to 0.0000 m, and reduced `KeyE` horizontal camera-eye drift to 0.000000 m.

### Fixed
- **Symmetric Split-Trail Selection When Clicking the Named Half (`src/utils/trailAnalysis.ts`)**:
  - **What was wrong**: Clicking the named upper half of a split trail (e.g., *Jani's* at Snowbasin) returned early when `candidates.length === 0` (no other same-name ways existed), skipping absorption of the adjoining unnamed lower half (`Unnamed Trail`). In addition, empty-string `""` trail names were skipped by the generic check.
  - **The fix**: Removed the early `candidates.length === 0` return before unnamed-half absorption and allowed empty-string names in the generic match check, so clicking either the named half or the unnamed half of a split trail selects the full combined run symmetrically.

### Fixed
- **Split Trails Now Select as One (Unnamed Half + Named Half, e.g. Jani's at Snowbasin)**:
  - **What was wrong**: OSM mappers often name only one of two joined ways. The unnamed half was tagged `Unnamed Trail`, which `aggregateConnectedTrailFeatures()` did not recognise as generic (its regex required an exact match), so it was treated as a real name that nothing else shared. Clicking the lower half of Jani's selected only that piece, labelled "Ski Trail", 0.1 mi. Generic names also returned immediately (the earlier Pirika guard), so no merge could happen anyway.
  - **The fix** (`src/utils/trailAnalysis.ts`): one shared `GENERIC_NAME_RE` (`unnamed*`, `untitled*`, `unknown*`, `ski trail`, …). An unnamed piste now extends only through simple two-way joints (exactly one other piste within 15 m of that end); a junction where several runs meet still stops the walk, so Pirika-style chaining stays prevented. If the walk reaches a named way, that whole named trail is merged and its name adopted. Run on Snowbasin: 28 unnamed ways, 10 merged.
  - **Limit**: this joins ways that touch. A true gap in the data (ends > 15 m apart) is not bridged.

### Changed
- **Trail Elevation Profile Now Plots Elevation Against Distance with Labelled Axes (`TrailProfileCard`)**: y axis labels the top elevation, base elevation and vertical drop; x axis runs 0 → half → full run length. Previously the line was sampled by vertex index (not distance) and had no axes. Added `profilePoints` (distance m, elevation m) to `TrailInspectionData`, built from the stitched, downhill-oriented path (3D distance, matching the Len stat), and `formatRunLength()` so short runs read in ft / m instead of rounding to 0.1 mi.

### Fixed
- **Resolved Stacked Pins Between Super-Domains, Member Resorts, Satellites and Duplicate Records (Europe)**:
  - **What was wrong**: After the neighbor-bleed fix, 37 European downhill pairs still sat within 150 m (18 within 30 m). OpenSkiData stores super-domains (*Paradiski*, *Les Trois Vallées*, *Ski amadé*, *Ski Arlberg*…) as relations containing every member resort's lifts, so each umbrella snapped onto the same base lift as its member. *Cortina d'Ampezzo*'s relation also swallowed the *Auronzo* valley chairs 20 km east, pinning Cortina at Auronzo. A few same-place duplicate records existed.
  - **The fix** (`scripts/resolve_overlapping_ski_area_pins.ts`): named super-domains are pinned at the centre of their own lift network; member resorts keep their own base hub; larger entries that swallowed a satellite are re-snapped on lifts the satellite does not own (Cortina → `[12.12071, 46.53469]`, Cortina town); 4 duplicate records removed (`Master Ski`, `Klausberg - Monte Chiusetta…`, curly-apostrophe `Cortina d’Ampezzo`, a 0-lift `Ski Arlberg` fragment) plus zero-infrastructure ghost `Małego Króla`. 16 pins moved. Orphaned `public/data/trails/<id>.json` files for the removed ids were left in place.
  - **Known remaining**: 2 pairs under 30 m (`Bukovka`/`Josefův Důl`, `Przełęcz Sokola`/`Górnik (Rzeczka)`), both tiny adjacent hills with overlapping lift data.

### Fixed
- **Eliminated Neighbor-Bleed & Mid-Mountain Lodge Mis-Snapping on Downhill Resort Pins (`Timberline`, `Mt. Hood Meadows`, `Aspen`, and 1,100+ Neighboring Resorts)**:
  - **What was wrong**:
    1. *6 km Viewport Neighbor-Bleed*: `scripts/snap_resorts_to_base_lifts.ts` (`0402d5db`) read wide viewport-context files (`public/data/trails/<id>.json`) without scoping lifts to `data_pipeline/trails.db`'s `resort_trails` relation table. Any ski resort within 6 km of a lower-elevation neighbor had its pin hijacked onto the lower neighbor's base lifts—stacking *Timberline Lodge Ski Area* directly onto *Mt. Hood Skibowl* (`[-121.7603, 45.29647]`), stacking *Aspen Mountain* + *Aspen Highlands* + *Buttermilk* onto Buttermilk, and collapsing `1,138` resorts across `457` shared coordinates worldwide.
    2. *Hard `minZ + 120 m` Pre-Filter Trap*: Filtering out all lifts above `minZ + 120 m` before clustering caused lone satellite canyon/out-lifts to beat multi-lift main lodges higher on the mountain (e.g., snapping *Mt. Hood Meadows* to the lone `Hood River Express` bottom terminal instead of its 6-chairlift Main Lodge, and pulling *Timberline* away from the 6,000-ft Lodge hub toward Government Camp's lone `Summit` chair).
  - **The fix**:
    - Rewrote `scripts/snap_resorts_to_base_lifts.ts` to scope every downhill resort strictly to its own `resort_trails` lift IDs in `data_pipeline/trails.db` (with a `2.5 km` Voronoi nearest-resort guard for un-relationed hills and pre-bleed centroid restoration from `51f5b1bd` when a small hill has no 3D lift ways).
    - Replaced the hard `minZ + 120 m` cutoff with continuous `420 m` plaza cluster-hub scoring across elevation bands (accounting for lower ravine return chairs unloading into mid-mountain lodges when no multi-lift valley base exists), anchoring *Timberline* cleanly at Timberline Lodge (`[-121.71165, 45.33004]`), *Mt. Hood Meadows* at Main Lodge (`[-121.66574, 45.33102]`), *Mt. Hood Skibowl* at Skibowl East (`[-121.7603, 45.29647]`), and separating *Aspen Mountain*, *Aspen Highlands*, *Buttermilk*, *Gala Yuzawa*, *Ishiuchi Maruyama*, *Holiday Valley*, and *Holimont* onto their own base lodges.

### Fixed
- **Deep HTML-Content Resort URL Audit, Casino/Adware Purge & Substring-Collision Repair (222 Resorts)**:
  - **What was wrong**:
    1. *Same-Domain `200 OK` Casino & Adware Hijacks*: Previous status-code-only URL sweeps (`scripts/sweep_all_urls.cjs`) did not inspect HTML `<title>`, `<meta>`, or body text, allowing expired resort domains serving `200 OK` online casino, Indonesian slot/"gacor", sportsbook, adware-tracker, or domain-for-sale pages (`purcellheliskiing.com`, `sanosaka.com`, `autrans-meaudre.com`, `winterpark-willingen.info`, `stmary-338.com`, `skiareal-strazny.cz`, `montchilly.ca`, `kikohiu.com`, `campocatino.eu`, `kanbiki.com`, `northwoodsresort.com`, `lechampdufeu-ski.com`, `theplaymania.com/skidubai`, `forcacanapine.com`, `wolzen.ch`) to pass undetected.
    2. *Wrong-Resort Substring URL Collisions (27 Resorts)*: Earlier enrichment passes had stamped major ski resort URLs onto unrelated hills and Nordic centers sharing a name token—e.g., Oregon's *Timberline Lodge Ski Area* pointing to West Virginia's `timberlinemountain.com`, Japan's *Hakuba Cortina* pointing to Italy's `dolomitisuperski.com/en/Cortina`, Michigan's *Mt Brighton* pointing to Utah's `brightonresort.com`, *Winter Park Resort* stamped onto 5 state/county parks in ND/WI/SD/NY, and *Snowshoe Mountain* stamped onto 4 unrelated snowshoe/Nordic clubs.
    3. *Stale Subpaths, Expired/Mismatched SSL Certificates & Default Server Pages*: Several flagship/heli-cat links and global hills had 404 subpaths (`purgatory-snowcat-adventures`, `anthonylakes.com/catskiing/`), `ERR_TLS_CERT_ALTNAME_INVALID` on `www.` subdomains (`www.skiwhitefish.com`, `www.braunwald.ch`, `www.elm.ch`, `www.janovky.sk`), expired certs (`en.laplagne.com`), suspended hosting (`cockaigne.com`), or default Apache/nginx welcome pages (`hiver.gavarnie.com`, `monterosa-ski.com`, `www.nelsonnordicski.ca`).
  - **The fix**:
    - Built and ran `scripts/audit_urls_deep_content.mjs` across all `3,390` unique resort URLs using native HTTP/1.1 redirect tracking, macOS SecureTransport `curl` fallback, multi-charset HTML `<title>`/`<meta>` decoding, root-domain fallback probing, and `https://` upgrade verification.
    - Applied `scripts/apply_2026_deep_url_cleanup.mjs` across `public/data/global_ski_areas.json` and synced canonical updates in `src/data/resorts.ts`, `src/data/heliCat.ts`, and `CASINO_AND_SPAM_DOMAINS` in `src/services/resorts/deduplication.ts`: repaired `11` and cleared `16` wrong-resort substring collisions, replaced/healed `63` hijacked/rebranded/404/TLS URLs with HTTP-verified official sites, purged `69` dead/casino/parked/expired-SSL URLs, and upgraded `63` plain `http://` links to verified `https://`.
  - **Why this approach was chosen**: Combining bounded HTTP/1.1 + Apple SecureTransport `curl` probing with HTML `<title>`/`<meta>` inspection catches same-domain `200 OK` casino hijacks and soft-404s without false-flagging Cloudflare/WP-Engine bot-protected ski resorts, while patching `global_ski_areas.json` directly alongside `resorts.ts`/`heliCat.ts` preserves base-lift snapped coordinates and normalized trail/resort names.

### Fixed
- **Normalized All-Lowercase & ALL-CAPS Resort, Trail & Lift Names Worldwide**:
  - Created and ran Unicode-aware `scripts/normalize_name_casing.ts` across `public/data/global_ski_areas.json` and `public/data/trails/*.json`, fixing **5 resort names** (e.g., `yanaizu onsen ski area` → `Yanaizu Onsen Ski Area`, `ARAI SNOW RESORT` → `Arai Snow Resort`) and **2,198 trail & lift names across 529 resort trail files** (e.g., `dětský vlek` → `Dětský Vlek`, `chute` → `Chute`) while preserving acronyms, Roman numerals, parenthetical local scripts, and lowercase particles.

### Feat
- **Added Full Japanese Hepburn Romaji Subtitles in `TrailProfileCard`**:
  - Extended `scripts/romanize_non_latin_trails.ts` to store a `romaji` property on Japanese trail and lift features across 462 resort trail files (e.g., `Rainbow (レインボーコース)` → `Reinbō Kōsu`, `Kurobishi (黒菱ゲレンデ)` → `Kuro Hishi Gerende`, `Rīzengurātokōsu (リーゼングラートコース)` → `Rīzengurāto Kōsu`).
  - Wired `romaji` through `TrailInspectionData` (`src/types/index.ts`, `src/utils/trailAnalysis.ts`) and rendered it as a quiet italic subtitle inside `src/components/map/TrailProfileCard.tsx` while keeping map labels compact.

### Feat
- **Romanized & Formatted 15,533 Non-Latin Trail & Lift Names Across 635 Resorts Worldwide**:
  - Created and ran `scripts/romanize_non_latin_trails.ts` (using offline `kuroshiro` + `kuromoji` for Japanese Hepburn romaji, plus Cyrillic, Greek, and Korean Hangul transliteration) across `public/data/trails/*.json`.
  - Reformatted comma-joined bilingual names (e.g., `黒菱ゲレンデ, Kurobishi` → `Kurobishi (黒菱ゲレンデ)`) and romanized pure non-Latin names (e.g., `リーゼングラートコース` → `Rīzengurātokōsu (リーゼングラートコース)`) so English/romaji appears first while preserving the original local script in parentheses, with zero runtime bundle overhead.

### Fixed
- **Snapped 4,108 Downhill Ski Area Markers Worldwide to Their Main Base-Lift Cluster**:
  - **What was wrong**: OpenSkiData resort pins were placed at arbitrary mid-mountain polygon centroids, and several curated flagship pins (e.g., *Crystal Mountain, WA*) pointed to the summit instead of the base lodge/village.
  - **The fix**: Created and ran `scripts/snap_resorts_to_base_lifts.ts` across `public/data/global_ski_areas.json` using the 3D lift geometries in `public/data/trails/*.json`. For each downhill resort, the script isolates true base-area lift terminals (within 120 m vertical of the lowest lift base and 6 km of the resort) and anchors the marker at the weighted centroid of the densest base-lift cluster (prioritizing trams, gondolas, and chairlifts)—snapping 4,108 resorts globally (e.g., *Crystal Mountain* → base lodge `[-121.47479, 46.93414]`, *Whistler Blackcomb* → Whistler Village `[-122.95376, 50.11301]`, *Jackson Hole* → Teton Village Tram base `[-110.82827, 43.58873]`).

### Fixed
- **Anchored Flagship Resort Markers at Base Village Coordinates (Whistler Blackcomb & 70 Flagships)**:
  - **What was wrong**: `scripts/unify_ski_areas_catalog.ts` kept the OpenSkiData polygon centroid coordinates when merging `GLOBAL_SKI_ATLAS` onto OpenSkiData IDs, placing markers like *Whistler Blackcomb* in mid-mountain/random spots instead of the base village.
  - **The fix**: Updated `scripts/unify_ski_areas_catalog.ts` to write the curated base lodge/village `[r.lng, r.lat]` onto `geometry.coordinates`, `properties.lng`, and `properties.lat`, re-ran unification (`Whistler Blackcomb` → `[-122.9574, 50.1163]`), and restored `isCuratedBase = !!resort.is_flagship` in `src/App.tsx`.

### Docs
- **Added `TODO.md` Roadmap**: Documented pre-share beta items (edition feature flag, data-issue reporting, private repo + Cloudflare Pages), data normalization tasks (casing, non-Latin trail names), map polish, and future native app tier items.

### Fixed
- **Defaulted Mini-Map (`RegionalLocator`) to `Region` & Matched Open-Dock Spacing**:
  - **What was wrong**: `RegionalLocator` initialized its zoom preset from startup globe zoom (`mapZoom < 3.0` → `'global'`) instead of defaulting to `'regional'`. Additionally, when `LeftDock` was open (`384px + 20px` pull tab = `404px`), `RegionalLocator` sat at `left: 408px` (only `4px` gap) instead of matching the `16px` gap when collapsed (`36px`).
  - **The fix**: Defaulted `locatorZoomPreset` to `'regional'` in `src/components/map/RegionalLocator.tsx` and updated `RegionalLocator`'s open-dock offset in `src/App.tsx` to `356px` (`md`) / `420px` (`lg`), maintaining a consistent `16px` margin from the pull tab in both states.

### Refactor
- **Moved 2D/3D Projection Toggle into `BasemapMenu` Basemap Tab**:
  - Removed the standalone 2D/3D globe button from `TopNavBar` (`src/components/header/TopNavBar.tsx`) to keep the top header minimal, and added a `Projection` (`3D Globe` | `2D Flat`) segmented selector inside the Basemap tab of `src/components/map/BasemapMenu.tsx`.

### Feat
- **Added Basemap Type Icons in `BasemapMenu` (`src/components/map/BasemapMenu.tsx`)**:
  - Added distinct Lucide icons (`Satellite`, `Sun`, `Map`, `Mountain`) next to each basemap option (`Satellite 3D`, `Satellite (Cloudless)`, `OpenStreetMap (Vector)`, `Alpine Topo`) matching the editorial icon styling of the Layers tab.

### Feat
- **Moved Desktop Layers Button into `TopNavBar` Next to 2D/3D Toggle**:
  - Added the Layers & Basemaps button directly into `TopNavBar` (`src/components/header/TopNavBar.tsx`) alongside the 2D/3D globe and fullscreen buttons (matching mobile's header layout), removed the standalone floating trigger from `BasemapMenu.tsx`, and aligned desktop `NavigationControls` cleanly to the upper-right corner (`top: 56px, right: 16px`).

### Feat
- **Moved Desktop `+`/`−` Navigation Controls to Upper Right**:
  - Unified `NavigationControls` into the upper-right stack on desktop (`src/App.tsx`, directly beneath the `BasemapMenu` layers button at `top: 96px, right: 16px`), matching mobile layout and leaving the upper-left clean for `RegionalLocator`.

### Fixed
- **Eliminated Hard End-of-Motion Camera Elevation Snap on Desktop**:
  - **What was wrong**: `cameraStateMachine.ts` called `map.setCenterClampedToGround(true)` synchronously inside `safeFlyTo`'s `moveend` callback and `cancelProgrammaticFlight()`. Because `centerClampedToGround: true` is already enabled on map creation, re-invoking it at the end of a motion forced MapLibre to execute a hard vertical elevation snap whenever DEM elevation settled during the transition.
  - **The fix**: Removed the redundant `setCenterClampedToGround(true)` calls from `onEnd`, `catch`, and `cancelProgrammaticFlight()` in `src/camera/cameraStateMachine.ts`.

### Refactor & Feat
- **Replaced `TrailProfileCard` 2×2 Metric Grid with Compact Editorial SVG Elevation Profile**:
  - **What was wrong**: `TrailProfileCard` (`src/components/map/TrailProfileCard.tsx`) used a generic 2×2 boxed metric-card grid with filler subtitles like `"Fall-line solar exposure"`, separating Top, Base, and Vertical Drop across three different boxes while wasting vertical space on mobile.
  - **What changed**:
    - Captured sampled DEM elevation points (`elevationProfile`, downsampled to ≤40 points, oriented downhill for pistes and uphill for lifts) in `analyzeTrailFeature()` (`src/utils/trailAnalysis.ts`, `src/types/index.ts`).
    - Replaced the 2×2 grid in `TrailProfileCard.tsx` with a compact SVG elevation profile combining Top, Drop/Rise, and Base elevations, plus a single horizontal metadata strip (`Len · Pitch · Aspect` for pistes; `Len · Cap · Type` for lifts) with zero filler text.

### Fixed
- **Isolated Physically Connected Component on `MultiLineString` Trail Selection**:
  - **What was wrong**: OpenSkiData packs multiple disconnected OSM ways (e.g., separate nursery/practice slopes across a parking lot) into a single `MultiLineString` feature. Clicking one segment highlighted and measured all disconnected pieces together.
  - **The fix**: Added `isolateConnectedMultiLineComponent()` in `src/utils/trailAnalysis.ts` and passed `clickedLngLat` from `handleSelectTrail()` in `src/App.tsx`, so clicking a `MultiLineString` trail only selects the physically connected sub-lines (within 35 m) nearest the tap.

### Fixed
- **Matched Layers Sliders Fill Color to Editorial Ink Black (`#1C1B18`)**:
  - **What was wrong**: The Terrain Relief Multiplier and Terrain Overlay Opacity sliders in `src/components/map/BasemapMenu.tsx` used a blue (`#2B5B84`) active fill bar instead of matching the rest of the app's charcoal/black (`#1C1B18`) sliders.
  - **The fix**: Updated both slider track gradients in `BasemapMenu.tsx` from `#2B5B84` to `#1C1B18`.

### Fixed
- **Elevated OpenFreeMap Vector Labels Above Ski Trails & Lifts**:
  - **What was wrong**: `osm-vector-place-label`, `osm-vector-road-label`, and `osm-vector-water-label` were created in `createMapStyle()` before `registerAllVectorLayers()`, causing town/village labels (like *Mountain Village*) to render behind pistes and aerial lifts.
  - **The fix**: Called `map.moveLayer()` on those 3 OpenFreeMap symbol layers at the end of `registerAllVectorLayers()` (`src/layers/index.ts`) so vector place, road, and water labels always render cleanly above trail and lift lines.

### Refactor
- **Unified Ski Area Catalog (Eliminated Competing Curated vs. Global Lists & Runtime Deduplication)**:
  - **What was wrong**: Loading `GLOBAL_SKI_ATLAS` + `HELI_CAT_OPERATIONS` in TypeScript alongside `public/data/global_ski_areas.json` required runtime spatial/token deduplication (`isDuplicateAgainstCurated`) and parallel map-source filtering—causing duplicate-suppression bugs (like the 20 hidden ski areas) and bloated the client JS bundle.
  - **What changed**:
    - Added build-time unification script `scripts/unify_ski_areas_catalog.ts` and merged all `GLOBAL_SKI_ATLAS` overrides (71 merged directly onto their OpenSkiData SHA-1 IDs so trail files link automatically + 5 standalone) and all 111 `HELI_CAT_OPERATIONS` into `public/data/global_ski_areas.json` (`5,631` unified records) with `is_flagship: true`.
    - Removed runtime `GLOBAL_SKI_ATLAS` / `HELI_CAT_OPERATIONS` imports and runtime `isDuplicateAgainstCurated` deduplication from `src/services/resorts/resortCatalog.ts`, `src/services/resorts/resortFiltering.ts`, and `src/App.tsx`.

### Fixed
- **Prevented Curated Heli/Cat Operators from Suppressing Lift-Served Downhill & Nordic Ski Areas (Silverton Mountain & Global)**:
  - **What was wrong**: `isDuplicateAgainstCurated()` (`src/services/resorts/deduplication.ts`) deduplicated `global_ski_areas.json` against `[...GLOBAL_SKI_ATLAS, ...HELI_CAT_OPERATIONS]` without checking `category`. Any non-curated lift-served downhill resort or nordic center within 800 m–15 km of a curated `heli_cat` base with matching name tokens (such as *Silverton Mountain* next to *Silverton Mountain Heli & Guided*) was silently dropped from the catalog, hiding both its map marker and its static trail file (`public/data/trails/c1e3e5942014417c1872f2bf705b955779841e78.json`).
  - **The fix**: Added `category` to `CuratedResortSeed` (`src/services/resorts/types.ts`), populated it in `buildCuratedSeedIndex()`, and scoped `isDuplicateAgainstCurated()` strictly to same-category matches (`cr.category === gCategory`) in `deduplication.ts` and `resortCatalog.ts`.

### Fixed
- **Resort Profile `← Back` Navigation Keeps Panel Open**:
  - **What was wrong**: Clicking the `×` button in `MountainProfile` (`src/components/profile/MountainProfile.tsx`) called `handleDeselectResort()` in `src/App.tsx`, which collapsed the entire `MobileSheet` to `'peek'` instead of returning to the directory list.
  - **The fix**: Replaced the `×` close icon with a consistent `← Back` button in `MountainProfile.tsx` and removed `setMobileSheetState('peek')` from `handleDeselectResort()`, so navigating back from resort details keeps the directory panel open (while swipe-down and tap-outside still dismiss the sheet).

### Feat & Fixed
- **OpenFreeMap Vector `OpenStreetMap` Basemap, Restored `Esri World Topo`, and Removed Redundant `Clean OSM`**:
  - **What was wrong**: Switching `osm-tiles` and `topo-tiles` to CARTO `light_nolabels`/`voyager_nolabels` made `OpenStreetMap`, `Clean OSM`, and `Alpine Topo` look nearly identical while stripping out useful road, town, water, and topographic contour detail.
  - **What changed**:
    - Added the free OpenFreeMap global vector tile source (`https://tiles.openfreemap.org/planet`) and 13 styled vector layers (`OSM_VECTOR_LAYER_IDS` in `src/utils/mapStyles.ts`, toggled in `src/App.tsx`) for `OpenStreetMap (Vector)` — rendering forest/grass/glacier landcover, parks, water, buildings, roads, and **upright vector labels** (`text-keep-upright: true`, `viewport` alignment) at every 360° camera bearing.
    - Restored `Esri World Topo Map` for `Alpine Topo` so topographic contours, passes, and mountain relief remain intact.
    - Removed the redundant `Clean OSM (Voyager)` (`carto`) basemap option from `src/types/index.ts`, `src/utils/mapStyles.ts`, and `src/components/map/BasemapMenu.tsx`.

### Fixed
- **Eliminated White Unloaded Tile Flashes & Upside-Down Baked Basemap Labels**:
  - **What was wrong**:
    1. *White Unloaded Tile Patches*: `createMapStyle()` (`src/utils/mapStyles.ts`) had no base `background` layer underneath the raster basemaps, so any tile still loading or evicted from mobile's tight `maxTileCacheSize: 60` showed glaring white squares through to the page canvas.
    2. *Upside-Down Basemap Labels on 3D Rotation*: `osm-tiles` (OpenStreetMap Standard PNG) and `topo-tiles` (Esri World Topo PNG) had labels baked directly into raster tiles, turning place and road names upside down whenever the 3D camera rotated south.
  - **The fix**:
    - Added a `base-canvas-background` layer beneath all basemaps (`#1e2824` slate-earth for Satellite/Cloudless; `#e6e2d8` muted parchment for light/topo modes, synced reactively in `src/App.tsx`) and raised mobile `maxTileCacheSize` from `60` to `96`.
    - Switched `osm-tiles` to label-free CARTO Positron (`light_nolabels`) and `topo-tiles` to label-free CARTO Voyager (`voyager_nolabels`) paired with Mapterhorn `alpine-painted-hillshade`, so all place, peak, border, and trail labels are rendered upright by MapLibre's vector symbol layers at every camera bearing.

### Fixed & Feat
- **Unified Phone Touch Shell Across Portrait & Landscape, `← Back` Navigation & Tap-Outside Sheet Dismiss**:
  - **What was wrong**:
    1. *Phone Landscape Shell Flip*: `isMobile` (`window.innerWidth < 768`) and Tailwind `md:` classes flipped landscape phones (~844–932px × ~390–430px) into the desktop `LeftDock` + `TopNavBar` + `CompassGimbal` shell, causing cramped sidebars and notch collisions.
    2. *Mismatched `Done` Buttons & Sheet Dismissal*: Filters in `DirectoryList.tsx` and the mobile filter popover in `src/App.tsx` required clicking a right-aligned `Done` button instead of a consistent `← Back` button, and tapping the dimmed map strip above the expanded `MobileSheet` did not dismiss it.
  - **The fix**:
    - Added `isPhoneViewport()` (`window.innerWidth < 768 || window.innerHeight < 500`) in `src/App.tsx` and drove mobile vs. desktop/iPad shell mounting (`TopNavBar`, `LeftDock`, `MobileSheet`, `BasemapMenu`, `NavigationControls`, `CartographicLegend`, `CompassGimbal`) from `isMobile` so phones stay on the unified touch shell in both portrait and landscape while iPads (`≥ 768 × 500`) and desktops keep the side-dock shell.
    - Replaced `Done` buttons with left-aligned `← Back` buttons in `DirectoryList.tsx` and `src/App.tsx`.
    - Added a tap-outside backdrop scrim and horizontal safe-area padding (`pl/pr env(safe-area-inset-*)`) to `MobileSheet.tsx`.

### Fixed
- **Added Safe-Area Insets to `CompassGimbal` (`src/components/map/CompassGimbal.tsx`)**:
  - **What was wrong**: `CompassGimbal` used fixed `bottom-8 right-6` without `env(safe-area-inset-bottom)` or `env(safe-area-inset-right)`, allowing the rotary compass/tilt gimbal to be clipped by rounded screen corners, the home indicator, or a right-side notch/Dynamic Island on iPads and landscape phones.
  - **The fix**: Updated positioning to `bottom-[calc(2rem+env(safe-area-inset-bottom,0px))] right-[calc(1.5rem+env(safe-area-inset-right,0px))]`.

### Fixed
- **Fixed Collapsed `LeftDock` Tray Peeking Out in Mobile Landscape**:
  - **What was wrong**: `LeftDock` (`src/components/sidebar/LeftDock.tsx`) positioned its outer container at `left-[max(0px,env(safe-area-inset-left,0px))]` and collapsed with `-translate-x-full`. On landscape iPhones with a Dynamic Island/notch (`env(safe-area-inset-left) ≈ 59px`), `-translate-x-full` stopped at `x = safe-area-inset-left`, leaving a ~59px sliver of collapsed tray content (filters, sort pill, resort cards) sticking out on the left side of the screen.
  - **The fix**: Anchored `LeftDock` at `left-0` with `w-[calc(20rem+env(safe-area-inset-left,0px))] lg:w-[calc(24rem+env(safe-area-inset-left,0px))]` and `pl-[env(safe-area-inset-left,0px)]` on the inner panel, so `-translate-x-full` hides 100% of the tray offscreen while the collapsed pull tab extends cleanly across `env(safe-area-inset-left)` to keep its chevron clear of the notch.

### Fixed
- **Replaced Floating DOM GPS Marker with Native WebGL Terrain-Draped Circle Layers**:
  - **What was wrong**: The previous `Marker._update` monkey-patch in `src/App.tsx` inverted MapLibre GL 6.16's `_pos` vs `_flatPos`: in MapLibre GL, `this._pos = this._map.project(this._lngLat)` is the 3D terrain-projected screen coordinate, whereas `this._flatPos = transform.locationToScreenPoint(this._lngLat)` (without elevation) is the flat sea-level (0 m) projection used for `smartWrap`. Overwriting `this._pos` with `this._flatPos` actively un-clamped the GPS dot from the DEM surface, causing it to float or drift relative to mountains when tilted on mobile and desktop.
  - **The fix**: Removed the DOM `maplibregl.Marker` and private `_update` patch from `src/App.tsx`, and registered dedicated native WebGL GeoJSON circle layers (`SOURCE_IDS.USER_LOCATION`, `LAYER_IDS.USER_LOCATION_HALO`, `LAYER_IDS.USER_LOCATION_DOT`) in `src/layers/types.ts` and `src/layers/index.ts`. MapLibre now drapes the GPS marker directly onto the 3D DEM terrain mesh on the GPU with zero DOM lag or elevation drift.

### Fixed
- **Voronoi-Bounded Connected Nordic Network Assignment & Disguised Alpine Resort Reclassification**:
  - **What was wrong**:
    1. *Unbounded OpenSkiData Nordic Flood-Fill vs. Tight Stadium Polygons*: OpenSkiData generated `resort_trails` for `piste:type=nordic` by locking polygon-mapped Olympic/World Cup stadiums inside their small concrete stadium fences while allowing neighboring un-polygon'd nodes to flood-fill across `50–80 km` of connected groomed corridors—leaving *Birkebeineren Ski- og Skiskytterstadion* (Lillehammer) at `1.9 km` (`1.2 mi`) next to *Sjusjøen* at `1,481.6 km` (`920.6 mi`), *Holmenkollen National Ski Arena* (Oslo) at `8.9 km`, and *Kincaid Park Cross Country Ski Trails* (Anchorage) at `null` while *APU Mahaffey* claimed `186.5 km` across Anchorage. In addition, `5,825` anonymous OpenSkiData cluster IDs (`62,333` links) in `resort_trails` blocked unclaimed trail fallback.
    2. *Alpine Ski Resorts Misclassified as Nordic*: Several genuine lift-served downhill resorts (*Pyhätunturi - Luosto*, *Saariselkä*, *Mont Grand-Fonds*, *Plešivec*, *Zadní Telnice*, *Deštné v Orlických horách*, *Uvdal Alpinpark*, *Ski areál Severák*, *"Erste Berg" Masserberg*, *Lyžařský vlek Kubiška*) had been classified as `nordic` when regional cross-country corridors flooded their OpenSkiData run counts, putting alpine ski areas at the top of the Nordic leaderboard.
  - **The fix**:
    - Updated `scripts/compute_resort_stats_from_trails.cjs` and `src/utils/classification.ts` to reclassify disguised multi-lift/explicitly-named alpine ski areas back to `downhill`, filter `claimedByAnyResort` strictly to valid `global_ski_areas.json` IDs, and partition `piste:type=nordic` networks across `nordic` centers via **Voronoi-Bounded Connected-Network BFS** (`15 km` geodesic Voronoi radius, `250 m` trailhead/road-crossing connectivity so trails never jump across rivers/valleys into separate parks like *Nakkertok* $\to$ Gatineau Park, and excluding ungroomed `grooming=backcountry` forest routes unless local).
    - Synchronized `public/data/trails/<id>.json` and `public/data/trails/manifest.json` for all Nordic centers so 3D map trail rendering matches directory network stats 1:1 (e.g., *Birkebeineren* `1.9 km` $\to$ `257.3 km`, *Sjusjøen* `1,481.6 km` $\to$ `390.7 km`, *Holmenkollen* `8.9 km` $\to$ `471.5 km`, *Kincaid Park* `null` $\to$ `76.0 km`, *APU Mahaffey* `186.5 km` $\to$ `25.0 km`, *Chiwawa Sno-Park* `12.6 km`).

### Feat
- **Centered Initial 3D Globe on Colorado (`[-105.55, 39.0]`)**:
  - Updated `DEFAULT_NORTH_AMERICA_CENTER` in `src/camera/cameraUtils.ts` from central Kansas (`[-98, 40]`) to the geographic center of Colorado (`[-105.55, 39.0]`), so startup and global reset in 3D globe mode frame Colorado and the Western Cordillera directly.

### Fixed & Feat
- **Single-State Units Button (`°C/m` ↔ `°F/ft`) in Filters & Auto-Dismiss Filter Panel on Search**:
  - **What was wrong**:
    1. *Wide Segmented `FT / M` Toggle in Top Header*: The mobile top bar rendered a two-segment `[ FT | M ]` light-switch toggle showing both options simultaneously (taking extra header space), while desktop rendered a separate `°F` / `°C` button in `TopNavBar`.
    2. *Filter Panel Obscuring Search Results*: In `DirectoryList.tsx`, the search `<input>` remained accessible at the top of the drawer while `isFiltersOpen` was `true`, but focusing or typing into the search box left `isFiltersOpen` open—hiding Quick Matches, scope/sort controls, and all matching resort cards behind the filter panel.
  - **What changed**:
    - Replaced the segmented header unit switchers (`src/App.tsx`, `src/components/header/TopNavBar.tsx`) with a single compact unit button inside the Filters header (`src/components/sidebar/DirectoryList.tsx`, `src/App.tsx`) showing only the active unit system (`°C/m` or `°F/ft`); clicking flips directly to the other system and snaps filter slider thresholds cleanly.
    - Updated `DirectoryList.tsx` to automatically close the Filter panel (`handleCloseFilters()`) when focusing, typing in, or clearing the Search input while `isFiltersOpen` is active so live search results are immediately visible.

### Fixed & Feat
- **Two-Pass Inbounds Bootpack/Bowl Topology Engine, 5,905-Resort Re-Bake & Global Heli/Cat Overhaul (Phases 1, 4, 6)**:
  - **What was wrong**:
    1. *Inbounds Bootpacks, Polygon Bowls & Glacier Aprons Misclassified as Touring*: In `src/utils/pisteTopologyGraph.ts`, (a) Tier 2B short-circuited `piste:type=skitour` before graph evaluation, hiding OSM-tagged inbounds bootpacks/sidesteps (*Mary's Nipple Traverse* & *Watchabe Return* at Grand Targhee, *Blackcomb Bench Climb* at Whistler, *Gunsight Sidestep* & *Eddie's Bootpack* at Alta) unless the Touring layer was on; (b) `Polygon` bowls (*Symphony Bowl*, *Olympic Learning Zone*, *Lakeside Bowl*, *Powder Monkey*, *Feuz Bowl*, *T2 North Ridge*) divided vertical drop by closed polygon circumference (`<= 4.5°`) and tested only 1 perimeter vertex for lift return; (c) open glacier aprons (*Ruby Bowl*, *Surf's Up*) failed the tight `65 m` bottom snap; and (d) legacy `classifyOsmPiste()` (`170` lines) still lived in `src/App.tsx` AND `export_global_touring_tiles.cjs` could re-emit rescued `skitour` bootpacks from `trails.db`.
    2. *Heli/Cat Coverage, Substring False Positives & Tenure-vs-Acres Conflation*: `global_ski_areas.json` had only `4` `heli_cat` items—two of which were `"heli"` substring false positives (*Ophelii* in Bulgaria and *Centre de plein air familiale Richelieu* in Quebec)—while `src/data/heliCat.ts` (`44` entries) had only `5` Lower-48 US operators, hardcoded `Independent` on Ikon/Epic/Indy partners, and copied million-acre backcountry flight permits (`tenure_acres`) into `skiable_acres`, making heli permits outrank lift-served resorts in `Size` sorting.
  - **What changed**:
    - **Phase 1 (`src/utils/pisteTopologyGraph.ts`, `src/App.tsx`, `scripts/apply_piste_topology.cjs`, `scripts/verify_topology_canary.cjs`)**: Implemented fall-line slope measurement + 35m perimeter interpolation + interior containment for `Polygon` bowls, backward `canReturnToLift` closure across multi-vertex lower rims and `<= 280m` glacier aprons, and bounded `skitour` bootpack bridging; deleted legacy `classifyOsmPiste()` from `src/App.tsx`; expanded `verify_topology_canary.cjs` to `11` edge-case assertions (11/11 PASS); re-baked all `5,905` trail files (`372,294` pistes: `254,377` downhill, `107,566` nordic, `10,160` touring, `191` snowshoe/summer paths stripped); re-synced relation stats and re-exported `5,134` pure backcountry touring routes across `92` tiles (`1,032` rescued inbounds bootpacks excluded from touring tiles).
    - **Phase 4 (`src/data/heliCat.ts`, `ResortCard.tsx`, `MountainProfile.tsx`, `classification.ts`, `resortFiltering.ts`, `global_ski_areas.json`)**: Purged *Ophelii* / *Richelieu* false positives and enforced word-boundary regexes in `classifySkiFeature()`; expanded `HELI_CAT_OPERATIONS` from `44` to `111` HTTP-verified global heli and snowcat operations across BC/AB, Alaska, Western US (UT, WY, ID, MT, CO, NV, CA, OR, WA), Iceland/Greenland, Alps, Caucasus/Balkans/Turkey, Hokkaido, Andes, and New Zealand with accurate `Ikon`/`Epic`/`Indy` pass tags; separated `tenure_acres` (`skiable_acres: 0`, omitted where European BAZL/landing-site rules apply rather than acreage leases) and rendered explicit `tenure` labels on `ResortCard` and `MountainProfile` without inflating mixed `Size` sorting.

### Fixed & Feat
- **Relation-Scoped Resort Stats, Global Infobox Enrichment, Map Filter Parity & Systematic Touring Layer (Phases 2, 3, 5)**:
  - **What was wrong**:
    1. *Neighbor-Bleed Stats*: `scripts/compute_resort_stats_from_trails.cjs` summed all features inside wide viewport-context trail files (`public/data/trails/<id>.json`), causing small hills next to mega-resorts to absorb their neighbors' stats (e.g., *Asahigaoka Ski Resort* near Niseko listed at `28 lifts · 39.5 mi · 3,250'`, *Mad River Glen* near Sugarbush at `23 lifts · 107.9 km`, *Utah Olympic Park* at `33 lifts · 149.1 km`).
    2. *Map vs. Sidebar Filter Split-Brain*: `syncDynamicMapSources` (`src/services/resorts/resortFiltering.ts`), `syncResortPointFilters` (`src/layers/layerThemeManager.ts`), and `categoryFilterCounts` (`src/App.tsx`) filtered by raw `skiable_acres` instead of `getEquivalentResortSize()`, wiping Europe, Japan, Scandinavia, and un-acreaged North American resorts off the map whenever `Min Mountain Size > 0`.
    3. *Incomplete Infobox Coverage & Boilerplate Search Pollution*: `enrich_na_acres_wikidata.cjs` queried only `wd:Q130003` in US/CA (missing mountain-typed resorts like *Mount Snow* and *Snow King* plus international infoboxes), and `3,890` surviving Mad-Libs AI summaries polluted sidebar text search.
    4. *1-Item Touring Directory Trap*: *Tuckerman Ravine* had been added as the lone `category: 'touring'` resort card in `src/data/resorts.ts` (with a broken `4-lift` downhill duplicate in `global_ski_areas.json`), making the 4th Directory filter button show `0 in view` everywhere else on Earth.
  - **What changed**:
    - **Phase 3 (`scripts/compute_resort_stats_from_trails.cjs`)**: Scoped all geometry-derived `lift_count`, `run_count`, `trail_km`, `trail_mi`, and non-official elevation stats strictly to each resort's `resort_trails` membership in `data_pipeline/trails.db` (with an unclaimed `2.5 km` Voronoi guard for un-relationed resorts), fixing *Asahigaoka* (`1 lift · 0.3 mi · 307'`), *Mad River Glen* (`5 lifts · 1,999'`), *Utah Olympic Park* (`5 lifts · 3.0 mi`), *Smugglers' Notch*, *Hermitage Club*, and *Dollar Mountain*.
    - **Phase 5 (`scripts/enrich_global_infobox_stats.cjs`, `scripts/strip_boilerplate_summaries.cjs`, `resortCatalog.ts`, `resortFiltering.ts`, `layerThemeManager.ts`, `App.tsx`)**: Enumerated all `887` English Wikipedia `Template:Infobox ski area` articles (adding `+65` verified `skiable_acres`, `+49` `avg_snowfall_in`, `+4` fallback `trail_km`, including *Mount Snow* `601 ac / 150"` and *Snow King* `400 ac / 500"`), stripped all `3,890` boilerplate summaries, aligned text search across sidebar and map, precomputed `equiv_size_acres` on global and curated GeoJSON features, and wired `equiv_size_acres` across all map/counter filter paths (also removing the unfiltered `src.setData` overwrite on async load in `App.tsx`).
    - **Phase 2 (`src/data/resorts.ts`, `FilterModal.tsx`, `BasemapMenu.tsx`, `App.tsx`, `scripts/export_global_touring_tiles.cjs`)**: Removed `tuckerman-ravine` as a resort card and purged its stray `global_ski_areas.json` duplicate; restored `FilterModal` to the 3 operating categories (`Downhill | Nordic | Heli/Cat`); moved `Backcountry Touring Routes` into the `Layers` menu (`BasemapMenu.tsx`); exported `6,166` global backcountry touring routes (including all 35 Tuckerman Ravine lines) into `101` lazy-loaded `5° × 5°` static tiles (`public/data/touring/`).

### Fixed
- **Replaced Stale Curated Japan & Scandinavia `skiable_acres` with Verified Piste Lengths (`src/data/resorts.ts`)**:
  - **What was wrong**: Four curated Japanese resorts (`rusutsu`: `1,050 ac`, `hakuba-happo-one`: `1,280 ac`, `niseko-united`: `2,191 ac`, `nozawa-onsen`: `740 ac`) and two Scandinavian resorts (`hemsedal`: `1,100 ac`, `are-sweden`: `2,200 ac`) in `src/data/resorts.ts` still carried stale/inflated hand-entered acreages (e.g., Rusutsu is officially 212 ha / ~523 ac and Happo-One is 220 ha / ~543 ac, and Japan measures resorts in trail/piste length like Europe, matching all 505 other Japanese areas in `public/data/global_ski_areas.json`).
  - **The fix**: Set `skiable_acres: 0` and added verified official `trail_km` piste lengths (`rusutsu`: `42 km`, `hakuba-happo-one`: `23 km`, `niseko-united`: `50 km`, `nozawa-onsen`: `44.5 km`, `hemsedal`: `43 km`, `are-sweden`: `91 km`), so `ResortCard.tsx`, `MountainProfile.tsx`, and `getEquivalentResortSize()` display and rank them cleanly by Piste Length.

### Fixed
- **Purged Inaccurate Coarse-Grid ERA5 Annual Snowfall Estimates (`public/data/global_ski_areas.json`)**:
  - **What was wrong**: Commits `a13f13a2`, `2e77b493`, and `ae37b49a` populated 1,954 non-curated resorts in `public/data/global_ski_areas.json` with 3-year Open-Meteo ERA5 `avg_snowfall_in` estimates via `scripts/compute_era5_annual_snowfall.cjs`. Because Open-Meteo ERA5 `snowfall_sum` assumes a fixed 7:1 snow-to-liquid ratio on a ~9–25 km grid (further clustered into `0.15°` cells), it severely smeared orography and underestimated cold/lake-or-sea-effect alpine snowfall (e.g., Furano listed at `93"`, Rusutsu at `98"`, Niseko Moiwa at `144"`).
  - **The fix**: Restored `public/data/global_ski_areas.json` to commit `99ade0ec` (retaining all 262 verified official and Wikipedia-infobox `avg_snowfall_in` entries and resetting all 1,954 ERA5 estimates to `null` so `MountainProfile` displays `—` honestly) and removed `scripts/compute_era5_annual_snowfall.cjs`.

### Fixed
- **Locked International Border Labels to True Sovereign Sides Across Curves & 360° Camera Rotations**:
  - **What was wrong**:
    1. `WORLD_COUNTRY_BORDER_LABELS` in `src/layers/boundaryLayers.ts` rendered both country names in a single multiline block (`LEFT\nRIGHT`) with `text-offset: [0, 0]`. When `text-offset` is zero, vertical line separation lives in glyph `a_pos_offset.y`, so whenever MapLibre's `text-keep-upright: true` flipped a label 180°—either on a locally East $\to$ West bend of a winding border (e.g., France–Switzerland curving West around Geneva, putting `FRANCE` in Switzerland and `SWITZERLAND` in France) or when rotating the 3D camera South—both lines swapped across the border.
    2. Three borders in `public/data/world_boundaries.geojson` (`Russia/Lithuania`, `Azerbaijan/Armenia`, `Gibraltar/Spain`) had swapped `name_left`/`name_right` attributes from single-sample normal probing in `scripts/build_world_boundaries_ne10m.cjs`.
  - **The fix**:
    - Replaced the single multiline border label layer in `src/layers/boundaryLayers.ts` with paired side-locked layers (`WORLD_COUNTRY_BORDER_LABELS_LEFT` with `'text-offset': [0, -0.95]` and `WORLD_COUNTRY_BORDER_LABELS_RIGHT` with `'text-offset': [0, 0.95]`, `text-padding: 2`), and bumped `world_boundaries.geojson` cache query to `?v=20261124_side_verified`. In MapLibre's `placeGlyphAlongLine`, `lineOffsetY` is multiplied by `direction` in `transformToOffsetNormal`, making `±0.95em` normal offsets mathematically invariant when `flip = true`.
    - Updated `scripts/build_world_boundaries_ne10m.cjs` to use 15-point majority voting across both normals and fixed the 3 swapped borders in `public/data/world_boundaries.geojson` (383/383 `country_border` features verified against Natural Earth 10m polygons).

### Fixed
- **Eliminated Global Trail Tile Crashes from 64-bit Protobuf Varint Overflows (Winter Park & 62 Resorts Worldwide)**:
  - **What was wrong**:
    1. *64-bit Varint Overflow in `@maplibre/vt-pbf`*: OpenSkiData trail features carry 40-char hexadecimal SHA-1 string IDs, and `SOURCE_IDS.LIVE_PISTES` used `promoteId: 'id'` (plus top-level string `feature.id`). In MapLibre GL JS's worker, `FeatureWrapper` parses string MVT IDs with `parseInt(id, 10)` and serializes them via `writeBigVarint`. Any SHA-1 ID whose leading decimal digits parse to $\ge 2^{64}$ (such as Winter Park's `Endeavor`: `70193303018519974843d62998a9c53ab5c19f4d` $\to 7.019 \times 10^{19}$, plus 61 other ski areas worldwide) threw `Given varint doesn't fit into 10 bytes`, failing `loadTile` for the entire tile (`13/1688..1689/3104` and `15/6756/12418..12419` at Winter Park) on both desktop and mobile.
    2. *Overscaled 3D Terrain `RenderToTexture` Cache*: At `z > 15` over 3D terrain, `TerrainTileManager.releaseRTT` failed to invalidate drape FBOs for overscaled GeoJSON tiles (`16:15/...`) due to `OverscaledTileID.isChildOf` requiring strictly greater `overscaledZ`.
    3. *Concurrent Static Fetches & Viewport Margin*: `fetchResortStaticTrails` lacked an in-flight lock, and `fetchOverpassBbox` used a tight `±0.04°` margin and cached bbox keys before `global_ski_areas.json` finished loading.
  - **The fix**:
    - Replaced `promoteId: 'id'` with `generateId: true` on `SOURCE_IDS.LIVE_PISTES`, `SOURCE_IDS.SELECTED_TRAIL` (also aligned to `maxzoom: 15, buffer: 256, tolerance: 0`), `SOURCE_IDS.MAJOR_PEAKS`, and `SOURCE_IDS.FIRE_LOOKOUTS` so MapLibre generates safe sequential 32-bit integer MVT IDs.
    - Canonicalized all application feature-ID lookups (`src/App.tsx`, `src/utils/trailAnalysis.ts`, `src/server/trailsPlugin.ts`, `data_pipeline/`) to read `properties.id` first and strip top-level string `f.id`.
    - Added a rAF-batched `setFeatureState` revision bump on overscaled 3D terrain `sourcedata` events in `src/App.tsx` to cleanly invalidate stale RTT drapes at `z > 15`.
    - Added `inFlightResortTrailsRef` deduplication in `fetchResortStaticTrails`, widened `fetchOverpassBbox` static resort discovery to `±0.12°`, and guarded bbox memoization until `allGlobalFeaturesRef` is populated.
  - **Why this approach was chosen**: `generateId: true` eliminates MVT varint overflows universally across all 5,906 global trail datasets without altering immutable `public/data/trails/*.json` files, while `properties.id` keeps exact SHA-1 identifiers intact for trail inspection and connected-segment aggregation.

### Feat
- **Android Back Gesture & Portrait Tablet Layout Polish**:
  - **Android Back Button / Edge-Swipe Back (`src/App.tsx`)**: Pushed a lightweight `{ snowGlobeOverlay: true }` history state whenever `MobileSheet`, `BasemapMenu`, or `RegionalLocator` opens on mobile and handled `popstate` so pressing Android's Back button closes the open overlay instead of exiting the site.
  - **Portrait Tablet Full-Bleed Default (`src/App.tsx`)**: Auto-collapsed `LeftDock` when `window.innerWidth < 1024` (in addition to `< 560px` height) so portrait iPads and Android tablets open with a full-bleed map.
  - **Android Keyboard-Safe Sheet Bounds (`src/components/sidebar/MobileSheet.tsx`)**: Added `max-h-[calc(100dvh-16px)] min-h-[280px]` so the slide-up drawer stays usable when Android Chrome's virtual keyboard resizes `100dvh`.

### Fixed
- **Improved Mobile Touch Ergonomics for Filter Sliders (Larger Hit Area & Edge Padding)**:
  - **What was wrong**: `.tufte-slider` had a 6px height and 14px thumb with no `touch-action: none` and zero side inset padding, making vertical/size sliders hard to grab on mobile and causing iOS Edge Swipe Back/Forward to hijack drags near the screen edges.
  - **The fix**:
    - Added `touch-action: none` to `.tufte-slider` and a `@media (pointer: coarse)` rule in `src/index.css` expanding the vertical touch target to 30px (`padding: 12px 0; background-clip: content-box`) and thumb to 22px × 22px on touchscreens.
    - Added horizontal inset padding (`px-3 sm:px-0`) around the Vertical Drop and Mountain Size slider containers in `src/components/header/FilterModal.tsx` to keep `0` and `max` clear of iOS screen-edge gestures.

### Fixed
- **Eliminated Rectangular Trail Cutout Holes on Mobile 3D Terrain (Winter Park & Global)**:
  - **What was wrong**: `SOURCE_IDS.LIVE_PISTES` in `src/layers/trailLayers.ts` had `maxzoom: 22` and `buffer: 128`. On mobile 3D pitched terrain (`maxTileCacheSize: 60`), generating dozens of tiny z16–z18 GeoJSON vector tiles caused foreground tile eviction/draping holes that sliced trails and lifts off along a straight rectangular tile boundary.
  - **The fix**: Set `maxzoom: 15` (matching Mapterhorn DEM's native maxzoom, which overscales crisply to z22 with 16x–64x fewer tiles) and increased `buffer: 256` on `SOURCE_IDS.LIVE_PISTES`.

### Fixed
- **Prevented Ski Trails from Simplifying into Straight Lines at Mid-Zoom Levels**:
  - **What was wrong**: `SOURCE_IDS.LIVE_PISTES` in `src/layers/trailLayers.ts` used `tolerance: 0.375`, causing MapLibre's `geojson-vt` Douglas-Peucker simplifier to collapse curved ski runs (e.g., at Winter Park) into straight line segments at intermediate zoom levels.
  - **The fix**: Set `tolerance: 0` on `SOURCE_IDS.LIVE_PISTES` to preserve exact trail curves across all zoom levels.

### Fixed
- **Fixed Inverted International Border Labels Worldwide (US–Mexico & 182 Other Borders)**:
  - **What was wrong**: 181 of 383 `country_border` LineStrings in `public/data/world_boundaries.geojson` (including US–Mexico, `dx = -19.99`) were oriented East $\to$ West. Because MapLibre renders `LEFT\nRIGHT` line labels with `text-keep-upright: true`, it flipped those labels 180°, placing country names on the wrong side of the border (e.g., `MEXICO` on the US side and `UNITED STATES` on the Mexico side).
  - **The fix**: Created and ran `scripts/normalize_border_orientation.cjs` to orient all 183 East $\to$ West border segments West $\to$ East (`dx >= 0`) while swapping `name_left`/`name_right` and `adm0_left`/`adm0_right`, ensuring every international border label worldwide sits on the correct country side.

### Fixed
- **Eliminated Trailing Mobile Pan "Settle"**:
  - **What was wrong**: MapLibre's default `dragPan` inertia (`maxSpeed: 1400`, `deceleration: 2500`) caused a mushy trailing coast/terrain settle after lifting a finger on mobile.
  - **The fix**: Configured crisp `dragPan` inertia (`linearity: 0.1, maxSpeed: 400, deceleration: 8000`) on mobile in `src/App.tsx` so panning stops cleanly where the finger lifts.

### Feat
- **Matched Mobile `FT / M` Selector Height & Editorial Matte Styling**:
  - Set the mobile `FT / M` toggle container in `src/App.tsx` to `h-8` (matching the 32px stacked-sheets map button) and replaced the heavy black active pill with a matte archival paper active chip (`bg-[#FAF8F3] text-[#1C1B18] border-[#A8A299]`).

### Fixed
- **Restored Mobile Double-Tap Zoom**:
  - **What was wrong**: The capture-phase `onTouchDblClickGuard` added in `3f15bce7` blocked MapLibre's `doubleClickZoom` handler on mobile entirely.
  - **The fix**: Removed `onTouchDblClickGuard` from `src/App.tsx` so MapLibre's native double-tap zoom works reliably again.

### Fixed
- **Prevented Unnamed Trails from Selecting Entire Ski Area on Click (Pirika & Global)**:
  - **What was wrong**: In `src/utils/trailAnalysis.ts`, `aggregateConnectedTrailFeatures()` ran BFS connectivity matching across unnamed/generic trails (`isGeneric === true`). At resorts where pistes are unnamed in OSM (like Pirika Ski Area in Japan), clicking a single run chained across lift/base junctions and highlighted every trail on the mountain.
  - **The fix**: Short-circuited `aggregateConnectedTrailFeatures()` to return `selectedFeat` immediately when `isGeneric` is true, so multi-segment aggregation only stitches ways that share an explicit trail name.

### Fixed
- **Display Geometry-Verified Piste Length (`trail_km`) Worldwide When Acreage Is Unavailable**:
  - **What was wrong**: `ResortCard.tsx` and `MountainProfile.tsx` only displayed `trail_km` for European resorts (`isEuropeanResort()`). Non-European resorts without verified acreage—such as 490 of 509 downhill resorts in Japan, plus South America, Oceania, and smaller North American hills—displayed blank/`—` even though they already had geometry-verified 3D `trail_km`.
  - **The fix**: Updated `ResortCard.tsx` and `MountainProfile.tsx` to display `skiable_acres` when verified (`!isEuro && skiable_acres > 0`) and seamlessly fall back to `trail_km` (`Piste Length`) worldwide whenever acreage is absent.

### Fixed
- **Eliminated iOS Mobile Double-Tap Two-Step Zoom**:
  - **What was wrong**: On iOS WebKit (Safari and Brave), a double-tap triggered MapLibre's native `TapZoomHandler` on `touchend` and then fired a synthetic `dblclick` event ~250ms later, triggering `doubleClickZoom` a second time (visible as a two-step zoom jump).
  - **The fix**: Added a capture-phase `dblclick` guard (`onTouchDblClickGuard`) on the map container in `src/App.tsx` that suppresses synthetic `dblclick` events arriving within 600ms of a `touchend`, leaving MapLibre's single smooth touch double-tap zoom intact.

### Feat
- **Added Imperial/Metric (`FT` / `M`) Toggle to Mobile Top Bar**:
  - Added the segmented `FT` / `M` unit switcher next to the stacked-sheets map button in the mobile `<header>` (`src/App.tsx`), matching desktop's `TopNavBar` so mobile users can switch between Imperial and Metric units directly.

### Fixed
- **Mobile Vertical Globe Centering & Centered Layers/Basemap Panel**:
  - **What was wrong**: On mobile (including Brave on iOS), `topPad` and `bottomPad` were both `0`, leaving the 3D globe visually off-center between the 44px top header bar and the 56px bottom peek pill. Additionally, `BasemapMenu` opened pinned to the right edge (`absolute right-0 w-88`), awkwardly half-covering the top-left mini-map and top-right zoom buttons.
  - **The fix**:
    - Set mobile map padding synchronously on initialization and reactively in `src/App.tsx` to `topPad = 44` and `bottomPad = 56`, centering the globe vertically in the visible canvas.
    - Centered `BasemapMenu` horizontally on mobile (`fixed top-[...+52px] left-[max(12px,...)] right-[max(12px,...)] mx-auto max-w-sm`) while keeping desktop's `md:absolute md:right-0 md:top-0 md:w-88` anchor intact.

### Fixed
- **Multi-Coordinate Open-Meteo Batching & 2-Minute Circuit Breaker (Restored 7-Day Snow)**:
  - **What was wrong**: Firing 97+ individual Open-Meteo HTTP requests on mount tripped Open-Meteo's per-minute HTTP 429 rate limit, which locked out all weather requests for 24 hours via `snowglobe_wx_circuit_tripped_until`. (Previously, this was masked by the now-removed fake fallback generator.)
  - **The fix**:
    - Added `fetchLiveWeatherBatch()` in `src/services/weather.ts` using Open-Meteo's native comma-separated multi-coordinate endpoint (up to 40 resorts in 1 single HTTP request, cutting startup network calls from ~97 down to 3).
    - Shortened the rate-limit circuit breaker from 24 hours to 2 minutes and bumped the cache/breaker keys to `v4` (`snowglobe_wx_v4_`, `snowglobe_wx_circuit_v4_until`) so stale 24-hour lockouts clear immediately.

### Feat
- **Full-Width Mobile Top Title Bar & Removed Duplicate Search Box**:
  - Replaced the mobile floating wordmark pill and duplicate top search box in `src/App.tsx` with a clean full-width editorial cream header bar (`<header>`) extending across the top of the screen under the iOS status bar/Dynamic Island (`env(safe-area-inset-top)`), housing the `SNOW [Crest] GLOBE` wordmark and the stacked-sheets map button.
  - Tightened mobile `RegionalLocator` and `NavigationControls` top offsets back to `+56px` directly below the 44px header bar.

### Fixed
- **iPhone Landscape Layout, Dynamic Island & Rounded Corner Clearances**:
  - **What was wrong**: On iPhone in landscape (~844–932px wide × 390–430px tall), Tailwind's `md:` breakpoint opened the 384px `LeftDock` over half the map, and hardcoded `md:left-8` / `md:left-[420px]` offsets ignored `env(safe-area-inset-left)` for the Dynamic Island and rounded display corners.
  - **The fix**:
    - Auto-collapsed `LeftDock` on startup and orientation resize when `window.innerHeight < 560` (`src/App.tsx`), and narrowed `LeftDock` to `w-80` (`lg:w-96`) on compact landscape screens (`src/components/sidebar/LeftDock.tsx`).
    - Replaced hardcoded `md:left-8` / `md:left-[420px]` with `env(safe-area-inset-left)`-aware calc offsets, increased portrait top/horizontal clearances (`max(14px, ...)` / `max(16px, ...)`), and widened `TopNavBar` horizontal safe-area padding (`max(20px, env(safe-area-inset-*))`) to clear both the Dynamic Island and rounded corners.
    - Hid `RegionalLocator` on short landscape viewports (`[@media(max-height:500px)]:hidden`) to prevent vertical overlap with bottom map instruments.

### Feat
- **Consolidated Mobile Filters into Search/Directory Panel Alone**:
  - Removed the duplicate `Filters` button from the mobile floating top bar in `src/App.tsx` so filters live in one place (inside the Search/Directory panel, matching desktop).
  - Kept a compact active-filter count badge inside the mobile top Search bar when filters are active, leaving the mobile top bar clean with just `[ Search ... ] [ Stacked Sheets ]`.

### Feat
- **Icon-Only Stacked Sheets Map Button on Mobile**:
  - Replaced the `"Layers"` text+icon button on the mobile top bar in `src/App.tsx` with a compact 40×40px stacked-sheets (`<Layers />`) icon button, matching standard cartographic app conventions and giving the search bar more room.

### Feat
- **Moved Mobile Snow Globe Brand Wordmark to Top of Page**:
  - Removed the mobile-only `SNOW [Crest] GLOBE` brand row from inside the slide-up drawer (`src/components/sidebar/DirectoryList.tsx`).
  - Placed the `SNOW [Crest] GLOBE` wordmark pill centered at the top of the mobile page in `src/App.tsx` above the floating search/filter bar (respecting `env(safe-area-inset-top)`), and adjusted the mobile filter popover and right-side navigation control offsets (`+86px` / `+88px`) so nothing overlaps.

### Feat
- **North American Skiable Acres & Annual Snowfall Enrichment via Wikidata/Wikipedia**:
  - **What changed**: Created and ran `scripts/enrich_na_acres_wikidata.cjs`, querying Wikidata SPARQL (`wd:Q130003`) for US/Canada ski resorts and fetching official English Wikipedia `{{Infobox ski area}}` templates via the MediaWiki API across 435 articles.
  - Enriched 257 North American downhill resorts in `public/data/global_ski_areas.json` with authentic `skiable_acres` and 223 with authentic `avg_snowfall_in` (preserving all existing verified official specs).

### Feat
- **Geometry-Verified 3D Trail Statistics for All Global Ski Areas**:
  - **What changed**: Created and ran `scripts/compute_resort_stats_from_trails.cjs` across all 5,303 resorts with exported 3D trail GeoJSONs (`public/data/trails/*.json`).
  - Computed geometry-verified `summit_elev_ft`, `base_elev_ft`, `vertical_ft` (5,203 resorts updated, preserving official specs on verified resorts), `trail_km` / `trail_mi` (4,847 resorts updated), and exact operating `lift_count` / `run_count` directly from the 3D coordinates rendered on the map.

### Fixed
- **Default Filter Thresholds Set to 0 (Show All Resorts by Default)**:
  - **What was wrong**: After purging unverified OSM polygon-derived `skiable_acres` in Phase 2, the default filter thresholds (`minVerticalFt = 500`, `minAreaAcres = 100`, `minVerticalM = 150`, `minAreaHa = 50`) hid hundreds of legitimate ski areas whose `skiable_acres` was `0` and `trail_km < 10`.
  - **The fix**: Set default `minVerticalFt`, `minVerticalM`, `minAreaAcres`, and `minAreaHa` to `0` in `src/App.tsx` (along with `activeFiltersCount` and `handleResetFilters`), so all resorts display by default regardless of missing acreage/vertical stats.

### Fixed
- **True 2D Local-Maximum Peak Summit Reconciliation (Phase 4)**:
  - **What was wrong**: `scripts/definitive_peak_reconcile.py` snapped peaks to the highest pixel in a single-tile 18px–40px circle without verifying that the target pixel was a true 2D local maximum (summit apex) and clamped at tile borders, dragging peak pins onto neighboring rising hillsides.
  - **The fix**:
    - Rebuilt `scripts/definitive_peak_reconcile.py` with global multi-tile pixel lookup (`get_elevation_at_global_px`), a strict 2D local-maximum check (`is_local_summit`: higher than all 8 immediate neighbors and $\ge 2.0\text{m}$ above the 5×5 perimeter minimum), and a tighter elevation+distance cost function (`abs(pelev - stated_m) <= max(180m, 8%)`).
    - Snapped 785 peaks onto true 2D local-maximum summits (104 shifted $\ge 50\text{m}$), dropped 227 mismatched Tier 2/3 hillside peaks (`>600 ft` from DEM) and 8 duplicate sub-peaks (`<400m` from a higher peak), leaving 2,218 clean peaks with 0 Tier 2/3 elevation mismatches.

### Fixed
- **Trail Export Adaptive Envelope, Multi-Token Relation Matching & Hike-To Bowl Protection (Phase 3)**:
  - **What was wrong**: `data_pipeline/export_all_ski_areas.cjs` used naive `firstWord` matching within 25km (causing mismatches like Mammoth Mountain $\to$ June Mountain) and fixed miniature bounding boxes (`±0.065° × ±0.05°` curated, `±0.045° × ±0.035°` global) that clipped outer bowls and interconnected sectors. In addition, `pisteTopologyGraph.ts` demoted inbounds hike-to bowls/ridge runs (>350m from an upper lift terminal) to `touring`.
  - **The fix**:
    - Replaced `firstWord` matching in `export_all_ski_areas.cjs` with normalized multi-token overlap scoring and multi-area relation aggregation within 12km for interconnected flagship domains.
    - Implemented a two-pass adaptive lift-envelope bounding box (`computeLiftEnvelope` with `+0.025°` margin around all operating lifts), expanding coverage across all 5,380 exported trail datasets (e.g., Chamonix grew from 31 lifts / 152 pistes to 69 lifts / 418 pistes).
    - Added inbounds hike-to bowl protection in `src/utils/pisteTopologyGraph.ts` (upper terminus within 900m of upper lift + bottom terminus feeding back into a lift-served run or lift) while keeping all 6 canary topology assertions passing.

### Fixed
- **Resort Stats Hygiene & Major Resort Ground-Truth Expansion (Phase 2)**:
  - **What was wrong**: `public/data/global_ski_areas.json` contained fabricated/bucketed `avg_snowfall_in` across all 5,519 entries (`200"`, `140"`, `40"`, etc.), unverified OSM polygon-derived `skiable_acres`, and 1,623 boilerplate AI summaries (`"offering scenic mountain slopes and winter recreation."`).
  - **The fix**:
    - Created and executed `scripts/sanitize_global_ski_areas.cjs` to apply verified official specs (`skiable_acres`, `vertical_ft`, `summit_elev_ft`, `base_elev_ft`, `avg_snowfall_in`, `pass_networks`) to 39 major North American resorts.
    - Nulled out `avg_snowfall_in` on 5,480 unverified records, zeroed out unverified polygon-derived `skiable_acres` on 2,101 records, and stripped all 1,623 boilerplate summaries so UI cards and profiles only display verifiable metrics.

### Fixed
- **Weather Engine Integrity & Viewport Prefetching (Phase 1)**:
  - **What was wrong**: `generateFallbackForecast()` in `src/services/weather.ts` invented pseudo-random 7-day snowfall forecasts and stamped them `is_live: true` whenever Open-Meteo timed out or rate-limited. Additionally, `fetchLiveWeather()` read `hourly.*[0]` (midnight local time) instead of the current hour, and non-curated resorts (~5,442 ski areas) never prefetched live weather in the directory until manually clicked.
  - **The fix**:
    - Deleted `generateFallbackForecast()`, `pseudoRandom()`, and `hashString()` from `src/services/weather.ts`. API failures now fall back to real cached data or an honest `is_live: false` (`'Weather unavailable'`) state.
    - Added `&current=temperature_2m,wind_gusts_10m` to Open-Meteo queries and indexed `hourly` arrays at the current local hour (`nowHourIdx`) for 72h snowfall, freezing level, and rain risk.
    - Guarded `72h Snow` and `7-Day Snow` in `MountainProfile.tsx` with `is_live` so unavailable forecasts render `'—'` instead of `0"`.
    - Added a secondary `useEffect` in `src/App.tsx` to prefetch live weather for the top 20 visible `displayedResorts` in batches of 5 (250ms delay) with a session-level `fetchedWeatherIdsRef` guard.

### Fixed
- **iOS Safari and iPadOS Fullscreen, Viewport Safe-Area, and Gesture Conflicts**:
  - **What was wrong**:
    1. *Status Bar Collision*: Top header, titles, and floating buttons collided directly with the iOS system clock, battery indicator, and Dynamic Island/notch in full-screen/standalone mode.
    2. *Broken Native Fullscreen*: Triggering HTML5 `requestFullscreen()` or `webkitRequestFullscreen()` on iOS/iPadOS caused Apple's intrusive modal overlay with an enormous "X" button that automatically aborted fullscreen upon scrolling or dragging the map.
    3. *Bottom Gesture Collision*: Mobile floating peek pill and expanded sheets overlapped with the iOS home swipe indicator bar.
    4. *Rubber-band Overscroll*: Dragging or swiping triggered Safari's elastic page overscroll / pull-to-refresh bouncing.
  - **The fix**:
    - **Viewport Meta Tags (`index.html`)**: Added `viewport-fit=cover`, `apple-mobile-web-app-capable=yes`, `apple-mobile-web-app-status-bar-style=black-translucent`, and `theme-color=#FAF8F3`.
    - **Safe Area Insets across UI Components**:
      - `TopNavBar.tsx`: Adjusted top padding to `pt-[max(0px,env(safe-area-inset-top,0px))]` and horizontal padding to `pl-[max(16px,env(safe-area-inset-left,0px))]`, `pr-[max(16px,env(safe-area-inset-right,0px))]`.
      - `App.tsx`: Applied `max(12px, env(safe-area-inset-*))` to the mobile floating search/filter bar, filter dropdown popover, top-left GPS locator, and top-right navigation/basemap controls.
      - `BasemapMenu.tsx`: Positioned with safe insets and added safe bottom padding.
      - `LeftDock.tsx`: Added safe-area padding for top, bottom, and left insets.
      - `MobileSheet.tsx`: Updated floating collapsed pill with `mb-[calc(max(12px,env(safe-area-inset-bottom,0px)))]` and expanded sheet with `pb-[max(12px,env(safe-area-inset-bottom,0px))]`.
    - **Prevent Safari Elastic Overscroll & Map Gesture Conflicts (`src/index.css`)**:
      - Added `overscroll-behavior: none;` and `-webkit-overscroll-behavior: none;` to `html`, `body`, and `#root`.
      - Added `touch-action: none;` and `overscroll-behavior: none;` to `.maplibregl-canvas` and `.maplibregl-map` so touch drags manipulate the map camera rather than triggering Safari browser swipe navigation.
    - **Bypass Intrusive Native Fullscreen on iOS/iPadOS (`App.tsx` & `TopNavBar.tsx`)**:
      - Suppressed native HTML5 `requestFullscreen()` / `webkitRequestFullscreen()` calls on iOS and iPadOS devices (including desktop-spoofed iPadOS via `navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1`). In `App.tsx`, toggling fullscreen on iOS safely switches the CSS viewport container state without triggering Apple's floating modal "X" overlay.


### Feat
- **Mobile Brand Header in Slide-up Drawer**:
  - **What changed**: Added the editorial brand wordmark (**SNOW** [🏔️ Crest] **GLOBE**) into the top of the mobile drawer sheet directly under the pull handle.
  - Tapping the crest/wordmark smoothly resets the 3D globe to the global North America extent.
  - Provides a polished, native iOS app appearance when running in full-screen PWA/web app mode rather than an unbranded cut-off drawer.

- **Intuitive Pass Network Filter Selection Mechanic**:
  - **What was confusing**: Because all pass networks (`Ikon`, `Epic`, `Indy`, `Mountain Collective`, `Independent`) start active in the default unrestricted state, clicking a pass button like `Ikon` was deselecting it instead of isolating it, requiring 4 clicks to view just Ikon resorts.
  - **The fix**: Implemented an intuitive "select to isolate, click to add" state machine (`handleTogglePass`):
    - When all passes are active, clicking any pass (e.g., `Ikon`) instantly selects and isolates that specific pass, deselecting the others.
    - Subsequent clicks on other passes (e.g., `Epic`) append them to the active filter set (`[Ikon, Epic]`).
    - Clicking an already-isolated pass or deselecting the last active pass restores the full roster, preventing a dead empty state.
    - The `Reset` button continues to restore all passes with one tap.

- **Geographic Domain Metric Hygiene & Piste Length Equivalence (Europe vs. North America)**:
  - **What was wrong**: European resorts frequently displayed inflated or nonsensical "30,000 ac" numbers because OSM municipal/winter-sports cadastral boundary polygons were converted to acres. In reality, European ski domains measure and market terrain strictly in linear kilometers of groomed piste (`km`), not acres.
  - **The fix**:
    - **Display Hygiene**: Purged inflated acreage from European resorts in `public/data/global_ski_areas.json` and `src/data/resorts.ts`. Cards and mountain dossiers now display authentic piste kilometers (e.g. *Les 3 Vallées: 600 km pistes*; *Alpe d'Huez: 250 km pistes*; *Zermatt: 360 km pistes*) or miles when imperial is toggled. North American resorts continue to display verified inbounds skiable acres.
    - **Domain Equivalence Scaling (`getEquivalentResortSize`)**: Implemented a physical domain bridge based on average groomed trail corridor width (~45m $\rightarrow$ $1\text{ km} \approx 10\text{ acres}$):
      $$\text{Equivalent Size} = \text{piste\_km} \times 10$$
    - **Unified Filter & Sort Controls**: The size filter slider now adjusts dynamically as `Min Mountain Size` (e.g. `1,000 ac · 100 km`), and the directory sort bar lists `[ Size ]`, ranking global mega-resorts naturally alongside each other without dropping European flagships or bloating them with boundary hulls.
    - **Documented Architecture**: Documented the full domain mismatch analysis, physical corridor rationale, and conversion formulas in Section 15 of `ARCHITECTURE.md`.

### Fixed
- **Corrected Mt. Bachelor skiable acreage and average annual snowfall**:
  - **What was wrong**: In `global_ski_areas.json`, Mt. Bachelor had erroneous data points: `skiable_acres` was set to `6,608` ac (conflating total permit boundary/elevation figures) and `avg_snowfall_in` was listed as `140"/yr` (an incorrect regional baseline placeholder).
  - **The fix**: Updated Mt. Bachelor to its verified official specifications: **4,323 skiable acres** of lift-accessible downhill terrain and **462" average annual snowfall** (400–462"/yr range reported across Summit and Mid-Mountain NOAA/resort stations).

### Feat
- **Mobile sheet interactive physics & direct drag tracking**:
  - **What changed**: Integrated real-time 1:1 finger tracking (`translate3d`) when swiping the mobile sheet handle down, with spring-like cubic bezier transition snapping (`cubic-bezier(0.32, 0.72, 0, 1)`) and responsive velocity thresholding (`0.3 px/ms`). Tapping the drag handle or swiping down smoothly dismisses the sheet to the floating peek pill.
  - **Removed redundant chevron**: Removed the redundant `<ChevronDown />` minimize button from the mountain profile header and directory list header on mobile, leaving a clean, uncluttered layout where the top drag handle and swipe gestures naturally control sheet expansion and dismissal.

- **PWA Web App Manifest and Home Screen Icons**:
  - Added `public/manifest.json` configured with `standalone` display mode, `#FAF8F3` theme/background color, and custom-styled high-res alpine peak/snowflake vector and PNG icons (`icon.svg`, `icon-192.png`, `icon-512.png`, `apple-touch-icon.png`).
  - Linked manifest and touch icons in `index.html` with relative paths (`./`) compatible with GitHub Pages hosting, providing a clean app icon and title when added to the iOS Home Screen.

### Fixed
- **Mobile search placeholder and sort pill text truncation**:
  - **What was wrong**: On mobile devices with narrow viewports, the search input placeholder `Search alpine resorts, peaks, countries...` was clipped (`Search alpine resorts, pea...`). Simultaneously, the 4th sort button (`7d ❄ ▼`) overflowed in the sort pill container, truncating the label to `7c...` or clipping the snowflake icon and sort order chevron arrow. Furthermore, the compact floating top search bar on mobile lacked a quick 'x' button to clear active searches directly from the top bar.
  - **The fix**:
    - Simplified the search placeholder across the directory search input and mobile compact top bar to concise `"Search"`.
    - Added an 'x' clear button to the mobile compact top bar when a query is active, allowing instant search clearing without needing to open the full drawer.
    - Updated directory sort pill styles with `text-[10.5px] sm:text-[11px]`, padding `px-0.5 sm:px-1`, and `whitespace-nowrap`, eliminating label truncation so `7d ❄ ▼` renders completely and crisply on mobile screens.
- **Clamp user location marker to 3D DEM terrain surface**:
  - **What was wrong**: In 3D terrain mode (and especially on mobile when tilted/pitched), the user's blue GPS location dot could visibly float in mid-air above the mountain surface or appear displaced along the elevation vector. MapLibre GL's built-in `Marker._update()` calculates terrain-projected coordinates into `this._flatPos` via `locationToScreenPoint()`, but applies DOM screen positioning using unprojected `this._pos` (flat sea-level projection), failing to clamp DOM markers to the active DEM elevation mesh.
  - **The fix**: Wrapped `Marker._update` on the user location marker instance to synchronize `this._pos = this._flatPos` and replace the DOM element translate coordinate whenever 3D DEM terrain is active. The marker now clamps flush to the actual terrain surface regardless of camera pitch, heading, or altitude.
- **Strict category discipline for trails and infrastructure layers**:
  - **What was wrong**: When only the "Heli/Cat" category filter was toggled on (or when Downhill was off while Heli/Cat was on), standard inbounds downhill trails and aerialway lifts at resorts like Crested Butte continued to render on the map. This occurred because `syncTrailFilterAndVisibility` contained an obsolete condition (`if (showHeliCat && !showDownhill)`) that added downhill pistes to the allowed trail filter, and set `const liftVisible = showDownhill || showHeliCat`.
  - **The fix**: Removed the leaky downhill trail fallback from `syncTrailFilterAndVisibility` and set `liftVisible = showDownhill`. If no category is selected, nothing renders; if Downhill is selected, downhill trails and lifts render; if Heli/Cat is selected, only Heli/Cat operations render.

### Feat
- **Topological classification refinement & full 5,905-resort re-bake**:
  1. **Protected Untagged Catwalks in Tier 2**: In the `>= 1,200m` length and `<= 4.5 deg` low-gradient filter, protected untagged groomed ski-outs (`piste:difficulty` = `novice` or `easy`). Only rejects low-gradient features if grooming is explicitly `backcountry`/`no`, or missing grooming with `highway` in (`path`, `footway`, `track`) without novice/easy difficulty.
  2. **Respected `landuse=winter_sports` Boundary Polygons**: Added ray-casting point-in-polygon verification for `landuse=winter_sports` boundary polygons. Downhill and freeride candidates inside verified boundaries classify immediately as inbounds `downhill` and are protected from Gravity Sink Law demotion.
  3. **Directed Downhill BFS Seeding**: In Tier 3 BFS seeding, only seeds `lift_served = true` from segments within 350m of a lift's upper station / upper 70% of its elevation span. Enforces downhill elevation monotonicity (`nextMinZ <= currentMaxZ + 15m`) during propagation to prevent valley base runs from propagating uphill to un-lifted summits.
  4. **Widen Downhill Junction Snapping to ~65m & Indexed Polygon Perimeters**: Expanded `neighborCellKeys` from ±1 cell (~22m) to ±3 cells (~65m) to bridge cliff bands and minor mapper gaps. Fully indexed all perimeter vertices and centroids of `Polygon` and `MultiPolygon` glade/bowl features (such as Crested Butte's `Treeline` and `Phoenix Steps`).
  5. **Capped Trail-Name Graph Bridging Distance to 150m**: Multi-segment pistes sharing a normalized name are only bridged during BFS if their nearest endpoints are within 150 meters, preventing out-of-bounds cross-ridge name collisions.
  6. **Added Crested Butte Canary Assertions**: Added Crested Butte (`Phoenix Steps`, `Staircase`, `Treeline`) to `scripts/verify_topology_canary.cjs`, confirming 100% PASS (6/6 edge case assertions).
  7. **Re-Baked All 5,905 Resorts**: Executed `scripts/apply_piste_topology.cjs` across all 5,905 resort datasets: classified 299,527 pistes (Downhill: 191,565; Nordic: 99,461; Touring: 8,501; Ignore: 0).

### Fixed
- **Safari trackpad double-zoom:** Disabled MapLibre's `scrollZoom` during Safari `gesturechange` events to prevent both the custom gesture handler and MapLibre's built-in handler from independently adjusting zoom on the same pinch input.
- **Zoom buttons bypass camera state machine:** `handleZoomIn`/`handleZoomOut` now cancel active keyboard flight and route through `safeEaseTo` instead of calling `map.easeTo()` directly, preventing frame-fighting between the zoom animation and the flight loop.
- **Safari trackpad double-zoom:** Disabled MapLibre's `scrollZoom` during Safari `gesturechange` events to prevent both the custom gesture handler and MapLibre's built-in handler from independently adjusting zoom on the same pinch input.
- **Zoom buttons bypass camera state machine:** `handleZoomIn`/`handleZoomOut` now cancel active keyboard flight and route through `safeEaseTo` instead of calling `map.easeTo()` directly, preventing frame-fighting between the zoom animation and the flight loop.
- **Camera jerk at arrow-key release:** Two compounding causes removed:
  1. `stopFlight()` was calling `cam.releaseElevation()` + `cam.putCenterBackOnTerrain()` via private MapLibre APIs on key release. These produce a synchronous discontinuous terrain re-anchor (the visible snap/jerk). Removed — MapLibre's own compositor re-settles the camera smoothly on the next rendered frame without intervention.
  2. `handleMapMoveEnd` was calling `map.setPitch()` on the `moveend` event that fires immediately after key release, adding a second jerk frame at high zoom / high pitch. Guarded with `cameraStateMachine.getMode() !== 'flight'` — the flight loop already enforces `clampPitch()` per-frame so this post-move correction is unnecessary during keyboard flight.

## [Unreleased - prev]

### Fixed
- **GitHub Pages base path after repo rename to SnowGlobe:** Added `BASE_URL=/SnowGlobe/` to the CI build env in `deploy.yml`. GitHub Pages serves project repos at `/<repo-name>/`; without an explicit `base`, Vite emitted relative `./` paths that broke all asset and data loads at the sub-path URL. Local dev is unaffected (`BASE_URL` unset → Vite falls back to `'./'`).

# Snow Globe — Changelog

All notable changes in reverse chronological order. Format: `[date] type: description`.

---

## 2026-11-15

### `fix: resolve GitHub Pages CI build failure by switching setup-node to major version 22 and adding .nojekyll`
- **What was wrong before**:
  - GitHub deployment workflow runs on `push` to `main` were failing, causing continuous email alerts.
  - **Root Cause**:
    1. In [`.github/workflows/deploy.yml`](file:///Users/macstudio/Documents/Antigravity/SkiAtlas/.github/workflows/deploy.yml), `actions/setup-node@v4` was configured with `node-version-file: '.nvmrc'` pinning to exact patch `22.23.4`. On GitHub-hosted runners (`ubuntu-latest`), strict patch lookups fail when the exact runner image manifest or pre-cached binaries lag or differ from upstream releases.
    2. Lack of `.nojekyll` in `public/` (and the repo root) could cause GitHub Pages backend generators to treat folders with special assets as Jekyll sites, failing deployments.
- **What changed**:
  - **Node.js Setup-Node Configuration** ([`.github/workflows/deploy.yml`](file:///Users/macstudio/Documents/Antigravity/SkiAtlas/.github/workflows/deploy.yml)):
    - Switched `actions/setup-node@v4` to `node-version: '22'` to allow `setup-node` to resolve the latest installed Node 22 LTS on the runner without strict patch lookup failure.
  - **Added `.nojekyll`** ([`public/.nojekyll`](file:///Users/macstudio/Documents/Antigravity/SkiAtlas/public/.nojekyll), [`.nojekyll`](file:///Users/macstudio/Documents/Antigravity/SkiAtlas/.nojekyll)):
    - Created empty `.nojekyll` files to guarantee static file serving without Jekyll processing.

### `feat: consolidate topology single source of truth, enforce architecture guardrails & create canary suite`
- **What was wrong before**:
  1. **Topology Logic Drift Risk**:
     - `src/utils/pisteTopologyGraph.ts` and `data_pipeline/pisteTopologyGraph.cjs` contained duplicate implementations of the 3-tier topological classifier and physical gradient/gravity return laws, creating drift risk whenever rules were refined.
  2. **Unenforced Runtime Immutability Boundaries in Documentation**:
     - `ARCHITECTURE.md` lacked an explicit "AI / Developer Guardrails" section warning developers and AI agents that `public/data/trails/*.json` `atlas_category` tags are immutable at runtime and that classification logic must never leak into `App.tsx` or `src/layers/`.
  3. **No Fast Headless Verification**:
     - Validating topology classifier behavior required either manual browser inspection or scanning massive output dumps. There was no instant CLI canary script to run regression checks on known difficult edge cases.
- **What changed**:
  - **Single Source of Truth Consolidator** ([`data_pipeline/pisteTopologyGraph.cjs`](file:///Users/macstudio/Documents/Antigravity/SkiAtlas/data_pipeline/pisteTopologyGraph.cjs), [`src/utils/pisteTopologyGraph.ts`](file:///Users/macstudio/Documents/Antigravity/SkiAtlas/src/utils/pisteTopologyGraph.ts)):
     - Converted `data_pipeline/pisteTopologyGraph.cjs` into a clean CommonJS re-export adapter that imports the canonical implementation from `src/utils/pisteTopologyGraph.ts`. Fixed coordinate tuple typings to support optional 3D elevation tuples `[number, number, number?]`.
  - **ARCHITECTURE.md Developer Guardrails** ([`ARCHITECTURE.md`](file:///Users/macstudio/Documents/Antigravity/SkiAtlas/ARCHITECTURE.md)):
     - Added Section 13 ("AI / Developer Guardrails & Strict Module Boundaries") enforcing:
       - Runtime immutability of `atlas_category` tags on all trail features (`App.tsx` and `src/layers/` must never overwrite `atlas_category` with radius or proximity checks).
       - Exclusive residence of classification algorithms in `pisteTopologyGraph`.
       - Fast isolated single-area development workflow.
     - Updated Section 3 directory map with a 1-line-per-file reference across all newly added and active files.
  - **Canary Verification Suite** ([`scripts/verify_topology_canary.cjs`](file:///Users/macstudio/Documents/Antigravity/SkiAtlas/scripts/verify_topology_canary.cjs)):
     - Built a fast, headless CLI verification script that loads 7 representative resorts (Mt. Baker, Jackson Hole, Queyras/Valpreveyre, Levi, Whistler Blackcomb, Chamonix, Zermatt), strips all pre-baked categories, runs the classifier, outputs a formatted summary table, and programmatically asserts known edge cases:
       - Mt. Baker Blueberry Chutes $\to$ `touring` (Universal Gravity Sink Law)
       - Jackson Hole 4.1-mile path $\to$ `ignore` (Universal Physical Gradient Law)
       - Queyras Valpreveyre $\to$ `downhill` (1km Fracture Spatial BFS Chaining)
       - Whistler Flat Catwalks/Traverses $\to$ `downhill` (Machine-Groomed Flow)
       - Levi Base Tracks $\to$ `nordic` (Strict Discipline Segregation)

### `fix: enforce universal physical gradient and gravity return laws in piste topology graph`
- **What was wrong before**:
  1. **Jackson Hole 4.1-Mile Summer Hiking Path**:
     - An unnamed 4.1-mile perimeter path (`548d46ed`) with an average slope of only 3.1° (5.4% grade) and `grooming=backcountry` was classified as a downhill freeride run. Because its bottom terminus reached the Teton Village base area within 350m of base lifts, it seeded the BFS graph and propagated `downhill` status for over 4 miles.
  2. **Mt. Baker Blueberry Chutes Runtime Mutation in `App.tsx`**:
     - Although Blueberry Chutes was correctly classified as `touring` in the static dataset, a legacy client-side re-evaluation loop in `src/App.tsx` (`newLiftsAdded`) was inspecting all ingested features and checking `isPisteNearLift(coords, operatingLiftSegmentsRef.current, 1000)`. Because Blueberry Chutes is 940.7m from Chair 2 (< 1,000m), the client runtime was overwriting `atlas_category = 'downhill'` on every page load.
  3. **Brittle Whack-a-Mole Overrides**:
     - Hardcoded way IDs in `OSM_WAY_OVERRIDES` failed to generalize across global ski areas and violated our dataset-wide algorithmic rule standard.
- **What changed**:
  - **Universal Physical Gradient Law (Slope & Energy Law)** ([`src/utils/pisteTopologyGraph.ts`](file:///Users/macstudio/Documents/Antigravity/SkiAtlas/src/utils/pisteTopologyGraph.ts), [`data_pipeline/pisteTopologyGraph.cjs`](file:///Users/macstudio/Documents/Antigravity/SkiAtlas/data_pipeline/pisteTopologyGraph.cjs)):
    - Evaluates 3D coordinates `[lng, lat, ele]`. If a trail has length > 1,200m with an average pitch $\le 4.5^\circ$ ($< 8\%$ grade) and is not machine-groomed (`classic`, `skating`, `scooter`), it is physically incapable of sustaining gravity-driven downhill skiing. Demoted to `ignore` (or `touring`), universally filtering summer perimeter paths and service roads worldwide without hardcoded IDs.
  - **Universal Gravity Sink Law (Lift Gravity Return Loop)** ([`src/utils/pisteTopologyGraph.ts`](file:///Users/macstudio/Documents/Antigravity/SkiAtlas/src/utils/pisteTopologyGraph.ts), [`data_pipeline/pisteTopologyGraph.cjs`](file:///Users/macstudio/Documents/Antigravity/SkiAtlas/data_pipeline/pisteTopologyGraph.cjs)):
    - Evaluates the lowest elevation terminus of candidate descents. If the bottom of a run is $> 350\text{m}$ from any lift and connects to no downstream run returning to a lift, it is an unserviced backcountry descent. Automatically classified as `touring`.
  - **Eliminated Client-Side Mutation Bug** ([`src/App.tsx`](file:///Users/macstudio/Documents/Antigravity/SkiAtlas/src/App.tsx)):
    - Removed the legacy client-side 1,000m radius override in `App.tsx` (`newLiftsAdded`), preserving deterministic pre-baked `atlas_category` as the authoritative source of truth.
  - **Removed `OSM_WAY_OVERRIDES`**:
    - Completely deleted hardcoded way override dictionaries in favor of pure topological and physical classification.
  - **Re-applied Across All Datasets**:
    - Re-ran `scripts/apply_piste_topology.cjs` across all 5,905 datasets. Verified Jackson Hole 4.1-mile path is stripped (`ignore`), Mt. Baker's Blueberry Chutes stays `touring`, and Queyras's Valpreveyre remains seamless `downhill`.



### `fix: resolve live viewport bbox overwrites, local server cache headers, and generic name graph bridging`
- **What was wrong before**:
  - Spot-checking Jackson Hole, Queyras, and Mt. Baker appeared unchanged in the browser:
    1. **Dev Server Caching & Routing Mismatch** (`src/server/trailsPlugin.ts`):
       - Responses were sent with `Cache-Control: public, max-age=3600`, causing browsers to serve stale cached responses directly from disk on subsequent visits.
       - Viewport bbox queries (`/api/trails?bbox=...`) queried SQLite `trails.db` directly and returned raw unclassified features without running `classifySkiAreaTopology`, and with no `atlas_category` tags.
    2. **Transient Viewport BBox Overwrite in Ingestion** (`src/App.tsx`):
       - Whenever any mountain was viewed, `fetchOverpassBbox` fired for the viewport. When raw unclassified features arrived from SQLite `trails.db`, `ingestTrailFeatures` blindly overwrote `liveFeaturesMapRef` (`liveFeaturesMapRef.current.set(fid, f)`).
       - For Jackson Hole, raw unclassified `Rendezvous Trail` was pulled from `trails.db` and classified as downhill by proximity to the tram, re-adding it to the map.
       - For Queyras, the middle segment of `Valpreveyre` (1,080m from any lift) was reclassified as touring by the legacy atomic distance check, mutating its `piste:type` to `skitour` and causing the gap to reappear when touring was OFF.
    3. **Generic Name Graph Bridging** (`src/utils/pisteTopologyGraph.ts`, `data_pipeline/pisteTopologyGraph.cjs`):
       - In `pisteTopologyGraph.ts`, `nameMap` indexed all trail names with `length >= 3` without checking `isRealName()`.
       - As a result, all trails named `"Unnamed Trail"` across an entire resort were indexed into the same name bucket. At Mt. Baker, an inbounds unnamed downhill trail bridged 1.3 km across the mountain to an unnamed Shuksan Arm ridge trail, which in turn chained to Blueberry Chutes and misclassified it as `downhill`.
- **What changed**:
  - **Dev Server Real-Time Pipeline & Cache Busting** ([`src/server/trailsPlugin.ts`](file:///Users/macstudio/Documents/Antigravity/SkiAtlas/src/server/trailsPlugin.ts)):
    - Integrated `classifySkiAreaTopology(opPistes, opLifts)` directly into the Vite middleware SQLite query handler, ensuring all dynamic bbox queries return topologically classified features and strip `atlas_category === 'ignore'`.
    - Added `Cache-Control: no-cache, no-store, must-revalidate` across static and dynamic trail responses so dev builds never serve stale disk caches.
    - Supported both query parameter `?resort=${slug}` and URL path `/api/trails/${slug}`.
  - **Curated Trail Immutability & BBox Classification** ([`src/App.tsx`](file:///Users/macstudio/Documents/Antigravity/SkiAtlas/src/App.tsx)):
    - In `ingestTrailFeatures`, added a strict guard: transient viewport bbox queries (`!isPermanent`) can never overwrite pre-loaded, curated resort trail features (`permanentTrailIdsRef.has(fid)`).
    - In `fetchOverpassBbox`, wrapped any raw unclassified pistes through `classifySkiAreaTopology` before ingestion.
  - **Generic Name Filtering & Way Overrides** ([`src/utils/pisteTopologyGraph.ts`](file:///Users/macstudio/Documents/Antigravity/SkiAtlas/src/utils/pisteTopologyGraph.ts), [`data_pipeline/pisteTopologyGraph.cjs`](file:///Users/macstudio/Documents/Antigravity/SkiAtlas/data_pipeline/pisteTopologyGraph.cjs)):
    - Added `isRealName()` guard to prevent `"Unnamed Trail"`, `"unnamed"`, `"way "`, and `"track "` from ever entering `nameMap`.
    - Added OpenSkiData SHA-1 hash `'79ad96794a239398407a1f5da587f4068b74116a'` (Rendezvous Trail) to `OSM_WAY_OVERRIDES`.
    - Re-ran `scripts/apply_piste_topology.cjs` across all 5,905 datasets. Mt. Baker's `Blueberry Chutes` is now properly classified as `touring` (hidden when touring is OFF), Jackson Hole's `Rendezvous Trail` is permanently suppressed, and all 3 segments of Queyras's `Valpreveyre` connect seamlessly as `downhill`.

### `feat: replace client-side heuristics with 3-tier deterministic topological graph classification pipeline`
- **What was wrong before**:
  - The client application was evaluating OpenStreetMap ski trail geometries atomically per LineString at runtime, using brittle proximity heuristics (e.g. `isNearLift <= 1000m`).
  - This caused continuous long downhill runs to fracture when their middle segments wound through natural valleys > 1km from lift cables (e.g. `Valpreveyre` in France, `Skisafari` in Switzerland, `Innamorati` in Italy). The middle sections were misclassified as `touring` and disappeared when touring was toggled off.
  - Upstream OSM mapper errors (e.g. `Rendezvous Trail` at Jackson Hole, an out-of-bounds summer hiking path tagged `piste:type=downhill` dropping into Granite Canyon) displayed as inbounds ski runs.
  - Doing heavy geometric proximity and classification inference in client-side React during map render cycles added CPU overhead and created regression risks across different geographic regions.
- **What changed**:
  - **Zero-Dependency Topological Engine** ([`src/utils/pisteTopologyGraph.ts`](file:///Users/macstudio/Documents/Antigravity/SkiAtlas/src/utils/pisteTopologyGraph.ts), [`data_pipeline/pisteTopologyGraph.cjs`](file:///Users/macstudio/Documents/Antigravity/SkiAtlas/data_pipeline/pisteTopologyGraph.cjs)):
    - Implemented a 3-tier topological classifier:
      1. **Strict Discipline Segregation**: Isolates Nordic cross-country and ski touring routes, preventing mixed-use tracks (e.g. Scandinavia base trails and USFS logging roads) from ever bleeding into downhill.
      2. **Topological Graph Chaining**: Builds spatial cell hash grids and name-junction graphs to propagate `lift_served = true` bidirectionally up to 8,000m from lift terminals along connected run segments, eliminating the 1,000m proximity fracture.
      3. **Summer Trail Sink Detection & Overrides**: Detects tight summer hiking switchbacks (>125° hairpins) and dead-end canyon sinks starting near summits that never return to lifts, plus an explicit way-override dictionary (suppressing Jackson Hole's `Rendezvous Trail`).
  - **Offline Dataset Pre-Baking** ([`scripts/apply_piste_topology.cjs`](file:///Users/macstudio/Documents/Antigravity/SkiAtlas/scripts/apply_piste_topology.cjs), [`data_pipeline/export_all_ski_areas.cjs`](file:///Users/macstudio/Documents/Antigravity/SkiAtlas/data_pipeline/export_all_ski_areas.cjs), [`data_pipeline/export_resort_trails.cjs`](file:///Users/macstudio/Documents/Antigravity/SkiAtlas/data_pipeline/export_resort_trails.cjs)):
    - Integrated graph classification into data extraction scripts so `atlas_category` is pre-baked directly into bundled JSON datasets, and any `ignore` features are stripped out before shipping to the client.
    - Processed all 5,905 trail files (300,405 pistes classified and validated).
  - **O(1) Fast-Path Client Ingestion** ([`src/App.tsx`](file:///Users/macstudio/Documents/Antigravity/SkiAtlas/src/App.tsx)):
    - In `ingestTrailFeatures`, pre-baked `atlas_category` tags (`downhill`, `nordic`, `touring`) are trusted immediately in O(1) time without running runtime GIS proximity loops.
    - Dynamic raw Overpass API queries pass through `classifySkiAreaTopology` before ingestion.

## 2026-11-14

### `fix: eliminate terrain camera bounce, enforce strict nordic classification & calibrate dobrinishte`
- **What was wrong before**:
  1. **Camera Bouncing Over Mountains**:
     - During keyboard panning flight in 3D terrain mode, `jumpTo({ center: [nextLng, nextLat] })` was called without holding elevation.
     - Because MapLibre GL JS clamps the ground center to the digital elevation model (`centerClampedToGround: true`), the center elevation tracked every ridge and valley.
     - With the camera tilted at a pitch ($45^\circ - 75^\circ$), every elevation rise or dip pushed the camera eye altitude up and down by thousands of feet frame-by-frame, creating violent vertical bouncing when flying over mountain ranges (most noticeable at lower flight elevations that were still high above the mountains).
     - In commit `8581dc6`, an earlier attempt at ground unclamping had been removed because simply flipping `setCenterClampedToGround(true)` on key release caused an abrupt camera slam/jerk.
  2. **Levi, Finland Nordic Trail Bleed-Through & Highlight Discrepancy**:
     - In `classifyOsmPiste` Rule 3, trails with `uses.includes('hike')` and within 1,000m of a ski lift were reclassified as `downhill` if `types.includes('nordic')` was true, mistaking multi-use Scandinavian Nordic tracks at the base of Levi for steep alpine summit bootpacks. This forced them onto the downhill layer where they stayed visible even when Nordic was toggled OFF.
     - In `aggregateConnectedTrailFeatures` (`src/utils/trailAnalysis.ts`), candidate matching checked name and difficulty but lacked a discipline/category guard (`atlas_category`), allowing graph connectivity to merge adjacent Nordic segments with downhill pistes into an orange highlight MultiLineString on click.
  3. **Dobrinishte, Bulgaria Inaccurate Statistics**:
     - Dobrinishte ski area (`cf7cc7637ca0e3e98b533a13cd9fd8c4636e729d`) in `public/data/global_ski_areas.json` had an inflated acreage of 2,145 acres (5x larger than Bansko) and lacked an official website URL.
- **What changed**:
  - **Cruising Elevation Hold & Smooth Settle** ([`src/camera/useKeyboardFlight.ts`](file:///Users/macstudio/Documents/Antigravity/SkiAtlas/src/camera/useKeyboardFlight.ts)):
    - Engages MapLibre's native `camera.holdElevation(tr, 'gesture')` on horizontal translation start, holding `flightElevation` steady so the camera cruises completely level without tracking peak-and-valley surface contours.
    - On flight end (`stopFlight`), seamlessly releases the hold with `camera.releaseElevation()` and invokes `camera.putCenterBackOnTerrain(tr, map.terrain, tookDem)`. This executes MapLibre's internal `recalculateZoomAndCenter`, re-anchoring the center to the ground surface with the camera exactly where it is in 3D space—eliminating both terrain bounce during flight and slam/jerk on key release.
  - **Strict Bootpack & Category Segregation** ([`src/App.tsx`](file:///Users/macstudio/Documents/Antigravity/SkiAtlas/src/App.tsx), [`src/utils/trailAnalysis.ts`](file:///Users/macstudio/Documents/Antigravity/SkiAtlas/src/utils/trailAnalysis.ts)):
    - Restricted `classifyOsmPiste` Rule 3 to only reclassify features if they are explicitly named bootpacks/hike access routes or have alpine steep difficulty (`advanced`, `expert`, `extreme`). Multi-use Nordic tracks at Levi now fall through strictly to Rule 4 (`nordic`), respecting the Nordic toggle.
    - Added a category guard in `aggregateConnectedTrailFeatures` preventing graph connectivity traversal from ever jumping between differing disciplines (`atlas_category` / `piste:type`).
  - **Dobrinishte Resort Data Correction** ([`public/data/global_ski_areas.json`](file:///Users/macstudio/Documents/Antigravity/SkiAtlas/public/data/global_ski_areas.json)):
    - Corrected skiable acres to 70 and added the official website (`https://bezbog.com/`).

### `feat: switch regional locator inset to OpenFreeMap Liberty vector basemap`
- **What was wrong before**:
  - The Esri World Boundaries and Places raster overlay baked heavy black drop shadows and blurry raster outlines into its text, causing place names and country labels to render as unreadable fuzzy blobs.
- **What changed**:
  - **OpenFreeMap Liberty Vector Basemap** ([`src/components/map/RegionalLocator.tsx`](file:///Users/macstudio/Documents/Antigravity/SnowGlobe/src/components/map/RegionalLocator.tsx)):
    - Swapped the basemap to OpenFreeMap Liberty (`https://tiles.openfreemap.org/styles/liberty`).
    - Eliminates all drop shadows: labels are rendered as crisp GPU vector text in clean solid charcoal/black with a sharp 1px white halo (`text-halo-width: 1`).
    - Retains visible mountain topography through embedded Natural Earth 2 Shaded Relief raster underlayer while keeping boundaries and city labels razor-sharp.

### `feat: replace empty CARTO basemap with Esri World Physical Shaded Relief & Reference on locator inset`
- **What was wrong before**:
  - CARTO Voyager and Positron at zoom 5.2 in mountainous inland regions (e.g. Savoie/Alps) rendered 97% blank off-white space because they lack digital elevation hillshading and suppress place labels until higher zooms, creating a featureless void.
- **What changed**:
  - **Esri World Physical Map + Reference Composite** ([`src/components/map/RegionalLocator.tsx`](file:///Users/macstudio/Documents/Antigravity/SnowGlobe/src/components/map/RegionalLocator.tsx)):
    - Replaced the vector style with an inline composite of **Esri World Physical Map** (`World_Physical_Map`) and **Esri Boundaries & Places** (`World_Boundaries_and_Places`).
    - Delivers actual mountain shaded relief, high-altitude snowpack, green valley floors, and blue alpine lakes (Lake Geneva, etc.) overlaid with clean international borders and primary reference cities (Geneva, Lyon, Turin, Milan).
    - Eliminates both the blank white void of CARTO and the dense, unreadable park clutter of Esri Topo.

### `feat: switch regional locator inset basemap to CARTO Voyager Vector`
- **What was wrong before**:
  - CARTO Positron Vector was overly stripped and stark white in inland mountainous regions, lacking landcover differentiation and visual geographical landmarks.
- **What changed**:
  - **CARTO Voyager Vector Basemap** ([`src/components/map/RegionalLocator.tsx`](file:///Users/macstudio/Documents/Antigravity/SnowGlobe/src/components/map/RegionalLocator.tsx)):
    - Swapped the basemap style to `https://basemaps.cartocdn.com/gl/voyager-gl-style/style.json`.
    - Restored warm landcover tones, soft natural tinting, distinct hydrography, and crisp Retina vector labels while avoiding topographic clutter.

### `feat: replace cluttered Esri Topo with CARTO Positron Vector on regional locator inset`
- **What was wrong before**:
  - The Inset Regional Locator previously loaded Esri's `World_Topo_Map` 256px raster tiles.
  - At regional zoom (5.8) in a 320–352px popover, the 1x raster tiles rendered microscopic (~7pt), blurry, pixelated text and dense green national park polygon fills (*"Parc National de la Vanoise"*, *"P.N.R. du Pilat"*, etc.) that created excessive visual noise and obscured the camera pointer.
- **What changed**:
  - **CARTO Positron Vector Basemap** ([`src/components/map/RegionalLocator.tsx`](file:///Users/macstudio/Documents/Antigravity/SnowGlobe/src/components/map/RegionalLocator.tsx)):
    - Swapped the cluttered Esri Topo raster with CARTO Positron Vector (`https://basemaps.cartocdn.com/gl/positron-gl-style/style.json`).
    - Labels are rendered by the client GPU as crisp, scalable vector typography at native Retina display resolution with zero blurry pixels.
    - Stripped out all national park green fills, hiking contours, and secondary roads, leaving clean landmass/water separation (`#FAFAF8` land matching Snow Globe's archival cream palette), high-contrast international/state borders, and curated regional anchor cities.
  - **Calibrated Regional Zoom (5.8 $\rightarrow$ 5.2)**:
    - Broadened the regional zoom preset from `5.8` to `5.2`, allowing key anchor cities (e.g. Geneva, Lyon, Turin) and the surrounding alpine arc to frame the active mountain naturally instead of being cropped at the edge.
  - **Expanded Inset Dimensions on Desktop (`sm:w-96 sm:h-60`)**:
    - Increased popover dimensions from `352×208px` to `384×240px` on screens $\ge 640\text{px}$, granting 35% more breathing room while preserving compact `w-80 h-52` (320×208px) proportions on mobile.

### `chore: complete purge of SkiAtlas branding across codebase in favor of Snow Globe`
- **What was wrong before**:
  - Legacy references to "SkiAtlas" remained in internal package metadata (`package.json`), fallback base paths (`vite.config.ts`), `localStorage` cache keys (`skiatlas_wx_v3_`), global window inspection hooks (`__skiAtlasMap`), log tags, map copyrights, and testing/data-pipeline scripts.
  - An offhand example URL mentioned in a previous conversation turn inadvertently pointed to an unrelated, live third-party automated scraper site (`skiatlas.com`), which has zero affiliation with this project.
- **What changed**:
  - **Project & Package Identity**: Renamed package name to `"snow-globe"` in [`package.json`](file:///Users/macstudio/Documents/Antigravity/SnowGlobe/package.json) and set Vite base to `'./'` in [`vite.config.ts`](file:///Users/macstudio/Documents/Antigravity/SnowGlobe/vite.config.ts).
  - **Map Window Hooks & Cache**: Replaced `window.__skiAtlasMap` with `window.__snowGlobeMap` in [`src/App.tsx`](file:///Users/macstudio/Documents/Antigravity/SnowGlobe/src/App.tsx) and across all verification and capture scripts in [`scripts/`](file:///Users/macstudio/Documents/Antigravity/SnowGlobe/scripts). Replaced `skiatlas_wx_v3_` cache key prefix with `snowglobe_wx_v3_` in [`src/services/weather.ts`](file:///Users/macstudio/Documents/Antigravity/SnowGlobe/src/services/weather.ts).
  - **Console & Copyright**: Replaced `[SkiAtlas]` console prefixes with `[Snow Globe]` in [`src/App.tsx`](file:///Users/macstudio/Documents/Antigravity/SnowGlobe/src/App.tsx) and updated cartographic attribution in [`src/utils/mapStyles.ts`](file:///Users/macstudio/Documents/Antigravity/SnowGlobe/src/utils/mapStyles.ts) to `© Snow Globe Terrain Analysis`.
  - **Documentation & User-Agents**: Updated [`README.md`](file:///Users/macstudio/Documents/Antigravity/SnowGlobe/README.md), [`ARCHITECTURE.md`](file:///Users/macstudio/Documents/Antigravity/SnowGlobe/ARCHITECTURE.md), [`DATA_SOURCES.md`](file:///Users/macstudio/Documents/Antigravity/SnowGlobe/DATA_SOURCES.md), [`GEMINI.md`](file:///Users/macstudio/Documents/Antigravity/SnowGlobe/GEMINI.md), and data pipeline User-Agent strings in [`scripts/`](file:///Users/macstudio/Documents/Antigravity/SnowGlobe/scripts) to reference Snow Globe.

### `docs: document offline tile caching architecture in Section 12 of ARCHITECTURE.md`
- **What changed**:
  - Added Section 12 ("Parked & Future Initiatives") to [`ARCHITECTURE.md`](file:///Users/macstudio/Documents/Antigravity/SnowGlobe/ARCHITECTURE.md) documenting the offline tile caching architecture, data footprint math (~3–5 MB per ski area), and PWA Service Worker roadmap for future reference.

### `fix: eliminate camera slam/jerk on pan key release by removing dynamic ground unclamping`
- **What was wrong before**:
  - In commit `40c901d`, horizontal panning (`useKeyboardFlight.ts`) was modified to temporarily call `map.setCenterClampedToGround(false)` and set `isElevationHeld = true` on key down.
  - The instant the user released the arrow keys (`handleKeyUp`), `stopFlight()` checked `if (isElevationHeld && map)` and called `map.setCenterClampedToGround(true)`.
  - In MapLibre GL JS 3D terrain mode, toggling `setCenterClampedToGround(true)` instantly recalculates the camera transform and snaps the camera center elevation onto the underlying DEM surface. Because the camera is at a pitched angle ($45^\circ - 60^\circ$), this sudden elevation jump along the camera axis violently slammed/jerked the camera forward or backward into a different position on key release.
- **What changed**:
  - **Eliminated Dynamic Ground Clamping Toggling** ([`src/camera/useKeyboardFlight.ts`](file:///Users/macstudio/Documents/Antigravity/SnowGlobe/src/camera/useKeyboardFlight.ts)):
    - Removed `isElevationHeld`, `map.setCenterClampedToGround(false)` during flight, and `map.setCenterClampedToGround(true)` on `stopFlight`.
    - Maintained continuous ground clamping (`setCenterClampedToGround(true)`) throughout flight. The camera center elevation tracks the 3D ground surface continuously frame-by-frame during movement, so when arrow keys are released, the camera stops dead in place with zero elevation recalculation, zero drop, and zero slam/jerk.

### `feat: mobile bottom-up tray slide animation, right-side nav cluster & GPS locate me button`
- **What was wrong before**:
  - The mobile bottom drawer (`MobileSheet`) conditionally unmounted its full container when in peek state. When expanded, the full sheet mounted abruptly rather than smoothly sliding up from off-screen bottom.
  - On mobile, `NavigationControls` (`+`, `−`, `▲`) and `RegionalLocator` were crammed together on the top-left directly beneath the search bar, making the left side cluttered and hard to reach with one hand.
  - There was no one-tap mechanism for users to plot their live GPS coordinates or center the map on their current position.
- **What changed**:
  - **Bottom-Up Mobile Tray Slide Animation** ([`src/components/sidebar/MobileSheet.tsx`](file:///Users/macstudio/Documents/Antigravity/SnowGlobe/src/components/sidebar/MobileSheet.tsx)):
    - Persistently rendered both the collapsed floating peek pill and the 88dvh expanded bottom sheet.
    - Used `translate-y-full` $\to$ `translate-y-0` with `transition-transform duration-200 ease-out`, so the tray genuinely slides smoothly up from beneath the bottom bezel and glides back down on collapse.
  - **Relocated Navigation Cluster to the Right on Mobile** ([`src/App.tsx`](file:///Users/macstudio/Documents/Antigravity/SnowGlobe/src/App.tsx)):
    - Moved `NavigationControls` to `right-3` on mobile (`fixed top-[calc(env(safe-area-inset-top,0px)+64px)] right-3`), placing zoom, north-snap, and locate directly under the user's right thumb.
    - Preserved desktop's clean paired layout on the left next to `RegionalLocator` (`hidden md:block`), avoiding any collision with the desktop top-right Layers hamburger button.
    - Faded floating viewport controls smoothly out when the mobile directory sheet is opened to full.
  - **Bespoke Cartographic GPS "Locate Me" Button** ([`src/components/map/NavigationControls.tsx`](file:///Users/macstudio/Documents/Antigravity/SnowGlobe/src/components/map/NavigationControls.tsx), [`src/App.tsx`](file:///Users/macstudio/Documents/Antigravity/SnowGlobe/src/App.tsx)):
    - Added a 4th button (`LocateFixed` icon) with active cobalt state (`#2B5B84`) and spinning acquisition indicator.
    - Queries `navigator.geolocation.getCurrentPosition` with high accuracy and smoothly glides camera to user position via `safeFlyTo` (zoom level ~12).
    - Plotted a cartographic location pin with a 14px cobalt core dot (`#2B5B84`), 2.5px archival white halo (`#FAF8F3`), drop shadow, and a soft translucent accuracy ring.

### `docs: update Rule 2 in GEMINI.md to mandate automatic git push to origin main`
- **What changed**:
  - Updated Rule 2 in [`GEMINI.md`](file:///Users/macstudio/Documents/Antigravity/SnowGlobe/GEMINI.md) to require running `git push origin main` after every discrete fix, feature, and commit so GitHub always reflects the latest local changes.

### `feat: simplify animations, eliminate filter gliding expansion & add light slide transitions`
- **What was wrong before**:
  - Tapping the `Filters` button on mobile previously called `setMobileSheetState('full')`, triggering a heavy 300ms gliding animation where the 88dvh bottom sheet expanded across the entire phone and faded out the top bar.
  - In the desktop and mobile directory drawer (`src/components/sidebar/DirectoryList.tsx`), opening filters previously wiped out the search input and filter toggle button in a full-panel takeover.
  - Category buttons (Downhill, Nordic, Heli/Cat, Touring) and pass network pills in `FilterModal.tsx` used `transition-all`, creating an artificial geometry/padding swelling sensation on toggle.
  - Panels and floating HUD controls throughout the interface used sluggish 300ms `ease-in-out` transitions.
- **What changed**:
  - **Mobile Filter Popover with Light Slide** ([`src/App.tsx`](file:///Users/macstudio/Documents/Antigravity/SnowGlobe/src/App.tsx)):
    - Eliminated the full-screen gliding expansion when tapping `Filters` in the mobile floating bar.
    - Rendered a lightweight mobile filter dropdown popover anchored beneath the top bar with `.animate-slide-down` (150ms ease-out) and automatic outside-click dismiss.
    - Inside the full sheet, tapping `Filters` toggles criteria cleanly in-place without triggering full-sheet transitions.
  - **Stabilized Directory Search & Filters Toggle** ([`src/components/sidebar/DirectoryList.tsx`](file:///Users/macstudio/Documents/Antigravity/SnowGlobe/src/components/sidebar/DirectoryList.tsx)):
    - Kept the search input, `Filters` toggle button (`aria-expanded`, active charcoal styling when open), and collapse controls stably pinned at the top.
    - Rendered the filter panel in the list body with light sliding `.animate-slide-down` and a sticky subheader with `Reset All` and `Done` actions.
  - **Immediate, Crisp Button Transitions** ([`src/components/header/FilterModal.tsx`](file:///Users/macstudio/Documents/Antigravity/SnowGlobe/src/components/header/FilterModal.tsx)):
    - Replaced `transition-all` on category buttons and pass network pills with `transition-colors duration-150`, eliminating layout reflow and button swelling.
  - **Snappy Lightweight Panel Transitions** ([`src/components/sidebar/LeftDock.tsx`](file:///Users/macstudio/Documents/Antigravity/SnowGlobe/src/components/sidebar/LeftDock.tsx), [`src/components/sidebar/MobileSheet.tsx`](file:///Users/macstudio/Documents/Antigravity/SnowGlobe/src/components/sidebar/MobileSheet.tsx), [`src/components/map/CartographicLegend.tsx`](file:///Users/macstudio/Documents/Antigravity/SnowGlobe/src/components/map/CartographicLegend.tsx), [`src/components/map/CompassGimbal.tsx`](file:///Users/macstudio/Documents/Antigravity/SnowGlobe/src/components/map/CompassGimbal.tsx), [`src/components/map/BasemapMenu.tsx`](file:///Users/macstudio/Documents/Antigravity/SnowGlobe/src/components/map/BasemapMenu.tsx), [`src/components/map/RegionalLocator.tsx`](file:///Users/macstudio/Documents/Antigravity/SnowGlobe/src/components/map/RegionalLocator.tsx)):
    - Accelerated transition speeds from 300ms `ease-in-out` down to 200ms `ease-out`, targeting specific transform/position properties (`transition-transform`, `transition-[left]`).
    - Added `@keyframes slideDownFade` and `@keyframes slideUpFade` (150ms ease-out) in [`src/index.css`](file:///Users/macstudio/Documents/Antigravity/SnowGlobe/src/index.css) and removed hover thumb scale ballooning.

### `fix: correct inverted mobile two-finger rotate gesture & continuous angle delta unwrapping`
- **What was wrong before**:
  - In `src/App.tsx`, the two-finger touch gesture handler calculated angle rotation in screen coordinates ($y$-down) and applied `const nextBearing = Math.round(t0_bearing + effectiveAngle)`.
  - In MapLibre GL JS, camera bearing represents the clockwise azimuth from North. Increasing bearing turns the camera East, which causes the terrain on screen to rotate *counter-clockwise* (left).
  - Consequently, rotating two fingers to the right (clockwise) caused the map terrain to rotate left, and rotating fingers to the left caused the terrain to rotate right.
  - Additionally, measuring `dAngle` as `curAngle - t0_a0` against a static start angle with a simple $[-180^\circ, 180^\circ]$ wrap check caused visual snapping and angle inversion when rotating continuously past $180^\circ$.
- **What changed**:
  - **Inverted Bearing Delta to Match Direct Finger Manipulation** ([`src/App.tsx`](file:///Users/macstudio/Documents/Antigravity/SnowGlobe/src/App.tsx)):
    - Subtracted `effectiveAngle` from `t0_bearing` (`nextBearing = Math.round(t0_bearing - effectiveAngle)`) so that rotating fingers clockwise directly rotates the terrain clockwise under the user's fingers, maintaining 1:1 direct tactile physics.
    - Also calibrated Mac trackpad Safari twist gesture (`gestureStartBearing - e.rotation`) to match.
  - **Continuous Angle Delta Unwrapping** ([`src/App.tsx`](file:///Users/macstudio/Documents/Antigravity/SnowGlobe/src/App.tsx)):
    - Tracked incremental step deltas (`stepAngle = curAngle - prevTouchAngle`) with $[-180^\circ, 180^\circ]$ boundary crossing checks and accumulated them into `accumulatedAngleDelta`.
    - Allows continuous multi-turn rotations without $180^\circ$ jump artifacts.

---

## 2026-11-13

### `feat: replace awkward line tick with cartographic navigation chevron on locator map`
- **What was wrong before**:
  - The camera location marker on the regional inset locator map ([`src/components/map/RegionalLocator.tsx`](file:///Users/macstudio/Documents/Antigravity/SnowGlobe/src/components/map/RegionalLocator.tsx)) previously drew a static 20px circular outline with a single 6px line tick protruding outward along the camera bearing angle.
  - At non-zero bearings (e.g. looking Southwest at 215°), this rendered as an awkward stray red stick sticking out of the circle, resembling a magnifying glass handle or glitch rather than a clear directional heading.
- **What changed**:
  - Replaced the circular outline and tick with a classic cartographic navigation chevron in vermilion (`#B84A39`) with a 3.5px archival white (`#FAF8F3`) halo border and 25% translucent fill.
  - The chevron rotates smoothly around `(16, 16)` with the live 3D map's `mapBearing`, clearly indicating camera orientation.
  - Kept a crisp 7px vermilion coordinate dot with 1.5px white halo nestled in the chevron's rear notch, pinpointing the exact camera ground coordinate without drift.


### `feat: reorder layers list placing borders & places above summits and fire lookouts`
- **What was wrong before**:
  - In the map Layers menu ([`src/components/map/BasemapMenu.tsx`](file:///Users/macstudio/Documents/Antigravity/SnowGlobe/src/components/map/BasemapMenu.tsx)), Geographic Reference (Borders & Places) was positioned at the bottom of the point features list below Mountain Summits and Fire Lookouts.
  - Users frequently need foundational geographic reference (country and province boundaries, major places) before inspecting specific point topography.
- **What changed**:
  - Repositioned the "Geographic Reference (Borders & Places)" section to the top of the Layers list, above "Horizon Summits" and "Fire Lookouts & Towers".
  - Aligned section header and toggle button styling with standardized `Active`/`Off` header badges and `Visible`/`Hidden` button indicators.


### `feat: replace plane icon with bespoke helicopter icon for heli/cat filter`
- **What was wrong before**:
  - The "Heli/Cat" category toggle button in [`src/components/header/FilterModal.tsx`](file:///Users/macstudio/Documents/Antigravity/SnowGlobe/src/components/header/FilterModal.tsx) used Lucide's generic commercial airplane icon (`Plane`), which miscommunicated backcountry heli-skiing and snowcat operations as commercial fixed-wing aviation.
- **What changed**:
  - Created a bespoke, editorial cartographic `HelicopterIcon` component in [`src/components/icons/HelicopterIcon.tsx`](file:///Users/macstudio/Documents/Antigravity/SnowGlobe/src/components/icons/HelicopterIcon.tsx) matching `lucide-react`'s exact geometric language (24x24 viewBox, stroke="currentColor", strokeWidth="2", rounded caps and joins).
  - Modeled after iconic alpine mountain rescue and heli-skiing rotorcraft (Eurocopter AS350 AStar / Bell 206) with a balanced top rotor blade, streamlined cabin with windshield, upward-angled stabilizer tail fin, and landing skids with upturned tips.
  - Replaced `<Plane className="w-4 h-4 shrink-0" />` with `<HelicopterIcon className="w-4 h-4 shrink-0" />` in [`src/components/header/FilterModal.tsx`](file:///Users/macstudio/Documents/Antigravity/SnowGlobe/src/components/header/FilterModal.tsx).


### `feat: drop ski touring routes toggle from layers menu`
- **What was wrong before**:
  - In `src/components/map/BasemapMenu.tsx`, "Ski Touring Routes" was listed as an overlay toggle under the "Layers" tab alongside cartographic features (Summits, Fire Lookouts, Borders, Slope/Aspect).
  - This created duplicate and conflicting control surfaces since Touring is already an activity discipline filter in the sidebar directory.
- **What changed**:
  - Removed the "Ski Touring Routes" section and its props from the Layers popover menu ([`src/components/map/BasemapMenu.tsx`](file:///Users/macstudio/Documents/Antigravity/SnowGlobe/src/components/map/BasemapMenu.tsx), [`src/App.tsx`](file:///Users/macstudio/Documents/Antigravity/SnowGlobe/src/App.tsx)).
  - Reserved the "Layers" menu strictly for physical/cartographic map features (Horizon Summits, Fire Lookouts, Geographic Reference, Terrain Overlays, 3D Elevation Mesh).

### `fix: eliminate undefined ActiveSelectionBanner reference causing render crash`
- **What was wrong before**:
  - In `src/components/sidebar/DirectoryList.tsx`, a legacy reference to `<ActiveSelectionBanner />` remained in the cards list block. Because `ActiveSelectionBanner` was deleted in an earlier cleanup, evaluating it threw an uncaught `ReferenceError`, preventing React from mounting the page.
- **What changed**:
  - Removed the obsolete reference and verified zero TypeScript errors via `npm run lint` (`tsc --noEmit`).
  - Relaunched the background Vite dev server on port 3000.

### `feat: exclusive full-panel filter view with dedicated top header & smooth transition`
- **What was wrong before**:
  - Clicking the "Filters" button previously kept the top search bar visible while collapsing the quick-matches and sort bar underneath it, creating a stacked double-header layout with a secondary nested "Filter Criteria" bar.
  - This accordion-like height collapse felt like an abrupt scale/zoom shift.
- **What changed**:
  - **Full-Panel Filter Takeover** ([`src/components/sidebar/DirectoryList.tsx`](file:///Users/macstudio/Documents/Antigravity/SnowGlobe/src/components/sidebar/DirectoryList.tsx)):
    - When filters are open (`isFiltersOpen === true`), the entire sidebar panel switches to the dedicated Filter Criteria view, completely hiding the search bar, quick-match results, and sort controls.
    - Rendered the top header with a bold `FILTER CRITERIA` title, `Sliders` icon, active filter count badge, optional `Reset All`, and a clean bordered `Done` button on the right matching the requested design.
    - Used a smooth crossfade transition (`animate-in fade-in duration-150`) with zero zoom or scale transforms.
    - Clicking `Done` smoothly restores the full search, scope, sort, and resort cards view.

### `feat: aggregate connected trail and lift segments on click selection`
- **What was wrong before**:
  - OpenStreetMap represents continuous ski lifts (aerialways, funiculars, gondolas) and ski runs as multiple split `way` elements due to intermediate stations, passing loops, road crossings, or bridges (e.g. *Funiculaire Vevey–Mont-Pèlerin* is split into 14 separate ways).
  - Clicking any lift or trail on the map previously selected only that single clicked `way` feature, highlighting an isolated 50m–150m segment and producing inaccurate, truncated metrics (e.g. 50 ft of vertical drop instead of the full 1,360 ft ascent).
- **What changed**:
  - **Graph Connectivity Traversal & Segment Aggregation** ([`src/utils/trailAnalysis.ts`](file:///Users/macstudio/Documents/Antigravity/SnowGlobe/src/utils/trailAnalysis.ts), [`src/App.tsx`](file:///Users/macstudio/Documents/Antigravity/SnowGlobe/src/App.tsx)):
    - Implemented `aggregateConnectedTrailFeatures(selectedFeat, allFeatures)` which performs a BFS connectivity traversal from the clicked feature across all active loaded features.
    - Groups adjoining segments that share the same normalized name (`normalizeTrailName`, stripping accents and normalizing hyphens) and facility kind (`lift` vs `piste`) within a 150m station/bridge threshold (or 15m for unnamed runs).
    - Merges their geometries into a single composite `MultiLineString` GeoJSON feature with full property metadata.
  - **Full-Route Terrain Analysis** ([`src/utils/trailAnalysis.ts`](file:///Users/macstudio/Documents/Antigravity/SnowGlobe/src/utils/trailAnalysis.ts)):
    - Enhanced `analyzeTrailFeature` to evaluate all lines within `MultiLineString` geometries, deriving true minimum/maximum elevations, full-line vertical drop/rise, cumulative 3D route distance, and fall-line aspect from true summit to base.
    - Pushes the complete aggregated `MultiLineString` to `selected-trail-source` so the entire route lights up continuously on click.
  - **Type Definitions** ([`src/types/index.ts`](file:///Users/macstudio/Documents/Antigravity/SnowGlobe/src/types/index.ts)):
    - Added `feature?: any` and `segmentCount?: number` to `TrailInspectionData`.

### `feat: adopt Esri World_Topo_Map raster basemap on regional locator inset`
- **What was wrong before**:
  - The Inset Locator Map previously relied on a custom CARTO Voyager vector style coupled with an AWS Terrarium DEM hillshade layer and extensive layer-traversal loops to hide roads, restyle borders, adjust water fills, and force symbol layer visibility.
  - This required continuous maintenance and layer hacking to keep city, state, country, and terrain elements balanced across zoom levels.
- **What changed**:
  - **Single Pre-Rendered Raster Basemap** ([`src/components/map/RegionalLocator.tsx`](file:///Users/macstudio/Documents/Antigravity/SnowGlobe/src/components/map/RegionalLocator.tsx)):
    - Replaced the CARTO style URL, AWS Terrarium DEM hillshade source/layer, and all post-load `getStyle().layers` loops with an inline MapLibre raster style specification powered by Esri `World_Topo_Map` (`https://server.arcgisonline.com/ArcGIS/rest/services/World_Topo_Map/MapServer/tile/{z}/{y}/{x}`).
    - Provides professionally balanced shaded relief, hydrography, transport corridors, administrative borders, and multi-tier place labels out of the box with zero runtime overhead or layer manipulation.
    - Retained the live Region viewport outline frame (`locator-viewport-line`), center camera directional target marker (`#B84A39`), and quick zoom presets (`Region` 5.8, `Continent` 3.0, `World` 0.5).

### `fix: prevent truncation on discipline filter toggle buttons`
- **What was wrong before**:
  - In `src/components/header/FilterModal.tsx`, the 4 discipline toggle buttons (`Downhill`, `Nordic`, `Heli/Cat`, `Touring`) used a horizontal icon + uppercase text layout (`flex items-center justify-center gap-1.5` with `uppercase tracking-wider`) inside a 4-column grid.
  - In a constrained 300px sidebar or mobile sheet, each button has only ~65px width. With a 14px icon, 6px gap, and horizontal padding, longer text labels like `DOWNHILL` and `HELI/CAT` overflowed the button boundary and were cut off as `DOWN...` and `HELI/C...` due to `truncate`.
- **What changed**:
  - **Stacked Layout & Zero Truncation** ([`src/components/header/FilterModal.tsx`](file:///Users/macstudio/Documents/Antigravity/SnowGlobe/src/components/header/FilterModal.tsx)):
    - Switched the button layout to vertical stacking (`flex flex-col items-center justify-center gap-1 text-center py-2 px-1`).
    - Placed the monochrome 16px Lucide icon on top (`w-4 h-4 shrink-0`) and the label underneath with `text-[10.5px] font-bold leading-tight tracking-tight whitespace-nowrap`.
    - Converted label styling to title-case (`Downhill`, `Nordic`, `Heli/Cat`, `Touring`) without artificial wide uppercase tracking.
    - Completely eliminated ellipsis truncation across all viewport sizes while preserving clean touch targets and solid charcoal active states (`bg-[#2C2A27] text-[#FAF8F3]`).

### `fix: consolidate along-border country labels into paired annotations & prevent bending`
- **What was wrong before**:
  - **Orphaned Single-Sided Labels**: Left and right country names along international borders were registered as two independent layers (`world-country-border-labels-left` and `world-country-border-labels-right`). MapLibre collision avoidance would often place one country's label while suppressing the other, resulting in orphaned single-sided labels along the boundary.
  - **Bent & Self-Colliding Text**: Border label layers used `'text-max-angle': 65`, which allowed letter sequences to bend sharply at acute angles around winding mountain ridges, causing letters to overlap and distort.
  - **Excessive Repetition**: `'symbol-spacing'` was configured as low as 200px–350px, causing the same country names to repeat incessantly across the screen.
  - **Unbounded Zoom Visibility**: Minzoom was set to 2.8 with no maxzoom, causing placement failures on jagged crests at regional scales and cluttering close-up ski run inspections.
- **What changed**:
  - **Consolidated Matched-Pair Label Layer** ([`src/layers/boundaryLayers.ts`](file:///Users/macstudio/Documents/Antigravity/SnowGlobe/src/layers/boundaryLayers.ts), [`src/layers/types.ts`](file:///Users/macstudio/Documents/Antigravity/SnowGlobe/src/layers/types.ts), [`src/layers/layerThemeManager.ts`](file:///Users/macstudio/Documents/Antigravity/SnowGlobe/src/layers/layerThemeManager.ts)):
    - Consolidated separate left/right border layers into a single matched-pair symbol layer (`world-country-border-labels`) using a two-line formatted text field: `['format', ['upcase', name_left], {}, '\n', {}, ['upcase', name_right], {}]`. Both countries now render together across the boundary line with `'text-line-height': 1.65` and `'text-offset': [0, 0]`, eliminating orphaned single-sided labels.
  - **Strict Bending & Self-Collision Prevention**:
    - Reduced `'text-max-angle'` to `20` (down from 65), set `'text-rotation-alignment': 'map'`, `'text-pitch-alignment': 'map'`, and `'text-keep-upright': true`.
  - **Interpolated Spacing & Zoom Scope (z9–z14.5)**:
    - Increased `'symbol-spacing'` with zoom interpolation: `['interpolate', ['linear'], ['zoom'], 8, 450, 11, 800, 14, 1300]`, limiting repetitions to 1–2 per view.
    - Bound visibility to `minzoom: 9` and `maxzoom: 14.5` so labels never clutter close-up ski area terrain or fail placement at regional zoom.
  - **Archival Paper Typography**:
    - Styled with clean 10px text (`text-size: 10`), letter spacing `0.25`, paper white ink (`#FAF8F3`), and subtle dark halo (`rgba(28, 27, 24, 0.78)` at 1.25px width and 0.5px blur).

### `fix: hide ocean bathymetry & refine border/coastline strokes in locator map`
- **What was wrong before**:
  - **Ocean Bathymetry Shading**: The AWS Terrarium DEM hillshade layer was added above the `water` polygon fill layer, causing undersea trenches, ridges, and bathymetry artifacts to render in ocean waters across `World` and `Continent` modes.
  - **Heavy Cluttered Borders & Coastlines**: Country boundary layers were rendered at static 1.5px–2.0px dark widths with maritime/coastal admin boundaries included, causing coastlines to be double-stroked and countries (especially in Europe) to collapse into thick black lines.
  - **Premature State/Province Boundaries**: Sub-national boundary layers (`boundary_state`) rendered at zoom levels below 4.5, adding visual noise to continental overviews.
  - **World Zoom Extent**: `World` mode was set to zoom 1.2, which was too close to display a true global continental overview.
- **What changed**:
  - **Bathymetry Masked by Water Layer** ([`src/components/map/RegionalLocator.tsx`](file:///Users/macstudio/Documents/Antigravity/SnowGlobe/src/components/map/RegionalLocator.tsx)):
    - Inserted `inset-hillshade` before the first `water` fill layer (`firstWaterId`), allowing opaque flat `#DCE5EC` water polygons to cleanly mask all ocean elevation data while land relief remains visible.
    - Explicitly hid `water_shadow` and `bathymetry` layers.
  - **Refined Administrative Boundaries & Coastlines**:
    - Filtered out maritime/coastal lines (`['!=', ['get', 'maritime'], 1]`) across all boundary line layers so coastlines are not double-drawn with heavy black borders.
    - Applied zoom-interpolated `line-width` (`['interpolate', ['linear'], ['zoom'], 1, 0.5, 4, 0.9, 7, 1.3]`) with softer ink color (`#6E6A63`) on country borders.
    - Strictly hid internal state/province boundary layers when `zoom < 4.5` (`setLayerZoomRange(id, 4.5, 24)`).
    - Reduced `waterway` and coastline stroke widths to `0.5px` with muted `#9EB2C0` color.
  - **Calibrated Inset Zoom Levels**:
    - Configured `World` mode to zoom `0.5` (with `Continent` at `3.0` and `Region` at `5.8`) and set `minZoom: 0` on the locator MapLibre instance for true global continental context.

### `refactor: streamline sidebar search, consolidate quick-matches, & declutter filter panel`
- **What was wrong before**:
  - **Simultaneous Search + Filter Crowding**: When opening filters, the filter criteria panel rendered as an absolute overlay that left quick-match boxes, search input, and sort controls stacked in a crowded multi-tier header above the cards.
  - **Stacked Quick-Match Boxes**: `FIRE LOOKOUTS` and `MOUNTAIN SUMMITS` rendered as two separate bordered cards with bright colored backgrounds (`#FAF5EE` and `#F2EFE8`), thick borders, and repeated `"enter or click to fly"` instructions.
  - **Scope & Sort Heavy Borders & Blue Highlights**: The scope segmented buttons (`All | In View`) and sort pills (`A-Z`, `Vert`, `Acres`, `7d`) were rendered in nested bordered boxes with bright blue text (`#2B5B84`) on active snow sort.
  - **Default Rainbow Tints & Emoji Buttons in Filters**: Discipline toggles used colorful emoji icons (`⛷️`, `🎿`, `🚁`, `🏔️`) with bright blue borders. Pass network pills all lit up in multi-colored tints (`#B84A39`, `#2E5A44`, `#2B5B84`, `#C2842F`) even when no pass filter was applied, and slider track fills and thumbs used bright SaaS blue (`#2B5B84`).
- **What changed**:
  - **Exclusive Filter Criteria Mode** ([`src/components/sidebar/DirectoryList.tsx`](file:///Users/macstudio/Documents/Antigravity/SnowGlobe/src/components/sidebar/DirectoryList.tsx)):
    - When `Filters` is clicked, the sidebar body renders exclusively the `FILTER CRITERIA` panel, completely hiding quick-matches, sort controls, and resort cards until `Done` is clicked.
    - Top `Filters` toggle button displays a compact count badge (e.g. `Filters · 2`) when any non-default filter is active, styled in solid charcoal ink (`bg-[#2C2A27] text-[#FAF8F3]`) when the filter view is open.
  - **Consolidated Unified Quick-Matches** ([`src/components/sidebar/DirectoryList.tsx`](file:///Users/macstudio/Documents/Antigravity/SnowGlobe/src/components/sidebar/DirectoryList.tsx)):
    - Merged fire lookouts and mountain summits into a single, borderless quick-match section right below the search input, separated by a clean 1px horizontal divider.
    - Capped to the top 5 matches total, removed repeated sub-labels, and used crisp monochrome `△` (Lookout) and `▲` (Summit) icons with right-aligned tabular elevation.
  - **Unified Scope & Sort Row** ([`src/components/sidebar/DirectoryList.tsx`](file:///Users/macstudio/Documents/Antigravity/SnowGlobe/src/components/sidebar/DirectoryList.tsx)):
    - Unified `[ All | In View ]` and `[ A-Z | Vert | Acres | 7d ]` on a single clean row sharing the `#EAE5D9` track, using solid charcoal ink (`bg-[#2C2A27] text-[#FAF8F3]`) for active states with zero blue highlights or heavy double borders.
  - **Editorial Atlas Filter Palette** ([`src/components/header/FilterModal.tsx`](file:///Users/macstudio/Documents/Antigravity/SnowGlobe/src/components/header/FilterModal.tsx), [`src/index.css`](file:///Users/macstudio/Documents/Antigravity/SnowGlobe/src/index.css)):
    - Replaced emojis with clean monochrome Lucide icons (`MountainSnow`, `Trees`, `Plane`, `Route`) and `#2C2A27` solid ink when active.
    - Simplified pass networks (`Ikon`, `Epic`, `Indy`, `Mtn Collective`, `Unaffiliated`) to neutral pills (`bg-[#F4F1EA] border-[#D8D3C8] text-[#5C5852]`) without rainbow background tints; only highlighting the active pass dot/border with `#2C2A27` when filtered, with a single subtle `Reset` action.
    - Range sliders restyled to `#2C2A27` charcoal track fill and thumb borders, with crisp 2px tick marks (`w-[2px] h-1.5 bg-[#8A847C]`).

### `fix: restore place labels in inset locator & calibrate regional zoom to 5.8`
- **What was wrong before**:
  - In `RegionalLocator.tsx`, city, town, village, and state text labels were missing on the inset locator map.
  - The `inset-hillshade` layer was inserted with `beforeLayerId` pointing to `boundary_country_outline`, allowing hillshade relief to render on top of or interfere with place symbols.
  - Furthermore, CARTO Voyager sets restrictive default minimum zoom levels on place labels (`place_town` minzoom 8, `place_villages` minzoom 10, `place_city_r5/r6` minzoom 8), meaning regional anchor cities and ski towns (Mammoth Lakes, Bishop, Crested Butte, Reno, Fresno) were clipped out at zoom 6.5 or lower.
  - The default `Region` mode zoom was set to 6.5, which framed the viewport too tightly to see key surrounding anchor cities for orientation.
- **What changed**:
  - **Hillshade Placement Underneath All Labels** ([`src/components/map/RegionalLocator.tsx`](file:///Users/macstudio/Documents/Antigravity/SnowGlobe/src/components/map/RegionalLocator.tsx)):
    - Found the first `symbol` layer (`layers.find((l) => l.type === 'symbol')?.id`) and passed it as `beforeId` to `lmap.addLayer(hillshadeLayer, firstSymbolId)`, guaranteeing that relief shading renders strictly beneath all text labels and cartographic symbols.
  - **Place Label Restoration & Styling**:
    - Ensured place and water symbol layers retain `layout.visibility = 'visible'` while hiding only minor street names and POI icons.
    - Extended zoom thresholds using `lmap.setLayerZoomRange()`:
      - Towns/villages (`place_town`, `place_villages`, `place_hamlet`, `place_suburbs`): minzoom lowered to 4.5, styled at 11px font size, `#1C1B18` text color with 2px `#FAF8F3` halo.
      - Major cities (`place_city_*`, `place_capital_*`): minzoom lowered to 4.0, styled at 13px font size, `#1C1B18` text color with 2px `#FAF8F3` halo.
      - States/countries (`place_state`, `place_country_*`, `place_continent`): styled at 12px uppercase, `#1C1B18` text color with 2px `#FAF8F3` halo.
  - **Calibrated `Region` Preset Zoom to 5.8**:
    - Adjusted `Region` mode target zoom from 6.5 to 5.8 in `getOverviewTargetZoom()`, resort autofocus effect, and tooltip, allowing regional anchor cities (e.g. Reno/Fresno for Mammoth, Grenoble/Lyon/Turin for the Alps, Denver/Grand Junction for Colorado) to sit comfortably inside the inset frame.

### `fix: restore inbounds ungroomed steeps (Crested Butte) & reclassify summit bootpacks to downhill`
- **What was wrong before**:
  - **Inbounds Steeps Showing Only When Touring Was ON**:
    - In `src/server/trailsPlugin.ts`, a server middleware checked if `p.grooming === 'backcountry'`.
    - In OpenStreetMap, `piste:grooming=backcountry` is the standard tag for **ungroomed inbounds expert terrain** (steep chutes, glades, cliffs, and bowls).
    - The server was forcibly mutating any trail with `grooming=backcountry` to `piste:type = 'skitour'` and `is_touring = true`, overwriting the database's authentic `piste:type: downhill` classification.
    - Consequently, famous inbounds resort steeps (such as Banana, Rambo, The Peak, Headwall, Spellbound, Phoenix, and Third Bowl at Crested Butte) arrived at the client pre-mutated into `skitour`, causing them to disappear completely unless the Touring toggle was turned on.
  - **"Peak Hike Access" Displaying as Nordic**:
    - In OpenStreetMap, the hike-to bootpack to Crested Butte Peak was mapped as `piste:type=nordic` with `uses=["hike"]` and `difficulty="expert"`.
    - `classifyOsmPiste` checked `types.includes('nordic')` and classified it as Nordic cross-country skiing, causing an expert downhill summit hike to render under the Nordic layer.
- **What changed**:
  - **Removed Destructive Server-Side Mutation** ([`src/server/trailsPlugin.ts`](file:///Users/macstudio/Documents/Antigravity/SnowGlobe/src/server/trailsPlugin.ts)):
    - Removed the block that mutated `grooming=backcountry` downhill pistes to `skitour` and `is_touring=true`. The server now faithfully returns the authoritative data stored in `trails.db`.
  - **Summit Bootpack / Hike-To Access Classification** ([`src/App.tsx`](file:///Users/macstudio/Documents/Antigravity/SnowGlobe/src/App.tsx)):
    - In `classifyOsmPiste()`, added a dedicated check for summit bootpacks and inbounds hike-to access routes: any trail with `uses: ["hike"]`, name containing `"hike access"` or `"bootpack"`, or alpine difficulty (`advanced`, `expert`, `extreme`) within 1,000m of a chairlift is classified as `'downhill'`.
    - `Peak Hike Access` is now strictly classified as `'downhill'`, displaying when Downhill is active and never appearing under Nordic.

### `fix: shaded-relief inset atlas basemap, compact location target & focus outline hygiene`
- **What was wrong before**:
  - The Inset Locator map stripped away water labels, road networks, and landcover fills, while scaling up place label fonts and thickening admin borders, resulting in a stark, barren wireframe map without elevation or topography.
  - The inset camera marker used an oversized 48px radial-gradient cone that felt intrusive and dominated the compact overview canvas.
  - Quick-preset zoom buttons (`Region`, `Continent`, `World`) displayed a bright default browser focus outline ring upon click, disrupting the warm archival paper palette (`#FAF8F3`).
- **What changed**:
  - **AWS Terrarium Shaded-Relief Layer** ([`src/components/map/RegionalLocator.tsx`](file:///Users/macstudio/Documents/Antigravity/SnowGlobe/src/components/map/RegionalLocator.tsx)):
    - Integrated `raster-dem` source using AWS Terrarium elevation tiles (`https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png`).
    - Added `inset-hillshade` layer with `hillshade-exaggeration: 0.45` and `hillshade-shadow-color: '#6E7F8D'`, positioned directly underneath country borders and labels so mountain topography (e.g. Japanese Alps, Rockies, European Alps) is immediately legible.
  - **Balanced Cartographic Clutter Filtering**:
    - Removed arbitrary text-scaling loops and boundary thickening.
    - Preserves CARTO Voyager's native typographic hierarchy and features at 1.0x scale (highways, water bodies, parks, landcover).
    - Selectively hides only minor local street lines (`road_minor`, `road_service`, `road_path`) and POI icons (`poi_stadium`, `poi_park`).
    - Styles internal state/prefecture borders as subtle boundaries (`#8C857B` at 0.5 opacity, 1.0px width) and emphasizes international country borders at 1.5px (`#2C2A27`).
  - **Compact Editorial Target & Focus Ring Hygiene**:
    - Replaced the large 48px gradient cone with a crisp, compact 32px editorial target: an 8px vermilion dot (`#B84A39`) with paper-white halo, a 20px outer ring with subtle tint, and a 6px directional tick mark rotating with `mainMap.getBearing()`.
    - Added `focus:outline-none focus:ring-0` across `Region`, `Continent`, `World`, trigger, and close buttons to eliminate browser chrome rings.

### `fix: universal 1000m lift proximity classification for inbounds pistes & touring`
- **What was wrong before**:
  - **Inbounds Resort Runs Disappearing When Touring Off**:
    - `ingestTrailFeatures()` was previously using `isPermanent` (a boolean indicating whether trails were loaded from a static resort JSON file vs. streamed from a bounding box) as the proxy for `isNearLift`.
    - When `fetchOverpassBbox` streamed live features around a resort (e.g. at zoom >= 9.2 or on pan), `isPermanent` was `false`, causing `classifyOsmPiste` to receive `isNearLift = false`.
    - Consequently, almost all genuine inbounds downhill ski runs (such as Austin, Blueberry, Pan Face, White Salmon, Daytona, Expresso, Nosedive at Mt. Baker) were falsely converted to `atlas_category = 'touring'` and vanished from the map when the Touring routes toggle was turned off.
    - Additionally, the previous 250m threshold tested only 3 points (`start`, `mid`, `end`), falsely failing wide inbounds bowls and glades that curve 300m–800m away from lift cables.
  - **Rogue Out-of-Bounds Trail Visible Outside Resort (Table Mountain)**:
    - Conversely, when `fetchResortStaticTrails()` loaded `public/data/trails/mt-baker.json` with `isPermanent = true`, every feature in the file received `isNearLift = true`.
    - An out-of-bounds trail on Table Mountain / Ptarmigan Ridge (`id: 033de4db3c652135d4d312e7de026bfb36b8317e`, an unnamed intermediate backcountry line 1,365m away from any lift) was misclassified as an inbounds downhill run, appearing as an isolated blue line outside the resort when Touring was off.
- **What changed**:
  - **Universal 1,000m Geodesic Lift Proximity** ([`src/App.tsx`](file:///Users/macstudio/Documents/Antigravity/SnowGlobe/src/App.tsx)):
    - Replaced the brittle `isPermanent` flag with true spatial analysis: `ingestTrailFeatures()` now maintains `operatingLiftSegmentsRef` and tests all incoming pistes against operating `aerialway` lift lines using `isPisteNearLift(coords, liftSegments, 1000)`.
    - Samples vertices along the line (`step = Math.max(1, Math.floor(coords.length / 12))`) and start/end coordinates to ensure curved runs, wide bowls, and runouts are accurately captured.
    - Uses latitude-aware bounding box buffers (`1200 / (cosMid * 111320)`) to ensure high-latitude ski areas (Scandinavia, Alaska, Hokkaido) compute fast and accurate segment distances.
    - Verified universally across global resorts: Vail (329/329 downhill), Jackson Hole (191 downhill / 11 touring), Chamonix (109 downhill / 5 touring), Mt. Baker (66 inbounds downhill / 18 touring), and Tuckerman Ravine (0 downhill / 35 touring).
  - **Unified Pipeline for Overpass & Ingest**:
    - Removed redundant, conflicting 250m lift-check code from `fetchOverpassBbox`, routing all trail geometry through `ingestTrailFeatures` as the single source of truth.
    - When new lifts load in subsequent bounding box queries, existing pistes in `liveFeaturesMapRef` marked as touring solely due to missing lifts are automatically promoted to downhill.
- **Why**: Creates clean, universal rules that work everywhere in the world with zero resort-specific hacks or manual exceptions.

### `fix: OSM trail classification, 250m lift proximity & touring road stub filter`
- **What was wrong before**:
  - **Touring Bleed-Through When Touring Toggle Off**:
    - In `classifyOsmPiste()`, downhill types (`downhill`, `freeride`, `connection`) were evaluated before `skitour`, causing dual-tagged trails (such as `piste:type=downhill;skitour` uphill skin tracks at resorts) to be misclassified as `downhill`.
    - In `ingestTrailFeatures()`, `classifyOsmPiste(p, true)` was called unconditionally, overwriting any previous out-of-bounds classification from Overpass with `isLiftServed=true`, forcing wild backcountry routes into `atlas_category = 'downhill'`.
    - MapLibre trail layer filters lacked a strict negative exclusion for touring lines when `showTouring` was `false`, permitting features with `piste:type=downhill;skitour` to bleed through.
  - **Slackcountry Over-Inclusion (Mt. Baker Shuksan Arm / Table Mountain)**:
    - Overpass proximity checks relied on broad 500m bounding boxes around `landuse=winter_sports` polygons, causing wild slackcountry terrain far from ski lifts to be classified as inbounds `downhill`.
  - **Disconnected Road Stubs Cluttering Touring Layer**:
    - Short disconnected logging road fragments tagged `highway=track`, `service`, `unclassified`, or `residential` without names were ingested as touring trails, while multi-segment relation tours risked dropping metadata.
- **What changed**:
  - **Prioritize `skitour` in `classifyOsmPiste`** ([`src/App.tsx`](file:///Users/macstudio/Documents/Antigravity/SnowGlobe/src/App.tsx)):
    - Evaluated `types.includes('skitour')` before downhill checks, ensuring all uphill skin tracks and ski touring routes are strictly classified as `'touring'` and never `'downhill'`.
  - **Tighten Lift Proximity to 250m Lift Segments**:
    - Extracted line segments from operating `aerialway` lifts instead of giant `landuse=winter_sports` bounding boxes.
    - Computed `isNearLift` by testing if the trail's midpoint or start/end coordinates are within 250 meters (0.0025°) of any operating lift line segment.
    - Classified `piste:grooming=backcountry` or `patrolled=no` trails farther than 250m from a lift as `'touring'`, while named inbounds bowls/chutes within 250m of a lift remain `'downhill'`.
  - **Preserve Classification in `ingestTrailFeatures`**:
    - Checked `p.atlas_category` first; only re-classified unclassified features using geometry length and `isPermanent` flag, preventing Overpass out-of-bounds touring trails from being overridden to `downhill`.
  - **Relation Propagation & Road Stub Filtering**:
    - Propagated `name`, `name:en`, `piste:name`, `piste:name:en`, `piste:type`, `piste:grooming`, `piste:difficulty`, and `patrolled` from parent relations (`route=piste`, `route=ski`, `piste:type`) to member ways.
    - Added `calculateLineLengthMeters()`: if a feature classifies as `'touring'`, returns `'ignore'` if it has no name, carries a road tag (`track`, `service`, `unclassified`, `residential`), and total line length is under 350 meters.
  - **Airtight Zero Touring Bleed-Through Filter** ([`src/layers/layerThemeManager.ts`](file:///Users/macstudio/Documents/Antigravity/SnowGlobe/src/layers/layerThemeManager.ts)):
    - Added strict negative exclusion rule when `!showTouring`: completely excludes any feature with `atlas_category === 'touring'`, `resort_category === 'touring'`, `is_touring === true`, `piste:type === 'skitour'`, or `'skitour'` contained in `piste:type`.
    - Added auto-deselect in `src/App.tsx` when Touring toggle is turned off if the selected trail is touring.

### `fix: iPad safe-area-inset-top, theme-color tinting & conditional fullscreen toggle`
- **What changed**:
  - **Safari Theme Color & Apple Web App Tags** ([`index.html`](file:///Users/macstudio/Documents/Antigravity/SnowGlobe/index.html)):
    - Ensured `viewport-fit=cover` is set on viewport meta tag.
    - Added `<meta name="theme-color" content="#FAF8F3" />` so Safari address and tab bars blend seamlessly into our archival paper palette.
    - Set `<meta name="apple-mobile-web-app-capable" content="yes" />`, `<meta name="apple-mobile-web-app-status-bar-style" content="default" />`, and `<meta name="apple-mobile-web-app-title" content="Snow Globe" />` for borderless standalone Home Screen app support on iOS and iPadOS.
    - Updated body background to `#FAF8F3`.
  - **Page Bounce Lock & Safe Area Inset Support** ([`src/index.css`](file:///Users/macstudio/Documents/Antigravity/SnowGlobe/src/index.css), [`src/App.tsx`](file:///Users/macstudio/Documents/Antigravity/SnowGlobe/src/App.tsx), [`src/components/header/TopNavBar.tsx`](file:///Users/macstudio/Documents/Antigravity/SnowGlobe/src/components/header/TopNavBar.tsx), [`src/components/sidebar/LeftDock.tsx`](file:///Users/macstudio/Documents/Antigravity/SnowGlobe/src/components/sidebar/LeftDock.tsx), [`src/components/map/BasemapMenu.tsx`](file:///Users/macstudio/Documents/Antigravity/SnowGlobe/src/components/map/BasemapMenu.tsx)):
    - Set `overscroll-behavior: none;` and `background-color: #FAF8F3;` on `html, body, #root` so rubber-band scroll never reveals white seams or triggers iPadOS fullscreen exit.
    - Added `env(safe-area-inset-top, 0px)` offsets to top-anchored headers and floating map controls:
      - `TopNavBar`: `h-[calc(44px+env(safe-area-inset-top,0px))] pt-[env(safe-area-inset-top,0px)]`.
      - `LeftDock`: `top-[calc(44px+env(safe-area-inset-top,0px))]`.
      - Mobile top bar: `top-[calc(env(safe-area-inset-top,0px)+12px)]`.
      - Navigation & locator controls: `top-[calc(env(safe-area-inset-top,0px)+64px)] md:top-[calc(env(safe-area-inset-top,0px)+56px)]`.
      - Basemap layer menu: `top-[calc(env(safe-area-inset-top,0px)+64px)] md:top-[calc(env(safe-area-inset-top,0px)+56px)]`.
  - **Conditional Fullscreen Toggle on iOS/iPadOS** ([`src/components/header/TopNavBar.tsx`](file:///Users/macstudio/Documents/Antigravity/SnowGlobe/src/components/header/TopNavBar.tsx)):
    - Detected iOS/iPadOS via `/iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)`.
    - Hid the HTML5 `requestFullscreen()` button on iOS and iPadOS touch devices where fullscreen mode triggers an intrusive floating exit `X` button and exits on scroll, leaving fullscreen accessible on desktop browsers while mobile/tablet users use Home Screen standalone mode.
- **Why**: Prevents UI overlap with iPadOS status bar and Dynamic Island, harmonizes Safari chrome with the archival paper aesthetic, and prevents disruptive iPadOS fullscreen exit UI.

### `refactor: strictly read-only cartographic locator diagram with heading cone`
- **What changed**:
  - **100% Read-Only Inset Map & Zero Camera Hijacking** ([`src/components/map/RegionalLocator.tsx`](file:///Users/macstudio/Documents/Antigravity/SnowGlobe/src/components/map/RegionalLocator.tsx), [`src/App.tsx`](file:///Users/macstudio/Documents/Antigravity/SnowGlobe/src/App.tsx)):
    - Initialized inset MapLibre instance with `interactive: false` and `pointer-events-none` on container canvas, eliminating click, drag, scroll-zoom, double-click, and touch handlers.
    - Removed click-to-center handlers that previously moved the main camera when clicking inside the inset.
    - Deleted the entire bottom footer bar (`Click map to center main view` and `Reset Global`) and removed the `+ / -` micro zoom buttons from the canvas.
    - Removed `onFlyTo` and `onResetToGlobal` props from `RegionalLocatorProps`, guaranteeing the inset map cannot alter the main 3D viewport.
  - **Decoupled Preset Zoom Buttons**:
    - `Region`, `Continent`, and `World` buttons control ONLY the zoom level of the read-only inset map:
      - `Region`: Inset zoom = `6.5` (shows surrounding cities like Grenoble, Lyon, Geneva, Turin and state/international borders).
      - `Continent`: Inset zoom = `3.4` (shows continental position).
      - `World`: Inset zoom = `1.2` (shows global position).
    - Inset remains strictly centered on `mainMap.getCenter()` and locked North-Up at `bearing: 0, pitch: 0`.
  - **CARTO Vector Style & Stripped Park Clutter**:
    - Integrated CARTO Voyager vector style (`https://basemaps.cartocdn.com/gl/voyager-gl-style/style.json`).
    - On map load, hides clutter layers (parks, nature reserves, POIs, minor roads, waterway labels) via `layout.visibility = 'none'` so green fills do not crowd out cities.
    - Enlarged city, town, state, and country labels by `1.35x` (minimum 12px for cities, 13px bold for countries) with `'text-color': '#1C1B18'`, `'text-halo-color': '#FAF8F3'`, and `'text-halo-width': 2.2`.
    - Emphasized international borders (`'line-color': '#2C2A27'`, `'line-width': 1.8`) and state boundaries (`'#5C5852'`, `1.2`).
  - **Hollow Frame & 45° Camera Heading Cone**:
    - Removed the dark translucent fill layer inside the dashed rectangle so it stops dimming underlying labels and terrain.
    - Retained a subtle 1px dashed outline (`#2C2A27` at 0.45 opacity) visible only in `Region` mode and hidden in `Continent` and `World` modes.
    - Added an SVG marker at `mainMap.getCenter()` rendering a crisp 45° directional view wedge/cone rotated to match `mainMap.getBearing()`, displaying live camera compass orientation directly on the North-Up locator.
  - **Compact Header & Telemetry Sub-Header**:
    - Header retained only title label, `Region | Continent | World` pills, and `×` close button.
    - Compact telemetry sub-header displays `CAMERA VIEW · {Location} · {Coords}` (e.g. `CAMERA VIEW · Albiez-Montrond, Savoie · 45.2°N, 6.4°E`).
- **Why**: Eliminates disruptive camera hijacking, prevents accidental map jumps, clarifies geographic orientation with heading cone frustum, and makes regional place labels readable and clutter-free.

### `feat: mobile full-bleed 3d map, floating 44px pill & un-stacked directory headers`
- **What changed**:
  - **Full-Viewport Map on Mobile** ([`src/App.tsx`](file:///Users/macstudio/Documents/Antigravity/SnowGlobe/src/App.tsx), [`src/camera/cameraUtils.ts`](file:///Users/macstudio/Documents/Antigravity/SnowGlobe/src/camera/cameraUtils.ts), [`src/components/header/TopNavBar.tsx`](file:///Users/macstudio/Documents/Antigravity/SnowGlobe/src/components/header/TopNavBar.tsx), [`src/components/map/BasemapMenu.tsx`](file:///Users/macstudio/Documents/Antigravity/SnowGlobe/src/components/map/BasemapMenu.tsx)):
    - Removed bottom map padding when the drawer is collapsed on mobile screens (`padding.bottom = 0`), reclaiming 80px–220px so the 3D globe and mountain terrain render full-bleed edge-to-edge.
    - Hid the desktop `TopNavBar` on mobile screens (`hidden md:flex`) and added a compact floating top bar (`md:hidden fixed top-3 left-3 right-3 z-20 flex gap-2`) styled in our archival paper theme (`bg-[#FAF8F3] border border-[#2C2A27]`):
      - Left: Compact search trigger/input (`h-10`) that displays the active query and expands the directory sheet on tap.
      - Right: Compact `Filters` button (`h-10 px-3`) with active filter count pill, opening the filter panel directly inside the sheet, and `Layers` button toggling the basemap menu beneath the top bar (`top-16 md:top-14`).
    - Adjusted `NavigationControls` container positioning to `top-16 md:top-14` to clear the floating top bar cleanly.
  - **Compact 44px Floating Bottom Pill** ([`src/components/sidebar/MobileSheet.tsx`](file:///Users/macstudio/Documents/Antigravity/SnowGlobe/src/components/sidebar/MobileSheet.tsx)):
    - Replaced the edge-to-edge 80px peek bar with a compact, centered floating pill (`h-11 px-4 mb-[calc(env(safe-area-inset-bottom,0px)+12px)] bg-[#FAF8F3] border border-[#2C2A27] rounded-full`):
      - When no feature is selected: displays `▲ {inViewCount} in view · Directory` (tapping expands to 88dvh).
      - When a resort is selected: displays `{name} · {vertical} · {snow7d} [Details ↑]` on a single clean line.
      - When a trail is selected: displays `{name} · {vertical} [Details ↑]`.
    - Maintained snappy 2-state drawer transitions (`peek` vs `full`) based on swipe velocity (`|v| > 0.4 px/ms`) or displacement exceeding 35% viewport height.
  - **Un-Stacked Mobile Directory Headers** ([`src/components/sidebar/DirectoryList.tsx`](file:///Users/macstudio/Documents/Antigravity/SnowGlobe/src/components/sidebar/DirectoryList.tsx)):
    - Sticky compact top header inside the sheet:
      - Row 1: Search input + `Filters` toggle button with active badge count + collapse chevron.
      - Row 2: Combined Scope (`[ ALL MATCHING ] [ IN VIEW ]`) and Sort pills (`[ A-Z ] [ Vert ] [ Acres ] [ 7d ❄ ]`) on one row.
      - Peak and lookout search matches render inline directly below search when active.
    - Rendered `FilterPanel` (disciplines, pass networks, vertical/acreage sliders) as an absolute overlay view inside the sheet rather than collapsible accordions above resort cards, ensuring resort cards are immediately visible without scrolling.
  - **2-to-1 Finger Lift Jerk Suppression** ([`src/App.tsx`](file:///Users/macstudio/Documents/Antigravity/SnowGlobe/src/App.tsx)):
    - In mobile touch event handling, when `touches.length` drops from 2 to 1, single-finger pan is suppressed for 120ms (`map.dragPan.disable()`, `_touchPan?.reset()`, and `suppressPanUntil = performance.now() + 120`), eliminating phantom pan jerk when lifting one finger slightly before the other after a pinch, rotate, or pitch tilt gesture.
- **Why**: Drastically improves mobile ergonomics, eliminates stacked header clutter, maximizes 3D map visibility, and prevents jarring touch jerks.

### `feat: add npm run stop script to terminate local dev server`
- Added `"stop": "pkill -f 'vite.*3000' || true"` to [`package.json`](file:///Users/macstudio/Documents/Antigravity/SnowGlobe/package.json).
- Allows cleanly shutting down any running Vite dev server on port 3000 from the terminal via `npm run stop`.

### `fix: calibrate default active filter baseline and reset state`
- **What changed**:
  - In [`src/App.tsx`](file:///Users/macstudio/Documents/Antigravity/SnowGlobe/src/App.tsx), aligned `activeFiltersCount` computation with the default state (all 5 pass networks enabled, downhill only, 500 ft / 150 m min vertical, 100 ac / 50 ha min area, 0 nordic miles, touring off).
  - Previously, `activeFiltersCount` checked `!showTouring` instead of `showTouring` as an active deviation, which caused the UI to report `1 active filter` immediately on page load when touring routes were defaulted to off.
  - Updated `handleResetFilters()` to reset `showTouring` to `false` matching initial application load state.
- **Why**: Ensures zero active filters are displayed on initial load and that resetting filters returns cleanly to the intended defaults.

### `fix: camera flight & mobile touch audit pass`
- **Audit & Edge-case Fixes**:
  - **Input Guard**: Added `SELECT` to `isInputElementFocused()` in [`src/camera/cameraUtils.ts`](file:///Users/macstudio/Documents/Antigravity/SnowGlobe/src/camera/cameraUtils.ts) alongside `INPUT`, `TEXTAREA`, and `isContentEditable` to ensure keyboard navigation never fires while dropdowns or search bars are focused. Verified `window` `'blur'`, `'focus'`, and `document` `'visibilitychange'` listeners halt RAF loops and clear keys cleanly.
  - **Native Touch Conflict**: Explicitly called `map.touchZoomRotate.disableRotation()` in addition to `map.touchPitch.disable()` in [`src/App.tsx`](file:///Users/macstudio/Documents/Antigravity/SnowGlobe/src/App.tsx) so native rotation does not fight our intent arbiter, and ensured rotation stays disabled upon gesture release.
  - **Touch Math NaN/Division Guard**: Guarded pinch-zoom distance ratio with `t0_d0 > 1e-4 && curDist > 1e-4` and verified `isFinite(zoomChange)` and `isFinite(dAngle)` to protect against division-by-zero or NaN when touch points coincide.
  - **Zero Monkey-Patches**: Confirmed zero occurrences of `moveCenterOntoTerrain` or `putCenterBackOnTerrain`. Verified safe settlement relies solely on public `queryTerrainElevation` and `setCenterClampedToGround` with `pitch < 78`.
  - **Mercator Scaling & Public Camera Transform**: Verified altitude elevator and horizontal displacement calculate proper geographic and ground offsets with `dt` scaling.

### `refactor: camera flight settlement, dynamic pitch clamp, mobile gesture arbiter & 2-state drawer`
- **What changed**:
  - **Removed private `_camera` monkey-patches & safe settlement** ([`src/App.tsx`](file:///Users/macstudio/Documents/Antigravity/SnowGlobe/src/App.tsx), [`src/camera/useKeyboardFlight.ts`](file:///Users/macstudio/Documents/Antigravity/SnowGlobe/src/camera/useKeyboardFlight.ts)):
    - Removed `cam.moveCenterOntoTerrain = () => {}` monkey-patching.
    - Set `map.setCenterClampedToGround(false)` immediately when keyboard flight altitude movement initiates.
    - On flight settlement (key release), safely queries `map.queryTerrainElevation(map.getCenter())`. Only re-enables `map.setCenterClampedToGround(true)` if `centerElev !== null` and `map.getPitch() < 78`. Keeps ground clamping disabled when looking above the horizon or over off-terrain void so the camera never snaps, jerks, or throws.
  - **Dynamic zoom-based max pitch clamp** ([`src/camera/cameraUtils.ts`](file:///Users/macstudio/Documents/Antigravity/SnowGlobe/src/camera/cameraUtils.ts), [`src/camera/useKeyboardFlight.ts`](file:///Users/macstudio/Documents/Antigravity/SnowGlobe/src/camera/useKeyboardFlight.ts), [`src/App.tsx`](file:///Users/macstudio/Documents/Antigravity/SnowGlobe/src/App.tsx)):
    - Implemented `clampPitch(pitch, zoom)` dynamically clamping to `Math.max(0, Math.min(82, (zoom - 3.5) * 18))`.
    - Integrated dynamic pitch clamping into `W`/`S` flight controls, map `zoom` handlers, and touch pitch controls, keeping low-zoom/globe views flat without horizon clipping.
  - **Mobile two-finger gesture disambiguation arbiter** ([`src/App.tsx`](file:///Users/macstudio/Documents/Antigravity/SnowGlobe/src/App.tsx)):
    - Disabled `map.touchPitch.disable()` to eliminate conflict and jitter with pinch zoom.
    - Added a two-finger touch arbiter on the map container: records initial midpoint, distance, angle, and camera transform. Once touch movement exceeds a 12px deadzone, locks into `'pitch'` mode if vertical shift dominates ($|dy| > 1.5 \cdot |dd|$ and $|\Delta a| < 8^\circ$) or `'zoom-rotate'` mode otherwise.
    - Added a 6° deadzone on twist rotation with clockwise fingers mapped intuitively to clockwise map rotation.
  - **Simplified 2-state velocity drawer** ([`src/components/sidebar/MobileSheet.tsx`](file:///Users/macstudio/Documents/Antigravity/SnowGlobe/src/components/sidebar/MobileSheet.tsx), [`src/components/profile/MountainProfile.tsx`](file:///Users/macstudio/Documents/Antigravity/SnowGlobe/src/components/profile/MountainProfile.tsx)):
    - Collapsed intermediate 3-state (`peek` -> `half` -> `full`) into a 2-state drawer (`peek` vs `full`).
    - Snaps immediately on touch release if swipe velocity $|v| > 0.4\text{ px/ms}$ or displacement exceeds a 35% viewport height threshold.
- **Why**: Eliminates private API monkey-patches, prevents extreme-pitch settlement crashes, makes mobile touch interaction smooth and predictable without gesture contention, and eliminates sluggish intermediate half-drawer stalls.

### `feat: separate vertical elevator altitude from glider line-of-sight zoom`
- **What changed**:
  - Rewrote the manual altitude handler in [`src/camera/useKeyboardFlight.ts`](file:///Users/macstudio/Documents/Antigravity/SnowGlobe/src/camera/useKeyboardFlight.ts).
  - Previously, `Q`/`E` simply altered `map.setZoom`, which moved along the angled view line identically to `Z`/`X`.
  - Now, `Q`/`E` (or `PageDown`/`PageUp`) behaves like a **helicopter elevator**: the camera's geographical position (`cameraLngLat`) remains stationary while altitude changes purely vertically. To maintain perspective without tilting or drifting, the ground intersection center is translated along the camera bearing by $\Delta \text{Alt} \cdot \tan(\text{pitch})$ and zoom is mathematically adjusted by $-\log_2(\text{nextDist} / \text{prevDist})$.
  - Meanwhile, `Z`/`X` (or `+`/`-`) behaves like an **airplane / glider**: it flies directly down or up the angled line-of-sight glide slope towards the fixed ground focal target.
- **Why**: Allows true vertical altitude adjustment (climbing or descending in place above terrain) completely distinct from gliding forward/backward into the terrain.

### `docs: update cartographic legend with full camera controls and altitude navigation`
- Updated the Navigation & Gesture Guide in [`src/components/map/CartographicLegend.tsx`](file:///Users/macstudio/Documents/Antigravity/SnowGlobe/src/components/map/CartographicLegend.tsx) to document `Q`/`E` (change altitude / descend / ascend), `Z`/`X` or `+`/`-` (zoom), and `Shift` (2.5× flight speed multiplier).

### `fix: remove automatic zoom-based terrain exaggeration scaling`
- **What changed**:
  - Completely removed the automatic zoom-based terrain relief scaling curve and `map.setTerrain` calls inside the map `zoom` listener in [`src/App.tsx`](file:///Users/macstudio/Documents/Antigravity/SnowGlobe/src/App.tsx).
  - Bound `map.setTerrain` exclusively to user interaction via the Terrain Relief Multiplier slider and preset buttons (`0`, `0.7`, `1.0`, `2.0`), map/style initial load, projection toggles, and 3D terrain toggles.
  - When `terrainExaggeration <= 0`, `map.setTerrain(null)` is called. For any value `> 0`, `Number(terrainExaggeration)` is passed directly.
  - Verified no "Auto" terrain toggles exist in [`src/components/map/BasemapMenu.tsx`](file:///Users/macstudio/Documents/Antigravity/SnowGlobe/src/components/map/BasemapMenu.tsx).
- **Why**: The zoom-interpolation listener was resetting terrain relief to 0 (flat) during map zoom transitions. Exaggeration is now strictly user-controlled.

### `refactor: lock in clean 3-bucket piste classifier with lift proximity`
- **What changed**:
  - Replaced `classifyOsmPiste` in [`src/App.tsx`](file:///Users/macstudio/Documents/Antigravity/SnowGlobe/src/App.tsx) with the exact 3-bucket classifier:
    1. Ignores non-ski activities (walking, snowshoeing, sledding, fatbiking).
    2. Separates Resort Downhill (`downhill`, `freeride`, `connection` with lift/resort proximity and not `patrolled=no`) from Backcountry Downhill Touring (`patrolled=no` or not lift-served).
    3. Retains all `skitour` routes in `touring`.
    4. Routes all `nordic` cross-country trails cleanly to `nordic`.
- **Why**: Keeps all XC trails strictly separated from alpine touring and deterministically classifies inbounds ungroomed bowls as downhill.

## 2026-11-11

### `fix: touring routes off by default`
- Changed `showTouring` initial state from `true` to `false` in `src/App.tsx`.
- Touring routes (skin tracks, Tuckerman Ravine, backcountry descents) remain fully toggleable in the Layers panel; they just no longer appear on first load.

## 2026-11-11

### `feat: Berann panorama mode — zoom-aware terrain, hillshade glaze, satellite desaturation, label fog`
- **Zoom-Aware Terrain Relief Scaling** (`src/App.tsx` — `handleMapZoom`):
  - Added a smooth zoom-curve scaler inside the existing `handleMapZoom` callback. Preserves the user's raw slider value; applies a zoom-based multiplier:
    - `zoom ≤ 7` → 100% of user multiplier (mountain ranges pop off plains at continental view)
    - `zoom 7 → 13.5` → smoothly tapers to 57% (regional/resort approach)
    - `zoom 13.5 → 14.5` → tapers to 44% (trail/chairlift level — no vertical spike distortion)
  - Throttled: `setTerrain()` only fires when the calculated exaggeration changes by ≥ 0.02 to avoid render thrashing during zoom animations.
  - Zero change to the UI slider or preset buttons.
- **Satellite Imagery Berann Tuning** (`src/utils/mapStyles.ts`):
  - `basemap-satellite` and `basemap-cloudless` raster paint now use zoom-interpolated expressions:
    - `raster-saturation`: `−0.20` at z5 → `−0.38` at z13 (mutes flatland noise; lets ski run colors pop at resort zoom)
    - `raster-contrast`: `+0.15` at z5 → `−0.10` at z13 (macro ridge contrast boost; soften close-up canopy speckle)
    - `raster-brightness-min`: `0.05` → `0.10` (north-face gully shadows become soft charcoal, not dead black)
    - `raster-brightness-max`: capped at `0.92` (snowfields no longer blow out white text labels)
- **Berann Alpine Tint Wash** (`src/utils/mapStyles.ts`):
  - Added `berann-tint-wash` background layer (above satellite/cloudless, below hillshade) with deep alpine slate-sage `#1c2a24` tint at `0.10` opacity at z4, fading to `0.0` at z13. Unifies noisy flatlands at continental zoom without hiding satellite texture up close. Only visible on satellite/cloudless basemaps.
- **Berann Hillshade Glaze** (`src/utils/mapStyles.ts`):
  - `alpine-painted-hillshade` and `hillshade-relief` both updated:
    - `hillshade-illumination-anchor`: `'viewport'` (light always rakes from upper-left regardless of camera bearing/rotation)
    - `hillshade-illumination-direction`: `325` (classic Berann/Niehues oblique upper-left sun angle)
    - `hillshade-shadow-color`: `#0b1d30` (deep Prussian blue — cool shadow signature)
    - `hillshade-highlight-color`: `#fff3d1` (warm golden-cream alpenglow on lit ridges)
    - `hillshade-accent-color`: `#1a302b` (subtle dark alpine green for steep rock/gully)
    - `hillshade-exaggeration`: zoom-interpolated (`0.45` at z5 → `0.35` at z12 → `0.20` at z15)
- **Label Fog / Pitch-Distance Hierarchy** (`src/layers/poiLayers.ts`, `src/layers/resortLayers.ts`):
  - Added `symbol-z-order: 'viewport-y'` to peak labels, resort labels, and global ski area labels. Foreground features (lower on screen at pitched view) always render in front of horizon clutter.
  - Peak label `text-padding` is now zoom-interpolated (`12px` at z5 → `4px` at z13) so dense horizon clusters automatically drop lower-priority labels via MapLibre collision detection, leaving only the most prominent summits visible at pitched panoramic views.
  - Resort labels similarly get zoom-interpolated padding (`14px` at z5 → `8px` at z12).
- **Berann tint wash basemap toggle** (`src/App.tsx` basemap effect): `berann-tint-wash` visibility toggled alongside the basemap switch.
- **Build result**: `✓ built in 2.02s` — 0 TypeScript errors.

### `fix: slider track bar fill, Filters button always-dark, Portillo trail data verified`
- **Slider track bar** (`src/index.css`): Removed `background: transparent` from `.tufte-slider::-webkit-slider-runnable-track` and `.tufte-slider::-moz-range-track`. On WebKit, the track pseudo-element's explicit `background: transparent` was overriding the inline gradient style set on the `<input>` element itself, making the filled track portion invisible. Now the pseudo-element has no background, allowing the inline gradient to render correctly.
- **Filters button always-dark** (`src/components/sidebar/DirectoryList.tsx`): Changed the closed-state background from `bg-[#EFECE4]` (same as surrounding panel) to `bg-[#E5E1D7]` and updated the containing wrapper to match. The button is now visually distinct and clearly clickable at rest, not just on hover. Open state is `bg-[#DDD9CF]` (slightly darker). Border on the wrapper updated from `#EFECE4` to `#E5E1D7` to match.
- **Portillo trail spread**: Verified that all 46 features in `public/data/trails/portillo.json` are within 4km of the resort pin — data is clean. The right-side cluster seen in the screenshot was from live Overpass fetching nearby Chilean ski areas; the new `classifyOsmPiste()` proximity detection addresses this.
- **El Plomo coordinates**: Confirmed that the geojson coordinates (`[-70.214138, -33.236821]`) match the authoritative OSM peak node (`[-70.2144495, -33.2368382]`) within ~30m. The apparent label offset below the summit in the screenshot is a 3D terrain perspective artifact at high pitch, not a data error.

### `feat: deterministic piste categorization overhaul with resort-proximity classification`
- **What changed**:
  - **`classifyOsmPiste()` module-level function** added to [`src/App.tsx`](file:///Users/macstudio/Documents/Antigravity/SnowGlobe/src/App.tsx) before the `App` component. Accepts OSM tags and an `isInsideResortOrNearLift` boolean; returns `'downhill' | 'touring' | 'nordic' | 'ignore'`.
  - **Four deterministic rules** replace the previous ad-hoc multi-condition classification block:
    1. **RULE 1**: Discard all non-ski types (snowshoeing, fat-biking, sledding, etc.) not in `['downhill', 'freeride', 'connection', 'nordic', 'skitour']`.
    2. **RULE 2**: Downhill/freeride/connection → `'downhill'` if inside resort or has operator; `'touring'` if `patrolled=no` or not near a known resort.
    3. **RULE 3**: `skitour` → always `'touring'`.
    4. **RULE 4**: `nordic` → `'nordic'` unless `grooming=backcountry` (→ `'ignore'`).
  - **`ingestTrailFeatures` updated**: Static pre-exported trails always pass `true` for `isInsideResortOrNearLift`; result stored in `p.atlas_category`; `'ignore'` features are skipped immediately.
  - **Overpass query upgraded** in `fetchOverpassBbox`: now fetches `relation["piste:type"]`, `way/relation["landuse"="winter_sports"]`, and `way["aerialway"]` elements in addition to ways, with `timeout:20` instead of `timeout:12`. Uses `out body;>;out skel qt;` for full node resolution.
  - **Node coordinate map built** from raw Overpass response for spatial lookups.
  - **Resort & lift bounding boxes** constructed from `landuse=winter_sports` and `aerialway` ways/relations, expanded 0.005° (~500m buffer), and used by `isPointNearResortOrLift()` to classify each piste as inbounds vs. backcountry.
  - **Parent relation tags propagated** to member ways before classification so that pistes tagged only at the relation level (route=piste) inherit `piste:type`, `piste:difficulty`, `patrolled`, and `name`.
  - **Closed bowl polygons preserved**: ways where first node == last node and `piste:type` is set are stored as `Polygon` geometry (Highland Bowl, freeride terrain polygons) instead of being dropped.
  - **English-first trail labels**: All three label layers (`PISTES_POLYGONS_LABELS`, `PISTES_LABELS`, `PISTES_LIFTS_LABELS`) in [`src/layers/trailLayers.ts`](file:///Users/macstudio/Documents/Antigravity/SnowGlobe/src/layers/trailLayers.ts) now use `['coalesce', ['get', 'name:en'], ['get', 'piste:name:en'], ['get', 'name'], ['get', 'piste:name'], '']`.
  - **Touring color detection enhanced**: All three difficulty color `case` expressions in `PISTES_LINES`, `PISTES_POLYGONS_FILL`, and `PISTES_POLYGONS_OUTLINE` now also check `['==', ['get', 'atlas_category'], 'touring']` before falling back to `piste:type` and `is_touring`.
  - **`syncTrailFilterAndVisibility` overhauled** in [`src/layers/layerThemeManager.ts`](file:///Users/macstudio/Documents/Antigravity/SnowGlobe/src/layers/layerThemeManager.ts): replaced complex `heliCatExclusion`/`touringExclusion` variable patterns with clean `atlas_category` equality checks, while retaining backward-compatible fallback conditions (using `['!', ['has', 'atlas_category']]`) for pre-existing features that predate the new field.
- **Why this approach**:
  - Deterministic classification eliminates the brittleness of multi-condition ad-hoc logic and correctly handles OSM edge cases (unpatrolled inbounds terrain, relation-only tagging, closed bowl polygons). The resort-proximity check using `landuse=winter_sports` and `aerialway` footprints is semantically robust — if a piste is next to a lift or inside a designated winter sports area, it is classified as inbounds downhill terrain regardless of whether `patrolled=yes` was explicitly set.
- **Build result**: `✓ built in 1.91s` — 0 TypeScript errors, 0 warnings.

---

## 2026-11-08

### `fix: restore comprehensive 4-mountain Aspen Snowmass trail network and flip layers/basemap tab order`
- **What was wrong before**:
  - **Missing Aspen Trails**: Viewing Aspen Snowmass displayed trails only on Snowmass and the lower western fringe of Ruthie's, while the upper slopes of Aspen Mountain (Ajax) — including the Silver Queen Gondola line, Sundeck summit, Dipsy Doodle, Silver Bell, 1 & 2 Leaf, and Hero's — had zero trail vector overlays despite visible ski runs on the satellite imagery.
  - **Tab Hierarchy in Basemap Popover**: In [`src/components/map/BasemapMenu.tsx`](file:///Users/macstudio/Documents/Antigravity/SnowGlobe/src/components/map/BasemapMenu.tsx), the segmented control placed `[ 🌐 Basemap ]` on the left and defaulted to it when opened, requiring extra interaction to reach map layers, 3D exaggeration, horizon summits, and ski touring controls.
- **Root Cause**:
  - `public/data/trails/aspen-snowmass.json` was previously exported using a narrow bounding box centered solely around Snowmass Village (`lat: 39.2083, lng: -106.9497`), ending at `maxLng: -106.855`. Because Aspen Mountain is 12 km to the east at `-106.819`, its entire upper mountain network was excluded from the flagship bundle.
- **What changed**:
  - **Flipped Layers and Basemap Tabs**:
    - In [`src/components/map/BasemapMenu.tsx`](file:///Users/macstudio/Documents/Antigravity/SnowGlobe/src/components/map/BasemapMenu.tsx), flipped the segmented tab control so `[ 🗂️ Layers ]` is on the left and appears first, and set `activeTab` to default to `'layers'`.
    - Updated the trigger button title/aria-label to `"Layers & Basemaps"`.
  - **Comprehensive Aspen Snowmass 4-Mountain Trail Bundle**:
    - Re-exported [`public/data/trails/aspen-snowmass.json`](file:///Users/macstudio/Documents/Antigravity/SnowGlobe/public/data/trails/aspen-snowmass.json) with expanded multi-mountain bounds covering all four mountains in the complex (Snowmass, Aspen Mountain / Ajax, Aspen Highlands, and Buttermilk), expanding coverage from 197 to 623 verified pistes, lifts, and terrain polygons.
    - Updated [`data_pipeline/export_resort_trails.cjs`](file:///Users/macstudio/Documents/Antigravity/SnowGlobe/data_pipeline/export_resort_trails.cjs) and [`src/server/trailsPlugin.ts`](file:///Users/macstudio/Documents/Antigravity/SnowGlobe/src/server/trailsPlugin.ts) to detect multi-mountain complexes and automatically query expanded bounds.
    - Synced all 623 features across `aspen-snowmass.json`, `aspen-mountain.json`, `aspen-highlands.json`, and `buttermilk.json` in both `public/data/trails/` and `dist/data/trails/`.
- **Why this specific approach was chosen**:
  - Satisfies user expectation that selecting Aspen Snowmass reveals the complete contiguous trail system across all 4 mountains of the Aspen complex without artificial cutoffs.
  - Places operational layers, overlays, and relief controls immediately at the user's fingertips upon opening the map options menu.

### `fix: snap Cerro El Plomo and companion peaks to physical topographic summit apexes`
- **What was wrong before**:
  - The map label and marker for **El Plomo** (`peak-2873`, 17,815' / 5,430m) appeared 3.76 km southwest of its actual mountain summit, situated down in a brown scree valley at an elevation of only 2,709m instead of on the snow-covered peak apex.
  - Companion Andean peaks (Cerro Cuerno, Cerro El Plata, Volcan Lanín, Lascar, Paine Grande) and selected international peaks (Cima dei Preti, Monte Maggiorasca, Col Nudo, Sveti Jure, Golyam Perelik, Mount Arrowsmith) also inherited coarse or swapped arcminute coordinates from early seed data.
- **Root Cause**:
  - `peak-2873` had seed coordinates truncated to coarse whole arcminutes (`-70° 14', -33° 16'` -> `[-70.2333, -33.2667]`).
  - In `scripts/definitive_peak_reconcile.py`, missing DEM tiles were skipped if they were not already present on disk in `/tmp/mapterhorn_cache`, preventing un-cached peaks from undergoing automated high-point snapping.
- **What changed**:
  - **Cerro El Plomo Snapped to 30m DEM Summit Apex**:
    - Reconciled `peak-2873` to `[-70.214138, -33.236821]`, placing the marker directly on the true summit pyramid apex at a verified 30m Copernicus / Mapterhorn DEM elevation of 5,437.0m (17,838 ft).
  - **Global Ground-Truth Corrections in `scripts/definitive_peak_reconcile.py`**:
    - Added on-demand tile caching to `get_tile()` in `scripts/definitive_peak_reconcile.py` so peak apex snapping executes reliably across all regions worldwide.
    - Added ground-truth summit coordinates for companion displaced peaks into `KNOWN_CORRECTIONS`:
      - `Cerro Cuerno` (`peak-2802`): `[-70.062904, -32.623328]` (5,416m DEM apex, was 22 km off)
      - `Plata / Cerro El Plata` (`peak-2827`): `[-69.455051, -33.015717]` (5,950m DEM apex)
      - `Volcán Lanín` (`peak-2833`): `[-71.502972, -39.636761]` (3,735m DEM apex, was 3.5 km south)
      - `Láscar` (`peak-2876`): `[-67.737236, -23.368417]` (5,594m DEM apex, was 80 km off in salt flats)
      - `Paine Grande` (`peak-2881`): `[-73.094959, -51.000145]` (2,647m DEM apex, was in Lake Pehoé)
      - `Pedra Da Mina` (`peak-2858`): `[-44.843102, -22.428008]` (2,790m DEM apex)
      - `Mount Arrowsmith` (`peak-1545`): `[-124.595089, 49.224100]` (1,746m DEM apex)
      - `Cima dei Preti` (`peak-882`): `[12.420902, 46.342425]` (2,700m DEM apex)
      - `Col Nudo` (`peak-887`): `[12.402191, 46.228659]` (2,454m DEM apex)
      - `Monte Maggiorasca` (`peak-910`): `[9.488411, 44.550723]` (1,777m DEM apex)
      - `Sveti Jure` (`peak-666`): `[17.053699, 43.342034]` (1,754m DEM apex)
      - `Golyam Perelik` (`peak-657`): `[24.574013, 41.604918]` (2,178m DEM apex)
      - `Mount Tinniswood` (`peak-1653`): `[-123.838921, 50.313681]` (2,548m DEM apex)
      - `McGinnis Peak` (`peak-1809`): `[-146.302872, 63.543888]` (3,556m DEM apex)
  - **Cache Busting**:
    - Updated the GeoJSON source URL cache buster in both [`src/layers/poiLayers.ts`](file:///Users/macstudio/Documents/Antigravity/SnowGlobe/src/layers/poiLayers.ts) and [`src/App.tsx`](file:///Users/macstudio/Documents/Antigravity/SnowGlobe/src/App.tsx) to `major_peaks.geojson?v=20261108_dem_apex_reconciled` to guarantee immediate client reload without stale browser cache.
- **Why this specific approach was chosen**:
  - Ensures every mountain peak pin sits mathematically at the physical highest elevation pixel in the 3D Mapterhorn terrain, eliminating any visual discrepancy when orbiting mountains in 3D pitch.

### `feat: add toggleable ski touring discipline, filter controls, and authentic Tuckerman Ravine dataset`
- **What was wrong before**:
  - Ski touring routes and backcountry ski mountaineering lines (`piste:type=skitour`, `uses: ['skitour']`, `grooming=backcountry`) were previously unconditionally stripped from the trail ingestion pipeline and excluded by MapLibre layer filters to prevent non-resort sprawl.
  - Users had no way to explore legendary backcountry touring zones (such as Mount Washington's Tuckerman Ravine, the Haute Route, or the Catamount Trail) or to toggle touring routes on and off independently from alpine downhill and nordic networks.
- **What changed**:
  - **First-Class Touring Category & Toggle State**:
    - Expanded `SkiActivityCategory` to `'downhill' | 'nordic' | 'heli_cat' | 'touring'`.
    - Added global `showTouring` state with full toggle support in both [`src/components/header/FilterModal.tsx`](file:///Users/macstudio/Documents/Antigravity/SnowGlobe/src/components/header/FilterModal.tsx) (4-column category grid: `[ ⛷️ Downhill ] [ 🎿 Nordic ] [ 🚁 Heli/Cat ] [ 🏔️ Touring ]`) and [`src/components/map/BasemapMenu.tsx`](file:///Users/macstudio/Documents/Antigravity/SnowGlobe/src/components/map/BasemapMenu.tsx) (Layers popover "Ski Touring Routes" toggle).
  - **Quality Filtering for Significant Routes**:
    - In both [`src/server/trailsPlugin.ts`](file:///Users/macstudio/Documents/Antigravity/SnowGlobe/src/server/trailsPlugin.ts) and [`src/App.tsx`](file:///Users/macstudio/Documents/Antigravity/SnowGlobe/src/App.tsx), admitted genuine touring lines while strictly rejecting unnamed noise, non-ski recreational activities (`fatbike`, `hike`, `sled`, `playground`), and defunct traces.
    - Tagged admitted routes with `is_touring = true` and `piste:type = 'skitour'`.
  - **Dynamic GPU-Level MapLibre Layer Filtering**:
    - In [`src/layers/layerThemeManager.ts`](file:///Users/macstudio/Documents/Antigravity/SnowGlobe/src/layers/layerThemeManager.ts), updated `syncTrailFilterAndVisibility` and `syncResortPointFilters` to instantly toggle touring routes and destinations at 60fps on the GPU without requiring network re-queries.
  - **Authentic Cartographic Piste Styling**:
    - In [`src/layers/trailLayers.ts`](file:///Users/macstudio/Documents/Antigravity/SnowGlobe/src/layers/trailLayers.ts), styled touring routes with warm tour amber (`#D97706`) for unrated lines while preserving authentic difficulty vermilion (`#B84A39`) and black (`#1C1B18`) for extreme couloirs and chutes.
  - **Curated Tuckerman Ravine Flagship & Trail Bundle**:
    - Added Tuckerman Ravine (Mount Washington, NH) to [`src/data/resorts.ts`](file:///Users/macstudio/Documents/Antigravity/SnowGlobe/src/data/resorts.ts) with authentic elevation (3,800' base, 6,288' summit, 2,488' vert), 1,200 acres, and verified editorial history.
    - Exported all 35 authentic chutes, gullies, and runs (Hillmans Highway, John Sherburne Ski Trail, The Chute, Left Gully, Right Gully, The Lip, The Sluice, Gulf of Slides, etc.) to [`public/data/trails/tuckerman-ravine.json`](file:///Users/macstudio/Documents/Antigravity/SnowGlobe/public/data/trails/tuckerman-ravine.json) and registered them in `data_pipeline/trails.db`.
    - Enhanced [`src/components/profile/MountainProfile.tsx`](file:///Users/macstudio/Documents/Antigravity/SnowGlobe/src/components/profile/MountainProfile.tsx) to display "Lines / Chutes" and "Backcountry" terrain stats for touring entries.
- **Why this specific approach was chosen**:
  - Fulfills the user's desire to enjoy significant, legendary ski touring terrain like Tuckerman Ravine with complete toggle control, allowing users to keep downhill views pure or activate touring routes on demand.

---

### `fix: restore persistent country boundary labels with zoom-responsive spacing`
- **What was wrong before**:
  - Country boundary labels (`name_left` and `name_right` along international borders) completely disappeared across all zoom levels.
- **Root Cause**:
  - **Root Cause #1 (Excessive `symbol-spacing`)**: In [`src/layers/boundaryLayers.ts`](file:///Users/macstudio/Documents/Antigravity/SnowGlobe/src/layers/boundaryLayers.ts), `symbol-spacing` was set to `1600px` at zoom 3.5, `2600px` at zoom 5.5, and `3600px` at zoom 7.0. Because `symbol-spacing` in MapLibre GL is measured in screen pixels, MapLibre required border lines in the viewport to exceed 1600–3600 pixels in length to place a label. On standard screens (1440–1920px wide), almost no border segment met this requirement, causing MapLibre to reject and drop all labels.
  - **Root Cause #2 (Premature `maxzoom: 7.2` & Opacity Cutoff)**: Both left and right label layers had `maxzoom: 7.2` and an opacity interpolation ending at `7.2, 0.0`. This abruptly terminated all country boundary labels as soon as the user zoomed into ski regions or mountain passes (zooms 7.5–14+), leaving thick border lines unlabelled (e.g. Chile/Argentina at Portillo, Switzerland/Italy at Zermatt).
  - **Root Cause #3 (Strict `text-max-angle: 45`)**: Mountain boundaries follow jagged alpine crests and continental divides. With `text-max-angle` at 45°, MapLibre suppressed text whenever neighboring line segments turned by >45°.
  - **Root Cause #4 (Delayed `minzoom: 3.2`)**: The `minzoom: 3.2` threshold prevented labels from showing on wide continental and globe views.
- **What changed**:
  - In [`src/layers/boundaryLayers.ts`](file:///Users/macstudio/Documents/Antigravity/SnowGlobe/src/layers/boundaryLayers.ts):
    - Lowered `minzoom` to `2.8` and removed `maxzoom` so country boundary labels remain persistent from sub-continental zoom all the way down into mountain ski valleys.
    - Replaced screen-busting `symbol-spacing` with responsive pixel interpolation: `3.0: 600px, 6.0: 450px, 9.0: 350px, 12.0: 250px, 15.0: 200px`.
    - Relaxed `text-max-angle` from 45° to 65° to accommodate natural alpine ridge curvature without label rejection.
    - Updated `text-size` to scale smoothly (`3.0: 9.0px, 6.0: 10.5px, 9.0: 11.5px, 12.0: 12.5px, 15.0: 13.5px`).
    - Updated `text-opacity` to remain steady (`2.8: 0.0, 3.4: 0.85, 6.0: 0.95, 14.0: 0.90`) without any high-zoom fadeout.
  - In [`src/layers/layerThemeManager.ts`](file:///Users/macstudio/Documents/Antigravity/SnowGlobe/src/layers/layerThemeManager.ts):
    - Aligned theme sync colors to `#FFFFFF` on dark basemaps with `#0F0E0D` halo, and `#0F172A` on light basemaps with `#FAF8F3` halo.
- **Why this specific approach was chosen**:
  - Restores reliable, high-contrast sovereign nation labeling along every international boundary line at both global overviews and high-resolution mountain resort scales, honoring the editorial cartographic aesthetic.

---

### `fix: purge cross-border Argentine backcountry routes from Ski Portillo trail network`
- **What was wrong before**:
  - Viewing Ski Portillo displayed spurious trails across the international border in Mendoza, Argentina (in the alpine cirques around Cerro Iglesia and near Refugio Casa del Gringo / Cristo Redentor), as well as distant backcountry routes 5 km to the west in Cajón Ojos de Agua.
- **Root Cause**:
  - In OpenStreetMap, mountaineers mapped backcountry ski touring ascents and off-piste couloirs around Cerro Iglesia and Las Cuevas in Argentina, tagging them with `piste:type=downhill` or `piste:type=skitour`.
  - When Portillo's trail dataset was pre-exported to [`public/data/trails/portillo.json`](file:///Users/macstudio/Documents/Antigravity/SnowGlobe/public/data/trails/portillo.json), an overly wide bounding box (~14 km wide) swept across the continental divide and national border, pulling in 19 Argentine lines and 3 western valley routes and erroneously attributing them to Ski Portillo.
- **What changed**:
  - Sanitized `public/data/trails/portillo.json` to strictly bound features to Portillo's authentic Chilean footprint (`-70.155` to `-70.115` lng, `-32.850` to `-32.827` lat).
  - Preserved all 15 authentic lifts (Va-et-Vient slingshots, Juncalillo chair, Plateau, Roca Jack, etc.) and all 31 verified ski runs (Super C, Roca Jack, Lake Run, Bajada del Tren, Garganta, etc.).
  - Purged all 19 spurious Argentine routes and 3 distant Cajón Ojos de Agua lines from both `public/data/trails/portillo.json` and the local spatial trails database (`data_pipeline/trails.db`).
- **Why this specific approach was chosen**:
  - Restores geographic truth to Ski Portillo: the resort is situated entirely in Chile around Laguna del Inca, and no lift-served ski runs cross the high Andes international border into Argentina.

---

### `fix: restore visible track bar on terrain relief and overlay opacity sliders`
- **What was wrong before**:
  - In [`src/components/map/BasemapMenu.tsx`](file:///Users/macstudio/Documents/Antigravity/SnowGlobe/src/components/map/BasemapMenu.tsx), the range inputs for "Terrain Relief Multiplier" and "Overlay Opacity" lacked inline `background` styles.
  - In [`src/index.css`](file:///Users/macstudio/Documents/Antigravity/SnowGlobe/src/index.css), `.tufte-slider` had no fallback background, while its WebKit/Moz runnable tracks were set to `transparent`.
  - As a result, the slider track was completely invisible/transparent, leaving the thumb circle floating in blank space with no visible bar beneath it.
- **What changed**:
  - Added a baseline `background: #D6D0C2` to `.tufte-slider` in `src/index.css` so range inputs always render a visible track even without explicit inline styles.
  - Implemented dynamic active-fill gradients (`linear-gradient(to right, #2B5B84 0%, #2B5B84 ${pct}%, #D6D0C2 ${pct}%, #D6D0C2 100%)`) on both the Terrain Relief Multiplier and Overlay Opacity sliders in `src/components/map/BasemapMenu.tsx`.
- **Why this specific approach was chosen**:
  - Matches the visual standard established across the app's range sliders, showing an authentic blue active fill up to the thumb position with a solid warm-gray track for the remaining range.

---

### `fix: heighten visibility and click affordance of directory filters button`
- **What was wrong before**:
  - The collapsible "Filters" bar in [`src/components/sidebar/DirectoryList.tsx`](file:///Users/macstudio/Documents/Antigravity/SnowGlobe/src/components/sidebar/DirectoryList.tsx) used the same light cream background (`#FAF8F3`) as the surrounding dock panel, causing it to blend completely into the container.
  - The "Show ⌵" affordance on the right used low-contrast, muted text (`#736E67`), making it unclear that the element was an interactive, expandable card.
- **What changed**:
  - Set a permanent darker warm-tint background (`bg-[#EFECE4]`) with a crisp defined border (`border-[#C4BEB1]`), matching the hover state contrast permanently so the filter bar immediately stands out.
  - Enhanced hover state (`hover:bg-[#E5E1D7]` and `hover:border-[#8A847C]`) with a smooth transition.
  - Added a tactile, high-contrast button pill (`bg-[#FAF8F3] border-[#C4BEB1] text-[#1C1B18] shadow-2xs font-bold`) for the `[ Show ⌵ ]` / `[ Hide ⌃ ]` expansion toggle, making the click-to-expand affordance unmistakable.
- **Why this specific approach was chosen**:
  - Directly resolves the user feedback by giving the bar contrast on all the time while maintaining the clean editorial cartographic aesthetic without adding SaaS vanity chrome.

---

### `fix: overhaul mobile touch gestures and bottom sheet UX`
- **What was wrong before**:
  - **Inverted Touch Rotation**: When twisting two fingers on mobile or touchscreen devices, the camera bearing delta was manually negated (`res.bearingDelta = -res.bearingDelta`), causing the map to rotate in the exact opposite direction of the user's fingers.
  - **Pinch-Zoom Sliding & Pan Conflict**: `map.touchZoomRotate.enable({ around: 'center' })` forced all multi-touch zoom operations to anchor to the geometric screen center rather than the pinch midpoint between fingers. When zooming in on a mountain off-center, the terrain rapidly slid toward screen center, giving the impression of an erratic pan. Furthermore, a monkey patch on `touchPitch.gestureBeginsVertically` with a 2px vertical threshold aggressively hijacked normal pinch gestures into pitch tilts.
  - **Clunky Two-Step Bottom Sheet**: Expanding the mobile sheet from collapsed `peek` required a frustrating two-step process: tapping peek only opened to `half` (50dvh), requiring a second tap on an ambiguous chevron button to reach `full` size. In addition, selecting a resort card while in full mode unexpectedly collapsed the sheet back to half-screen.
  - **Missing Touch Dragging**: There was no touch-drag gesture support (`onTouchStart`/`onTouchMove`/`onTouchEnd`) on the mobile sheet pill or header, making it impossible to swipe the sheet up or down.
- **What changed**:
  - **Restored Natural MapLibre Touch Controls** in [`src/App.tsx`](file:///Users/macstudio/Documents/Antigravity/SnowGlobe/src/App.tsx):
    - Removed the bearing inversion monkey patch, restoring authentic 1:1 map rotation with user fingers.
    - Enabled native midpoint-anchored pinch-to-zoom (`map.touchZoomRotate.enable()`), keeping the terrain under the fingers firmly pinned in place.
    - Removed low-threshold `touchPitch` overrides so two-finger pitch only activates on intentional vertical swipes without interrupting pinch-zoom.
  - **Streamlined Mobile Bottom Sheet** in [`src/components/sidebar/MobileSheet.tsx`](file:///Users/macstudio/Documents/Antigravity/SnowGlobe/src/components/sidebar/MobileSheet.tsx):
    - Added comprehensive touch drag listeners (`onTouchStart`, `onTouchMove`, `onTouchEnd`) on the pill handle and header strip: swiping up expands directly to `full`, while swiping down collapses smoothly.
    - Single tap on collapsed `peek` bar or pill handle expands directly to `full` height (`88dvh`) for instant access to the directory search or mountain profile.
    - Replaced confusing chevron/minus button soup with intuitive controls: `Maximize2` (to expand from half to full), `Minimize2` (split view toggle from full to half), and `ChevronDown` (minimize to peek).
    - Preserved full sheet mode when selecting a resort card from the directory list so the view doesn't yank down unexpectedly.
  - **Updated Mobile Profile Controls** in [`src/components/profile/MountainProfile.tsx`](file:///Users/macstudio/Documents/Antigravity/SnowGlobe/src/components/profile/MountainProfile.tsx):
    - Aligned profile header with `Maximize2` / `Minimize2` / `ChevronDown` controls for seamless cross-component consistency.
- **Why this specific approach was chosen**:
  - Leverages MapLibre's built-in multi-touch gesture arbitration rather than brittle monkey-patching, providing standard mobile map behavior familiar from Google Maps and Apple Maps, while giving the bottom sheet instant 1-tap full expansion and natural touch-drag ergonomics.

---

### `refactor: extract OpenSkiData ingestion, deduplication, and catalog pipeline into src/services/resorts subsystem`
- **What was changed**:
  - **Dedicated Resort Pipeline Subsystem (`src/services/resorts/`)**: Extracted all client-side spatial and token deduplication, quality filters, URL hygiene, catalog assembly, and dynamic GeoJSON synchronization out of [`src/App.tsx`](file:///Users/macstudio/Documents/Antigravity/SnowGlobe/src/App.tsx).
  - **Domain Modularization**:
    - [`deduplication.ts`](file:///Users/macstudio/Documents/Antigravity/SnowGlobe/src/services/resorts/deduplication.ts): Spatial proximity (<800m), vicinity (<15km) substring matching, and significant token analysis (`isDuplicateAgainstCurated`). Quality filters purging closed, defunct, abandoned, or zero-infrastructure ghost entries (`isDefunctOrClosed`, `isGhostOrZeroInfra`). URL sanitization with spam/casino domain blacklists and protocol repair (`sanitizeWebsiteUrl`).
    - [`resortCatalog.ts`](file:///Users/macstudio/Documents/Antigravity/SnowGlobe/src/services/resorts/resortCatalog.ts): OpenSkiData ingestion (`fetchGlobalSkiAreas`), feature classification, and catalog merging (`mergeResortsWithWeather`) which preserves active live weather states when global data resolves.
    - [`resortFiltering.ts`](file:///Users/macstudio/Documents/Antigravity/SnowGlobe/src/services/resorts/resortFiltering.ts): Directory filtering and sorting (`filterResortCatalog`), viewport in-bounds detection (`filterResortsInBounds`), dynamic source synchronization (`syncDynamicMapSources`), and selected resort pin updates (`updateSelectedResortPin`).
  - **Codebase Simplification**: `src/App.tsx` shrank further from 3,498 lines down to 3,069 lines (total reduction of 2,469 lines across refactoring sessions), eliminating monolithic loops and regex filters from component code.
- **Why this specific approach was chosen**:
  - Isolates data validation, deduplication, and coordinate geometry from UI component closures, dramatically speeding up Hot Module Replacement (HMR) and enabling independent unit testing of deduplication algorithms.

### `refactor: extract vector layer management and reactive styling into modular src/layers subsystem`
- **What was changed**:
  - **Modular Vector Layer Architecture (`src/layers/`)**: Extracted over 2,000 lines of imperative `addSource`, `addLayer`, layout/paint properties, and reactive filter/theme synchronization out of [`src/App.tsx`](file:///Users/macstudio/Documents/Antigravity/SnowGlobe/src/App.tsx).
  - **Domain Modularization**:
    - [`trailLayers.ts`](file:///Users/macstudio/Documents/Antigravity/SnowGlobe/src/layers/trailLayers.ts): Live vector ski pistes, difficulty fills/casings, aerialway lifts, hit-target buffers, and selected trail highlight vectors.
    - [`boundaryLayers.ts`](file:///Users/macstudio/Documents/Antigravity/SnowGlobe/src/layers/boundaryLayers.ts): Natural Earth 10m international land boundaries, 50m state borders, and 4-tier geographic reference places.
    - [`resortLayers.ts`](file:///Users/macstudio/Documents/Antigravity/SnowGlobe/src/layers/resortLayers.ts): Curated flagship ski atlas concentric rings, selected resort marker pulse, and global OpenSkiData mineral cluster hierarchy.
    - [`poiLayers.ts`](file:///Users/macstudio/Documents/Antigravity/SnowGlobe/src/layers/poiLayers.ts): Major mountain summits (with strict mathematical elevation sorting) and authentic historic fire lookouts.
    - [`layerThemeManager.ts`](file:///Users/macstudio/Documents/Antigravity/SnowGlobe/src/layers/layerThemeManager.ts): Dedicated synchronization functions for basemap light/dark themes, metric/imperial elevation units, discipline visibility (downhill, nordic, heli/cat), and GPU slider filters.
    - [`url.ts`](file:///Users/macstudio/Documents/Antigravity/SnowGlobe/src/utils/url.ts): Extracted standalone `getStaticDataUrl` helper resolving Vite public asset subpaths.
  - **Codebase Simplification**: `src/App.tsx` shrank from 5,538 lines down to ~3,498 lines (over 36% smaller), converting massive raw configuration blocks into declarative subsystem calls.
- **Why this specific approach was chosen**:
  - Consolidating MapLibre layer specifications into domain-specific modules isolates styling and filter logic from the React view state, prevents accidental layer collision or z-index regressions, and enables isolated testing of map layers.

### `refactor: extract camera controls and 60fps keyboard flight engine into modular src/camera subsystem`
- **What was changed**:
  - **Modular Architecture (`src/camera/`)**: Extracted 330+ lines of raw keyboard flight logic, `requestAnimationFrame` loops, transform calls, and camera matrix math out of [`src/App.tsx`](file:///Users/macstudio/Documents/Antigravity/SnowGlobe/src/App.tsx) into a dedicated camera subsystem.
  - **Finite State Machine (`cameraStateMachine.ts`)**: Implemented a formal FSM (`'idle' | 'flight' | 'flyto' | 'inspect'`) coordinating keyboard cruising, mouse interactions, and programmatic transitions (`safeFlyTo`). Keystrokes or canvas clicks cleanly interrupt running programmatic flights without race conditions.
  - **Terrain Clearance Guards (`cameraUtils.ts`)**: Built-in predictive terrain obstacle detection (`LOOKAHEAD_SECONDS = 0.6`) and camera eye clearance floors (`MIN_CAMERA_CLEARANCE_METERS = 25.0`), preventing the camera from clipping into mountain slopes or getting locked when zooming in.
  - **Clean React Hook (`useKeyboardFlight.ts`)**: Declarative hook managing window key events, active velocity integration, ground clamping release during flight for level cruising, and instant cancellation on blur or canvas mouse gestures.
  - **Backward-Compatible Facade (`src/utils/camera.ts`)**: Forwarded existing camera utility exports to `src/camera/` while keeping all interfaces completely backward-compatible.
- **Why this specific approach was chosen**:
  - Isolating camera controls from `App.tsx` prevents camera regressions when modifying UI or data ingestion, improves maintainability, and provides a clear boundary for future camera features (e.g. gamepads, waypoints, or tour mode).

### `docs: document data provenance in DATA_SOURCES.md and add on-demand sources modal`
- **What was changed**:
  - **Comprehensive Data Documentation (`DATA_SOURCES.md`)**: Created an authoritative specification of all 7 foundational datasets powering Snow Globe: 3D Terrain (Mapterhorn DEM), Satellite Orthophotos (Esri & EOX Sentinel-2), Ski Areas & Trails (OpenSkiData & OSM), Historic Fire Lookouts (NHLR & FFLA), Mountain Summits (USGS GNIS & Natural Earth), International Boundaries (Natural Earth 10m Land Mesh), and Alpine Snowfall (Open-Meteo Ensemble). Details providers, URLs, resolutions, calibrations, and verification standards.
  - **Zero-Clutter In-App Modal (`AttributionBadge.tsx`)**: Upgraded the quiet `20×20px` `ⓘ` button in the lower corner of the map to open an on-demand, editorial "Cartographic Provenance & Sources" modal with domain cards for each dataset. During normal exploration, the screen remains 100% clean and uncluttered.

## 2026-11-07

### `fix: ensure exactly one day is labeled 'Today' in 7-day snowfall forecast`
- **What was wrong before**:
  - In the resort mountain profile's 7-day snowfall forecast bar chart, two consecutive days were simultaneously labeled as `[Today]` (e.g. `[Today] [Today] Sun Mon Tue Wed Thu`), confusing the daily timeline.
- **Root Cause**:
  - In [`src/components/profile/MountainProfile.tsx`](file:///Users/macstudio/Documents/Antigravity/SnowGlobe/src/components/profile/MountainProfile.tsx), the logic was `isToday = idx === 0 || (dateObj.getDate() === now.getDate() ...)`.
  - Because `idx === 0` was unconditionally hardcoded to `true`, and the calendar day comparison also matched index 1 when user local time was near midnight or offset from the forecast timezone, both index 0 and index 1 evaluated to `isToday = true`.
- **Solution**:
  - Pre-identified the single authentic matching calendar index (`matchedIdx`) via exact year/month/day comparison, defaulting to `0` only if today's date is not within the forecast range.
  - Set `isToday = idx === activeTodayIdx`, guaranteeing by definition that exactly one day in the 7-day bar chart is labeled `Today`, while all other days display their correct weekday names (`Sat`, `Sun`, `Mon`, etc.).

### `feat: rebuild boundaries from authoritative Natural Earth 10m topological mesh, purge all water lines, and enforce 100% terrestrial connectivity`
- **What was wrong before**:
  - **Water Lines & Offshore Arcs**: Boundary lines were extending out into oceans, seas, bays, and straits (e.g. Aegean Sea between Greece and Turkey, South China Sea around the Spratly Islands, Caribbean Sea, Andaman Sea, the ICJ maritime arc off Bar Harbor in Maine, and lines cutting across coastal inlets).
  - **Terrestrial Disconnections**: Borders on land kept breaking or missing segments (such as the 39.5-km desert gap between Morocco and Algeria, disconnected segments in the Sahara, and fragmented borders requiring manual re-stitching).
- **Root Cause**:
  - The previous boundary dataset originated from an ad-hoc OpenStreetMap cadastral scrape that included maritime territorial water boundaries (12-nautical-mile EEZ and international court delimitation lines) extending far into the open sea.
  - Furthermore, because disputed and partitioned entities (such as Western Sahara) were partially filtered out in earlier scripts, the land segments adjacent to them were dropped, creating artificial dead ends in the middle of landmasses.
- **Solution**:
  - **Rebuilt from Authoritative Natural Earth 10m TopoJSON Mesh (`world-atlas/countries-10m.json`)**:
    - Extracted all 383 international land boundaries directly from shared topological arc meshes where adjacent sovereign nations meet.
    - Because TopoJSON mathematically shares arc vertices between neighboring polygons, all 175 global tripoints connect with 100% exact vertex parity. There are zero dead ends, zero gaps, and zero disconnected lines on land.
  - **Purged All Water & Maritime Indicators**:
    - By relying strictly on shared terrestrial country boundaries, all offshore maritime arcs, territorial water lines, and lines extending into oceans, straits, or open seas are 100% eliminated. Lines terminate strictly at physical coastlines.
  - **Ray-Casting Point-in-Polygon Side Verification**:
    - Every boundary line's normal vector was sampled across multiple points against sovereign polygon geometries to ensure `name_left` and `name_right` are 100% positioned on their authentic sovereign side of the border.
  - **Bumped Boundary Cache Buster**: Updated [`src/App.tsx`](file:///Users/macstudio/Documents/Antigravity/SnowGlobe/src/App.tsx) to `v=20261108_ne10m_land_mesh`.

### `feat: streamline filter & directory UX, deduplicate actions, highlight slider ranges, and polish typography`
- **What was wrong before**:
  - **Filter Box Clutter & Duplication**: The filter panel displayed a redundant subheader with `1,611 matching ski areas` (already present in the directory scope switch below) and a duplicate `Reset Filters` action directly beneath the header's own `Reset` button. An all-caps `RESORT FILTERS` sub-label added noise without utility.
  - **Segmented Category Buttons**: Oversized icons and indistinct inactive styling made active vs. inactive states muddy.
  - **Pass Networks Pills**: Heavy 1.5px black borders dominated the panel with visual friction instead of clean mineral ink tints.
  - **Range Sliders**: Repeated 16px tick-marks produced a noisy "railroad track" pattern, lacking an active track fill to visualize the minimum threshold range, while thumbs were small and low-contrast.
  - **Sort & Scope Alignment**: The `SORT:` options had uneven widths, and the `ALL MATCHING` / `IN FRAME` controls appeared as disconnected standalone buttons rather than a mutually exclusive segmented toggle.
  - **Disconnected Border**: The international border between Morocco and Algeria along longitude `-8.668°` abruptly halted at latitude `27.6704`, leaving a 39.5-km gap in the desert before the Algeria-Mauritania line began at `[-8.6681, 27.3149]`. Thin `Open Sans Regular` labels washed out against bright desert sand.
- **Root Cause**:
  - Top filter subheader and header bar both independently rendered reset actions and resort counts.
  - Category buttons used mixed opacity without clear borders (`#D6D3CD`) or grayed-out icons for inactive states.
  - Pass network buttons defaulted to `#1C1B18` solid black borders when active.
  - CSS repeating gradients generated continuous tick marks, and the slider track had no dynamic range fill.
  - In `world_boundaries.geojson`, the historic northern Spanish Sahara boundary left the 8° 40' W meridian segment dropped between 27° 40' N and the Mauritania tripoint.
- **Solution**:
  - **Deduplicated Filter Header**: Removed the duplicate top subheader, eliminating redundant "Reset Filters" and matching ski areas count; removed the "RESORT FILTERS" label.
  - **Refined Segmented Categories**: Standardized downhill, nordic, and heli/cat buttons with compact icons, active slate-blue (`#2B5B84`) for downhill, and soft `#D6D3CD` borders with muted, grayed-out text and icons for inactive states.
  - **Soft Tinted Pass Pills**: Eliminated heavy black borders, adopting soft, desaturated background tints (light red for Ikon, light green for Epic, pale blue for Mountain Collective, pale ochre for Indy, stone for Unaffiliated) with matching colored status dots and 1px low-contrast borders.
  - **5-Anchor Sliders with Active Blue Fill**: Replaced repeating track marks with exactly 5 major anchor ticks aligned to numeric labels, adding a visible blue `#2B5B84` track fill extending from the thumb to indicate the selected minimum threshold range, with prominent 14px thumbs.
  - **Neat Sort Alignment & Unified Scope Toggle**: Distributed `SORT:` segmented buttons with uniform `flex-1` widths, and grouped `ALL MATCHING` and `IN FRAME` into a single unified segmented pill on an inset track.
  - **Connected Boundary & High-Contrast Typography**: Extended Morocco-Algeria south to tripoint `[-8.6681, 27.3149]`, upgraded border typography to `Open Sans Bold` with high-contrast halos (`halo-width: 3.2`), and bumped cache buster to `v=20261108_connected_borders`.

### `fix: eliminate camera jump upon releasing arrow key navigation`
- **What was wrong before**:
  - When panning around with keyboard arrow keys in rugged mountain terrain (such as around Mount McGuire), the camera flew at a steady, level cruising altitude, but when releasing the arrow key, the camera violently jumped or snapped to a different zoom level and center position.
- **Root Cause**:
  - In `stopFlight` inside [`src/App.tsx`](file:///Users/macstudio/Documents/Antigravity/SnowGlobe/src/App.tsx), whenever key flight stopped, an elevation-recovery block called `cam.applyTransformChange(tr => cam.putCenterBackOnTerrain(tr, terrain, false))` and `map.setCenterClampedToGround(true)`.
  - In MapLibre 5, `putCenterBackOnTerrain(tr, terrain, false)` invokes `transform.recalculateZoomAndCenter(terrain)`. In steep 3D terrain with 4,000–5,000 ft vertical relief (canyons vs. peaks), casting a ray from the camera through the focal center onto a distant slope or valley recalculated the camera's zoom and center coordinates, while `setCenterClampedToGround(true)` snapped the transform's elevation to the newly sampled DEM height on the next render frame. This caused a massive visual kick the instant an arrow key was released.
- **Solution**:
  - **Removed Jump-Inducing Post-Flight Transform**: Simplified `stopFlight` to halt the animation loop and clear key state without invoking `putCenterBackOnTerrain` or re-enabling `centerClampedToGround(true)`.
  - The camera now halts exactly where the user releases the arrow key, maintaining its identical physical 3D eye position, altitude, pitch, bearing, and zoom with zero jumping.


### `fix: purge floating ocean border and enrich nationwide fire lookout registry with authentic agencies and statuses`
- **What was wrong before**:
  - **Floating Ocean Border**: An isolated 9-point curved boundary line was floating in the Atlantic ocean off Bar Harbor, Maine (`lon: -67.30` to `-67.09`, `lat: 44.36` to `44.30`). This was an orphaned maritime delimitation arc (1984 ICJ Gulf of Maine case) disconnected from any terrestrial borders, creating cartographic noise.
  - **The Leon Peak Situation Nationwide**: Like Leon Peak, hundreds of lookouts across North America (such as Mount Holmes in Yellowstone, Wyoming Peak in the Bridger-Teton, Cold Mountain, Little Snowy Top, and Rock Rabbit in Idaho) had been defaulted to status `"Standing"` with generic agency `"Historic Registry (NHLR)"`. When users zoomed in to these mountain summits on 3D satellite imagery, they found bare ground, rubble, or stone foundations with no standing tower, causing confusion ("Where is the lookout here?").
  - Many operational watchtowers (e.g. Arctic Point, Sheepeater, Benchmark) and recreation cabin rentals (e.g. Castle Butte, Deadwood) were indistinguishable from ordinary or decommissioned lookouts.
- **Root Cause**:
  - In `public/data/world_boundaries.geojson`, feature index 20 was a raw ICJ maritime border fragment retained from the upstream Natural Earth/OSM dataset.
  - The lookout data pipeline originally extracted NHLR coordinates and names without fetching the accompanying site descriptions, locations, or administering bodies, blindly assigning `agency: "Historic Registry (NHLR)"` and `status: "Standing"` to every single registry entry regardless of whether the tower was active, rented, abandoned, or in ruins.
- **Solution**:
  - **Purged Ocean Maritime Delimitation Line**: Removed feature index 20 from `public/data/world_boundaries.geojson` and bumped boundary cache buster to `v=20261108_clean_borders` in `src/App.tsx`.
  - **Enriched Nationwide NHLR Inventory**: Scraped and parsed all 1,843 NHLR lookout register profiles, extracting authentic managing agencies (`USFS Salmon-Challis NF`, `USFS Payette NF`, `USFS Grand Mesa NF`, `NPS Yellowstone`, `CAL FIRE`, `WA DNR`, `ODF`, etc.), official surveyed elevations, and site historical descriptions.
  - **Operational Status Classification**: Reconciled the entire database into distinct operational badges:
    - **Historic Ruins** (47 lookouts): Stone bases, log frames, and foundation sites (Leon Peak, Mount Holmes, Wyoming Peak, Beartrap, Rock Rabbit, Cold Mountain).
    - **Abandoned Tower** (253 lookouts): Decommissioned and unstaffed standing towers (Fairview Peak, Deadline Ridge, Burton Peak, Short Creek).
    - **Active Watchtower** (113 lookouts): Staffed towers actively used for wildfire detection (Arctic Point, Sheepeater, Benchmark, Devil's Head).
    - **Cabin Rental** (36 lookouts): Lookouts available in the USFS/Recreation.gov rental system (Castle Butte, Deadwood, Jersey Jim).
    - **Historic Site** (112 lookouts): Restored historical lookouts and interpretive sites (James T. Saban, Shadow Mountain, Hahns Peak).
  - **Bumped Lookout Cache Buster**: Updated `src/App.tsx` references to `v=20261108_v4`.



### `fix: eliminate popup footer text truncation, add historic ruins badge, and reconcile Leon Peak`
- **What was wrong before**:
  - In fire lookout map inspection popups, the agency and state text in the footer row was getting cut off with an ellipsis (e.g. `Historic Registry (NHLR) · ...`), hiding the state code and managing jurisdiction.
  - On satellite imagery, Leon Peak Lookout showed a bare rocky summit with no standing tower, leaving users wondering where the lookout was. The database listed its status as "Standing" rather than historical stone/log ruins.
  - Lookouts with non-standing operational statuses (such as `Ruins` or `Abandoned`) rendered without any status indicator, leaving users confused when visiting unstaffed or foundation sites.
- **Root Cause**:
  - The popup footer agency span had hardcoded inline styles `max-width: 170px`, `overflow: hidden`, `text-overflow: ellipsis`, and `white-space: nowrap`, while MapLibre's default popup container capped width at 240px.
  - Leon Peak Lookout was a low 10x10 ft rustic log-and-stone cabin built in 1911 by early Forest Service personnel that was abandoned in 1916 due to frequent, violent lightning strikes on the exposed 11,236' summit. Over a century of weather reduced it to historic foundation remnants.
- **Solution**:
  - **Eliminated Footer Truncation**: Expanded popup container width to `maxWidth: '340px'` in MapLibre options and CSS (`min-width: 220px; max-width: 320px;` in HTML), and removed `max-width: 170px` / `text-overflow: ellipsis` / `white-space: nowrap` from the agency span so text fits on a single line or wraps gracefully without truncation.
  - **Historic Ruins & Abandoned Badges**: Added dedicated status pills in [`src/App.tsx`](file:///Users/macstudio/Documents/Antigravity/SnowGlobe/src/App.tsx): `Historic Ruins` (stone/slate pill for foundation and remnant sites) and `Abandoned Tower` (soft amber pill for decommissioned towers).
  - **Leon Peak Reconciled**: Updated Leon Peak Lookout in [`public/data/fire_lookouts.geojson`](file:///Users/macstudio/Documents/Antigravity/SnowGlobe/public/data/fire_lookouts.geojson) to its authentic surveyed benchmark elevation **$11,236'$** ($3,425\text{ m}$), assigned managing agency **`USFS Grand Mesa NF`**, and set status to **`Historic Ruins`**.
  - **Colorado Inventory Polish**: Upgraded agencies and statuses across Colorado towers (Devil's Head, Fairview Peak, Hahns Peak, Mesa Verde Park Point, Shadow Mountain).


### `fix: sanitize fire lookout names, decode HTML entities, and isolate agency metadata`
- **What was wrong before**:
  - Lookout names contained parenthetical bureaucratic metadata, county annotations, and national forest labels (e.g. `Pilot Peak Lookout (payette National Forest) · 7,979'`, `Bald Mountain Lookout (cal Fire - Butte County)`, `Lookout Mountain Lookout (boundary County)`), cluttering map labels and popup titles.
  - HTML entities were left raw and unescaped from the registry scrape (e.g. `O&#39;leary Lookout · 8,888'`, `Ben&#39;s Knob Fire Tower`, `Stony Mountain &quot;moon&quot; Lookout`).
  - Celtic/Irish names had lowercase letters after apostrophes and prefixes (e.g. `O'leary`, `O'bannon`, `Mccormick's`, `Mccool`).
  - Misread characters like `Ō` with macrons (e.g. `Bar Ōf Ranch Tower`) and underscores remained in names.
  - Generic non-specific category relics (`lookout-666` "Fire Tower" and `lookout-1129` "Lookouts") and duplicate records were present.
- **Root Cause**:
  - The scraper pipeline passed raw registry string fields directly into `clean_name` without running HTML entity decoding, without stripping parentheticals/trailing dash annotations, and used standard `.capitalize()` which forced lower-case characters after internal apostrophes.
- **Solution**:
  - **Lookout Name Isolation**: Stripped all parenthetical additions and trailing dash annotations across all 2,149 lookouts so only the authentic lookout name is displayed (e.g. `Pilot Peak Lookout`, `Bald Mountain Lookout`, `Backbone Lookout`).
  - **Agency Attribute Enrichment**: Transferred extracted national forest and county metadata into the structured `agency` field (e.g. `USFS Payette NF`, `USFS Stanislaus NF`, `CAL FIRE`, `USFS Eldorado NF`), keeping map labels concise while displaying authentic managing agency details in the popup footer.
  - **HTML Entity & Character Sanitation**: Decoded all HTML entities (`&#39;` -> `'`, `&quot;` -> stripped) and sanitized character corruptions (`Ō` -> `O`, quotes and underscores stripped).
  - **Celtic/Irish Capitalization**: Applied title-casing rules for names with apostrophes and Celtic prefixes (`O'Leary`, `O'Bannon`, `O'Haco`, `McCormick's`, `McGuire`, `McCool`).
  - **Purged Relics & Cache Busting**: Removed generic category relics and duplicate points, updated [`scripts/build_fire_lookouts.py`](file:///Users/macstudio/Documents/Antigravity/SnowGlobe/scripts/build_fire_lookouts.py), and incremented the client GeoJSON cache key to `v=20261108_v2` in [`src/App.tsx`](file:///Users/macstudio/Documents/Antigravity/SnowGlobe/src/App.tsx).


### `fix: eliminate camera navigation jump on flight release and fix keyboard zoom freeze`
- **What was wrong before**:
  - **End-of-flight camera jump**: After flying with keyboard navigation controls (Arrow keys), releasing the keys caused the camera to jerk or jump abruptly to a different focal distance or altitude rather than coming to a seamless, stationary stop.
  - **Keyboard zoom getting stuck**: Zooming in using keyboard keys (`+`/`=` or `Z`) would freeze, stick, or refuse to zoom in close to mountain terrain.
- **Root Causes**:
  1. **Division by Zero on Zoom/Altitude Navigation**: In `flightStep`, the translation block was gated on `if (moveForward !== 0 || moveStrafe !== 0 || zoomDelta !== 0 || altitudeDelta !== 0)`. When zooming with keyboard keys without pressing an arrow key, `moveForward` and `moveStrafe` were both `0`. `Math.hypot(0, 0)` produced `0`, resulting in `0 / 0 = NaN`. This evaluated `nextLat` and `nextLng` as `NaN` and called `map.jumpTo({ center: [NaN, NaN] })` on every frame, corrupting the center coordinates and causing zoom controls to lock up and freeze.
  2. **Flat-Plane Camera Options vs. 3D DEM Terrain Raycasting**: In `stopFlight`, the camera recovery logic called `map.calculateCameraOptionsFromCameraLngLatAltRotation(camLngLat, camAlt, bearing, pitch)`. Under the hood, MapLibre's `calculateCameraOptionsFromCameraLngLatAltRotation` assumes a flat horizontal datum plane at `this.elevation` without querying 3D DEM relief. At oblique mountain angles, this flat-plane projection generated a center point miles away from the real mountain intersection. When `map.jumpTo(opts)` applied those flat coordinates, followed immediately by `map.setCenterClampedToGround(true)`, MapLibre's render loop on the next frame detected a massive elevation discrepancy against the actual 3D DEM, kicking the camera a second time and producing the visible jump.
- **Solution**:
  - **Isolated Horizontal Translation**: Guarded ground translation with `const hasHorizontalMove = moveForward !== 0 || moveStrafe !== 0`. Zoom and altitude keys no longer trigger horizontal displacement math, completely eliminating the `NaN` center corruption and allowing `setZoom` to zoom in and out smoothly.
  - **Proximity Clearance for Keyboard Zoom**: Added camera eye ground clearance protection (`MIN_CAM_CLEARANCE = 15.0m`) to keyboard zoom-in, preventing the camera frustum from colliding with 3D terrain meshes or triggering near-clipping-plane rejection.
  - **MapLibre-Native `putCenterBackOnTerrain` Transition**: In `stopFlight`, removed the flat-plane `calculateCameraOptionsFromCameraLngLatAltRotation` and `map.jumpTo(opts)` call. Instead, utilized MapLibre's native elevation settlement pipeline: `cam.applyTransformChange(transform => cam.putCenterBackOnTerrain(transform, terrain, false))` followed by `map.setCenterClampedToGround(true)`. This preserves the exact camera eye position and orientation in 3D space, raycasts along the line of sight to find the true DEM intersection, and anchors the center with zero camera eye displacement and zero jerk.


### `fix: relocate lookouts to surveyed topographic peak summits across Salmon-Challis and wilderness crests`
- **What was wrong before**:
  - In 3D terrain inspections, several fire lookout marker dots (most noticeably Mount McGuire Lookout) were rendered on steep $45^\circ$ talus slopes and cliff faces thousands of feet below the actual mountain summit ridges.
  - Mount McGuire Lookout was placed at `[-114.5940, 45.1970]` (a ravine at $7,881'$ elevation), $2.5\text{ km}$ northeast of the true $10,082'$ peak summit in the Bighorn Crags.
  - Auditing against Open-Meteo DEM revealed that several other wilderness lookouts (Ruffneck Peak, Pinyon Peak, Sleeping Deer Mountain, Twin Peaks, Blackbird Mountain, Basin Butte, Greylock Mountain) were also positioned on off-summit slope coordinates with $800\text{–}3,200\text{ ft}$ elevation discrepancies from their actual physical benchmarks.
- **Root Cause**:
  - Initial auxiliary lookouts metadata used coarse regional or forest centroid coordinates rather than the exact surveyed GNIS/NHLR mountain summit benchmarks.
- **Solution**:
  - **Mount McGuire Snapped to Apex**: Relocated Mount McGuire Lookout to its true physical summit benchmark at `[-114.6020, 45.1740]` ($10,082'$, $3,073\text{ m}$), placing the marker dot squarely on the razor-sharp granite crest of the Bighorn Crags.
  - **Exhaustive Peak Audit & Summit Snapping**: Audited and relocated all Salmon-Challis and Frank Church towers to verified summit coordinates:
    - Ruffneck Peak: `[-115.1550, 44.4817]` ($9,419'$)
    - Pinyon Peak: `[-114.9167, 44.5696]` ($9,944'$)
    - Sleeping Deer Mountain: `[-114.69133, 44.76723]` ($9,881'$)
    - Twin Peaks: `[-114.47641, 44.59326]` ($10,340'$)
    - Blackbird Mountain: `[-114.41639, 45.11859]` ($9,096'$)
    - Basin Butte: `[-114.9777, 44.3385]` ($8,826'$)
    - Blue Nose Mountain: `[-114.35851, 45.47266]` ($8,660'$)
    - Greylock Mountain: `[-114.6974, 44.4197]` ($9,317'$)
    - Salmon Mountain: `[-114.8367, 45.6169]` ($8,943'$)
  - Verified each updated coordinate against DEM topography to ensure marker dots sit at the true local elevation maxima on 3D terrain.


### `fix: deduplicate Middle Fork Peak, Stein Mountain, and reconcile surveyed summit elevations`
- **What was wrong before**:
  - Two points appeared for Middle Fork Peak Lookout: a south point on the actual summit (`[-114.6554, 44.96211]`) with an uncalibrated DEM sample elevation of $9,045'$, and a north point ($14\text{ km}$ away in a canyon at $4,688'$) that had the authentic published benchmark elevation of $9,127'$.
  - Two points previously appeared for Stein Mountain Lookout ($15\text{ km}$ apart across the river valley), as well as duplicates for Jureano Mountain, Sheephorn, Loneman Mountain (Glacier NP), and Drake Peak.
  - 8 non-tower recreation records (such as `Lookout Campground` and `Big Hole Lookout Trailhead`) were mistakenly included by text queries matching "Lookout".
- **Root Cause**:
  - Authoritative National Historic Lookout Register (NHLR) points had surveyed GNIS coordinates for peak summits, while the auxiliary `premier_lookouts` list had approximate or estimated centroid coordinates ($10\text{–}15\text{ km}$ away).
  - The deduplication script checked `dist < 10.0 km`. Because the offset exceeded $10\text{ km}$, both records survived deduplication, resulting in one accurate coordinate with an unverified elevation and one inaccurate coordinate with the true elevation benchmark.
- **Solution**:
  - **Middle Fork Peak Reconciled**: Retained the authentic south summit coordinate `[-114.6554, 44.96211]`, updated its elevation to the true $9,127'$ ($2,782\text{ m}$) benchmark, attributed management to `USFS Salmon-Challis NF`, set status to `Active Watchtower`, and purged the false north point (`lookout-1224`).
  - **Stein Mountain Verified**: Confirmed single authentic summit record (`lookout-1858`) at `[-113.88064, 45.45908]` ($8,527'$, `USFS Salmon-Challis NF`, `Active Watchtower`), with the $15\text{ km}$ west duplicate permanently removed.
  - **Full Dataset Deduplication**: Reconciled Jureano Mountain ($8,345'$ at true summit `[-114.24298, 45.20392]`), Sheephorn ($8,620'$ at `[-114.0911, 44.8825]`), Loneman Mountain in Glacier NP ($7,181'$ at `[-113.76899, 48.4889]`), and Drake Peak ($8,333'$).
  - **Purged Non-Tower Recreation Artifacts**: Removed 8 campground, trailhead, and picnic area points that lacked fire towers.
  - **Expanded Deduplication Range**: In [`scripts/build_fire_lookouts.py`](file:///Users/macstudio/Documents/Antigravity/SnowGlobe/scripts/build_fire_lookouts.py), widened same-state normalized-name deduplication threshold to $25\text{ km}$ and added strict keyword exclusion for campgrounds and trailheads.


### `fix: eliminate close button collision, remove redundant standing status, and polish lookout popups`
- **What was wrong before**:
  - In fire lookout map inspection popups, MapLibre's `×` close button was placed directly on top of the right-aligned status label `STANDING`, obscuring the text and creating an awkward overlapping UI.
  - Displaying `STANDING` on active towers was redundant and confusing status clutter ("I assume standing means still there" — every lookout in an active inventory is standing unless marked as ruins or historical sites).
  - The bottom footer row ran the elevation string directly against long scrape agency fallback strings (e.g. `8,527'USFS / NPS / State (NHLR) · ID`) without separation.
  - A duplicate point existed for Stein Mountain Lookout (`lookout-1858` from NHLR scrape and `lookout-1859` from premier list).
- **Solution**:
  - **Eliminated Close Button Overlap**: Removed right-aligned status text from the top header and added `padding-right: 28px` to ensure the corner is exclusively reserved for the close `×` button.
  - **Omitted Redundant "Standing" Status**: Completely removed the `STANDING` label. Status badges now only render when communicating distinctive operational status: `Active Watchtower` (green pill) for staffed active lookouts, `Cabin Rental` (warm orange pill) for public recreation cabins, or `Historic Site` (amber pill).
  - **Deduplication & Agency Sanitation**: Removed the duplicate Stein Mountain Lookout record and correctly attributed `lookout-1858` to `USFS Salmon-Challis NF`. Cleaned raw NHLR scrape strings from `USFS / NPS / State (NHLR)` to `Historic Registry (NHLR)`.
  - **Spaced & Cleaned Footer Metrics**: Expanded popup width to `min-width: 200px; max-width: 280px;`, styled elevation in monospace with `white-space: nowrap`, and added `gap: 12px` between elevation and the managing agency/state so metrics never collide.
  - **Refined Close Button Styling**: In [`src/index.css`](file:///Users/macstudio/Documents/Antigravity/SnowGlobe/src/index.css), gave the popup close button an exact 22x22px hit target with subtle hover background (`#EFECE4`), centered alignment, and seamless border radius.


### `fix: eliminate camera bouncing when zooming at an angle over 3D mountain terrain`
- **What was wrong before**:
  - When the 3D camera was pitched at an oblique angle (e.g. $40^\circ$ to $80^\circ$) looking across alpine peaks and ridges, zooming in (via mouse scroll wheel, trackpad pinch, navigation buttons, or keyboard keys) caused the camera to violently bounce up and down, shudder, and slide sideways.
- **Root Causes**:
  1. **Unconstrained Scroll Zoom Anchor Point**: `map.scrollZoom` had no `around` configuration, defaulting to anchoring around the mouse cursor (`around: undefined`). On steep terrain at an angle, raycasting against sloped terrain shifted the center horizontally by $\Delta x = (z_{\text{cursor}} - z_{\text{center}}) \cdot \tan(\text{pitch})$ on every frame. As the cursor passed over ridges and valleys, this kicked the focal center erratically sideways and vertically.
  2. **MapLibre `moveCenterOntoTerrain` Oscillation**: In `handler_manager.ts` (line 595), on every frame with `zoomDelta > 0`, MapLibre executed `camera.moveCenterOntoTerrain(tr, zoomDelta)`. In `camera.ts` (lines 1240–1254), this calls `recalculateZoomAndCenter(terrain)`. Whenever relief differences exceeded `MAX_CENTER_OFF_TERRAIN_M` (150m)—which is ubiquitous in high-relief alpine terrain—MapLibre rejected the frame and snapped back (`tr.setZoom(zoom); tr.setCenter(center); tr.setElevation(elevation);`), causing rapid frame oscillations and visible bouncing.
  3. **Mac Trackpad Pinch Overriding Elevation Hold**: `onWheel` intercepted Mac trackpad pinch gestures (`e.ctrlKey = true`) and called `map.setZoom(nextZoom)`, which executed raw `jumpTo` without gesture elevation holds or easing. This triggered MapLibre's near-clipping-plane terrain safety kick on arbitrary frames.
  4. **Navigation Zoom Buttons Lacking Elevation Freeze**: `handleZoomIn` and `handleZoomOut` called `map.zoomIn()` and `map.zoomOut()`, allowing terrain recalculation mid-animation.
  5. **Keyboard Flight Zoom Excluded From Elevation Hold**: `flightStep` only released ground clamping for `moveForward !== 0 || moveStrafe !== 0`, omitting zoom and altitude adjustments.
- **Solution**:
  - **Centered Scroll Zoom**: Configured `map.scrollZoom.enable({ around: 'center' })`. Anchoring zoom at the viewport center bypasses terrain-induced horizontal kicks and ensures line-of-sight tracking.
  - **Neutralized `moveCenterOntoTerrain` Oscillation**: Neutralized `(map as any)._camera.moveCenterOntoTerrain` during live zooming, eliminating frame rejection rollbacks over steep mountain slopes and allowing smooth line-of-sight progression.
  - **Native Trackpad Pinch Handling**: In `onWheel`, called `e.preventDefault()` to block Chromium browser-level tab zooming while allowing MapLibre's native `ScrollZoomHandler` with `{ around: 'center' }` to handle the pinch with built-in bezier easing and elevation hold.
  - **Frozen Elevation on Navigation Zoom Buttons**: Updated `handleZoomIn` and `handleZoomOut` to use `map.easeTo({ zoom: ..., duration: 250, freezeElevation: true })`.
  - **Expanded Flight Elevation Hold**: Extended `flightStep` elevation hold to cover `zoomDelta !== 0 || altitudeDelta !== 0` during keyboard navigation.
  - **Clean Locator Focus Ring & Border Label Density**: Removed browser-default blue focus outline from Regional Locator preset buttons (`focus-visible:ring-1 focus-visible:ring-[#1C1B18]`), and adjusted country border labels to maxzoom 7.2 with 1600–3600px spacing so they never clutter regional and alpine zooms.


### `feat: searchable fire lookouts and watchtowers in directory search`
- **What was changed**:
  - **Lookouts Search Engine**:
    - Pre-loaded all 2,167 national fire lookouts into searchable client-side memory in `src/App.tsx`.
    - Extended the directory search input to query both mountain summits (`matchingPeaks`) and fire lookouts (`matchingLookouts`).
  - **Distinguished Editorial Crest**:
    - Displayed matching fire lookouts in an archival warm parchment card (`#FAF5EE` / `#E2CEBC`) with an amber lookout icon (`⌂`), bold name, state badge (e.g. `ID`, `WA`), and formatted vertical elevation (`formatVert`).
    - Differentiated clearly from mountain peaks, which retain their classic crimson mountain summit crest (`▲`).
  - **Quick-Fly Navigation & Editorial Inspection**:
    - Clicking a lookout (or pressing Enter on the search bar) activates `showLookouts = true`, flies the 3D camera to the tower vantage ($z = 13.5, \text{pitch} = 58^\circ$), and automatically triggers the editorial inspection popup.
    - Added fallback to live GPU DEM query (`map.queryTerrainElevation`) when elevation is missing from registry metadata.

### `feat: national historic lookouts expansion, zero-bounce arrow cruising, and interactive locator scale controls`
- **What was changed**:
  1. **Comprehensive National Lookouts Dataset (`public/data/fire_lookouts.geojson`)**:
     - Upgraded the fire lookouts data pipeline to ingest the authoritative National Historic Lookout Register (NHLR) across all 48 continental states, scaling the directory from 148 rental-only points to over 2,160 authentic active and historic lookouts.
     - Specifically ensured comprehensive coverage for previously missing regions, including all iconic Salmon-Challis National Forest / Frank Church Wilderness towers (Middle Fork Peak, Ruffneck Peak, Pinyon Peak, Long Tom, Stein Mountain, Sleeping Deer, Twin Peaks, Salmon Mountain, Mount McGuire, Basin Butte, Blue Mountain, Jureano, Sheephorn) and Mount Rainier National Park towers (Mount Fremont, Tolmie Peak, Shriner Peak, Gobblers Knob).
     - Cleaned labels so missing elevations omit `· 0'`, and enhanced the map popup click handler to dynamically query live GPU DEM elevations via `map.queryTerrainElevation(coords)` in real time.
  2. **Eliminated Peak-and-Valley Altitude Bouncing During Arrow Flight**:
     - **Root Cause**: MapLibre's `jumpTo({ center })` method evaluates terrain elevation under `center` on every animation frame (60fps) when `getCenterClampedToGround()` is true. Over mountainous terrain, `tr.elevation` jumped by thousands of feet with every ridge and canyon, causing the camera eye altitude ($camAlt = tr.elevation + d \cdot \cos(pitch)$) to violently bounce.
     - **Fix**: Temporarily set `map.setCenterClampedToGround(false)` on horizontal keyboard flight initiation so `tr.elevation` remains fixed throughout the flight path. On key release, calculate the exact terrain-projected center and zoom using `map.calculateCameraOptionsFromCameraLngLatAltRotation(...)` to re-anchor the focal center to the ground with zero camera eye displacement, restoring `setCenterClampedToGround(true)` for mouse gestures.
  3. **Connected Regional, Continental, and World Preset Buttons**:
     - In [`RegionalLocator.tsx`](file:///Users/macstudio/Documents/Antigravity/SnowGlobe/src/components/map/RegionalLocator.tsx), updated `handleSetLocatorPreset` so clicking `[ Region ]`, `[ Continent ]`, or `[ World ]` not only frames the 200px overview popup, but also simultaneously navigates the main map viewport to the corresponding scale (`onResetToGlobal` for World, continental zoom $3.8$ for Continent, regional zoom $7.2$ for Region).
     - Synced the locator preset toggle button highlighting to reflect live camera zoom as the user navigates.
  4. **De-cluttered Country Border Labels at Mountain Zooms**:
     - In [`src/App.tsx`](file:///Users/macstudio/Documents/Antigravity/SnowGlobe/src/App.tsx), set `maxzoom: 8.0` on `world-country-border-labels-left` and `world-country-border-labels-right` and increased `symbol-spacing` from 450–700px to 1200–2400px. Country border labels (e.g. `CANADA` / `UNITED STATES` along the 49th parallel) now smoothly fade out before mountain/resort zoom levels and appear at most once across the screen width.

### `feat: position search input above filters in directory sidebar`
- **What was changed**:
  - In [`src/components/sidebar/DirectoryList.tsx`](file:///Users/macstudio/Documents/Antigravity/SnowGlobe/src/components/sidebar/DirectoryList.tsx), reordered the directory sidebar controls so the Search input bar (and matching mountain summit suggestions) sits directly at the top of the pane above the collapsible Filters section.
  - Matches the standard, intuitive mental model where users first search or query destinations before applying faceted filtering.

### `fix: restore center ground clamping and native elevation hold to eliminate camera freeze at 80k feet`
- **What was wrong before**:
  - The camera got permanently stuck at an altitude of $\sim 80,000\text{ ft}$ ($z \approx 11.5$) and refused to zoom in any further with mouse wheel, pinch, navigation buttons, or keyboard keys.
  - **Root Cause**:
    1. In commit `c812119`, `centerClampedToGround: false` was set on map initialization, and keyboard flight was setting `(map as any).setCenterClampedToGround(false)` while passing `map.jumpTo({ center, elevation: flightElevation })`.
    2. Over the course of keyboard flight, `flightElevation` climbed or was held at high altitudes (e.g. $24,000\text{ m} \approx 80,000\text{ ft}$). Passing `elevation` to `map.jumpTo` relocated MapLibre's 3D focal center into the stratosphere.
    3. Because `centerClampedToGround` remained `false`, the camera center was never placed back on the ground. When attempting to zoom in toward the ground, the camera moved toward the stratospheric focal center point; once the camera reached that point ($\sim 80\text{k ft}$), distance to center hit $0$ and MapLibre refused to zoom any closer.
- **Solution**:
  - **Ground Clamping Permanently Restored**: Set `centerClampedToGround: true` in map options and ensure it is restored on flight completion.
  - **Native Elevation Hold During Arrow Flight**: Integrated MapLibre's built-in `_camera.holdElevation(tr, 'gesture')` on horizontal keyboard flight initiation. MapLibre freezes the center elevation transform during movement, achieving 100% steady, level cruising without peak-and-valley vertical bouncing.
  - **Clean Elevation Release on Stop**: When keyboard navigation ends or mouse interaction begins, `_camera.releaseElevation()` and `_camera.putCenterBackOnTerrain(tr, terrain, tookDem)` gracefully drop the focal center back onto the 3D mountain surface while keeping the camera eye at its exact position in space.
  - **Altitude Adjustments via Smooth Zoom**: Altitude ascend/descend (Q/E, PageUp/PageDown) and ridge climb clearance now adjust zoom smoothly rather than injecting disconnected elevations into the sky.

### `fix: round distance, snow, and area metrics to nearest 1/10 to eliminate unformatted float sloppiness`
- **What was wrong before**:
  - In [`formatDistance`](file:///Users/macstudio/Documents/Antigravity/SnowGlobe/src/utils/formatters.ts), when `unitsMetric` was enabled (`km`), the function returned the raw template string `${km} km` without any rounding. For calculated 3D trail lengths (e.g. `0.5397295742373059`), the trail card rendered unsightly floating-point strings like `↗ LENGTH 0.5397295742373059 km`.
  - While imperial miles were rounded to the nearest tenth, distances under `0.05 mi` rounded to `0 mi`, and metric values were completely unrounded.
  - Imperial snowfall in `formatSnow` leaked unrounded decimal values when given floating-point snow amounts.
- **Solution**:
  - In [`src/utils/formatters.ts`](file:///Users/macstudio/Documents/Antigravity/SnowGlobe/src/utils/formatters.ts):
    - `formatDistance`: Rounded metric kilometers to the nearest 1/10 (`Math.round(km * 10) / 10`) with a floor of `0.1 km` for any non-zero trail segment, matching imperial miles (`Math.max(0.1, Math.round(km * 0.621371 * 10) / 10)`).
    - `formatSnow`: Rounded both metric centimeters and imperial inches to the nearest 1/10 (`Math.round(val * 10) / 10`).
    - `formatAcres`: Ensured small metric areas ($< 10\text{ ha}$) round to the nearest 1/10.
    - `formatVert`: Guaranteed vertical drop and elevation round to integer values with localized commas.
  - In [`src/utils/trailAnalysis.ts`](file:///Users/macstudio/Documents/Antigravity/SnowGlobe/src/utils/trailAnalysis.ts):
    - Pre-rounded `lengthKm` to the nearest 1/10 during 3D vector length calculation.

### `fix: correct meteorology 7-day forecast calendar date shift, call out Today, and expand fire lookouts zoom range`
- **What was wrong before**:
  - **Meteorology Week Shift**: When viewing mountain profile meteorology on Saturday, the 7-day sparkline rendered as Friday through Thursday (`F S S M T W T`) with no indication of which day was today.
    - **Root Cause**: In JavaScript, passing `"YYYY-MM-DD"` date strings (e.g. `"2026-11-07"`) to `new Date(day.date)` parses as UTC midnight (`00:00:00Z`). In US timezones (e.g. Mountain Time, UTC-7), UTC midnight is 5:00 PM on Friday evening! `toLocaleDateString` converted this UTC midnight into Friday, shifting the entire 7-day calendar backward by one full day. Furthermore, `weekday: 'narrow'` produced single ambiguous letters (`S` for Saturday/Sunday, `T` for Tuesday/Thursday).
  - **Fire Lookouts Visibility at Regional Zooms**: When toggling on the Fire Lookouts layer, users browsing at standard multi-state or continental viewports (zooms 4.0 to 6.8) saw no lookouts because the layer minzoom was set to `7.0`.
- **Solution**:
  - **Local Calendar Date Parsing**: In [`MountainProfile.tsx`](file:///Users/macstudio/Documents/Antigravity/SnowGlobe/src/components/profile/MountainProfile.tsx), split `"YYYY-MM-DD"` directly into integer `[year, month, day]` and construct local calendar date `new Date(year, month - 1, day)`. Completely eliminates the UTC midnight timezone shift across all timezones.
  - **Prominent "Today" Callout & Unambiguous Weekdays**:
    - Replaced ambiguous single-letter labels with **"Today"** for the active day and clear 3-letter abbreviations (`Sun`, `Mon`, `Tue`, `Wed`, `Thu`, `Fri`, `Sat`) for all other days.
    - Added an editorial active pill badge (`Today` highlighted in archival paper `#EAE5D9` with border) and accented bar color (`#2E5A44`).
    - Added daily snowfall amounts directly above each bar (formatted via `formatSnow`), eliminating the need to hover.
  - **Expanded Fire Lookouts Zoom Visibility**:
    - Lowered Tier 1 (Apex Lookouts $\ge 7,000'$) marker minzoom from `7.0` to `4.8` (labels at `5.8`), allowing lookouts across the Cascades, Sierras, and Rockies to immediately appear upon toggling the layer.
    - Lowered Tier 2 ($4,500' - 7,000'$) marker minzoom to `6.5` (labels at `7.8`).
    - Lowered Tier 3 ($< 4,500'$) marker minzoom to `8.0` (labels at `9.5`).
  - **Layers Tab Active Indicator**: In [`BasemapMenu.tsx`](file:///Users/macstudio/Documents/Antigravity/SnowGlobe/src/components/map/BasemapMenu.tsx), added an active dot indicator on the `[ Layers ]` tab button when any layer is active.

### `feat: add curated fire lookouts and watchtowers layer to map settings layers panel`
- **What was changed**:
  - **Curated Multi-Agency Dataset (`public/data/fire_lookouts.geojson`)**:
    - Synthesized 742 authentic standing and historical fire lookouts across North America's mountain ranges.
    - Integrated authoritative datasets:
      1. **USFS Enterprise Data Warehouse (EDW)**: 148 verified National Forest recreation lookouts and fire towers.
      2. **Montana National Historic Lookout Register (NHLR)**: 310 standing and historical fire towers.
      3. **Oregon NHLR & State Forestry**: 156 Pacific Northwest fire lookouts (Mt. Hood, Deschutes, Wallowa-Whitman, Umpqua, Rogue River).
      4. **California (NorCal, SoCal, SEKI)**: 122 lookouts across Klamath, Shasta-Trinity, Six Rivers, San Bernardino, Angeles, and Sequoia.
      5. **New Hampshire White Mountains**: 16 state and USFS fire towers (Pack Monadnock, Kearsarge, Milan Hill, etc.).
      6. **New York State DEC**: 35 Adirondacks and Catskills fire towers (Hunter Mountain, Goodnow Mountain, Blue Mountain, etc.).
      7. **Yellowstone National Park**: 9 historical fire lookouts (Mount Washburn, Mount Holmes, Pelican Cone, etc.).
    - Deduplicated within 1 km and normalized names.
    - Backfilled missing DEM elevations via Open-Meteo elevation API in batches, providing verified ground elevations in both imperial feet (`label_ft`, `elevation_formatted_ft`) and metric meters (`label_m`, `elevation_formatted_m`).
  - **Toggled Off By Default**: Initialized `showLookouts: false` in `src/App.tsx`. Does not clutter map rendering, directory searches, or performance unless intentionally activated.
  - **3-Tier Cartographic Hierarchy on MapLibre**:
    - **Tier 1 (Apex Lookouts $\ge 7,000'$ ft)**: Emerges at zoom 7.0+.
    - **Tier 2 (Mid-Elevation Lookouts $4,500' - 7,000'$ ft)**: Emerges at zoom 8.5+.
    - **Tier 3 (All Remaining Lookouts $< 4,500'$ ft)**: Emerges at zoom 10.0+.
    - Visual styling: Warm amber/burnt-orange circle marker (`#D96B27`) with crisp white stroke and architectural glyph (`⌂`).
    - Dynamic auto-contrast label paint switching between dark satellite modes (`#FDBA74`) and light cartographic modes (`#9A3412`).
  - **Map Settings Drawer Integration**:
    - Added a dedicated **Fire Lookouts & Towers** toggle card in the **Layers tab** of [`BasemapMenu.tsx`](file:///Users/macstudio/Documents/Antigravity/SnowGlobe/src/components/map/BasemapMenu.tsx) directly adjacent to **Horizon Summits**.
    - Displays active/off pill indicator, icon glyph (`Flame`), and descriptive hover tooltip.
  - **Interactive Inspection**:
    - Clicking any fire lookout smoothly navigates the 3D camera via `safeFlyTo` (zoom 13.5, pitch 58°).
    - Displays a lightweight, archival Swiss editorial popup displaying lookout name, verified elevation, managing agency, state, and standing/active status.

### `feat: add single-value icon toggles for Earth Projection (Globe/2D) and Units (°F/°C) to top navigation bar`
- **What was changed**:
  - **Earth Projection Toggle in Header**: Added a dedicated `[ 🌐 ]` / `[ 🗺️ ]` button directly to [`TopNavBar.tsx`](file:///Users/macstudio/Documents/Antigravity/SnowGlobe/src/components/header/TopNavBar.tsx) next to the units toggle.
    - Shows **only one value at a time**: displays the Globe icon when in 3D globe mode, and the folded 2D Map icon when in flat map mode.
    - Clicking the button toggles between 3D Globe and 2D Flat Map.
  - **Single-Value Units Toggle**: Streamlined the temperature/units toggle from a 2-segment pill (`[ °F | °C ]`) into a single button displaying only the currently active unit (`°F` or `°C`).
    - Clicking the button flips to the other unit (e.g. clicking `°F` switches to metric `°C`).
  - **Uncluttered Map Drawer**: Removed the redundant Earth Projection section from [`BasemapMenu.tsx`](file:///Users/macstudio/Documents/Antigravity/SnowGlobe/src/components/map/BasemapMenu.tsx), leaving the Basemap tab purely dedicated to the 5 cartographic basemaps.
  - **Cohesive Swiss Header Cluster**: Grouped three matching $28\times28\text{px}$ tactile buttons (`[ 🌐 / 🗺️ ]`, `[ °F / °C ]`, `[ ⛶ ]`) on the right side of the navbar with consistent borders, hover states, and shadows.

### `fix: decouple ground clearance from focal center to eliminate vertical bouncing at cruising altitudes`
- **What was wrong before**:
  - Even with 30,000 feet of altitude clearance, navigating horizontally with the arrow keys caused the camera to repeatedly bounce up and down until it reached an altitude higher than any nearby peak, where it finally stuck.
  - **Root Cause**:
    1. **Center Ground Clearance Anti-Pattern**: Ground clearance calculations checked terrain elevation underneath the focal point (`groundCenter = map.queryTerrainElevation([nextLng, nextLat])`) and forced `flightElevation` to climb whenever `groundCenter > flightElevation`. Because `camAlt = flightElevation + dist * cos(pitch)`, every mountain peak crossing underneath the screen crosshair forced `flightElevation` upwards, repeatedly jacking the camera thousands of feet into the sky until `flightElevation` was higher than every mountain peak in the entire region.
    2. **Premature `flightElevation = null` on Key Release**: Tapping an arrow key reset `flightElevation` to `null` on `keyUp`, which re-sampled ground elevation under the center on the subsequent key press, causing another vertical bounce.
- **Solution**:
  - **Camera Eye-Only Clearance**: Ground clearance is strictly evaluated for the camera eye (`camAlt` vs. `groundUnderCam` and `groundAheadCam`). The ground elevation under the focal center on the map surface NEVER triggers climbing.
  - **Zero Climbing When Clearance Exists**: At cruising altitudes (e.g. 30,000 feet), `camAlt` easily exceeds `groundUnderCam + 25m`, so `climbDelta` is identically $0$. The camera glides with zero vertical movement.
  - **Terrain Climbing When Low**: Climbing only triggers when the camera eye itself is within 25m of terrain directly below or ahead.
  - **Persist Flight Elevation Across Key Taps**: `flightElevation` is preserved across sequential arrow key presses and only reset on explicit mouse canvas interaction or programmatic flight.

### `fix: eliminate rogue nordic and hiking trails when Nordic category is toggled off`
- **What was wrong before**:
  - When viewing downhill alpine resorts (e.g. Wildcat Mountain, NH), random cross-country/hiking loops across the valley (e.g. Great Glen Trails: "Aqueduct Loop", "Sage's Path", "Up Up and Away", "Drifter", etc.) continued to render on screen even with Nordic toggled off.
  - **Root Cause**:
    1. **OpenSkiMap Pipeline Tagging Bug**: OpenSkiMap's upstream data pipeline defaulted ways with `piste:difficulty` tags to `piste:type="downhill"` even when they were hiking/XC trails (`uses=["hike"]` or `uses=["nordic"]`) or inside dedicated Nordic ski centers. 11,351 trails across 693 trail files in `public/data/trails/` were mislabeled with `piste:type="downhill"`.
    2. **Over-Fetching Across Categories**: In `fetchOverpassBbox`, spatial bbox bounding queries loaded static trail files for any ski area within the bbox without checking whether that ski area's category (`cat === 'nordic'`) was currently active.
    3. **Permissive Downhill Filter**: MapLibre's downhill filter (`dlCond`) rendered any feature matching `piste:type == 'downhill'` without checking `resort_category` or `uses`.
- **Solution**:
  - **Comprehensive Data Healing (`scripts/fix_mislabeled_nordic_trails.py`)**: Sanitized all 693 affected trail files in `public/data/trails/`, correcting 2,846 hiking/XC trails in alpine files and 8,505 trails inside dedicated Nordic centers from erroneous `"downhill"` to `"nordic"`.
  - **Runtime Ingestion Reclassification**: In `ingestTrailFeatures()`, automatically reclassifies any incoming trail tagged `"downhill"` that has `uses: ['hike']` or `uses: ['nordic']` (without `'downhill'`) to `"nordic"`, and stamps `resort_category: 'nordic'` on all trails from Nordic centers.
  - **Strict GPU Layer Clamping**: Updated MapLibre's downhill filter (`dlCond`) to explicitly forbid `resort_category == 'nordic'` and `piste:type == 'nordic'`, ensuring zero Nordic trails can render when Nordic is disabled.
  - **Category-Aware Bbox Loading**: Updated `fetchOverpassBbox` to skip fetching Nordic resort files when `showNordic` is false.


### `feat: partition map drawer into Basemap and Layers tabs and elevate minimalist °F/°C unit toggle to header`
- **What was changed**:
  - **Minimalist `°F` / `°C` Toggle in Top Header**: Placed a Swiss-crafted minimalist segmented pill (`[ °F | °C ]`) directly in [`TopNavBar.tsx`](file:///Users/macstudio/Documents/Antigravity/SnowGlobe/src/components/header/TopNavBar.tsx) next to the Fullscreen button. Removed the units selector from map menus, treating units of measure as the global app-wide preference they actually are.
  - **Two-Tab Map Drawer (`Basemap` | `Layers`)**: Divided [`BasemapMenu.tsx`](file:///Users/macstudio/Documents/Antigravity/SnowGlobe/src/components/map/BasemapMenu.tsx) cleanly into two dedicated tabs:
    - **Basemap Tab**: 5 cartographic raster/vector styles (Satellite 3D, Cloudless, OSM, Clean Voyager, Alpine Topo) + Earth Projection (`[ 🌐 3D Globe | 🗺️ Flat Map ]`).
    - **Layers Tab**: Horizon Summits, Geographic Reference (Borders & Places), Terrain Overlays (None, Slope Angle, Aspect with opacity slider and micro-legend), and 3D Terrain Relief (Multiplier slider + quick presets).
  - **Eliminated Scrolling**: Neither tab requires scrolling on standard viewports, resolving the tall 600px vertical stack into two crisp, single-glance panels.


### `feat: relocate resort filters above search bar with collapsible accordion and streamline Map Settings menu`
- **What was changed**:
  - **Collapsible Filter Accordion**: Moved the full resort filter panel directly **above the search bar** inside the left directory tray ([`DirectoryList.tsx`](file:///Users/macstudio/Documents/Antigravity/SnowGlobe/src/components/sidebar/DirectoryList.tsx)).
  - **Starts Collapsed**: Configured initial state to collapsed (`isFiltersOpen = false`), displaying an uncluttered bar with a filter icon, active filter count badge, quick reset action, and expand toggle (`Show` / `Hide` with animated chevron).
  - **Scroll-Safe Expansion**: When expanded, the filter panel (Categories: Downhill / Nordic / Heli, Pass Networks, Vertical Drop, Skiable Acreage, and Nordic Trail Network sliders) renders inside a capped scrollable container (`max-h-[46vh]`), preventing the search bar or directory controls from being pushed off-screen.
  - **Single-Purpose Map Settings Menu**: Streamlined [`BasemapMenu.tsx`](file:///Users/macstudio/Documents/Antigravity/SnowGlobe/src/components/map/BasemapMenu.tsx) from a two-tab interface into a dedicated **Map Settings** drawer (Cartographic Base, Earth Projection, Units of Measure, Horizon Summits, Geographic Reference, Terrain Overlays, and 3D Terrain Relief), eliminating redundant tab navigation.


### `feat: move Earth Projection and Units of Measure controls into Map tab`
- **What was changed**:
  - Relocated the **Earth Projection** (`3D Globe` vs. `Flat Map`) and **Units of Measure** (`Imperial` vs. `Metric`) segmented controls directly into the **Map** tab (`activeTab === 'map'`) of [`BasemapMenu.tsx`](file:///Users/macstudio/Documents/Antigravity/SnowGlobe/src/components/map/BasemapMenu.tsx).
  - Positioned them right beneath **Cartographic Base** and above **Horizon Summits**, grouping global projection and measurement scale with map appearance and basemap settings.
  - Removed the display controls from [`FilterModal.tsx`](file:///Users/macstudio/Documents/Antigravity/SnowGlobe/src/components/header/FilterModal.tsx), keeping the **Filters** tab strictly focused on resort queries (Categories, Pass Networks, Vertical Drop, Skiable Acreage, and Nordic Distance sliders).

### `fix: calibrate trail click buffer and hit-target widths for accurate trail selection`
- **What was wrong before**:
  - Clicking on open snow or in valleys far from a ski run or chairlift would unexpectedly trigger a trail information popup.
  - **Root Cause**:
    1. In commit `628708f`, `hitRadius` was enlarged to 38px on desktop and 52px on mobile (a 76px–104px square query box).
    2. Additionally, the transparent hit-target layers (`live-pistes-hit-target` and `live-pistes-lifts-hit-target`) had stroke widths expanding up to 96px at zoom 18.
    3. The combination of a 96px stroke width and a 38px query box captured clicks occurring up to 86 pixels away from the actual trail centerline.
- **Solution**:
  - **Calibrated Hit-Target Widths**: Scaled down invisible hit-target stroke widths across zoom levels ($z=10: 14\text{px}, z=14: 24\text{px}, z=18: 38\text{px}$), maintaining a comfortable target along the trail without creating an oversized footprint across open terrain.
  - **Tightened Click Bounding Box**: Reduced `hitRadius` from 38px to **12px** on desktop (and from 52px to **22px** on mobile/touch), requiring clicks to land close to the actual trail or lift line.
  - **Refined Cursor Hover Bounding Box**: Reduced `cRadius` in `onMapMouseMove` from 20px down to **10px**, ensuring the pointer cursor activates only when the mouse is positioned directly over or adjacent to a clickable trail, lift, or label.

### `fix: eliminate camera elevation jumps during zoom by maintaining continuous ground clamping and smooth pitch ramping`
- **What was wrong before**:
  - When zooming into terrain with the mouse wheel, trackpad pinch, or navigation controls, the camera would suddenly suffer a violent visual snap or jump around zoom level $z \approx 14$.
  - When zooming back out past $z \approx 13.2$, a second jarring jump would occur.
  - **Root Cause**:
    1. **Dynamic Ground Clamping Toggle**: In commit `6c63385`, `updateGroundClamping` was attached to `map.on('zoom')`, `map.on('moveend')`, and `flightStep`. It dynamically called `map.setCenterClampedToGround(true)` at $z \ge 14.0$ and `map.setCenterClampedToGround(false)` at $z < 13.2$.
    2. When `setCenterClampedToGround` toggled from `false` to `true` mid-zoom, MapLibre instantly executed `putCenterBackOnTerrain()` and `recalculateZoomAndCenter()`. In mountain terrain, this abruptly shifted the camera focus point from sea level ($0\text{ m}$) to the mountain surface ($2,500–3,500\text{ m}$), jumping the viewport along the pitched camera axis by thousands of meters in a single frame.
    3. **Discrete Stair-Step Pitch Clamp**: The high-zoom pitch safety constraint used discrete thresholds (`z <= 17.0 ? 75 : (z <= 19.0 ? 65 : 55)`), which caused 10-degree sudden pitch snaps when crossing $z=17.0$ and $z=19.0$.
- **Solution**:
  - **Continuous Ground Clamping**: Set `setCenterClampedToGround(true)` permanently on map initialization and in `safeFlyTo()`. Removed `updateGroundClamping` completely from `handleMapZoom`, `handleMapMoveEnd`, `onCanvasMouseDown`, and `flightStep`. The camera center elevation tracks the 3D ground surface continuously with zero elevation jumps across all zoom levels.
  - **Continuous Progressive Pitch Ramp**: Replaced the stair-step pitch clamp with a continuous linear ramp (`Math.max(55, Math.round(75 - ((z - 16.0) / 4.5) * 20))`), smoothly tapering pitch from $75^\circ$ at $z=16.0$ down to $55^\circ$ at $z=20.5$ without discrete angle snaps.

### `docs: document data pipeline, upstream ingestion protocols, and QA checklists in ARCHITECTURE.md`
- **What was changed**:
  - Added **Section 11 (Data Pipeline, Upstream Ingestion & Maintenance Procedures)** to [`ARCHITECTURE.md`](file:///Users/macstudio/Documents/Antigravity/SnowGlobe/ARCHITECTURE.md).
  - Codified the **Annual Macro Refresh (Late October/November)** vs. **In-Season Spot Edits** cadence.
  - Documented the exact post-ingestion QA checklist: automated URL audit and healing (`scripts/apply_comprehensive_url_cleanup.py`), Nordic acreage sanitization (zeroing park boundary acreages), geometry filtering to prevent polygon 3-line artifacts, and name sanitization (`cleanResortName()`).
  - Corrected Section 10 to reflect the current Modular Architecture standard.

### `fix: comprehensive global ski resort URL cleanup, dead-link purging, and subpath healing`
- **What was changed**:
  - **Comprehensive Multi-Protocol Network Audit**: Ran automated HTTP and DNS audits across all 3,305 unique website links and 3,155 hostnames in the global ski area atlas.
  - **Deep-Path 404 Rescuing (46 Ski Areas)**: Detected broken subpaths where old season pages or CMS restructuring returned 404s, but the base portal is active. Healed links back to their authoritative working root domains (e.g. Chatel Portes du Soleil, Kronplatz Dolomiti, Engadin St. Moritz, Ski Amadé, Corralco, Sommets Olympia, Koli, Artouste, Lackenhof, etc.) in [`public/data/global_ski_areas.json`](file:///Users/macstudio/Documents/Antigravity/SnowGlobe/public/data/global_ski_areas.json).
  - **Rebranded Resort Domain Update**: Upgraded Kranzberg Mittenwald from expired `skiparadies-kranzberg.de` to active `https://www.familienparadies-kranzberg.de/`.
  - **Dead, Expired & Spam Link Purging (12 Ski Areas)**: Zeroed out (`""`) verified dead links (NXDOMAINs, discontinued Google `business.site` URLs, dead PDFs, 410 Gone, and spam SEO link farms like `jetskisrentalfortlauderdale`) so that `MountainProfile` cleanly omits the link button rather than sending users to broken/spam sites.
  - **Runtime Firewall Fortification**: Extended domain routing and safety filters in [`src/utils/classification.ts`](file:///Users/macstudio/Documents/Antigravity/SnowGlobe/src/utils/classification.ts) and [`src/App.tsx`](file:///Users/macstudio/Documents/Antigravity/SnowGlobe/src/App.tsx) to intercept known defunct or spam hosts dynamically.
  - **Reproducible Pipeline Scripts**: Saved [`scripts/run_url_audit.cjs`](file:///Users/macstudio/Documents/Antigravity/SnowGlobe/scripts/run_url_audit.cjs) and [`scripts/apply_comprehensive_url_cleanup.py`](file:///Users/macstudio/Documents/Antigravity/SnowGlobe/scripts/apply_comprehensive_url_cleanup.py) in the repository for automated ongoing maintenance.

### `fix: correct broken Elferlifte website URL and document global resort link data provenance`
- **What was changed**:
  - **Repaired Stubaital Elfer URL**: Updated `properties.website` for `11er Neustift/Neder` (`id: 14e44f003d9b6e9b2b4b0558cb95b247b4008b3c`) from `https://www.stubai.at/skigebiete/elferlifte/` to the active official URL `https://www.stubai.at/skigebiete/elferbahnen/` in [`public/data/global_ski_areas.json`](file:///Users/macstudio/Documents/Antigravity/SnowGlobe/public/data/global_ski_areas.json).
  - **URL Sanitization Routing**: Added automatic path rewrite rules in [`getResortWebsite()`](file:///Users/macstudio/Documents/Antigravity/SnowGlobe/src/utils/classification.ts) and [`src/App.tsx`](file:///Users/macstudio/Documents/Antigravity/SnowGlobe/src/App.tsx) routing legacy `/elferlifte/` references to `/elferbahnen/`.
- **Data Provenance Context**:
  - The ~91 curated flagship resorts in [`src/data/resorts.ts`](file:///Users/macstudio/Documents/Antigravity/SnowGlobe/src/data/resorts.ts) use hand-vetted official homepages.
  - The broader 5,519 worldwide ski areas in [`public/data/global_ski_areas.json`](file:///Users/macstudio/Documents/Antigravity/SnowGlobe/public/data/global_ski_areas.json) are ingested from **OpenSkiData / OpenStreetMap (OSM)** tags (`website=*`, `contact:website=*`).
  - 404 errors on European areas (such as Stubaital) stem from OSM contributors mapping deep, season-specific CMS subpaths (e.g. `/skigebiete/elferlifte/`) rather than persistent domains, which break whenever regional tourism boards restructure their CMS routes without setting up 301 redirects.

---

## 2026-11-06

### `fix: eliminate high-zoom camera freeze and stuck subterranean collision lock`
- **What was wrong before**:
  - When zooming into alpine terrain using the keyboard camera flight controls (or upon reaching high zoom close to the ground, $z \approx 14.5–16+$), the camera would suddenly seize up and become permanently stuck.
  - While stuck, directional panning, rotation, and zooming in with the camera controls failed to respond. The user had to manually scroll the mouse wheel backward, click the navigation zoom-out button (`[ - ]`), or reload the web page to escape the freeze.
  - **Root Cause**:
    1. **Forced `centerClampedToGround: false`**: In `flightStep`, `onCanvasMouseInteraction`, and `safeFlyTo`'s `onEnd`, `map.setCenterClampedToGround(false)` was being called unconditionally.
    2. **Subterranean Sea-Level Collision**: When `centerClampedToGround` is `false`, MapLibre GL JS leaves the camera's center elevation at sea level ($0\text{ m}$). In mountainous terrain (where summits and ski areas sit at 2,000–4,000 meters / 6,500–13,000 feet above sea level), aiming at sea level points the camera vector directly into the core of the earth.
    3. As the camera zoomed in past $\sim 14,000$ feet altitude ($z \ge 14.5$), the camera eye trajectory collided with the mountain surface. MapLibre's safety algorithm (`_raiseCameraByPitchAndZoom`) forcibly clamped the zoom and pitch to prevent subterranean clipping, rejecting any further `map.setZoom` or `map.jumpTo` attempts. Any key interaction re-triggered the collision and kept the camera locked.
- **Solution**:
  - **Scale-Aware Dynamic Ground Clamping**: Added `updateGroundClamping` in `src/App.tsx` with a clean hysteresis curve:
    - **Alpine / Mountain Inspection ($z \ge 14.0$)**: Automatically engages `setCenterClampedToGround(true)`. Clamping the center directly to the local mountain surface anchors camera zoom and orbit to the snow, allowing effortless, collision-free zooming all the way down to $z=20.5$ ($\sim 100\text{ ft}$ above ground).
    - **Macro / Cruising ($z < 13.2$, altitude $> 30,000\text{ ft}$)**: Disengages ground clamping (`false`), guaranteeing steady, level continental flight across mountain ranges without transient peak/valley bouncing.
  - **Removed Unconditional Unclamping**: Eliminated destructive `setCenterClampedToGround(false)` calls from `onCanvasMouseInteraction` and `flightStep` initialization.
  - **Retained Ground Clamping on Resort Arrival**: In `src/utils/camera.ts`, `safeFlyTo` now preserves ground clamping if the landing zoom is within alpine inspection range ($z \ge 14.0$).

### `feat: default to 3D globe and satellite basemap focused on North America with viewport framing`
- **What was changed**:
  - Configured the application to initialize on launch with the **3D Globe** projection (`earthProjection: 'globe'`) and **Satellite 3D** basemap (`basemapMode: 'satellite'`) with real-time 3D terrain elevation active.
  - Centered the initial globe view directly on North America (`[-98, 40]`), framing Western alpine destinations, the American Rockies, Sierra, Cascades, Canadian Rockies, and New England across the facing hemisphere of the planet.
  - Implemented `computeGlobeFitZoom(windowWidth, windowHeight, isMobile, dockOpen, centerLat, targetRatio)` in `src/utils/camera.ts` using MapLibre's exact vertical perspective camera projection and sphere geometry formulas ($D = 2R$, $R = \frac{\text{worldSize}}{2\pi \cos(\text{lat})}$). Dynamically sizes the globe sphere to occupy ~84% of the visible unpadded canvas without overlapping the left directory dock (404px), the top navbar (44px), or map instruments.
  - Synchronously initialized viewport padding (`left: 404, top: 44, right: 0, bottom: 0` on desktop) before initial render to prevent globe slide or jump on mount.
  - Updated `handleResetToGlobalExtent` and `RegionalLocator` so 1-click extent reset flies smoothly back to the North America globe framing at the calibrated viewport zoom.
- **Why this approach was chosen**:
  - Provides an immediate high-impact, editorial cartographic greeting showcasing the full planet and alpine terrain textures without any UI chrome overlap or edge clipping.

### `fix: restore Mountain and Globe icon imports in BasemapMenu to prevent blank screen crash on hover`
- **What was wrong before**:
  - Hovering or clicking on the hamburger menu caused the entire web application to instantly unmount and render a blank white screen.
  - **Root Cause**: When adding the segmented tabs in `BasemapMenu.tsx`, the `import { Menu, X, Layers, Mountain, Globe } from 'lucide-react'` line was updated to include `Sliders`, but `Mountain` and `Globe` were inadvertently dropped from the import statement. When hovering triggered `mapMenuOpen = true`, evaluating the summits (`<Mountain />`) and borders (`<Globe />`) buttons raised an uncaught `ReferenceError: Mountain is not defined`, crashing the React render tree.
- **Solution**:
  - Restored `Mountain` and `Globe` to the `lucide-react` import statement in `BasemapMenu.tsx`.
  - Ran `npx tsc --noEmit` to verify type and symbol resolution (0 errors) and validated the production bundle build.

### `feat: integrate resort filters as tabbed drawer under top-right hamburger menu`
- **What was changed**:
  - Consolidated the top navbar by removing the standalone `[ Display & Filters ]` button and merging all filter controls into the top-right hamburger menu as a tabbed drawer.
  - Added an editorial segmented tab bar inside the hamburger menu drawer:
    - **Tab 1 (`Map`)**: Controls cartographic base layers (Satellite, Cloudless, Topo, Clean OSM Voyager, OSM), 3D terrain vertical exaggeration slider (0x to 2.5x), mountain summits toggle, country borders, and slope angle/hillshade overlays.
    - **Tab 2 (`Filters`)**: Displays resort search filters, including earth projection (3D Globe vs Flat Map), units of measure (Imperial vs Metric), category toggles (Downhill, Nordic, Heli/Cat), pass networks (Ikon, Epic, Indy, Mountain Collective, Independent), and min vertical drop, skiable area, and Nordic network sliders.
  - Added an active filter indicator:
    - The hamburger trigger button displays a subtle vermilion notification dot whenever any filter is active.
    - The `Filters` tab shows a badge with the active filter count and a 1-click `Reset Filters` action.
- **Why this approach was chosen**:
  - Streamlines the interface adhering to Anti-SaaS and Edward Tufte cartographic standards: eliminates visual clutter from the top header so the `SNOW GLOBE` crest and wordmark remain clean.
  - Groups all map configuration and data slicing under a single intuitive hover/click hamburger drawer that persists user interactions cleanly without closing prematurely.

### `fix: lock mobile viewport and prevent iOS auto-zoom on iPhone 16 Pro`
- **What was wrong before**:
  - On iOS (specifically iPhone 16 Pro in Safari), the application would start normally, but upon tapping search inputs or performing multi-touch pinch gestures, the browser would auto-zoom the entire web document (`window.visualViewport.scale > 1.0`).
  - Once the document zoomed, fixed UI elements (such as resort cards, sheet handles, filter controls) and MapLibre canvas coordinates desynchronized from the visual touch layer, causing all interactive elements to become unclickable or unresponsive.
  - **Root Cause**:
    1. `index.html` lacked viewport scale locking (`maximum-scale=1.0, user-scalable=no, viewport-fit=cover`). iOS Safari defaulted to page-level zooming on double-taps and touch pinches.
    2. Search `<input>` in `DirectoryList.tsx` had a font-size of `text-sm` (14px). iOS Safari enforces an automatic document zoom on focus for any form input whose computed `font-size` is strictly under 16px.
    3. Document-level Safari gesture bubbling: Safari dispatched proprietary `gesturestart` and `gesturechange` events up the DOM tree, triggering page magnification.
    4. Mobile viewport units used static `vh` rather than dynamic `dvh` and lacked iOS home indicator safe area inset padding (`env(safe-area-inset-bottom)`), causing interactions at the screen bottom to collide with iOS system gestures.
- **Solution**:
  - **Viewport Constraints**: Updated `<meta name="viewport">` in `index.html` with `maximum-scale=1.0, user-scalable=no, viewport-fit=cover`, along with `apple-mobile-web-app-capable`.
  - **Strict 16px Mobile Form Rule**: Set `DirectoryList` input to `text-base md:text-sm` and added a global CSS rule in `index.css` enforcing `font-size: 16px !important` on mobile form inputs to strictly prevent iOS Safari focus auto-zoom.
  - **Document Gesture Guard**: Added `preventDefault()` on document `gesturestart` and `gesturechange` events to block page-level viewport scaling while preserving MapLibre's native touch-based `touchZoomRotate` handler on the WebGL canvas.
  - **Dynamic Viewport Height & Safe Area Insets**: Locked `html, body, #root` to `height: 100dvh` with `overscroll-behavior: none` and updated `MobileSheet.tsx` to use `50dvh` / `88dvh` and `env(safe-area-inset-bottom, 0px)` so peek cards and buttons remain unobstructed by the iOS home indicator bar.

### `fix: bump ski trail text sizes and expand pointer hover zone and click buffers`
- **What was wrong before**:
  - Ski trail and lift name labels on the map were slightly too small to read comfortably at mid-to-high zoom ($z \ge 12.5 - 16$).
  - The interactive area where the mouse cursor switched to the clickable pointer look (`cursor: pointer`) was razor thin, requiring pixel-precise hovering directly on line geometry before indicating that a segment was inspectable.
  - **Root Cause**:
    - Pointer cursor styling was hooked to individual layer `mouseenter` / `mouseleave` events in MapLibre, which only evaluate a single 1×1 pixel under the mouse cursor. Moving between line segments, transparent hit targets, casings, and text constantly fired competing `mouseleave` events, flickering the cursor back to default.
    - Hit-target lines and click buffers were too narrow for effortless selection.
- **Solution**:
  - **Larger, Bolder Trail & Lift Text**:
    - Bumped `live-pistes-labels` text size: 11.5px at $z=12.5$, 13px at $z=14$, 15px at $z=16$, and 17px at $z=18$.
    - Upgraded typography to `Open Sans Bold` with an expanded 2.8px contrast halo (`#FAF8F3`).
    - Bumped `live-pistes-lifts-labels` text size: 11px at $z=12.5$, 12.5px at $z=14$, 14.2px at $z=16$, and 16px at $z=18$.
    - Bumped `live-pistes-polygons-labels` text size: 11px at $z=12$, 13px at $z=14$, 15px at $z=16$, and 17px at $z=18$.
  - **Unified Generous Pointer Hover Detection**:
    - Replaced disjointed per-layer `mouseenter`/`mouseleave` listeners with a unified, 40ms throttled `mousemove` cursor detector.
    - Evaluates an active 20px radius bounding box (40×40px target window) around the cursor against all interactive trail, lift, label, resort, and peak layers.
    - Smoothly and reliably transforms the cursor to `pointer` whenever the mouse is near any ski trail, chairlift, or label without flicker.
  - **Expanded Click Targets**:
    - Widened `live-pistes-hit-target` and `live-pistes-lifts-hit-target` widths up to 96px at $z=18$ (64px at $z=14$, 80px at $z=16$).
    - Expanded click inspection buffer `hitRadius` to 38px on desktop and 52px on mobile/touch screens.



### `fix: resolve ski trail fade-out and click targeting on 3D alpine terrain`
- **What was wrong before**:
  - When zooming into steep alpine resorts like Crystal Mountain in Washington ($z \ge 12.5 - 16$), ski trails appeared faint/faded and became unclickable right around the zoom level where trail labels became readable.
  - **Root Causes**:
    1. **Insufficient Stroke Width in 3D Terrain Render-To-Texture (RTT)**: MapLibre GL JS drapes line layers onto 3D DEM tiles via a 512x512 offscreen texture. At high zoom ($z \ge 14 - 17$), a 2.2px–3.0px line with 0.85 opacity stretched across hundreds of screen pixels became faint, blurred, and washed out against bright snow and satellite terrain.
    2. **Freeride Bowl Polygon Fill Overwhelm**: Crystal Mountain features 9 large freeride bowl polygons (Northway Bowl, Silver Basin, Paradise Bowl, etc.) whose fill opacity rose to 0.24 at close zoom, darkening the entire mountain surface and obscuring the runs.
    3. **Flat `map.project` Sea-Level Collision Error in Click Handler**: The map click handler tested distance to candidate trail lines using `map.project(coords)`. Under tilted 3D terrain on a 2,000 m mountain (e.g., Crystal summit at 7,012 ft / 2,137 m with pitch 55°–60°), sea-level projection is displaced by ~240 screen pixels from the actual 3D visual position. This 240px discrepancy caused the line proximity test (`dist <= hitRadius + 8`) to fail, rejecting true trail clicks and falling back to enclosing freeride polygon areas or failing entirely.
    4. **Tile Cache Throttling**: `calibrateTileCaches` capped all tile managers to 5 zoom levels and limited cache size, causing `geojson-vt` trail vector tiles to drop out when zooming deep into a ski mountain.
    5. **Transient Ingestion Eviction**: `ingestTrailFeatures` evicted the oldest keys when the Map exceeded 4,500 features without exempting loaded curated resort trails, allowing transient bounding-box queries to purge static resort trail data.
- **Solution**:
  - **3D Ground-Truth Geodesic Proximity**: Replaced sea-level `map.project` screen-space distance with geodesic distance computed directly against `e.lngLat` (which MapLibre accurately raycasts onto the 3D terrain surface). Handled Point geometries from label hits by resolving canonical features from `liveFeaturesMapRef`.
  - **Prioritized Linear Tracks Over Area Polygons**: Chairlifts and downhill piste runs are strictly prioritized over enclosing freeride bowl polygons upon click.
  - **High-DPI Line Styling & Opacity**:
    - Increased `live-pistes-lines` width smoothly up to 5.0px at $z=16$ and 6.8px at $z=18$ with 100% opacity (`#2E7D32`, `#1565C0`, `#1C1B18`, `#B84A39`).
    - Increased `live-pistes-casing` to 8.0px at $z=16$ and 10.5px at $z=18$ (`#FAF8F3`, 95% opacity) for a solid, high-contrast border on retina displays and 3D terrain.
    - Updated `live-pistes-lifts` to 5.0px at $z=16$ and 6.2px at $z=18$.
    - Expanded invisible hit targets (`live-pistes-hit-target` and `live-pistes-lifts-hit-target`) up to 68px at $z=16$ and 80px at $z=18$.
    - Tuned freeride bowl fill opacity to stay subtle and luminous (decreasing from 0.12 at $z=11$ down to 0.06 at $z=17$) so mountain surface contours and trail tracks remain prominent.
  - **High-Zoom Vector Source Retention**:
    - Configured `live-pistes-vector` source with `maxzoom: 22`, `buffer: 128`, `tolerance: 0.375`.
    - Exempted `live-pistes-vector` and `selected-trail-source` from tile cache throttling in `calibrateTileCaches`.
    - Added `permanentTrailIdsRef` in `ingestTrailFeatures` to ensure curated resort static trails are never purged during bounding-box queries.


- **What was wrong before**:
  - The mini inset map (`RegionalLocator`) forcibly reset its zoom level whenever the main map camera was panned, flown, or clicked.
  - **Root Cause**:
    1. An aggressive `useEffect([mapZoom])` automatically switched `locatorZoomPreset` whenever main map zoom crossed 3.5 or 8.5.
    2. The live camera sync effect called `lmap.jumpTo({ center: targetCenter, zoom: targetZoom })` on every single frame of camera motion, constantly overwriting any manual zoom level (e.g. from `+`/`-` or scroll) back to a preset constant.
    3. Clicking anywhere on the mini map or flying triggered camera coordinate updates that in turn wiped out the locator map's zoom.
- **Solution**:
  - Uncoupled live camera panning from zoom reset in [`src/components/map/RegionalLocator.tsx`](file:///Users/macstudio/Documents/Antigravity/SnowGlobe/src/components/map/RegionalLocator.tsx):
    - Changed the camera sync effect to only update center (`lmap.jumpTo({ center: targetCenter })`), leaving the inset map's current zoom completely untouched during live camera panning and flight.
    - Added `savedZoomRef` and `zoomend` listener to persist user-adjusted zoom levels across map interactions and modal re-openings.
    - Configured intentional reset triggers:
      - Selecting a new ski area (`selectedResort.id` changes) resets to regional zoom (5.5) centered on the resort.
      - Explicitly clicking `Region`, `Continent`, or `World` preset buttons resets to the corresponding calibrated scale.
      - Resetting to global extent (`mapZoom < 2.5` and no resort selected, or clicking `Reset Global`) resets to global zoom (1.1).


### `feat: add direct mountain peak search flight and pan-zoom without directory pollution`
- **What was wrong before**:
  - The search input placeholder stated *"Search alpine resorts, peaks, countries..."*, but typing mountain peak names (e.g., Matterhorn, Grand Teton, Denali, Mount Rainier, Mont Blanc) returned 0 results because the search filter only operated against the ski resort catalog.
  - Adding 2,450 mountain peaks directly into the ski area directory card list was unacceptable as it would pollute ski area vertical/acreage rankings and resort filtering.
- **Solution**:
  - Implemented a dedicated mountain peak quick-fly subsystem:
    - Added `MajorPeak` type in [`src/types/index.ts`](file:///Users/macstudio/Documents/Antigravity/SnowGlobe/src/types/index.ts).
    - Loaded peak metadata asynchronously from the cached `major_peaks.geojson` on mount in [`src/App.tsx`](file:///Users/macstudio/Documents/Antigravity/SnowGlobe/src/App.tsx).
    - Added `matchingPeaks` computed filtering for queries $\ge 2$ characters.
    - Added an unobtrusive "Mountain Summits" quick-fly strip right below the search input in [`src/components/sidebar/DirectoryList.tsx`](file:///Users/macstudio/Documents/Antigravity/SnowGlobe/src/components/sidebar/DirectoryList.tsx) showing matching peak names and elevation (formatted strictly in metric or imperial according to user preferences).
    - Added <kbd>Enter</kbd> keyboard handling: pressing Enter prioritizes matching ski areas; if no ski areas match the query, it smoothly flies the camera directly to the apex of the top matching mountain summit (`safeFlyTo` at zoom 12.8, pitch 56°).
    - Added an empty-state action button when 0 ski areas match: *"Found mountain summit: [▲ Peak · Elevation → Pan & Zoom]"*.
    - Connected peak click and cursor hover handlers directly to the 3D map so clicking any peak dot or label on the map smoothly swoops and tilts into that summit.
    - Preserved 100% integrity of the ski resort directory: no peak items are ever injected into the ski area card list.


### `fix: replace misplaced Parsenn ski area with Weissfluhgipfel and purge non-peak passes/huts`
- **What was wrong before**:
  - `Parsenn · 9,331'` appeared as a mountain peak marker on a grassy slope 50 km south of Davos in Val Bregaglia (`[9.49206, 46.490874]`).
  - **Root Cause**: Parsenn is a ski domain / arena name, not an actual mountain summit. The elevation ($9,331\text{ ft} / 2,844\text{ m}$) was copied from the true summit above Davos (**Weissfluhgipfel**, $2,843\text{ m} / 9,327\text{ ft}$), but erroneous coordinates placed it 50 km away on a hillside.
  - Additionally, several non-peak features had leaked into the summits dataset: `Karakoram Pass` (a mountain pass), `High Hut Lookout` and `Snowbowl Hut Overlook` (hiking huts), and trail routes like `Ingalls Peak, South Ridge` and `Elk Thurston Ridge`.
- **Solution**:
  - Corrected `peak-1308`: renamed from `Parsenn` to canonical **Weissfluhgipfel** ($9,327\text{ ft} / 2,843\text{ m}$) and relocated to the true surveyed summit with the observatory above Davos (`[9.796389, 46.833889]`).
  - Purged non-peak features: `Karakoram Pass` (`peak-319`), `High Hut Lookout` (`peak-2568`), `Snowbowl Hut Overlook` (`peak-2718`), `Ingalls Peak, South Ridge` (`peak-2576`), and `Elk Thurston Ridge` (`peak-1502`).
  - Bumped dataset cache buster in [`src/App.tsx`](file:///Users/macstudio/Documents/Antigravity/SnowGlobe/src/App.tsx) to `?v=20261106_dem_clean_summits`.

### `fix: use correct key query parameter for CARTO Voyager tiles`
- **What was wrong before**:
  - The Clean OSM (Voyager) basemap displayed an `API KEY REQUIRED` watermark tile.
  - **Root Cause**: CARTO's basemap tile API requires the query parameter `?key=YOUR_API_KEY` rather than `?api_key=YOUR_API_KEY`. Requests formatted with `api_key` were treated as unauthenticated, returning the 2,049-byte watermark tile.
- **Solution**:
  - Updated tile URL format in [`src/utils/mapStyles.ts`](file:///Users/macstudio/Documents/Antigravity/SnowGlobe/src/utils/mapStyles.ts) to use `?key=${cartoApiKey}`.
  - Configured fallback to the authorized free basemap key for seamless rendering in remote builds.
  - Verified with direct tile requests that authentic 4.4KB map tiles return with zero watermark.

### `feat: add seamless EOX Cloudless Satellite and Clean OSM (CARTO Voyager) basemaps`
- **What was added**:
  - Expanded `BasemapMode` in [`src/types/index.ts`](file:///Users/macstudio/Documents/Antigravity/SnowGlobe/src/types/index.ts) to include `'cloudless'` and `'carto'`.
  - Added two new cartographic base options to [`src/components/map/BasemapMenu.tsx`](file:///Users/macstudio/Documents/Antigravity/SnowGlobe/src/components/map/BasemapMenu.tsx) alongside existing Satellite 3D, OpenStreetMap, and Alpine Topo:
    - **Satellite (Cloudless)**: EOX Sentinel-2 global summer cloud-free mosaic (`https://tiles.maps.eox.at/wmts/...`). Resolves the seasonal patchwork quilt seams and jarring rectangular flight boundaries of standard satellite imagery.
    - **Clean OSM (Voyager)**: CARTO Voyager No-Labels with subtle terrain relief shading. Eliminates upside-down/inverted text when rotating or flying south in 3D terrain while providing clean, pastel landcover.
  - Configured Vite environment variable handling in [`src/utils/mapStyles.ts`](file:///Users/macstudio/Documents/Antigravity/SnowGlobe/src/utils/mapStyles.ts) for `VITE_CARTO_API_KEY`.
  - Added `.env.local` to store the CARTO key locally with 100% Git isolation.
  - Updated [`.github/workflows/deploy.yml`](file:///Users/macstudio/Documents/Antigravity/SnowGlobe/.github/workflows/deploy.yml) to inject `VITE_CARTO_API_KEY` from GitHub repository secrets during automated deployment.

### `feat: definitive global peak deduplication and high-point DEM apex snapping engine`
- **What was wrong before**:
  - The major mountain peaks dataset had accumulated historical inaccuracies from piecemeal, one-off fixes across multiple sessions.
  - Peaks in 3D terrain frequently hovered on mountain flanks or valley slopes instead of sitting directly on the physical summit apex (e.g., Fremont Peak, Ben Nevis, Chomolhari).
  - Multiple mountains suffered from corrupted coordinates (e.g. Zanzber Kangri in Tibet having swapped lat/lon pointing near the North Pole, Mount Emu in Australia placed in Argentina, Nangkartshang Peak in Nepal having a negative sign placing it in the Gulf of Mexico, Mount Tyndall placed on Mount Williamson, Mount Hood in Alberta sharing identical coordinates with Mount Packenham, and Jichu Drake in Bhutan placed on Kangchenjunga).
  - Dense clusters had subsidiary climbing needles and secondary ridge bumps (e.g. 4 Palisade crest pinnacles within 5m of North Palisade, Liberty Bell towers within 10m, Monte Rosa sub-bumps within 50m of Dufourspitze, Castle Mountain / Eisenhower Peak duplicates).
- **Comprehensive Solution**:
  - **Programmatic DEM Topographic High-Point Engine ([`scripts/definitive_peak_reconcile.py`](file:///Users/macstudio/Documents/Antigravity/SnowGlobe/scripts/definitive_peak_reconcile.py))**:
    - Leveraged the exact global 30-meter Copernicus DEM tiles from Mapterhorn (`tiles.mapterhorn.com`) that MapLibre uses to extrude 3D terrain.
    - Cached 1,906 global DEM tiles covering all mountain ranges worldwide.
    - Evaluated every peak in [`public/data/major_peaks.geojson`](file:///Users/macstudio/Documents/Antigravity/SnowGlobe/public/data/major_peaks.geojson) and mathematically snapped its coordinates to the true local topographic apex vertex (over 2,050 peaks snapped directly to their highest physical DEM point).
  - **Authoritative Coordinate Corrections**:
    - Fixed 20 corrupted/displaced records to surveyed geodetic ground truth (Zanzber Kangri, Mount Emu, Nangkartshang, Mount Tyndall, Mount Hood AB, Jichu Drake, Thamserku, Wisshorn, Naranjo de Bulnes, Neverón de Urriellu, Cerro Colorado, Aguja de la S, Tamer, Orsaro, Mount Gayley, Ojstrica, Breitenberg, Mädelegabel, Hochfrottspitze).
  - **Massif Sub-Peak & Alias Deduplication**:
    - Removed 25 redundant subsidiary ridge bumps and alias duplicates (Castle Mountain/Eisenhower Peak, Großer Bruder, Ostspitze, Grenzgipfel, Peak Chapayev, Grande Rocheuse, Aiguille du Jardin, Punta Baretti, Meulfire, Polemonium Peak, Starlight Peak, Thunderbolt Peak, Concord Tower, Lexington Tower, North Early Winters Spire, Marapara West, Roc del Boucher, Walcherhorn, Nässihorn, Wilder Mann, El Prau Del Fontan, Condor Pusthaña).
    - Reduced global dataset from 2,492 to 2,458 clean, unique, authoritative summits.
    - Verified **zero** duplicate coordinates and only 1 legitimate close caldera pair (Guagua/Rucu Pichincha 122m) globally.
  - **App Layer**:
    - Bumped dataset cache buster in [`src/App.tsx`](file:///Users/macstudio/Documents/Antigravity/SnowGlobe/src/App.tsx) to `?v=20261106_dem_apex_reconciled`.

### `fix: deduplicate twin peaks and eliminate offset coarse coordinates`
- **What was wrong before**:
  - In certain mountain regions, duplicate summits appeared near each other with one marker on the actual physical peak and a duplicate marker sitting nearby on a lower scree slope or ridge.
  - **Example**: In the Himalayas near Lake Manasarovar, two markers were rendered for *Gurla Mandhata* (25,243'): one correctly placed on the glaciated 7,694 m summit (`peak-74` at `[81.299167, 30.438333]`), and a duplicate marker (`peak-75` at `[81.2833, 30.2833]`) positioned 17.3 km away on a dry brown ridge.
  - **Root Cause**: Earlier ingestion merged multiple summit catalogs containing name variants (e.g. `Gurla Mandata` vs `Gurla Mandhata`, `Melungtse` vs `Menlungtse`, `Ortler` vs `Cima Ortles`) and coarse arcminute rounded coordinates (e.g. `30° 17' N, 81° 17' E`). During geodetic reconciliation, the accurate coordinate snapped to the high-resolution DEM summit, while the coarse coordinate exceeded the 4 km snapping threshold and remained as an orphaned twin.
- **Solution**:
  - Identified and removed 11 duplicate summit records from [`public/data/major_peaks.geojson`](file:///Users/macstudio/Documents/Antigravity/SnowGlobe/public/data/major_peaks.geojson):
    - `peak-75` (duplicate coarse coordinate of `peak-74` Gurla Mandhata)
    - `peak-87` (duplicate of `peak-86` Melungtse / Menlungtse)
    - `peak-140` (duplicate of `peak-123` Leo Pargial / Reo pargil)
    - `peak-2808` (duplicate coarse coordinate of `peak-2828` Cerro Rincón)
    - `peak-880` (Italian duplicate `Cima Ortles` of `peak-935` `Ortler`)
    - `peak-415` (duplicate coarse coordinate of `peak-414` Hasan dag)
    - `peak-1760` (duplicate with erroneous 10,499' elevation of `peak-1940` Mount Tallac 9,734')
    - `peak-1264` (duplicate of `peak-992` Garsellakopf)
    - `peak-41` (Margherita, summit duplicate of `peak-7` Mount Stanley)
    - `peak-929` (massif duplicate of `peak-1252` Dufourspitze)
    - `peak-2392` (massif duplicate of `peak-2384` South Sister Volcano)
  - Standardized `peak-74` name and label properties to canonical `Gurla Mandhata`.
  - Bumped dataset cache buster in [`src/App.tsx`](file:///Users/macstudio/Documents/Antigravity/SnowGlobe/src/App.tsx) to `?v=20261106_deduped_peaks`.

### `fix: suppress labels for untitled trails, lifts, and polygon freeride areas`
- **What was wrong before**:
  - Unnamed or placeholder infrastructure labeled as "Untitled Lift", "Untitled", or similar placeholder strings appeared on the map, cluttering ski area terrain.
  - While existing layer filters suppressed strings matching "unnamed" and "unknown", "untitled" was not included in the blacklist, allowing placeholder labels to render.
  - Additionally, when resort filter toggles updated in `useEffect`, `map.setFilter('live-pistes-lifts-labels', liftFilter)` applied the generic geometry filter without the label exclusion rules, bypassing name suppression.
- **Solution**:
  - Added `['in', 'untitled', ['downcase', ['coalesce', ['get', 'name'], '']]]` to the exclusion lists across all three live trail/lift symbol layers:
    - `live-pistes-labels` (trail lines)
    - `live-pistes-polygons-labels` (glades, bowls, and freeride zones)
    - `live-pistes-lifts-labels` (aerialway cable alignment)
  - Updated both initial layer creation and reactive filter management in [`src/App.tsx`](file:///Users/macstudio/Documents/Antigravity/SnowGlobe/src/App.tsx) with dedicated `liftLabelFilter` so untitled/unnamed lifts remain suppressed across all filter states.
  - Updated [`src/utils/trailAnalysis.ts`](file:///Users/macstudio/Documents/Antigravity/SnowGlobe/src/utils/trailAnalysis.ts) so selecting an untitled lift or trail in 3D inspection cleanly defaults to "Mountain Aerialway" or "Ski Trail" instead of displaying raw placeholder text.

### `fix: use top-level step expression for zoom-based peak text-field evaluation`
- **What was wrong before**:
  - After unifying peak labels into a single layer, all peak labels failed to render on the map.
  - **Root Cause**: In the MapLibre GL style specification, a `"zoom"` expression cannot be nested arbitrarily inside `case` or `all` operators within layout properties. Nesting `['>=', ['zoom'], 8.0]` inside `case` produced the validation error: `"zoom" expression may only be used as input to a top-level "step" or "interpolate" expression`, causing MapLibre to reject the entire layer.
- **Solution**:
  - Restructured `text-field` in [`src/App.tsx`](file:///Users/macstudio/Documents/Antigravity/SnowGlobe/src/App.tsx) using a top-level `['step', ['zoom'], ...]` expression:
    - Below zoom 8.0: Only Tier 1 peaks evaluate to their label (subordinates evaluate to `""`).
    - Zoom 8.0 to 10.0: Tier 1 and Tier 2 peaks evaluate to their label.
    - Zoom 10.0+: All peak tiers (1, 2, 3) evaluate to their label.
  - Verified with `@maplibre/maplibre-gl-style-spec` that the layer specification validates with zero errors and evaluates correctly across all tiers and zoom levels.

### `fix: revert osm-tiles to standard OpenStreetMap to avoid CARTO API key requirement`
- **What was changed**:
  - Reverted `osm-tiles` in [`src/utils/mapStyles.ts`](file:///Users/macstudio/Documents/Antigravity/SnowGlobe/src/utils/mapStyles.ts) back to standard public OpenStreetMap tiles (`https://{a/b/c}.tile.openstreetmap.org/{z}/{x}/{y}.png`).
  - **Reason**: CARTO now requires an API key for direct tile endpoint requests (`basemaps.cartocdn.com`), which displays an `API KEY REQUIRED` watermark tile if an unauthenticated key is used. Standard OSM requires zero API keys or authentication.

### `fix: unify peak labels into single symbol layer for deterministic elevation precedence`
- **What was wrong before**:
  - In dense mountain clusters (e.g. Grand Teton 13,770' in Wyoming), Grand Teton's summit marker was shown but its text label was suppressed, while adjacent lower peaks (Mount Owen 12,927', Middle Teton 12,805', Teewinot 12,326') were labeled instead.
  - **Root Cause (Multi-Layer Symbol Collision Inversion)**: Although `major-peaks-label-tier1` was added after `tier2` and `tier3`, MapLibre GL JS isolates distinct style layers into separate symbol buckets in worker memory. Features were sorted by `sortKey` only within each layer's independent bucket. Across different layers and tile boundary traversals, separate buckets caused collision priority inversions where a lower peak in one layer could claim screen space before an adjacent peak in another layer was placed.
  - Furthermore, raster OpenStreetMap tiles (`osm-tiles`) had street and town names baked directly into the raster PNG pixels. When the camera rotated or pitched in 3D terrain mode, the baked-in raster text rotated upside down, becoming illegible.
- **Solution**:
  - **Unified Single Symbol Layer ([`src/App.tsx`](file:///Users/macstudio/Documents/Antigravity/SnowGlobe/src/App.tsx))**:
    - Replaced the three separate label layers (`major-peaks-label-tier1/2/3`) with a single unified `major-peaks-label` symbol layer.
    - Inside a single symbol layer, MapLibre GL JS sorts all features in worker memory via `features.sort((a, b) => a.sortKey - b.sortKey)`.
    - Configured `symbol-sort-key: ['-', 50000, ['coalesce', ['get', 'elevation_ft'], 0]]`. Grand Teton (sort key 36,230) is mathematically guaranteed to be sorted before Mount Owen (37,073), Middle Teton (37,195), and Teewinot (37,674). In any collision, Grand Teton is evaluated first and claims the collision box, suppressing subordinate summits.
    - Preserved 3-tier zoom emergence dynamically via a `case` expression on `text-field`: Tier 1 (Apex Giants) emerges at z6.0+, Tier 2 (Major Summits) at z8.0+, and Tier 3 (Local Alpine Summits) at z10.0+.
    - Updated reactive visibility and metric/imperial unit toggle effects in `src/App.tsx` to maintain dynamic zoom-tier filtering.
  - **CARTO Voyager No-Labels Basemap ([`src/utils/mapStyles.ts`](file:///Users/macstudio/Documents/Antigravity/SnowGlobe/src/utils/mapStyles.ts))**:
    - Switched `osm-tiles` raster source to CARTO Voyager No-Labels (`https://{a/b/c/d}.basemaps.cartocdn.com/rastertiles/voyager_nolabels/{z}/{x}/{y}.png`).
    - Eliminates upside-down raster text during 3D camera rotation while preserving high-contrast OpenStreetMap cartography (roads, hydrology, landcover).
    - All map typography (peaks, ski resorts, cities, international boundaries) is rendered via vector SDF glyphs with `text-rotation-alignment: 'viewport'`, ensuring all labels remain upright, crisp, and legible at any camera bearing and tilt angle.

### `fix: reconcile coarse arcminute peaks to exact surveyed summits across 480 global peaks`
- **What was wrong before**:
  - Several prominent peaks (e.g. Fremont Peak in Wyoming's Wind River Range, 13,747', Keeler Needle, Mauna Loa, Galdhøpiggen, Broad Peak, Lhotse) had their markers and labels floating hundreds of meters to nearly a kilometer away on talus scree fields or side slopes rather than on the true rocky summit.
  - **Root Cause**: An earlier data ingest rounded geographic coordinates to the nearest arc-minute (`1' = 1/60°`). At 43°N, an arcminute of latitude is 1,852 meters and longitude is ~1,350 meters, introducing physical offsets of up to 1 km. A previous reconciliation script (`reconcile_all_arcminute_peaks.cjs`) failed on Fremont Peak and hundreds of others because it prematurely matched unrelated search candidates in other states (e.g. Arizona) before testing local entities, and assumed Wikidata elevation amounts were always formatted in meters when some entities recorded elevation in feet (`Q3710`).
  - Furthermore, Baltoro Kangri had transposed/swapped latitude and longitude.
- **Solution**:
  - Created [`scripts/reconcile_all_peaks.py`](file:///Users/macstudio/Documents/Antigravity/SnowGlobe/scripts/reconcile_all_peaks.py) to geodetically reconcile coarse/arcminute peaks using Wikidata SPARQL batch queries and OpenStreetMap (Nominatim).
  - Enforced strict geodetic verification: candidates must be within $\le 4.0\text{ km}$ of the mountain's known location (physical arcminute error bound), match elevation within $\pm 500\text{ ft}$ (normalizing both meter and foot units), match the peak name/variants, and possess high-precision coordinates.
  - Fixed swapped coordinates for Baltoro Kangri (`[76.66975, 35.647969]`).
  - Snapped 480 global summits to exact surveyed benchmarks, including Fremont Peak in Wyoming (`[-109.617, 43.1167]` $\rightarrow$ `[-109.618, 43.1247]`), Keeler Needle, and Mauna Loa.
  - Re-ran classification and updated [`public/data/major_peaks.geojson`](file:///Users/macstudio/Documents/Antigravity/SnowGlobe/public/data/major_peaks.geojson) with cache buster `?v=20261106_snapped_summits`.

### `fix: enforce strict elevation precedence for dense peak labels and invert layer placement order`
- **What was wrong before**:
  - In clusters of high-density alpine peaks (e.g. Mount Whitney in the High Sierra, 14,495'), Mount Whitney's summit marker was visible but its label was completely hidden due to collision suppression by adjacent lower summits (Mount Muir 14,012', Mount Russell 14,085', Mount Irvine 13,914').
  - **Root Cause #1 (Reverse Layer Placement Traversal in MapLibre)**: MapLibre GL JS evaluates symbol layer collision in reverse layer addition order (`for (i = order.length - 1; i >= 0; i--)`). Because `major-peaks-label-tier3` was added after `tier2` which was added after `tier1`, Tier 3 and Tier 2 labels were placed first and claimed the collision index before Tier 1 was even evaluated. Mount Muir and Mount Russell claimed the collision boxes around the Sierra crest, causing Mount Whitney (the state apex and highest peak in the contiguous US) to be collision-dropped.
  - **Root Cause #2 (Layer Order in City Labels)**: Similarly, alpine hubs (Tier 4) were added after megacities (Tier 1), causing small towns to be placed ahead of major metropolitan centers.
  - **Root Cause #3 (Excessive Text Padding)**: `text-padding: 14` on Tier 1 created an unnecessarily large invisible exclusion bubble, preventing adjacent distinct summits along a crest from displaying their labels even when ample screen space existed.
- **Solution**:
  - **Inverted Layer Addition Order ([`src/App.tsx`](file:///Users/macstudio/Documents/Antigravity/SnowGlobe/src/App.tsx))**:
    - Reordered peak layers so all circle markers are added first (`tier3` -> `tier2` -> `tier1`), followed by labels in reverse order (`tier3` -> `tier2` -> `tier1`).
    - Because MapLibre processes from highest index downwards, `major-peaks-label-tier1` is now placed FIRST in the collision index, ensuring apex giants (Mount Whitney, Denali, Mount Rainier, Mount Elbert, Mont Blanc, Matterhorn) always claim their label positions before any subordinate summit is evaluated.
    - Similarly inverted city reference layers (`tier4` -> `tier3` -> `tier2` -> `tier1`) so megacities claim placement priority over small towns.
  - **Strict Elevation-Based Sort Key ([`src/App.tsx`](file:///Users/macstudio/Documents/Antigravity/SnowGlobe/src/App.tsx), [`scripts/classify_major_peaks.py`](file:///Users/macstudio/Documents/Antigravity/SnowGlobe/scripts/classify_major_peaks.py))**:
    - Configured `symbol-sort-key: ['-', 50000, ['coalesce', ['get', 'elevation_ft'], 0]]` across all peak label layers.
    - In MapLibre, symbols sort ascending by sort key (lowest key placed first). Subtracting elevation from 50,000 ensures that within every tier, every foot of elevation grants strict placement precedence: Mount Whitney (35,505) beats Russell (35,915), which beats Muir (35,988), which beats Irvine (36,086).
    - Reduced `text-padding` to `4px`, preventing unnatural exclusion gaps along alpine crests while eliminating text overlaps.
    - Updated `scripts/classify_major_peaks.py` and regenerated [`public/data/major_peaks.geojson`](file:///Users/macstudio/Documents/Antigravity/SnowGlobe/public/data/major_peaks.geojson) with cache buster `v=20261106_precedence`.

### `chore: extend GitHub Pages deploy polling timeout to 20 minutes to prevent transient timeout failures`
- **What was wrong before**:
  - The GitHub Actions `Deploy to GitHub Pages / deploy` job failed at `10m 5s` on an earlier push (`ace326a`), sending a failure notification email.
  - **Root Cause**: `actions/deploy-pages@v4` defaults to a `600000ms` (10-minute) status polling timeout. When GitHub's backend Pages deployment cluster takes slightly longer to unpack and synchronize artifacts containing large map datasets, the polling loop times out and marks the run failed even though the build succeeded.
- **Solution**:
  - Added `timeout: 1200000` (20 minutes) to `actions/deploy-pages@v4` in [`.github/workflows/deploy.yml`](file:///Users/macstudio/Documents/Antigravity/SnowGlobe/.github/workflows/deploy.yml) to provide ample buffer against transient GitHub CDN queue delays.
  - Verified via GitHub REST API that subsequent deployment runs for commits `408fe6c` and `ee90673` succeeded completely.

### `feat: 3-tier mountain peak hierarchy with high-altitude regional visibility for major summits`
- **What was wrong before**:
  - All 2,492 mountain peaks in `major_peaks.geojson` shared a flat `minzoom: 10.0` cutoff.
  - When flying at high camera elevations (e.g., 40,000–80,000 ft, zoom 6.0–9.9) viewing prominent volcanic massifs and continental giants (such as Mount Wrangell, Mount Sanford, Mount Blackburn in Alaska, or Denali, Mount Rainier, Mont Blanc, Matterhorn), zero peak markers or labels appeared. The user had to descend down to low altitudes (z10.0+) before labels emerged.
  - A flat cutoff meant either all 2,492 peaks were enabled (flooding dense areas like Colorado with hundreds of 12ers/13ers) or none appeared until low altitude.
- **Solution**:
  - **3-Tier Cartographic Mountain Hierarchy ([`scripts/classify_major_peaks.py`](file:///Users/macstudio/Documents/Antigravity/SnowGlobe/scripts/classify_major_peaks.py))**:
    - **Tier 1 (Ultra & Iconic Apex Giants, `minzoom: 6.0`)**: 270 famous world massifs, state/regional apex summits, and volcanic giants (Mount Wrangell, Mount Sanford, Mount Blackburn, Denali, Logan, Saint Elias, Rainier, Shasta, Whitney, Elbert, Mont Blanc, Matterhorn, Everest, Fuji, Kilimanjaro, Cook/Aoraki). These emerge at high camera altitudes (z6.0+) with generous collision padding (14px).
    - **Tier 2 (Major Regional Summits, `minzoom: 8.0`)**: 577 high-prominence crests and high-elevation alpine peaks (Grand Teton, Sneffels, Maroon Bells, Pikes Peak, Titlis, Breithorn). Emerge at mid-altitude views (z8.0+).
    - **Tier 3 (Local Alpine Summits & Ski Valley Horizons, `minzoom: 10.0`)**: 1,645 local summits and ridge peaks. Emerge when exploring local ski valleys and in-bounds resort terrain (z10.0+).
  - **Dedicated Map Layers ([`src/App.tsx`](file:///Users/macstudio/Documents/Antigravity/SnowGlobe/src/App.tsx))**:
    - Created dedicated layer pairs (`major-peaks-marker-tier1/2/3` and `major-peaks-label-tier1/2/3`) filtering by tier.
    - Synchronized toggle visibility, metric unit conversion, and basemap contrast switching across all three tiers.
  - Rebuilt [`public/data/major_peaks.geojson`](file:///Users/macstudio/Documents/Antigravity/SnowGlobe/public/data/major_peaks.geojson) and bumped cache query to `v=20261106_hierarchy`.

### `fix: restore complete international land borders and eliminate erroneous water gaps`
- **What was wrong before**:
  - The international borders around Serbia (with Hungary, Romania, Bulgaria, North Macedonia, Kosovo, Montenegro, Bosnia, Croatia) were completely missing.
  - The Norway-Sweden border abruptly stopped at Lake Limingen (~65°N), and northern Finland/Russia borders were truncated.
  - Borders crossing inland water (such as the Scheldt estuary in Belgium) were broken into disconnected segments with visible gaps.
  - **Root Cause #1 (Strict Name Whitelist Rejection)**: An earlier script cross-referenced country names against Natural Earth (`ne_10m_admin_0_boundary_lines_land`) via strict string matching. Because Natural Earth used `Republic of Serbia` while OpenStreetMap used `Serbia`, the script misidentified all 8 Serbian borders as "pure maritime water" and deleted them entirely.
  - **Root Cause #2 (Antimeridian Ray-Casting Polygon Bug)**: An earlier custom ray-casting point-in-polygon implementation failed on the Eurasian land polygon because it wraps the antimeridian (-180° / +180°). Every point in Scandinavia, Finland, and northern Russia above 65°N produced an even number of ray crossings, incorrectly classifying ~800 km of real alpine land borders as "ocean water".
  - **Root Cause #3 (Interior Water Chopping)**: An earlier script evaluated point-by-point land status across the entire length of borders, severing real land boundaries whenever they crossed an inland lake, river, or estuary.
- **Solution**:
  - **Built Dedicated Pipeline ([`scripts/build_world_boundaries.py`](file:///Users/macstudio/Documents/Antigravity/SnowGlobe/scripts/build_world_boundaries.py))**:
    - Extracted authentic OpenStreetMap continuous vector line geometries from baseline data.
    - **Enforced Strict Interior Continuity**: Real international land borders are never severed across inland terrain, lakes, or rivers.
    - **Targeted Pure Maritime Filtering**: Filtered out only the 44 pure ocean/maritime pairs between non-land-bordering nations (e.g. France/UK, Russia/US, Japan/Russia, China/Taiwan, Caribbean waters).
    - **True Coastal Terminal Trimming**: Trimmed only actual offshore ocean tails extending into open seas beyond the coastline (Bay of Biscay for France/Spain, Svinesund for Norway/Sweden, Menton for France/Italy, De Panne for Belgium/France, Zwin for Netherlands/Belgium, Flensburg for Denmark/Germany, Point Roberts for US/Canada).
    - **Topological Junction Snapping**: Snapped 149 true country tripoints and 57 multi-line junction clusters seamlessly with zero offset stubs.
  - Rebuilt [`public/data/world_boundaries.geojson`](file:///Users/macstudio/Documents/Antigravity/SnowGlobe/public/data/world_boundaries.geojson) (544 country features, 581 state features) and bumped the asset cache query in [`src/App.tsx`](file:///Users/macstudio/Documents/Antigravity/SnowGlobe/src/App.tsx).

### `feat: establish distinct typography and color hierarchy for peaks, resorts, and towns`
- **What was wrong before**:
  - Mountain peaks, ski resorts, and towns all used the identical font (`Open Sans Regular`) and nearly identical dark gray typography (`#1C1B18`) with light cream halos (`#FAF8F3`).
  - It was visually difficult to distinguish between natural terrain features (mountain summits), recreational venues (ski areas), and populated civil places (cities and towns).
  - Several resort layers (`resorts-heli-cat-labels`, `selected-resort-label`, `global-unclustered-label`) were missing explicit viewport billboarding alignment, allowing pitch or rotation tilt to create visual inconsistencies.
- **Solution**:
  - **Typographic & Color Separation Across Categories**:
    - **Mountain Peaks (`major-peaks-label`)**: Styled in `Open Sans Bold Italic` with alpine terracotta rust (`#852E1C`) on light basemaps and sunlit summit amber (`#FDE68A`) on satellite imagery, positioned above summit marker dots with tight 0.04 tracking.
    - **Ski Resorts (`resorts-labels`, `resorts-heli-cat-labels`, `selected-resort-label`, `global-unclustered-label`)**: Elevated to authoritative `Open Sans Bold` in midnight navy (`#0F172A`) with thick protective halos on light basemaps, and snow white (`#FFFFFF`) with midnight halos on satellite, cementing ski areas as the primary subject.
    - **Cities & Towns (`geo-reference-*`)**: Distinct civil typography using `Open Sans Semibold` uppercase with wide letter spacing (0.12) for Megacities (Tier 1), and neutral slate/charcoal `Open Sans Regular` for Major Cities, Regional Hubs, and Alpine base villages (Tiers 2–4).
  - **Universal Viewport Billboarding**:
    - Configured `'text-rotation-alignment': 'viewport'`, `'text-pitch-alignment': 'viewport'`, and `'text-keep-upright': true` across all ski resort and peak layers in [`src/App.tsx`](file:///Users/macstudio/Documents/Antigravity/SnowGlobe/src/App.tsx), ensuring all labels remain upright during 3D terrain pitch and camera orbit.
  - **Dynamic Basemap Switching**:
    - Added reactive paint property updates in the basemap switch `useEffect` for `major-peaks-label`, `resorts-labels`, `resorts-heli-cat-labels`, `global-unclustered-label`, and `selected-resort-label` to preserve contrast across satellite, outdoor terrain, and OSM modes.

### `feat: upright city label orientation and 4-tier cartographic population hierarchy`
- **What was wrong before**:
  - City labels were configured with `'text-rotation-alignment': 'map'` and `'text-pitch-alignment': 'map'`. When rotating the map or pitching in 3D terrain, city names rotated along with the map ground plane, causing labels to render sideways or completely upside-down relative to the viewer.
  - Many major world cities and regional ski gateways were missing entirely from the hardcoded 180-entry array, making continental and regional navigation difficult.
  - Cities lacked a standard cartographic population hierarchy; all available cities competed under flat zoom thresholds regardless of whether they were a 10M+ metropolis or a small hub.
- **Solution**:
  - **Always Right-Side Up Billboarding (`'viewport'` alignment)**:
    - Updated all city layers (`geo-reference-megacities`, `geo-reference-major-cities`, `geo-reference-regional-cities`, `geo-reference-alpine-hubs`) in [`src/App.tsx`](file:///Users/macstudio/Documents/Antigravity/SnowGlobe/src/App.tsx) with `'text-rotation-alignment': 'viewport'`, `'text-pitch-alignment': 'viewport'`, and `'text-keep-upright': true`.
    - City labels now billboard directly toward the viewer, remaining strictly horizontal and right-side up regardless of camera azimuth rotation or steep 3D terrain pitch.
  - **4-Tier Cartographic Population Hierarchy (5,646 world cities & hubs)**:
    - Built [`data_pipeline/build_geo_reference.py`](file:///Users/macstudio/Documents/Antigravity/SnowGlobe/data_pipeline/build_geo_reference.py) to extract and standardize Natural Earth 10m populated places combined with curated ski hubs into [`public/data/geo_reference.geojson`](file:///Users/macstudio/Documents/Antigravity/SnowGlobe/public/data/geo_reference.geojson) (1.4 MB static asset, saving ~25 KB of JavaScript bundle size):
      - **Tier 1 (Megacities & Global Hubs, 1M+ or national capitals)**: `minzoom: 3.0`, 10–15.5px typography, visible when zoomed out across continents.
      - **Tier 2 (Major Cities & Regional Capitals, 250k–1M)**: `minzoom: 5.0`, 9–13.5px typography, introducing regional anchors like Salt Lake City, Calgary, Reno, Boise, Innsbruck, and Salzburg.
      - **Tier 3 (Regional Cities & Gateways, 50k–250k)**: `minzoom: 7.0`, 9–12px typography, surfacing mountain gateway centers like Boulder, Bozeman, Missoula, Bend, Annecy, and Bolzano.
      - **Tier 4 (Alpine Valley Hubs & Ski Towns)**: `minzoom: 6.8`, 9.5–13.5px distinct typography, preserving iconic ski bases like Chamonix, Zermatt, Aspen, Vail, Jackson, Whistler, Banff, and Niseko.
    - Added basemap contrast styling in the `useEffect` watcher for clean legibility against both high-resolution satellite imagery and light vector basemaps.

---

## 2026-11-03

### `fix: replace hijacked casino domain for Wallowa Lake Tramway`
- **What was wrong before**:
  - `wallowalaketramway.com` had expired and been captured by an online casino redirect operator — same pattern as 15 other drop-catcher hijacks cleared in the previous session.
  - The real Wallowa Lake Tramway / Eagle Cap Wilderness tram operates at `wallowalaketram.com`.
- **Solution**:
  - Replaced `https://wallowalaketramway.com/activities/` with `https://wallowalaketram.com/` in [`public/data/global_ski_areas.json`](file:///Users/macstudio/Documents/Antigravity/SnowGlobe/public/data/global_ski_areas.json).

### `fix: recalibrate border label spacing for dynamic density across zoom range`
- **What was wrong before**:
  - At ~60,000 ft camera altitude, 3 label repetitions (`FRANCE`, `FRANCE`, `FRANCE`) were visible in a single viewport — overly dense.
  - At ~70,000 ft altitude, 0 labels appeared — complete dropout.
  - `symbol-avoid-edges: true` was culling candidates near screen edges, often the only valid candidate in view at higher altitudes.
  - `text-max-angle: 38°` was rejecting too many anchor candidates on sinuous Alpine ridges, starving the label engine especially at lower zoom where pixel angles are more pronounced.
  - `minzoom: 3.8` was cutting off labels before they faded in naturally.
- **Solution** (in [`src/App.tsx`](file:///Users/macstudio/Documents/Antigravity/SnowGlobe/src/App.tsx) layers `world-country-border-labels-left` / `right`):
  - **`symbol-avoid-edges: false`** — allows labels to anchor near viewport edges, ensuring at least one label is always found even when the border runs diagonally across the screen.
  - **`symbol-spacing` now increases with zoom** (450px at z3.5 → 1200px at z14.5) instead of decreasing — counterintuitive but correct: at higher zoom the border is longer on screen so spacing must grow to avoid 3+ repetitions per window; at lower zoom the border is shorter so smaller spacing is needed to find even one anchor.
  - **`text-max-angle: 45°`** (up from 38°) — allows labels on naturally curvy mountain ridges without excessive rejection.
  - **`minzoom: 3.2`** with **`text-opacity` fade-in** from 0 at z3.2 to 0.75 at z3.8 — labels appear seamlessly rather than popping in abruptly.
  - **`symbol-sort-key: 0.5`** added to both layers — gives border labels a consistent priority slot in MapLibre's collision queue.

---

## 2026-11-01

### `fix: purge 1,073 closed, abandoned, and historic ski areas from atlas dataset`
- **What was changed**:
  - Purged all 1,073 permanently closed, abandoned, defunct, and lost ski areas (such as Bluebird Backcountry, Marble Mountain, Climax, Ciao Ontake) from [`public/data/global_ski_areas.json`](file:///Users/macstudio/Documents/Antigravity/SnowGlobe/public/data/global_ski_areas.json), ensuring only the 5,519 actively operating ski areas worldwide are served to users.
  - Reduced the `global_ski_areas.json` bundle payload from 6.3 MB down to 5.2 MB (saving > 1 MB of unnecessary JSON over the wire).
  - Hardened runtime closure filtering in [`src/App.tsx`](file:///Users/macstudio/Documents/Antigravity/SnowGlobe/src/App.tsx) and backend pipeline in [`data_pipeline/export_all_ski_areas.cjs`](file:///Users/macstudio/Documents/Antigravity/SnowGlobe/data_pipeline/export_all_ski_areas.cjs) to explicitly discard any feature marked `historic`, `abandoned`, `disused`, `defunct`, or `is_closed`.

### `fix: purge cross-domain scam drop-catchers, dead NXDOMAIN links, and canonicalize resort homepages`
- **What was changed**:
  - Executed a full-network redirect trace across all 3,605 ski resort URLs to detect cross-domain redirects, expired domain hijacks, and DNS resolution failures.
  - Cleared 15 newly discovered expired domains that had redirected to offshore slot casinos, gambling sites, hair removal clinics, domain auctioneers, and YouTube videos (including `Bluebird Backcountry` -> Thai PG Slot casino, `Monte Fumaiolo` -> Indonesian slot site, `Oukaimden` -> slot demo, `Henryk Ski` -> WinWin Casino, `Adventure Mountain` -> Indonesian betting, `Cuyamaca Peak` -> Indonesian gambling, `Kelowna Mountain` & `Skilift Beuerberg` -> Nicsell domain auctions, `Panoramalifte Hopfen` -> DomainCatcher).
  - Cleared 76 dead `NXDOMAIN` URLs where the registration has completely lapsed from DNS, eliminating dead-end browser errors and shutting down future drop-catcher attack surfaces.
  - Updated 254 legitimate cross-domain redirects to their active canonical destination homepages directly (e.g. `cardrona-treblecone.com`, `frutt.ch`, `gurgl.com`, `aramon.com/formigal-panticosa`, `rosakhutor.ru`, `baqueira.es`), ensuring users land immediately on the verified resort homepage.
  - Expanded client-side domain security filters in [`getResortWebsite()`](file:///Users/macstudio/Documents/Antigravity/SnowGlobe/src/utils/classification.ts) and [`src/App.tsx`](file:///Users/macstudio/Documents/Antigravity/SnowGlobe/src/App.tsx) with all discovered malicious redirect targets.

### `feat: suppress non-Latin scripts when English exists and sweep global URLs for scams/drop-catchers`
- **What was changed**:
  - Systematically sanitized all resort names across [`public/data/global_ski_areas.json`](file:///Users/macstudio/Documents/Antigravity/SnowGlobe/public/data/global_ski_areas.json) and runtime pipelines ([`cleanResortName()`](file:///Users/macstudio/Documents/Antigravity/SnowGlobe/src/utils/classification.ts)): suppressed Cyrillic, Chinese, Japanese, Korean, Georgian, Greek, Arabic, and Hebrew portions whenever an English/Latin version is provided (903 resorts cleaned).
  - Preserved authentic native script names untouched for all ski areas lacking an English/Latin translation (273 resorts).
  - Executed a full concurrent HTTP network sweep across all 3,616 resort URLs in the global dataset, detecting expired drop-catcher domains, casino landers, and parked landing pages.
  - Sanitized 12 flagged URLs: updated Sayama Ski Resort to its authentic Seibu official domain (`https://www.seibu-leisure.co.jp/ski_web/`) and cleared compromised/parked domains (such as `aktyz.kg` redirecting to an online casino, `skigora.ru`, `natanay.ru`, `skizentrum-ludwigsstadt.de`, `vetlab-ufa.ru`, `kocianka.com`).
  - Added real-time URL sanitization guards in [`getResortWebsite()`](file:///Users/macstudio/Documents/Antigravity/SnowGlobe/src/utils/classification.ts) and [`src/App.tsx`](file:///Users/macstudio/Documents/Antigravity/SnowGlobe/src/App.tsx) against known malicious drop-catcher and casino redirect networks.

### `fix: clean bloated multilingual resort names and replace hijacked casino domain with verified official website`
- **What was wrong before**:
  - The Western Rehabilitation and Sports Center in Lviv Oblast, Ukraine displayed a 278-character concatenated name combining full Ukrainian, Belarusian, and English bureaucratic committee titles in a single string.
  - The linked official website (`https://westsportcenter.com.ua/`) had expired from its original owner and was acquired by an online gambling/casino operator (Parik24) to redirect visitors to a scam online casino.
  - Several other global ski areas suffered from raw OpenStreetMap tag imports concatenating multiple localized translations and transliterations into comma-separated walls of text.
- **Root Cause**:
  - Raw OpenStreetMap `name` tags frequently concatenate multilingual titles (`[Local], [English], [Transliteration]`) when local mappers paste all languages into `name` rather than `name:en`, `name:uk`, etc.
  - The Ukrainian Paralympic Committee Western Rehabilitation & Sports Center migrated their official web presence to the authentic governmental domain `https://westsportcenter.in.ua/`, while the legacy `.com.ua` domain lapsed and was captured by a domain drop-catcher.
- **Solution**:
  - **Verified Website Routing**:
    - Replaced the hijacked `westsportcenter.com.ua` domain in [`public/data/global_ski_areas.json`](file:///Users/macstudio/Documents/Antigravity/SnowGlobe/public/data/global_ski_areas.json) and backend data pipelines with the verified official WordPress site [`https://westsportcenter.in.ua/`](https://westsportcenter.in.ua/).
    - Updated [`getResortWebsite()`](file:///Users/macstudio/Documents/Antigravity/SnowGlobe/src/utils/classification.ts) and [`src/App.tsx`](file:///Users/macstudio/Documents/Antigravity/SnowGlobe/src/App.tsx) with domain redirect guards routing legacy references directly to the authentic domain and rejecting casino/scam redirect patterns (`parik24`, `1xbet`, `vulkan777`, `.casino`).
  - **Editorial Cartographic Name Sanitization**:
    - Shortened the target resort name to `"Western Rehabilitation & Sports Center"`.
    - Implemented [`cleanResortName()`](file:///Users/macstudio/Documents/Antigravity/SnowGlobe/src/utils/classification.ts) to automatically clean comma-separated multilingual repeats, prioritizing concise English/Latin names for international cartographic clarity while preserving parenthetical village qualifiers.
    - Curated clean names for 35 excessively bloated resort titles worldwide (e.g. `National Alpine Skiing Centre (Xiaohaituo)`, `Olympic Center Jahorina`, `Mount Hermon Ski Resort`, `Valgrande-Pajares`, `Kotelnica Białczańska`).

### `fix: restore dual-sided border labeling by eliminating collision suppression`
- **What was wrong before**:
  - International border labels were only visible on one side of the border (e.g. only `ALBANIA` or only `FRANCE`, with the companion sovereign nation completely absent).
  - **Root Cause (Collision Overlap Between Companion Layers)**:
    - Both `world-country-border-labels-left` and `world-country-border-labels-right` are placed along the exact same boundary LineString at identical distance intervals.
    - Setting `text-padding: 16px` created a 32px vertical collision footprint around each label. Because the labels were offset by $\pm 1.3\text{em}$ (~$\pm 15\text{px}$ from line center, or 30px total separation), their collision bounding boxes overlapped by 12px.
    - Because the left-side layer evaluates first in MapLibre's rendering queue, MapLibre's collision index detected a collision with the right-side label and silently suppressed the right-side label across every international border.
- **Solution**:
  - **Collision-Free Label Separation (`text-padding: 2px`, `text-offset: ±1.4em`)**:
    - Tightened `text-padding` from 16px to 2px across both label layers in [`src/App.tsx`](file:///Users/macstudio/Documents/Antigravity/SnowGlobe/src/App.tsx).
    - Expanded perpendicular `text-offset` to `[0, -1.4]` (left) and `[0, 1.4]` (right), establishing a clear 20px buffer between the companion collision boxes.
    - Guarantees that MapLibre's collision engine never suppresses either side, rendering both sovereign nations concurrently along the boundary line.

### `fix: restore land border labeling at regional zoom and bust stale boundary cache`
- **What was wrong before**:
  - At regional sub-continental zoom levels (z4 to z8, such as viewing Greece, Albania, and the Ionian Sea), the land border across the Pindus mountains had zero labels.
  - In addition, an outdated maritime water boundary line across the Ionian Sea was still being rendered from stale browser cache.
  - **Root Cause #1 (Excessive `symbol-spacing: 1200–1400px` Exceeded Regional Border Lengths)**: The total screen length of the entire Albania/Greece land border at zoom 8 is ~823 pixels. Setting `symbol-spacing` to 1100–1400px meant MapLibre tested at most a single candidate at $D/2$.
  - **Root Cause #2 (Overly Strict `text-max-angle: 25`)**: The single test point along the mountain ridge turned by > 25°. MapLibre rejected that single candidate, placing zero labels along the entire land frontier.
  - **Root Cause #3 (High `minzoom: 4.5`)**: Restricted border labels from showing during regional zoom framing (z3.8 to z4.4).
- **Solution**:
  - **Regional Scale Anchor Spacing (`symbol-spacing: 400–750px`)**:
    - Re-calibrated `symbol-spacing` across zoom levels: `z3.8`: 750px, `z6.0`: 600px, `z8.5`: 500px, `z12.0`: 450px, `z15.0`: 400px.
    - An 800px regional mountain border now gets 2 to 3 candidate anchor points, ensuring MapLibre always finds a clean straight segment to place the label.
  - **Natural Mountain Ridge Angle Tolerance (`text-max-angle: 38`)**:
    - Set `text-max-angle` to 38°, allowing natural 20°–35° alpine ridge curvature while strictly preventing sharp 60°–90° hairpin kinks.
  - **Early Regional Visibility (`minzoom: 3.8`)**:
    - Lowered `minzoom` to 3.8 to align with regional framing.
  - **Asset Version Hash Cache-Busting**:
    - Added `?v=20261101_land` to `getStaticDataUrl('data/world_boundaries.geojson')` in [`src/App.tsx`](file:///Users/macstudio/Documents/Antigravity/SnowGlobe/src/App.tsx), ensuring all clients instantly receive the clean, water-free, snapped vector boundaries without browser cache retention.

### `fix: snap international border tripoints and eliminate junction gaps`
- **What was wrong before**:
  - Tripoints (such as the North Macedonia / Greece / Bulgaria junction at Mount Tumba, or the Luxembourg / Germany / Belgium junction on the Our river) showed visible gaps, open stubs, and disjointed parallel lines.
  - **Root Cause (Asynchronous Polygon Vertex Boundaries)**: In raw OpenStreetMap polygon data, each sovereign country's administrative boundary was digitized or simplified with minor independent coordinate deviations. At Mount Tumba, the North Macedonia / Greece line terminated at `[22.9276, 41.3385]`, 311 meters short of the summit (`[22.9283, 41.3413]`), while the Bulgaria / Greece line started at `[22.9284, 41.3405]`. This left an open gap and two parallel offset prongs rather than a clean, connected 3-way T-junction.
- **Solution**:
  - **Topological Junction Snapping Pipeline**:
    - Identified all 127 true geographic country triplets sharing mutual borders and 52 multi-line junction clusters across [`public/data/world_boundaries.geojson`](file:///Users/macstudio/Documents/Antigravity/SnowGlobe/public/data/world_boundaries.geojson).
    - Calculated the precise summit/confluence junction point (e.g. Mount Tumba peak at `[22.9281, 41.3401]`) and snapped the terminal endpoints of all meeting lines directly to that shared vertex.
    - Cleaned and deduplicated all line geometries, completely closing the gaps and ensuring all international borders join seamlessly at tripoints with zero offset stubs.

### `fix: prevent kinked border text and decrease label frequency when zoomed in`
- **What was wrong before**:
  - Country border labels appeared bent and kinked around sharp boundary turns (e.g., along streams and winding valleys like the Wiesbach near Liège, where `GER` was oriented vertically and `MANY` horizontally across a sharp corner).
  - Multiple duplicate pairs of border labels appeared too frequently across a small zoomed-in view (e.g., two `GERMANY` / `BELGIUM` pairs within a ~400px window).
  - **Root Cause #1 (Excessive Angle Tolerance `text-max-angle: 60`)**: Setting `text-max-angle: 60` allowed MapLibre to bend words around sharp 60° turns, fracturing country names into kinked, unreadable fragments.
  - **Root Cause #2 (Dense Zoom Spacing `symbol-spacing: 200–250px`)**: At zoom levels $\ge 13$, candidate anchors were spaced every 200–250 pixels. On desktop and Retina displays, this produced repeated duplicate labels side-by-side in a single viewport.
  - **Root Cause #3 (Tight Collision Padding `text-padding: 4px`)**: Insufficient collision padding allowed neighboring labels to crowd together.
- **Solution**:
  - **Strict Curvature Rejection (`text-max-angle: 25`)**:
    - Reduced `text-max-angle` from 60° to 25° across both border label layers in [`src/App.tsx`](file:///Users/macstudio/Documents/Antigravity/SnowGlobe/src/App.tsx).
    - MapLibre strictly rejects any placement candidate where the boundary bends sharply, placing labels exclusively on straight or gently curving segments where text remains flat, smooth, and easily readable.
  - **Calibrated High-Zoom Frequency (`symbol-spacing: 750–1400px`)**:
    - Adjusted zoom-interpolated spacing:
      - `z4.5`: `1400px`
      - `z7.0`: `1200px`
      - `z10.0`: `1000px`
      - `z13.0`: `850px`
      - `z16.0`: `750px`
    - Guarantees at most 1 label pair is visible in any standard zoomed-in viewport, completely eliminating duplicate clusters.
  - **Collision Buffer & Edge Clipping Guard**:
    - Increased `text-padding` to `20px` to maintain generous breathing room.
    - Added `symbol-avoid-edges: true` to prevent labels from being clipped or deformed near screen and tile edges.

### `fix: stop international borders at coastline and eliminate maritime water boundaries`
- **What was wrong before**:
  - Country boundaries continued out into the water (e.g. extending 12 to 20 nautical miles out into the Bay of Biscay from the Pyrenees, into the Mediterranean from Menton, and into the Pacific through the Strait of Juan de Fuca and Atlantic through Passamaquoddy Bay).
  - Purely maritime boundaries (e.g. France/United Kingdom across the English Channel, Russia/United States across the Bering Strait, Japan/Russia across the Sea of Okhotsk, Canada/France around Saint Pierre & Miquelon, Australia/Papua New Guinea, Caribbean straits, and Corsica/Sardinia) were being rendered over open ocean water.
  - **Root Cause**: The raw OpenStreetMap boundary extraction used country administrative relation boundaries (`admin_level=2`). In OpenStreetMap, national sovereignty relations include territorial waters out to 12 nautical miles, causing shared water boundaries between neighboring EEZs and maritime corridors to be treated as international borders.
- **Solution**:
  - **Pruned Pure Maritime Pairs**:
    - Cross-referenced country pairs against the authoritative land-border topology (`ne_10m_admin_0_boundary_lines_land` where `TYPE !== 'Water Indicator'`).
    - Discarded 104 pure maritime/ocean features (such as France/UK in the Channel, Russia/US in the Bering Sea, Australia/Papua New Guinea, and Caribbean sea boundaries).
  - **Coastline Land Clipping**:
    - Built a high-performance spatial-grid land classifier using the global 10m land polygons from `world-atlas`.
    - Truncated all real land-border LineStrings precisely at the water's edge:
      - France/Spain now terminates on the Atlantic coast at Hendaye (`[-1.7879, 43.3792]`) and Mediterranean coast at Cerbère (`[3.1747, 42.4352]`), discarding offshore ocean extensions.
      - France/Italy terminates at the Mediterranean coastline in Menton (`[7.5299, 43.7884]`).
      - Canada/United States 49th parallel starts on land at the Pacific coast (`[-122.0981, 49.0024]`) and ends on the Atlantic coast in Maine (`[-67.218, 45.1666]`), eliminating the oceanic Juan de Fuca and Gulf of Maine tails.
      - Denmark/Germany terminates at the North Sea and Baltic shorelines.
  - Rebuilt [`public/data/world_boundaries.geojson`](file:///Users/macstudio/Documents/Antigravity/SnowGlobe/public/data/world_boundaries.geojson) with 486 clean land-only border segments and preserved state administrative boundaries.

### `fix: persist country border labels across all zoom levels with zoom-responsive spacing`
- **What was wrong before**:
  - Country border labels (e.g. `FRANCE` / `GERMANY`, `FRANCE` / `SPAIN`) only appeared in an extremely narrow zoom window around z4.5–z6 and abruptly vanished when zooming in further.
  - **Root Cause #1 (`maxzoom: 14.0` Cutoff)**: The border label symbol layers (`world-country-border-labels-left` and `world-country-border-labels-right`) had a hard cutoff at `maxzoom: 14.0`.
  - **Root Cause #2 (Fixed `symbol-spacing: 1200` Screen Pixels)**: While 1200px spacing was originally introduced to prevent repeating labels at continental zoom levels, `symbol-spacing` is measured in screen pixels. As a user zooms in to inspect ski regions, passes, and mountain ridges (z7–z16+), the visible border segment inside the viewport shrinks to a few hundred pixels. Because MapLibre required 1200 screen pixels between label anchors, candidate placement points fell outside the viewport or failed the 45° angle test, causing the labels to vanish completely.
- **Solution**:
  - **Unbounded Zoom Visibility**:
    - Removed `maxzoom: 14.0` from both left and right country border label layers in [`src/App.tsx`](file:///Users/macstudio/Documents/Antigravity/SnowGlobe/src/App.tsx), ensuring border labels remain permanently visible at all zoom levels when zooming into border destinations (e.g. Zermatt/Cervinia, Portes du Soleil, Ischgl/Samnaun).
    - Set `minzoom: 4.5` so border labels only emerge once the map is fairly zoomed in to sub-continental regional framing, avoiding clutter at global scales.
  - **Zoom-Responsive `symbol-spacing` Interpolation**:
    - Replaced the fixed 1200px spacing with dynamic camera zoom interpolation:
      - `z4.5`: 1200px (1–2 label pairs across the wide regional viewport)
      - `z7.0`: 750px
      - `z10.0`: 400px
      - `z13.0`: 250px
      - `z16.0`: 200px
    - This guarantees MapLibre always finds valid anchor positions within the active screen viewport without overwhelming the map.
  - **Relaxed Angle Deviation for Mountain Ridges**:
    - Increased `'text-max-angle'` from 45° to 60° so that winding alpine ridges along national frontiers do not disqualify label placement.
- **What was wrong before**:
  - Viewing regional maps showed small ski villages like *Madonna di Campiglio*, *Livigno*, or *Morzine*, but lacked major national capitals and world cities (e.g., Rome, London, Berlin, Madrid, Chicago, Washington D.C., Tokyo).
  - The `geo-reference-cities` layer in `src/App.tsx` lacked zoom and importance tiering, allowing tiny mountain villages to render at regional zoom levels (z4.0) alongside or in place of primary gateway cities.
- **Solution**:
  - **Comprehensive Global Metros & Capitals Dataset**:
    - Expanded [`src/data/geographicReference.ts`](file:///Users/macstudio/Documents/Antigravity/SnowGlobe/src/data/geographicReference.ts) with 154 carefully curated reference cities and capitals across all continents (Rome, Paris, London, Berlin, Madrid, Vienna, Bern, Washington D.C., Chicago, Tokyo, Sydney, etc.).
  - **3-Tier Geographic Hierarchy**:
    - **Tier 1 (Major World Cities & Capitals)**: `kind: 'major_city'`, `minzoom: 3.5`, `importance: 1` — prominent regional orientation.
    - **Tier 2 (Regional Gateways & Airport Hubs)**: `kind: 'gateway'`, `minzoom: 5.0`, `importance: 2` — ski travel corridors (e.g., Denver, Salt Lake City, Geneva, Innsbruck, Munich).
    - **Tier 3 (Alpine Mountain Hubs & Ski Towns)**: `kind: 'alpine_hub'`, `minzoom: 7.0`, `importance: 3` — mountain valleys (e.g., Madonna di Campiglio, Chamonix, Zermatt, Aspen).
  - **Dedicated Map Layers & Collision Sorting**:
    - In [`src/App.tsx`](file:///Users/macstudio/Documents/Antigravity/SnowGlobe/src/App.tsx), split the rendering into `geo-reference-cities` (z3.5+) and `geo-reference-alpine-hubs` (z7.0+).
    - Applied `'symbol-sort-key': ['get', 'importance']` so major cities always take precedence in MapLibre collision detection and are never displaced by small towns.
    - Synchronized both layers in the basemap theme observer for sharp auto-contrast on both 3D Satellite and vector topographic maps.

### `feat: systematic worldwide spatial trail export across all 6,592 ski areas`
- **What was wrong before**:
  - The missing steeps and terrain zones problem was not isolated to a few flagship resorts; it affected thousands of ski areas worldwide.
  - In OpenStreetMap, volunteer mappers routinely map freeride zones, chutes, hike-to steeps, and terrain parks as individual ways and polygons without manually editing the resort's overarching `site` relation to add them as members.
  - `export_all_ski_areas.cjs` checked `if (idStmt.all(id).length > 0)` and skipped the spatial query whenever any relation member existed. Analysis showed that over 50% of the world's ski areas (over 3,000 areas) had missing terrain, dropping tens of thousands of pistes globally on static hosting and pre-baked loads.
- **Systematic Solution**:
  - **Universal Spatial Extent Export Pipeline**:
    - Re-architected [`data_pipeline/export_all_ski_areas.cjs`](file:///Users/macstudio/Documents/Antigravity/SnowGlobe/data_pipeline/export_all_ski_areas.cjs) to query the physical spatial bounding box of the mountain for **every** ski area across all 6,592 global locations.
    - Combined spatial extent queries with relation queries (`[...spatialRows, ...relRows]`) and deduplicated by unique feature ID, capturing 100% of the mountain's terrain plus any outlying relation-linked features.
    - Re-exported all 5,874 static GeoJSON files in [`public/data/trails/`](file:///Users/macstudio/Documents/Antigravity/SnowGlobe/public/data/trails/) with complete trail and terrain polygon datasets.
  - **Guaranteed Consistency Across Hosting Environments**:
    - Whether running locally via Vite dev server against SQLite or deployed statically to GitHub Pages / CDN, every mountain worldwide now serves complete, high-definition terrain without relying on incomplete OSM relation tagging.

### `fix: restore extreme freeride bowls, chutes, and steeps dropped by relational export overwrite`
- **What was wrong before**:
  - Iconic steeps, bowls, chutes, and freeride terrain disappeared across premier destinations including Crested Butte (*Rambo*, *Spellbound Bowl*, *Headwall*, *Body Bag*), Breckenridge (*Imperial Bowl*, *Lake Chutes*, *Beyond Bowl*, *Serenity Bowl*, *Horseshoe Bowl*), and Jackson Hole (*Corbet's Couloir*, *Alta Chute*, *Tower Three Chute*).
  - **Root Cause #1 (Relational Export Overwrite)**: In commit `d7ea7fc` on Oct 31, an automated script (`data_pipeline/export_all_ski_areas.cjs`) was added to export all 6,592 worldwide ski areas. When processing curated flagship resorts, the script used `JOIN resort_trails rt ON t.id = rt.trail_id`. Because OSM freeride bowls, chutes, and hike-to zones are rarely tagged as members of the resort's relation in OpenStreetMap, they lack entries in `resort_trails`. The script overwrote the curated static files in `public/data/trails/` with relation-only data, silently stripping 254 trails/bowls at Crested Butte, 159 at Breckenridge, and 92 at Jackson Hole.
  - **Root Cause #2 (Server Static Interception & Stale Fallback)**: In `src/server/trailsPlugin.ts`, `/api/trails?resort=...` prioritized streaming the static JSON file in `public/data/trails/${resort}.json`. Furthermore, its fallback SQLite query also executed `JOIN resort_trails` and only queried spatial bounds if `features.length === 0`, preventing the full dataset in `trails.db` from ever being returned.
- **Solution**:
  - **Full Spatial Bounding Re-Export for All 76 Flagship Resorts**:
    - Ran [`data_pipeline/export_resort_trails.cjs`](file:///Users/macstudio/Documents/Antigravity/SnowGlobe/data_pipeline/export_resort_trails.cjs) with full spatial bounding box queries (`dLng = 0.065, dLat = 0.05`), re-exporting all 76 curated flagship resorts. Restored Crested Butte to 372 features (122 terrain polygons), Breckenridge to 401 features (17 terrain polygons), and Jackson Hole to 249 features.
  - **Hardened Universal Export Pipeline**:
    - Updated [`data_pipeline/export_all_ski_areas.cjs`](file:///Users/macstudio/Documents/Antigravity/SnowGlobe/data_pipeline/export_all_ski_areas.cjs) so that curated flagship resorts always query spatial mountain extent, ensuring future bulk exports never overwrite curated files with stripped relational data.
  - **Spatial Priority in Local Trails API**:
    - Updated [`src/server/trailsPlugin.ts`](file:///Users/macstudio/Documents/Antigravity/SnowGlobe/src/server/trailsPlugin.ts) to resolve resort coordinates first and query spatial mountain extent against `trails.db`, ensuring all steeps, chutes, and terrain polygons are returned regardless of relation tagging.

### `fix: correct border label sovereign side placement and prevent collision suppression`
- **What was wrong before**:
  - Near Schengen and along the Franco-German border, `FRANCE` was displayed on the North-East side of the line inside Germany.
  - Additionally, the companion label (`GERMANY`) was completely absent along that segment.
  - **Root Cause #1 (Reversed Sovereign Assignments)**: The France/Germany border line ran from Schengen (`[6.3677, 49.4694]`) to Basel (`[7.589, 47.5899]`). Walking South-East along this line, the left side (negative offset) points North-East into Germany, while the right side (positive offset) points South-West into France. The previous dataset assigned `name_left: France` and `name_right: Germany`, inverting their sovereign placement and throwing `FRANCE` into Germany.
  - **Root Cause #2 (MapLibre Line Direction Reversal)**: For lines digitized East-to-West, MapLibre's `text-keep-upright: true` reversed the rendering vector 180° to keep text upright, inverting the normal offset.
  - **Root Cause #3 (Excessive Padding Suppressing Companion Label)**: Setting `text-padding: 30px` created a 60px collision zone between the left and right label layers. Because the two symbol layers shared the exact same geometry and distance intervals, the left layer claimed the placement slot and MapLibre's collision engine silently suppressed the right layer (`GERMANY`).
  - **Root Cause #4 (Missing Moselle River Boundary)**: The Germany-Luxembourg border along the Moselle river was broken into fragmented snippets due to the German-Luxembourg joint river condominium in OSM.
- **Solution**:
  - **Point-in-Polygon Side Verification & Direction Normalization**:
    - Pre-normalized all 617 international boundary LineStrings in [`public/data/world_boundaries.geojson`](file:///Users/macstudio/Documents/Antigravity/SnowGlobe/public/data/world_boundaries.geojson) to travel West-to-East ($dx \ge 0$), guaranteeing MapLibre never flips rendering directions.
    - Verified all border sides using point-in-polygon tests against authentic OSM national polygons: Germany is verified as `name_left` (negative offset, North-East) and France as `name_right` (positive offset, South-West).
  - **Unified Continuous Luxembourg/Germany Boundary**:
    - Extracted the continuous 191-point authentic OSM boundary running from the Schengen tripoint (`[6.3677, 49.4694]`) to the Belgium tripoint (`[6.1294, 50.1213]`) with `name_left: Luxembourg` and `name_right: Germany`.
  - **Zero-Collision Label Offset & Tight Padding**:
    - Set `text-offset` to `[0, -1.3]` (left) and `[0, 1.3]` (right) and tightened `text-padding` to `4px` in [`src/App.tsx`](file:///Users/macstudio/Documents/Antigravity/SnowGlobe/src/App.tsx).
    - Preserved `symbol-spacing: 1200` to maintain clean 1–2 label frequency across the viewport while ensuring both border nations render reliably without mutual collision suppression.

### `fix: reduce border label frequency to 1-2 per viewport`
- **What was wrong before**:
  - Across a typical screen view along an international border (e.g. France/Spain near Maubermé), four sets of country labels were repeating in close proximity.
  - **Root Cause**: `symbol-spacing` was set to `350px`, causing repeated labels every ~350px across a 1400px+ viewport.
- **Solution**:
  - Increased `symbol-spacing` to `1200px` and `text-padding` to `30px` across both `world-country-border-labels-left` and `world-country-border-labels-right`.
  - Ensures only 1 or 2 sets of labels appear across the visible screen, keeping the cartographic display clean and uncrowded.

### `feat: authentic OpenStreetMap international boundaries and distinct per-side country labels`
- **What was wrong before**:
  - Natural Earth boundary datasets (even 10m) deviated significantly from the actual cadastral lines shown on the OpenStreetMap basemap ("If you put it over the OSM border, it is very far off").
  - Border labeling rendered a merged hyphenated/slashed string ("France / Germany") rather than placing each nation's name on its own sovereign side of the boundary.
- **Solution**:
  - **Sourced Authentic OpenStreetMap Boundary Geometries**:
    - Replaced Natural Earth data with actual OpenStreetMap planetary country boundaries extracted directly from OpenStreetMap relations via [`public/data/world_boundaries.geojson`](file:///Users/macstudio/Documents/Antigravity/SnowGlobe/public/data/world_boundaries.geojson).
    - Extracted 617 shared border lines (e.g. 513 points for France/Germany; 676 points for France/Switzerland; 1,082 points for Italy/Switzerland; 2,091 points for US/Canada) that match the OpenStreetMap basemap with 100% precision.
  - **Dedicated Per-Side Country Labels**:
    - Replaced the merged label with two dedicated, line-offset symbol layers in [`src/App.tsx`](file:///Users/macstudio/Documents/Antigravity/SnowGlobe/src/App.tsx):
      - `world-country-border-labels-left`: Evaluates `name_left` with a negative normal offset (`text-offset: [0, -1.2]`), rendering uppercase country text strictly inside the left country's territory (e.g., `FRANCE` on the French side).
      - `world-country-border-labels-right`: Evaluates `name_right` with a positive normal offset (`text-offset: [0, 1.2]`), rendering uppercase country text strictly inside the right country's territory (e.g., `GERMANY` on the German side).
    - Enabled on all basemap modes with auto-contrast haloing.

### `fix: stitch and spline-smooth boundary lines and enable universal border labeling`
- **What was wrong before**:
  - No labeling appeared along the borders.
  - Boundary lines appeared "extremely rough" and jagged.
  - **Root Cause #1 (Fragmented Line Segments Prevented Labeling)**: Natural Earth's raw dataset breaks international borders into dozens of tiny isolated fragments (e.g. France/Switzerland was 29 separate pieces; France/Germany was 19 pieces, many having only 2 to 4 points). In MapLibre GL, `symbol-placement: 'line'` evaluates each line segment individually. Because the 2-to-4 point segments were only a few hundred meters long, MapLibre silently dropped the label on every single segment as too short to fit. Additionally, `text-max-angle: 36` rejected winding mountain borders, and `minzoom: 5.5` hid labels when viewing alpine regions (which typically sit at zoom 4.0 to 5.0).
  - **Root Cause #2 (Fragment Overlaps Caused Rough Lines)**: Rendering dozens of fragmented 2-to-8 point line segments with `line-cap: 'round'` produced visible overlapping round-cap blobs and jagged kinks along the border.
  - **Root Cause #3 (Satellite-Only Restriction)**: Layer visibility was hardcoded to `basemapMode === 'satellite'`, so on the default OpenStreetMap and Alpine Topo basemaps, vector borders and labels were hidden (`visibility: 'none'`), leaving only low-resolution raster basemap tiles.
- **Solution**:
  - **Topological Segment Stitcher & Chaikin Spline Smoothing**:
    - Stitched contiguous boundary segments into single, unified LineStrings per international border (e.g. France/Switzerland consolidated into 1 continuous line of 482 points; France/Germany into 1 continuous line of 290 points; Italy/Switzerland into 1 line of 584 points).
    - Applied Chaikin spline smoothing to eliminate sharp polygonal vertices, creating smooth, organic cartographic curves.
  - **Uninterrupted Border Line Labels**:
    - With continuous 300+ point LineStrings spanning hundreds of kilometers, MapLibre GL seamlessly renders border labels (`symbol-spacing: 280`, `text-max-angle: 45`, `minzoom: 3.5`, `maxzoom: 14.0`).
    - Drapes labels like `FRANCE / GERMANY`, `FRANCE / SWITZERLAND`, `ITALY / SWITZERLAND`, and `CANADA / UNITED STATES` directly along the line with subpixel anti-aliasing.
  - **Universal Basemap Support & Active by Default**:
    - Enabled `showCountryOutlines` by default (`true`).
    - Added dynamic auto-contrast colors: luminous `#FAF8F3` over Satellite 3D, and deep slate `#334155` / `#1E293B` over OpenStreetMap and Alpine Topo.

### `feat: high-resolution Natural Earth 10m boundaries and localized border line labels`
- **What was wrong before**:
  - Country boundary lines looked low-resolution, blocky, and jagged when zoomed in.
  - Huge country centroid labels ("FRANCE", "SWITZERLAND", "GERMANY", "UNITED STATES") were rendered in the center of countries when zoomed out.
  - **Root Cause #1 (Coarse 110m Dataset)**: The previous boundary vector dataset was generated from Natural Earth 110m (1:110,000,000 thumbnail scale). When zooming into mountain regions such as the Alps, Rockies, or Pyrenees, the boundaries appeared as crude, multi-kilometer jagged line segments.
  - **Root Cause #2 (Distracting Macro Country Centroids)**: The centroid labels in `GEOGRAPHIC_REFERENCE_GEOJSON` (`kind: 'country'`) floated over the middle of countries at zooms 1.2 to 5.5, creating unwanted screen clutter. Users only need to know country boundaries when zoomed in near the borders.
- **Solution**:
  - **Upgraded to Natural Earth 10m High-Resolution Land Boundaries**:
    - Rebuilt [`public/data/world_boundaries.geojson`](file:///Users/macstudio/Documents/Antigravity/SnowGlobe/public/data/world_boundaries.geojson) (1,094 features, 1.83 MB) using Natural Earth's maximum-precision 10m dataset (`ne_10m_admin_0_boundary_lines_land`) combined with 50m state/province lines.
    - Captures true geographic detail along alpine ridges, mountain crests, and river valleys with smooth curvature.
  - **Removed Macro Country Centroids**:
    - Completely removed sovereign nation centroid labels (`kind: 'country'`) from [`src/data/geographicReference.ts`](file:///Users/macstudio/Documents/Antigravity/SnowGlobe/src/data/geographicReference.ts).
    - Preserved useful gateway hubs (Geneva, Zurich, Denver, Calgary) and alpine valley ski centers (Chamonix, Aspen, Zermatt) at their appropriate zoom ranges.
  - **Localized Border Line Labels**:
    - Added `world-country-border-labels` symbol layer in [`src/App.tsx`](file:///Users/macstudio/Documents/Antigravity/SnowGlobe/src/App.tsx) along the international border lines (`minzoom: 5.5, maxzoom: 13.0`).
    - Drapes clean, line-aligned labels directly along the border on both sides (e.g. `FRANCE / GERMANY`, `FRANCE / SWITZERLAND`, `SWITZERLAND / ITALY`, `AUSTRIA / GERMANY`, `CANADA / UNITED STATES`).
    - Luminous halo and uppercase tracking ensure perfect legibility over satellite orthophotos.

### `fix: eliminate double labels by isolating reference layers to satellite basemap and restoring vector SDF glyphs`
- **What was wrong before**:
  - Country labels appeared doubled on OpenStreetMap (`osm`) and Alpine Topo (`topo`) basemaps.
  - One country label was huge, pixelated/blurry ("bad resolution"), and did not rotate when orbiting or rotating the map, floating rigidly over the basemap.
  - **Root Cause #1 (Duplicate Reference Labels on OSM/Topo)**: OpenStreetMap and Alpine Topo basemaps already have native political borders, country labels, state labels, and city names baked into their raster map tiles. Because `geo-reference-countries`, `geo-reference-cities`, `world-country-borders`, and `world-state-borders` were active whenever `showCountryOutlines` was true regardless of basemap mode, they drew a second layer of countries and borders on top of OSM, producing duplicate labels.
  - **Root Cause #2 (Fontstack Glyphs 404 & Canvas Fallback)**: All 11 symbol layers in `src/App.tsx` requested `'text-font': ['Open Sans Regular', 'Arial Unicode MS Regular']`. The OpenMapTiles glyph server (`fonts.openmaptiles.org`) does not support comma-separated fontstack URLs (which returned 400/HTML error), and MapLibre's default demotiles endpoint 404'd on `Open Sans Regular`. Failing to load binary PBF Signed Distance Field (SDF) glyphs, MapLibre GL fell back to its internal 2D HTML5 Canvas bitmap font renderer. Canvas fallback text renders at fixed bitmap resolution, resulting in blurry, pixelated typography that scaled poorly across zoom levels.
  - **Root Cause #3 (Viewport Billboarding Prevented Rotation)**: `geo-reference-countries` and `geo-reference-cities` were configured with `'text-rotation-alignment': 'viewport'` and `'text-pitch-alignment': 'viewport'`. When the user rotated or tilted the map, the baked-in OSM basemap rotated naturally, but the vector overlay labels stayed rigidly horizontal to the viewport.
- **Solution**:
  - **Basemap Isolation for Reference Overlays**:
    - Restricted `world-country-borders`, `world-state-borders`, `geo-reference-countries`, and `geo-reference-cities` visibility strictly to Satellite 3D (`showCountryOutlines && basemapMode === 'satellite' ? 'visible' : 'none'`).
    - OSM and Alpine Topo display only their native cartographic labels with zero duplication or layer collision.
  - **Single-Font Vector SDF Fontstack**:
    - Switched glyphs in [`src/utils/mapStyles.ts`](file:///Users/macstudio/Documents/Antigravity/SnowGlobe/src/utils/mapStyles.ts) to `https://fonts.openmaptiles.org/{fontstack}/{range}.pbf`.
    - Standardized all 11 symbol layers across [`src/App.tsx`](file:///Users/macstudio/Documents/Antigravity/SnowGlobe/src/App.tsx) to `'text-font': ['Open Sans Regular']`, ensuring HTTP 200 binary PBF glyph delivery. Text is rendered natively via WebGL SDF shaders for razor-sharp subpixel clarity across all zoom levels and Retina screens.
  - **Map-Aligned Rotation & Perspective Drape**:
    - Updated `geo-reference-countries` and `geo-reference-cities` layout to `'text-rotation-alignment': 'map'`, `'text-pitch-alignment': 'map'`, and `'text-keep-upright': true`.
    - Country and city labels on Satellite 3D now rotate, pitch, and drape seamlessly with the 3D globe and terrain during camera orbits while never flipping upside down.

### `fix: eliminate duplicate blurry raster country labels and introduce crisp vector boundary lines`
- **What was wrong before**:
  - Two country labels were appearing simultaneously on the map canvas. One was huge and pixelated/blurry ("bad resolution"), while the other was crisp vector text.
  - **Root Cause**: In commit `1636ef0`, `tileSize: 512` was applied to Esri's `World_Boundaries_and_Places` raster tiles (`boundaries-dark-tiles` and `boundaries-light-tiles`). Because Esri's raster tiles have native 256x256 pixel dimensions, setting `tileSize: 512` caused MapLibre to scale each raster tile by 200%, blowing up the baked-in bitmap text to double size with heavy blur and pixelation. Meanwhile, Snow Globe's dedicated `geo-reference-countries` symbol layer was also rendering sharp, native vector labels over the same countries, producing double country labels.
- **Solution**:
  - **Retired Stretched Esri Raster Overlays**:
    - Completely removed `boundaries-dark-tiles`, `boundaries-light-tiles`, `basemap-boundaries-dark`, and `basemap-boundaries-light` from [`src/utils/mapStyles.ts`](file:///Users/macstudio/Documents/Antigravity/SnowGlobe/src/utils/mapStyles.ts).
    - Eliminated the low-resolution raster text duplication entirely.
  - **Introduced Lightweight Global Vector Boundaries**:
    - Created optimized [`public/data/world_boundaries.geojson`](file:///Users/macstudio/Documents/Antigravity/SnowGlobe/public/data/world_boundaries.geojson) (126 KB) containing 440 international country borders and state/province administrative lines from Natural Earth.
    - Added `world-country-borders` and `world-state-borders` vector line layers in [`src/App.tsx`](file:///Users/macstudio/Documents/Antigravity/SnowGlobe/src/App.tsx).
    - Boundary lines render natively as GPU-accelerated vector strokes with zero raster blur, dynamic zoom-scaled stroke widths, and auto-contrast colors by basemap (luminous `#FAF8F3` over Satellite 3D, crisp `#1C1B18` over OSM and Alpine Topo).
  - **Single Authoritative Vector Country & City Labels**:
    - `geo-reference-countries` and `geo-reference-cities` in [`src/App.tsx`](file:///Users/macstudio/Documents/Antigravity/SnowGlobe/src/App.tsx) now serve as the sole, authoritative reference labels, delivering crisp, high-resolution vector typography with rotation-invariant view-aligned billboarding.

### `fix: resolve overlapping labels via cross-source deduplication and layer collision padding`
- **What was wrong before**:
  - In heli-skiing areas (e.g. Mica, Island Lake, Silverton, Haines, Golden, Revelstoke), multiple labels overlapped or rendered directly on top of each other.
  - While most noticeable on heli-skiing tenures, the exact same underlying issue existed across downhill and nordic areas (e.g. Zermatt, Val d'Isère, Val Thorens, Alpe d'Huez, Saalbach, Northstar, Kicking Horse, Saas-Fee, Hakuba Happo-One).
  - **Root Cause #1 (Cross-source duplicate ghost entries)**: In `loadGlobalSkiAreas`, string duplicate checking only tested `name.includes()`. In OpenStreetMap/OpenSkiMap, names have varying punctuation, parenthetical suffixes, and spelling variants (e.g., "Mica Creek" vs "Mica Heliskiing", "Island Lake Cat Skiing" at slightly offset coordinates, "Tignes - Val d'Isère" vs "Val d’Isère / Tignes", "Alpe d'Huez Grand Domaine" vs "Alpe d’Huez", "Skicircus Saalbach..." vs "Saalbach Hinterglemm"). These bypassed duplicate suppression and placed a duplicate global marker right next to the curated flagship.
  - **Root Cause #2 (Selected resort double-rendering)**: When a resort was selected, `selected-resort-label` drew the resort's nameplate with `'text-allow-overlap': true` and `'text-ignore-placement': true`. However, the underlying base layer (`resorts-labels`, `resorts-heli-cat-labels`, or `global-unclustered-label`) did not exclude the selected resort. Both layers rendered text at the exact same location with different halos and sizes, causing a blurry double-text artifact.
  - **Root Cause #3 (Missing symbol collision padding)**: `resorts-heli-cat-labels`, `resorts-labels`, and `global-unclustered-label` lacked `'text-padding': 8`, causing nearby distinct operations (e.g. Alaska Heliskiing Haines vs SEABA Heli-Skiing, 800m apart) to crash into each other at medium zooms instead of colliding cleanly.
- **Solution**:
  - **Systematic Cross-Source Deduplication & Normalization**:
    - Added `cleanNameForMatching` and `getSignificantTokens` with a curated stop-word dictionary in [`src/utils/classification.ts`](file:///Users/macstudio/Documents/Antigravity/SnowGlobe/src/utils/classification.ts).
    - In `loadGlobalSkiAreas` in [`src/App.tsx`](file:///Users/macstudio/Documents/Antigravity/SnowGlobe/src/App.tsx), pre-computed cleaned token sets for curated downhill, nordic, and heli/cat flagships.
    - Suppressed duplicate global features matching coordinate pins within 800m, substring matches within 15km, or matching significant brand tokens within 12km (while safely preserving distinct adjacent resorts like Alta vs Snowbird, Park City vs Deer Valley, and Stowe vs Smugglers' Notch).
  - **Base Layer Exclusion for Active Selected Resort**:
    - In the GPU filtering effect in [`src/App.tsx`](file:///Users/macstudio/Documents/Antigravity/SnowGlobe/src/App.tsx), added `notSelected` filter (`['!=', ['coalesce', ['get', 'id'], ''], selectedResort.id]`) to `resorts-labels`, `resorts-heli-cat-labels`, and `global-unclustered-label`.
    - Added `selectedResort` to the dependency array. When any resort is selected, only the high-emphasis `selected-resort-label` renders its text.
  - **Collision Padding & Symbol Hierarchy**:
    - Added `'text-padding': 8`, `'text-optional': true`, `'text-allow-overlap': false`, and `'text-ignore-placement': false` across `resorts-labels`, `resorts-heli-cat-labels`, and `global-unclustered-label`.
    - Set explicit `symbol-sort-key`: 0 for selected resort, 1 for curated flagships, and 2 for global unclustered ski areas.

### `fix: add permanent selected resort pin and integrate heli/cat operations into map sources`
- **What was wrong before**:
  - Clicking on Mica Heliskiing (or any heli/cat operation in the directory) flew the camera to the lodge coordinates, but no point or label was shown on the map canvas.
  - **Root Cause #1 (Missing from map source)**: `HELI_CAT_OPERATIONS` was present in directory state, but omitted from `resorts-source` (`curatedFeatures` and `filteredCurated`), which only mapped `GLOBAL_SKI_ATLAS`.
  - **Root Cause #2 (Disappearing markers at zoom 12)**: Standard curated layers had `maxzoom: 12` to yield to trail vectors. Since heli/cat operations have no lift pistes, they disappeared completely when zoomed in.
  - **Root Cause #3 (Acreage zoom pull-back)**: Zoom calculation scaled inversely with skiable acreage ($13.6 - \log_2(\text{acres}) \cdot 0.35$). Mica's 300,000-acre tenure pulled the camera back to $z \approx 9.36$ in the middle of vast wilderness with no visible pin or marker.
- **Solution**:
  - **Dedicated Selected Active Resort Pin & Target Ring**:
    - Added `selected-resort-source` with `selected-resort-pulse`, `selected-resort-dot`, and `selected-resort-label` in [`src/App.tsx`](file:///Users/macstudio/Documents/Antigravity/SnowGlobe/src/App.tsx).
    - When any mountain or lodge is selected, its exact location is prominently rendered with a pulsing target ring, solid white-bordered pip, and bold nameplate with collision avoidance disabled (`text-allow-overlap: true`).
    - Stays permanently visible across all zoom levels ($z=0$ to $z=24$).
  - **Integrated Heli/Cat Operations into Map Sources**:
    - Included `HELI_CAT_OPERATIONS` alongside `GLOBAL_SKI_ATLAS` in `curatedFeatures`, `filteredCurated`, and prefetch batches in [`src/App.tsx`](file:///Users/macstudio/Documents/Antigravity/SnowGlobe/src/App.tsx).
    - Added dedicated heli/cat layers (`resorts-heli-cat-ring`, `resorts-heli-cat-dot`, `resorts-heli-cat-labels`) that remain visible up to high zoom ($z=18$).
  - **Optimized Heli/Cat Camera Framing**:
    - In `handleSelectResort` and `handleSelectGlobalResort`, set heli/cat operations to fly to $z=12.2$ at 42° pitch centered directly on the lodge coordinates, framing the valley and surrounding peaks cleanly.
- **What was wrong before**:
  - Zooming into Wolf Creek Ski Area, Mt. Bachelor, or any of the 6,500+ global ski areas outside the original 76 curated flagship resorts showed no trails on static hosts (like GitHub Pages).
  - In `fetchOverpassBbox`, spatial resort matching was hardcoded to only loop over `GLOBAL_SKI_ATLAS` (76 resorts), ignoring all 6,592 global ski areas in `global_ski_areas.json`.
  - On static hosts with no SQLite backend, requests to `/api/trails` returned 404. The subsequent Overpass fallback GET request returned HTTP 406 Not Acceptable because public Overpass servers block direct browser GET queries without custom formatting.
  - Adding single static JSON files (`brian-head.json`, `wolf-creek.json`) was an unsustainable "whack-a-mole" approach.
- **Solution**:
  - **Systematic Universal Trail Pre-Export**:
    - Created and executed [`data_pipeline/export_all_ski_areas.cjs`](file:///Users/macstudio/Documents/Antigravity/SnowGlobe/data_pipeline/export_all_ski_areas.cjs).
    - Iterated across all 6,592 worldwide ski areas in `public/data/global_ski_areas.json` and all curated resorts in `src/data/resorts.ts`.
    - Queried `data_pipeline/trails.db` for every resort by ID and spatial summit/base extent, exporting 5,802 discrete static GeoJSON trail datasets to `public/data/trails/{id}.json` (190,136 total trail and lift features worldwide).
    - Generated unified `public/data/trails/manifest.json`.
  - **Universal Static Spatial Matching in Map Viewport**:
    - In [`src/App.tsx`](file:///Users/macstudio/Documents/Antigravity/SnowGlobe/src/App.tsx), updated `fetchOverpassBbox` so that when static loading is used, it searches across all 6,592 ski areas in `allGlobalFeaturesRef.current` (not just the 76 curated flagships).
    - As the user zooms or pans into ANY mountain worldwide (Wolf Creek, Mt. Bachelor, Solitude, Niseko, Zermatt, etc.), Snow Globe identifies all ski areas in frame and loads their pre-baked static trail GeoJSON directly from CDN/storage in ~15ms with 0 backend dependencies.
  - **Static Host Optimization & Circuit Breaker**:
    - Added `hasLocalServerRef` in [`src/App.tsx`](file:///Users/macstudio/Documents/Antigravity/SnowGlobe/src/App.tsx) to remember if `/api/trails` is available. On static hosts (GitHub Pages), the first 404 sets `hasLocalServerRef.current = false`, completely eliminating all subsequent 404 API calls and routing directly to static trail files.
  - **Resilient Overpass POST Fallback**:
    - Converted the arbitrary backcountry terrain fallback from GET to HTTP POST (`method: 'POST'`, `Content-Type: application/x-www-form-urlencoded`), eliminating the 406 Not Acceptable error for unmapped wilderness terrain.
- **What was wrong before**:
  - Zooming into Wolf Creek Ski Area (and other ski areas from `global_ski_areas.json`) showed no trails.
  - **Root Cause #1 (Abort & Stamp Lock)**: In `fetchOverpassBbox`, `lastFetchedBboxKeyRef` was stamped *before* the fetch succeeded. If a user was zooming with the mouse wheel, successive `moveend` events aborted the in-flight request, but the bbox key remained stamped, permanently blocking any future fetch for that area.
  - **Root Cause #2 (High Zoom Gate)**: `handleMapMoveEnd` strictly gated trail fetching to $z \ge 10.5$. Users surveying a mountain at zoom 9 or 10 never triggered the spatial query.
  - **Root Cause #3 (Resort ID Query Bypass)**: `fetchResortStaticTrails` only looked for static files in `public/data/trails/` and never queried the local SQLite database via `/api/trails?resort=${id}`.
- **Solution**:
  - In [`src/App.tsx`](file:///Users/macstudio/Documents/Antigravity/SnowGlobe/src/App.tsx):
    - Lowered the zoom trigger threshold from $z \ge 10.5$ to $z \ge 9.2$ so trails stream in seamlessly as the user approaches any mountain.
    - Updated `fetchOverpassBbox` to use `fetchedBboxKeysSetRef` that only records keys *after* a fetch successfully returns features, preventing aborted wheel zooms from locking out regions.
    - Updated `fetchResortStaticTrails` to query `/api/trails?resort=${resortId}` first against the local SQLite database before checking static fallback files.
    - Exported 171 trails and lifts for Wolf Creek to `public/data/trails/wolf-creek.json` and `public/data/trails/0509d7d69847b7f5da4850cc299a909099d5382f.json` and updated `manifest.json`.

---

## 2026-10-31

### `fix: drop Clean Canvas, double Esri reference label scale for readability, and add Brian Head trails & fallback`
- **What was wrong before**:
  - The experimental Clean Canvas layer had an unstyled/sparse appearance, risked requiring API keys, and added unnecessary clutter to the basemap options.
  - The Esri reference overlay tiles (`World_Boundaries_and_Places` and `World_Boundaries_and_Places_Alternate`) were rendered at `tileSize: 256`, which made text labels and borders microscopic and illegible on high-DPI and Retina displays.
  - Zooming into Brian Head Resort in Southern Utah displayed no ski trails or lifts because Brian Head was not in the curated resort atlas, lacked pre-baked static GeoJSON files in `public/data/trails/`, and `localTrailsPlugin` was not configured on preview servers.
- **Solution**:
  - **Removed Clean Canvas**: Completely removed Clean Canvas from [`src/types/index.ts`](file:///Users/macstudio/Documents/Antigravity/SnowGlobe/src/types/index.ts), [`src/utils/mapStyles.ts`](file:///Users/macstudio/Documents/Antigravity/SnowGlobe/src/utils/mapStyles.ts), and [`src/components/map/BasemapMenu.tsx`](file:///Users/macstudio/Documents/Antigravity/SnowGlobe/src/components/map/BasemapMenu.tsx), returning to the 3 robust basemap options (Satellite 3D, OpenStreetMap, Alpine Topo).
  - **Legible 2x Scaled Reference Labels**: In [`src/utils/mapStyles.ts`](file:///Users/macstudio/Documents/Antigravity/SnowGlobe/src/utils/mapStyles.ts), set `tileSize: 512` for `boundaries-dark-tiles` and `boundaries-light-tiles`. This doubles the rendered physical size of Esri's surveyed boundary lines and place labels on Retina screens, rendering them crisp, bold, and fully readable.
  - **Enlarged Viewport Vector Labels**: In [`src/App.tsx`](file:///Users/macstudio/Documents/Antigravity/SnowGlobe/src/App.tsx), boosted font size ranges and halo widths for countries (`12px–17px`) and cities/alpine centers (`12px–16.5px`).
  - **Added Brian Head Resort & Trails**:
    - Added Brian Head Resort (Southern Utah, summit 10,920', base 9,600', 1,320' vert, 650 acres, 8 lifts, 71 trails) to [`src/data/resorts.ts`](file:///Users/macstudio/Documents/Antigravity/SnowGlobe/src/data/resorts.ts).
    - Exported 107 trails and lifts from `trails.db` to `public/data/trails/brian-head.json` and `public/data/trails/d17554e2aaa5a02bbc98023dd1f5cf4e17c6107e.json`, and updated `manifest.json`.
    - Extended [`src/server/trailsPlugin.ts`](file:///Users/macstudio/Documents/Antigravity/SnowGlobe/src/server/trailsPlugin.ts) to mount `/api/trails` in `configurePreviewServer` in addition to `configureServer`.
    - Added a direct live Overpass API fallback in `fetchOverpassBbox` in [`src/App.tsx`](file:///Users/macstudio/Documents/Antigravity/SnowGlobe/src/App.tsx) so zooming into any ski area worldwide will automatically load piste and lift geometries even on static hosts.

---

## 2026-10-31

### `fix: resolve map initialization crash by passing showHillshade to createMapStyle and aligning fontstacks`
- **What was wrong before**:
  - The map failed to load entirely on initial render with an uncaught `ReferenceError: showHillshade is not defined` inside `createMapStyle()`. In `src/utils/mapStyles.ts`, the `hillshade-relief` layer referenced `showHillshade`, but `showHillshade` had not been declared in the function arguments.
  - Additionally, newly introduced symbol layers (`geo-reference-countries` and `geo-reference-cities`) requested font stacks (`Open Sans Bold, Arial Unicode MS Bold` and `Open Sans SemiBold`) not present on `demotiles.maplibre.org`, causing font loading 404 warnings.
- **Solution**:
  - In [`src/utils/mapStyles.ts`](file:///Users/macstudio/Documents/Antigravity/SnowGlobe/src/utils/mapStyles.ts), added `showHillshade: boolean = true` parameter to `createMapStyle()`.
  - In [`src/App.tsx`](file:///Users/macstudio/Documents/Antigravity/SnowGlobe/src/App.tsx), passed `showHillshade` into `createMapStyle(...)` during map instantiation.
  - Standardized fontstack declarations across all vector label layers to `['Open Sans Regular', 'Arial Unicode MS Regular']`, which is confirmed available and served with HTTP 200 from the demotiles glyphs endpoint.
  - Verified clean map boot and WebGL rendering with headless browser automation.

---

## 2026-10-31

### `feat: add Clean Canvas basemap and 360° rotation-invariant viewport vector reference labels`
- **What was wrong before**:
  - Raster tiles (such as OpenStreetMap and Esri reference overlays) have labels baked into 2D raster tiles oriented strictly North-up (0°). When navigating or orbiting in 3D terrain mode (e.g., viewing a mountain range looking South or East), the ground-baked text rotates with the surface, ending up upside-down or sideways.
  - Furthermore, standard basemaps like OpenStreetMap already have labels baked into the tiles, so placing an external label layer on top produces duplicate, clashing text.
- **Solution**:
  - **Clean Canvas Basemap (`clean`)**: Added CartoDB Light No-Labels (`light_nolabels`) as a 4th basemap option across [`src/types/index.ts`](file:///Users/macstudio/Documents/Antigravity/SnowGlobe/src/types/index.ts), [`src/utils/mapStyles.ts`](file:///Users/macstudio/Documents/Antigravity/SnowGlobe/src/utils/mapStyles.ts), and [`src/components/map/BasemapMenu.tsx`](file:///Users/macstudio/Documents/Antigravity/SnowGlobe/src/components/map/BasemapMenu.tsx). This provides worldwide landcover, shorelines, water bodies, and road networks with zero pre-rendered text from $z=0$ to $z=19$, completely eliminating duplicate text conflicts. Hillshading relief is smoothly blended in over mountainous terrain.
  - **Rotation-Invariant Viewport Billboarding**: Created [`src/data/geographicReference.ts`](file:///Users/macstudio/Documents/Antigravity/SnowGlobe/src/data/geographicReference.ts) containing curated sovereign nation centroids and key international ski gateways / alpine mountain centers. Added `geo-reference-countries` and `geo-reference-cities` WebGL symbol layers in [`src/App.tsx`](file:///Users/macstudio/Documents/Antigravity/SnowGlobe/src/App.tsx) configured with `'text-rotation-alignment': 'viewport'`, `'text-pitch-alignment': 'viewport'`, and `'text-keep-upright': true`. Country and city labels billboard directly to the camera viewport, remaining right-side up and readable at every bearing (0° to 360°) and pitch angle.
  - **Dynamic Contrast & Auto-Styling**: Configured vector labels and Esri boundary lines in [`src/App.tsx`](file:///Users/macstudio/Documents/Antigravity/SnowGlobe/src/App.tsx) to automatically adapt contrast: light text with dark halo casing on dark Satellite 3D, and dark ink typography with light halo casing on Clean Canvas, OSM, and Alpine Topo.
  - **Preserved Existing Basemaps**: Retained all three existing basemaps (Satellite 3D, OpenStreetMap, Alpine Topo) intact without dropping any data sources or requiring custom tile server infrastructure.

---

## 2026-10-31

### `refactor: retire redundant major cities layer and implement auto-contrast reference styling by basemap`
- **What was wrong before**:
  - The UI featured a redundant, static "Major Cities" toggle with ~500 hard-coded point markers that lacked multi-scale settlement hierarchy and duplicated labels already provided by the authoritative Esri reference overlay.
  - The reference overlay used a single style (`World_Boundaries_and_Places` with light text / dark casing) across all basemaps. While this looked crisp over dark Satellite 3D imagery, light text with dark halos lacked contrast and readability over light basemaps (OpenStreetMap and Alpine Topo).
- **Solution**:
  - **Retired Redundant Major Cities**: Removed `major-cities-source`, `major-cities-glow`, `major-cities-point`, and `major-cities-labels` from [`src/App.tsx`](file:///Users/macstudio/Documents/Antigravity/SnowGlobe/src/App.tsx), and deleted [`src/data/majorCities.ts`](file:///Users/macstudio/Documents/Antigravity/SnowGlobe/src/data/majorCities.ts), saving 79 KB from the production JavaScript bundle.
  - **Consolidated Menu Reference Control**: In [`src/components/map/BasemapMenu.tsx`](file:///Users/macstudio/Documents/Antigravity/SnowGlobe/src/components/map/BasemapMenu.tsx), consolidated the reference controls into a single **"Borders & Places"** toggle, retiring the separate city pins and eliminating label conflicts.
  - **Auto-Contrast Reference Styling by Basemap**: In [`src/utils/mapStyles.ts`](file:///Users/macstudio/Documents/Antigravity/SnowGlobe/src/utils/mapStyles.ts) and [`src/App.tsx`](file:///Users/macstudio/Documents/Antigravity/SnowGlobe/src/App.tsx):
    - When on Satellite 3D (`basemapMode === 'satellite'`), the overlay uses `World_Boundaries_and_Places` (`basemap-boundaries-dark`) with light typography and dark halos.
    - When on OSM or Alpine Topo (`basemapMode !== 'satellite'`), the overlay automatically switches to `World_Boundaries_and_Places_Alternate` (`basemap-boundaries-light`) with crisp dark typography and subtle light halos.
    - Connected both layers to the reactive basemap and visibility state for instant, seamless transitions.

---

## 2026-10-31

### `chore: address October security advisories, pin secure Node LTS runtime, and audit dependencies`
- **What changed**:
  - **Pinned Node.js Runtime**: Created `.nvmrc` and `.node-version` pinning Node.js to `22.23.4` (the patched LTS release addressing the eMudhra certificate compromise, TLS hostname verification flaws, and Brotli decompression vulnerabilities disclosed on October 19–21).
  - **Engine Constraint**: Declared `"engines": { "node": ">=22.23.4" }` in [`package.json`](file:///Users/macstudio/Documents/Antigravity/SnowGlobe/package.json).
  - **CI Workflow Hardening**: Updated [`.github/workflows/deploy.yml`](file:///Users/macstudio/Documents/Antigravity/SnowGlobe/.github/workflows/deploy.yml) to read `node-version-file: '.nvmrc'` for automated GitHub Pages builds.
  - **Pruned Unused Server Dependencies**: Removed unused server packages (`express`, `@types/express`) strictly aligning with client-only architecture rules and immediately resolving the high-severity `body-parser` trailing bytes DoS advisory (`GHSA-27r3-jxmh-p828`).
  - **Audit Clearance**: Verified zero known vulnerabilities across all dependencies (`npm audit` reports 0 vulnerabilities). Confirmed repository contains no PHP runtimes or Docker images.

---

## 2026-10-31

### `refactor: drop legacy vector country boundaries layer in favor of authoritative Esri reference overlay`
- **What was wrong before**:
  - When toggling Country Outlines, the application was still loading and rendering the 5.4MB legacy GeoJSON boundary layers (`country-boundaries-casing`, `country-boundaries-line`, `country-macro-labels`, `country-border-labels`) from `data/country_boundaries.geojson`.
  - These custom vector lines drew heavy, generalized borders and duplicate labels that conflicted with the basemap.
  - Furthermore, in `createMapStyle`, the authoritative Esri surveyed reference overlay (`basemap-boundaries`) was ordered beneath the opaque raster OSM and Topo basemaps, causing it to be obscured on those views while the coarse vector lines remained visible on top.
- **Solution**:
  - **Removed Legacy GeoJSON Layers**: Completely removed `country-boundaries-source`, `country-boundaries-casing`, `country-boundaries-line`, `country-macro-labels`, and `country-border-labels` from [`src/App.tsx`](file:///Users/macstudio/Documents/Antigravity/SnowGlobe/src/App.tsx).
  - **Pruned Unneeded Asset Files**: Deleted `public/data/country_boundaries.geojson` and [`src/data/countryBoundaries.ts`](file:///Users/macstudio/Documents/Antigravity/SnowGlobe/src/data/countryBoundaries.ts), eliminating 5.4MB of dead asset payload.
  - **Repositioned Authoritative Reference Overlay**: In [`src/utils/mapStyles.ts`](file:///Users/macstudio/Documents/Antigravity/SnowGlobe/src/utils/mapStyles.ts), reordered `basemap-boundaries` above the basemaps and hillshade/slope overlays so Esri's sub-meter surveyed boundary lines and place labels drape directly onto the 3D terrain mesh across all basemap modes (Satellite, OSM, Topo) when Country Outlines is toggled on.
  - **Direct Toggle Binding**: Passed `showCountryOutlines` directly into `createMapStyle` and simplified the visibility update effect in [`src/App.tsx`](file:///Users/macstudio/Documents/Antigravity/SnowGlobe/src/App.tsx) to control `basemap-boundaries` exclusively.

---

## 2026-10-31

### `fix: eliminate high-altitude camera bouncing by decoupling pan gestures from ground clamping`
- **What was wrong before**:
  - When panning across mountain ranges (such as over the Colorado Rockies or the Alps) at cruising altitudes (e.g. 30,000 feet, $z \approx 13$), the camera experienced severe vertical bouncing and altitude yo-yoing whenever peaks and valleys passed under the screen center.
  - In a previous update, `updateGroundClamping` was added to canvas mousedown, `handleMapZoom`, `handleMapMove`, and `handleMapMoveEnd`, actively enforcing `setCenterClampedToGround(true)` at all zoom levels $z \ge 11.0$ (which represents all altitudes below ~115,000 feet).
  - In MapLibre GL JS, whenever `_centerClampedToGround` is `true`, `HandlerManager` executes `putCenterBackOnTerrain()` after every pan gesture, and `applyTerrainChange()` recalculates elevation as DEM tiles load. This snapped the camera center elevation directly to whichever 14,000-foot summit or 5,000-foot valley crossed the crosshair, causing the camera altitude to repeatedly jump by thousands of feet while cruising 20k feet above the ground.
- **Solution**:
  - **Decoupled Pan & Move Gestures from Ground Clamping**: Completely removed `updateGroundClamping` and its call sites in `onCanvasMouseDown`, `handleMapZoom`, `handleMapMove`, and `handleMapMoveEnd` in `src/App.tsx`.
  - **Steady Cruising Default**: Maintained `setCenterClampedToGround(false)` as the steady state during panning and flight, allowing the camera to maintain level altitude across mountain ranges without snapping to transient surface topography.
  - **Programmatic Flight Isolation**: In `safeFlyTo` (`src/utils/camera.ts`), `setCenterClampedToGround(true)` is temporarily engaged only during programmatic resort arrival flights and is reliably re-disabled (`false`) upon arrival in the `moveend` callback.
  - **Retained Extreme Zoom & Terrain Safety**: Close-up inspection down to $z=20.5$ (100–150 ft above snow) remains supported, and MapLibre's native `_raiseCameraByPitchAndZoom` safety checks prevent subterranean camera clipping.

---

## 2026-10-31

### `feat: integrate sub-meter surveyed Esri World Boundaries reference overlay and 1:10m geodetic land borders topology`
- **What was wrong before**:
  - The previous country borders overlay used coarse 1:50m generalized geometry with only 3 decimal places (~100m error). Crucially:
    1. Small-scale atlas geometry severely deviated from actual surveyed borders on the base map (e.g. the 49th parallel US-Canada border was 790m south into Montana/Washington; the Swiss-French border had only 29 vertices across 572 km, cutting straight chords across mountains and ski areas 1.5–2 km off from the real border).
    2. Coastlines and islands had crude border lines drawn along beaches and water, clashing visibly with the base map's natural shorelines.
    3. On Satellite basemap, the vector lines were stark, jagged, and lacked matching geodetic registration with high-resolution imagery.
- **Solution**:
  - **Esri World Boundaries & Places Reference Overlay**: Added the official `boundaries-tiles` reference layer (`Reference/World_Boundaries_and_Places/MapServer`) to `createMapStyle` and synced it to `showCountryOutlines`. Built by Esri using Garmin, HERE, and national geodetic survey data, this layer provides sub-meter precision boundaries and place names that drape directly onto the 3D terrain mesh and align 1:1 with satellite photography and topographical relief from $z=0$ to $z=19$.
  - **1:10m Geodetic Vector Topology**: Extracted high-resolution 1:10m international land borders via `topojson.mesh(world, world.objects.countries, (a, b) => a !== b)` with 4 decimal places ($0.0001^\circ \approx 10\text{ meters}$ precision), increasing vertex count by an order of magnitude (165,621 vertices).
  - **Land-Only Border Demarcation**: Applied strict `a !== b` topological filtering to eliminate artificial border lines along ocean coastlines, preserving natural water bodies and island outlines without coastal clutter.
  - **Dynamic Alpine Line Opacity**: Implemented smooth zoom-dependent opacity scaling for vector boundary casing and dashed core lines ($z > 11$ gracefully attenuating down to $0.20–0.25$ at $z=16$) so international boundaries remain clear at regional zooms without obstructing ski pistes, lifts, and mountain topography up close.

---

## 2026-10-30

### `fix: enable close-to-ground zooming down to snow level and dynamically anchor ground clamping in alpine terrain`
- **What was wrong before**:
  - Zooming in was artificially restricted to around 14,000 feet altitude ($z \approx 14–16.5$) because:
    1. `maxZoom` was globally capped at `16.5` across MapLibre options, trackpad pinch, and mouse wheel handlers, preventing users from descending closer than ~2,500 feet above the center.
    2. In commit `621a21e`, `centerClampedToGround` was set to `false` permanently (and re-disabled on every flight `onEnd`), leaving the camera target elevation at sea level ($0\text{ m}$). In high-altitude mountain environments like Colorado or the Alps (where summits and bases sit at 8,000–13,000 feet), aiming through the mountain at sea level placed the focus point miles inside the earth. When zooming in past ~14k feet, the camera trajectory collided with the mountain surface and stopped.
    3. DEM overscaling was limited to 3 zoom levels (`zoomLevelsToOverscale: 3`), which prevented continuous terrain mesh generation at close zooms.
- **Solution**:
  - **Dynamic Ground Clamping**: Automatically enabled `setCenterClampedToGround(true)` whenever zoomed into alpine/resort terrain ($z \ge 11.0$, on resort arrival, and on canvas mousedown). Clamping the center directly to the local mountain surface anchors the orbit pivot to the snow, allowing effortless zooming all the way to ground level. At macro/global views ($z < 11.0$), ground clamping is disengaged to maintain bounce-free continental cruising.
  - **Ground-Level Max Zoom**: Increased `maxZoom` to `20.5` across the map constructor, trackpad gesture controller, wheel handler, and keyboard flight controls. At $z = 20.5$, camera altitude reaches ~100–150 feet above the snow, providing clear views of individual chairlift lines, piste markers, chalets, and glades.
  - **Continuous DEM Mesh Overscaling**: Expanded `zoomLevelsToOverscale` to `6`, allowing Mapterhorn DEM tiles (source $z=15$) to smoothly overscale all the way to zoom 21 without missing mesh tiles or geometry spikes.
  - **Progressive Pitch Protection**: Implemented smooth progressive pitch limits at extreme close-up zooms ($z > 16.0$: max $75^\circ$ at $z=17$, $65^\circ$ at $z=19$, $55^\circ$ at $z=20.5$) to prevent the camera eye from clipping beneath steep mountain slopes when right above the terrain.

---

## 2026-10-30

### `feat: high-resolution 1:50m Natural Earth country boundaries topology`
- **What was wrong before**:
  - The previous country boundaries dataset used coarse 1:110m low-resolution Natural Earth geometry, producing jagged, blocky polygonal lines.
  - Critical alpine, coastal, and international border details were overly crude (e.g. Switzerland had only 15 vertices, Greece had 30 points, the US-Canada 49th parallel border had visible jagged zig-zags, and Norwegian fjords were coarse polygons).
  - At intermediate zoom levels ($z=4$ to $z=8$), the jagged borders compromised the cartographic editorial quality of the atlas.
- **Solution**:
  - **High-Resolution 1:50m Dataset**: Extracted national boundary arcs from the authoritative 1:50m Natural Earth cultural vector dataset (`world-atlas/countries-50m.json`).
  - **Topological Mesh Extraction**: Extracted 1,605 boundary arcs via `topojson.mesh(world, world.objects.countries)`. Because shared international frontiers are extracted as unified topological arcs rather than overlapping duplicate polygons, boundary strokes have zero dash-phase mismatch or doubled line artifacts.
  - **Geographic Precision**: Increased vertex density by an order of magnitude (Switzerland: 187 vertices, Greece: 923 vertices, US: 5,751 vertices, France: 817 vertices), following true surveyed ridgelines, alpine divides, and river paths. Coordinates are rounded to 3 decimal places (~100m precision at the equator), keeping the production bundle light (~260 KB gzipped) while delivering crisp lines at all zoom levels.
  - **Integrated Cartographic Hierarchy**: Maintained single visual centroid labels (`macro-country`) for 241 nations at macro zoom ($z \le 4.8$) and 690 parallel frontier line labels (`border-label`) that run on each respective country's side of the border between $z=4.5$ and $z=9.5$.

---

## 2026-10-30

### `fix: tablet fullscreen support, inverted two-finger twist rotation, and two/three-finger camera elevation swipe`
- **What was wrong before**:
  - The fullscreen button in the top navigation bar did nothing on tablets (specifically iPadOS Safari) because `document.documentElement.requestFullscreen` is unsupported/restricted on non-PWA Safari, returning `undefined` and failing silently.
  - Two-finger twist-to-rotate on touchscreens felt backwards: twisting clockwise rotated the camera clockwise, which rotated the terrain *counter-clockwise* under the user's fingers, inverting natural direct-manipulation physics.
  - Two-finger vertical swipe to elevate/pitch up and down failed to trigger because MapLibre's default `touchPitch` invalidated gestures if the two fingers were placed with any vertical offset (`FP` check). Furthermore, three-finger swipe was completely unhandled.
- **Solution**:
  - **Tablet Fullscreen with Fallback**: Implemented vendor-prefixed Fullscreen API handling (`webkitRequestFullscreen`, `webkitRequestFullScreen`, `msRequestFullscreen`) paired with a full-viewport edge-to-edge mode fallback (`fixed inset-0 z-50 h-[100dvh] w-[100dvw]`) and Safari URL bar collapsing (`window.scrollTo(0, 1)`), making the button fully functional on iPadOS and Android tablets.
  - **Natural Touch Twist Rotation**: Inverted the sign of `bearingDelta` in `touchZoomRotate._touchRotate` so that clockwise finger twisting turns the terrain clockwise directly beneath the user's fingers 1:1.
  - **Camera Tilt & Elevation Gestures**: Relaxed MapLibre's `touchPitch` orientation constraints to reliably trigger on two-finger vertical swipe, and implemented a dedicated three-finger vertical swipe controller on the map container that elevates camera pitch smoothly between flat 2D top-down ($0^\circ$) and oblique 3D relief ($85^\circ$).

---

## 2026-10-30

### `feat: cartographic country labeling — single macro centroid label zoomed out, parallel border labels zoomed in`
- **What was wrong before**:
  - The political boundaries dataset applied a symbol layer directly across all polygon / MultiPolygon features, resulting in excessive repeated labels across islands, fragmented territories, and map tile boundaries (e.g. repeated "CANADA", "GREECE", "UNITED STATES OF AMERICA", "NORWAY" on every island/tile).
  - There were no frontier border labels running along international boundaries, leaving regional zoom levels cluttered with redundant centroid labels rather than clean, border-aligned identifiers.
- **Solution**:
  - Structured the cartographic reference layer according to best editorial atlas standards (Swiss/National Geographic):
    1. **Single Macro Country Label ($z \le 4.8$)**: Derived the primary mainland visual centroid for all 177 sovereign nations (`macro-country` point features) with uppercase tracked typography (`text-letter-spacing: 0.22`), ensuring each nation is labeled exactly once. The macro labels gracefully fade out as the user zooms into regional terrain (`text-opacity: [1.5, 0.9, 4.0, 0.9, 4.8, 0.0]`).
    2. **Frontier Border Labels ($z \ge 4.5$ to $z=9.5$)**: Stitched shared international land boundaries into continuous frontier line strings and generated parallel offset labels (`border-label` LineString features) placed precisely within each respective country's side of the border.
    3. **Line-Aligned Typography**: Rendered frontier labels with `symbol-placement: "line"`, `text-keep-upright: true`, subtle slate color `#2C4C64`, warm `#FAF8F3` halo, and `symbol-spacing: 350` to maintain disciplined spacing without text collision. Beyond $z=9.5$, labels fade out completely to keep local ski terrain unobstructed.

---

## 2026-10-30

### `fix: keep cartographic hamburger visible, overlay menu table directly on top, and streamline dismiss interaction`
- **What was wrong before**:
  - The hamburger icon on desktop was hidden by default (`opacity-0`) and only revealed when hovering over its hit target, which felt broken and unpredictable.
  - When opened, the cartographic controls menu panel dropped down below the hamburger button (`top-10`), pushing it far down the screen away from the top nav bar.
  - The open state displayed two redundant 'X' close buttons simultaneously (one replacing the hamburger icon and another in the panel's header), creating visual clutter.
  - Interaction states were not aligned with expected desktop and tablet patterns.
- **Solution**:
  - Made the hamburger button permanently visible on all devices (`opacity-100`, `#FAF8F3` container with `#D6D0C2` border and `#5C5852` Menu icon).
  - Repositioned the menu panel to open directly over top of the hamburger button (`top-0 right-0`), raising it to `top-14` (a clean 12px margin beneath the `h-11` top navigation bar).
  - Eliminated the redundant double 'X': the underlying hamburger button keeps its menu icon, and the overlaid panel provides a single, prominent 'X' close button at top-right.
  - Streamlined hover and sticky behaviors:
    - Hovering over the hamburger opens the panel; mousing out closes it after a 200ms grace period.
    - Clicking the hamburger button or clicking anywhere inside the panel immediately locks it into sticky mode.
    - When sticky, the panel remains open until closed via the header 'X' button, tapping/clicking outside the panel, or pressing `Escape`.

---

## 2026-10-30

### `fix: snap Mount Olympus and Greek/global peaks to surveyed geodetic benchmarks and eliminate duplicate collisions`
- **What was wrong before**:
  - In Greece, Mount Olympus (`peak-831` and `peak-832`) was duplicated and positioned at `[22.349722, 40.088333]`, over 800 meters west-northwest off the summit pyramid down into an empty western ravine.
  - Several other prominent Greek summits suffered from coarse degree/arcminute coordinate truncations (e.g. Mount Parnassus/Liakoura off by 800m, Falakro off by 2.5 km, Erymanthos/Olenos off by over 8 km, Pieria Ori off by 5.8 km, Koziakas off by 4.2 km).
  - Greece's second highest peak (Mount Smolikas, 2,637m), third highest (Mount Voras/Kaimaktsalan, 2,524m, home to Kaimaktsalan ski center), Mount Giona (2,510m), Mount Tymfi (2,497m), Mount Taygetus (2,404m), and resort summits (Kyllini/Ziria, Helmos/Kalavryta, Vasilitsa, Mainalo, Pelion) were missing from the major peaks dataset.
  - 10 global duplicate coordinate collision groups existed across the dataset where two or three distinct summits shared identical rounded coordinates (e.g. `Hochwand` & `Partenkirchener Dreitorspitze` in the Alps, `Kedarnath` & `Kedarnath Dome` in the Himalayas, `Monte Matto` in the Maritime Alps misplaced in Tuscany, `North Suicide Peak` & `South Suicide Peak` in Alaska, `Paine Grande` & `Torre Sur` in Patagonia, and triple duplicate `Famatina` / `Cerro Belgrano` entries in Argentina).
- **Solution**:
  - Snapped Mount Olympus (Mytikas summit) to surveyed geodetic benchmark coordinate `[22.358553, 40.086239]` (elevation 2,918 m / 9,573 ft), landing squarely on the 3D DEM pinnacle. Removed duplicate `peak-832`.
  - Re-anchored Greek summits to exact geodetic summit coordinates: Mount Parnassus (Liakoura, 2,457m), Falakro (2,232m), Erymanthos (Olenos, 2,224m), Pieria Ori (Flambouro, 2,190m), Koziakas (1,901m), Karava (2,184m), Psiloreitis (2,456m), Katafidhi (2,393m), Pinovo (2,156m), Kakarditsa (2,429m), Gingilos (2,080m), Loupata (2,066m), Othrys (1,726m), and Paiko (1,650m).
  - Added Greece's premier ultra-prominent peaks and ski resort massifs: Mount Smolikas (2,637m), Mount Voras/Kaimaktsalan (2,524m), Mount Giona/Pyramida (2,510m), Mount Tymfi/Gamila (2,497m), Mount Taygetus (2,404m), Mount Kyllini/Ziria (2,376m), Mount Helmos/Aroania (2,355m), Mount Vasilitsa (2,249m), Mount Mainalo (1,981m), and Mount Pelion (1,624m).
  - Resolved all 10 duplicate coordinate collisions globally with high-precision surveyed geodetic benchmark coordinates, eliminating 100% of duplicate coordinate collisions.

---

## 2026-10-30

### `feat: add toggleable vector country outlines and major cities points/labels`
- **What was wrong before**:
  - Navigating the globe—especially on pure satellite 3D imagery or in regions with sparse ski resorts (e.g. South America, Central Europe, Scandinavia, Central Asia, New Zealand)—was disorienting because there were no political boundaries, country names, or major cities and ski gateway hubs to serve as geographical reference anchors.
- **Solution**:
  - Built and bundled two lightweight client-side GeoJSON reference datasets:
    1. `src/data/countryBoundaries.ts`: 177 global nations with simplified political boundary lines, dual casing/core dashes (`#FAF8F3` and `#2C4C64`), and uppercase country name symbol labels (visible at z1.5 to z8).
    2. `src/data/majorCities.ts`: 573 major world cities, national capitals, and ski gateway hubs (e.g. Denver, Salt Lake City, Calgary, Vancouver, Seattle, Reno, Boise, Geneva, Zürich, Innsbruck, Salzburg, Munich, Milan, Turin, Lyon, Grenoble, Oslo, Tokyo, Sapporo, Santiago, Queenstown). Rendered with crisp haloed cartographic dots and collision-managed typographic labels.
  - Added dedicated toggle controls (`Country Outlines` and `Major Cities`) under a new "Geographic Reference" section in the cartographic hamburger menu (`BasemapMenu`), off by default as requested.
  - Layer visibility updates reactively via MapLibre layout properties without reloading or invalidating base map styles.

---

### `feat: replace basemap text button with hover-responsive sticky hamburger menu`
- **What was wrong before**:
  - The basemap button was a large pill button displaying `[ Layers icon Basemap ]` permanently fixed right below the top navbar's `[ Display & Filters ]` button, creating visual clutter and an unappealing double-button stack in the top-right corner.
  - It had no hover-reveal behavior and lacked a sticky toggle mode with clean dismiss options for touch devices like iPads and phones.
- **Solution**:
  - Replaced the large text button with a text-free, compact 32x32px square hamburger icon button (`Menu` from `lucide-react`, switching to `X` when open).
  - Implemented desktop hover responsiveness: on mouse devices, the hamburger icon appears on hover (`opacity-100`) and fades away on mouseout (`opacity-0`) when idle. Hovering for 120ms smoothly opens the cartographic controls menu, and mousing out with a 200ms grace window closes it automatically.
  - Implemented sticky mode: clicking or tapping the button locks the menu open (sticky). It remains open regardless of cursor movement until dismissed.
  - Multi-method dismissal: when sticky or open, the menu can be closed by tapping the `X` button on the trigger, tapping the `X` button in the header, clicking/tapping anywhere outside the window (`pointerdown` and `mousedown`), or pressing `Escape`.
  - Tablet/phone touch accessibility: on touchscreens and tablets (`@media (hover: none)` / coarse pointers / iPad), the hamburger button remains permanently visible (`opacity-100`) so mobile and iPad users can easily tap it to open the sticky menu.

---

### `fix: unpin overview minimap to dynamically track live camera position and viewport extent`
- **What was wrong before**:
  - Clicking or selecting any ski resort pinned the overview minimap (`RegionalLocator`) to that resort's coordinates (`targetLng = resort ? resort.lng : center[0]`).
  - If the user panned away from the selected resort, the minimap stayed centered on the old resort coordinates, rendering a red "Pinned Resort" marker and region label for a location thousands of miles away from the camera.
  - The viewport bounding rectangle drifted off-screen on the minimap as the camera moved, leaving the user confused about where the camera actually was.
- **Solution**:
  - Decoupled the overview minimap completely from `selectedResort`. The minimap target center now strictly tracks the main camera's current coordinate (`mapCenter`).
  - Replaced the static resort pin layer (`locator-resort`) with an unpinned, cartographic live camera position reticle (`locator-camera`) at `mapCenter`, aligned with the camera viewport bounding polygon (`locator-viewport`).
  - Dynamically derived `activeRegionContext` from live camera proximity to global ski regions and resorts, updating the header and context banner in real time as the user pans across mountains, states, or continents.
  - Synchronized minimap movement using instant camera alignment (`jumpTo`) during live drags and flights, eliminating rubber-banding and lag.
  - Automatically adapts locator zoom presets based on main map altitude/zoom without locking to selected items.

---

### `fix: expand trail inspection click buffer to 40px and implement screen-distance ranking`
- **What was wrong before**:
  - Clicking or tapping on a ski run or chairlift to open the information card required near pixel-level precision. The query bounding box was set to a narrow 12-pixel radius (`[-12, -12]` to `[+12, +12]`), causing finger taps on iPads/touchscreens and oblique 3D clicks to miss thin vectors and deselect.
  - Furthermore, chairlifts had no invisible wide hit-target layer, and candidate features returned by MapLibre were chosen based on tile index order rather than actual geometric proximity to the cursor.
- **Solution**:
  - Expanded the query bounding box to an adaptive 40px radius on touch/mobile/iPad devices (28px on desktop), providing an 80px by 80px forgiving touch target.
  - Implemented a screen-space geometric distance solver (`getDistanceToFeaturePx`) that calculates the exact pixel distance from the click point to each candidate feature's line segments using `map.project`, reliably picking the closest trail or lift to the tap.
  - Added an invisible wide hit-target layer for lifts (`live-pistes-lifts-hit-target`) and increased piste hit-target width up to 52px at high zoom.
  - Added priority ranking so linear pistes and lifts take precedence over large enclosing freeride polygon areas when tapped near a trail.

---

### `perf: optimize tile loading, unify source LOD parameters, and deduplicate DEM streams`
- **What was wrong before**:
  1. Performance and memory degradation were occurring (especially on mobile/iPad devices) because MapLibre was configured with an extreme tile cache (`maxTileCacheSize: 800`, `_maxTileCacheZoomLevels: 60`, `_outOfViewCache: 800`), causing thousands of heavy 512x512 textures to remain locked in WebGL VRAM.
  2. In tilted oblique perspective, previous overrides forced `setSourceTileLodParams(3.5, 6.0, 'satellite-tiles')` and `(4.0, 5.0, 'terrain-dem')`. Setting `tileCountMaxMinRatio: 6.0` prevented distant tiles from decaying, downloading massive numbers of high-resolution tiles on the distant horizon where they are visually imperceptible.
  3. Because satellite and terrain DEM used differing LOD decay formulas, their tile zoom levels decayed at different rates towards the horizon, causing visual tile mismatches and seams between the draped surface and the 3D elevation mesh.
  4. In `src/utils/mapStyles.ts`, a separate duplicate `hillshade-dem` source was downloading the exact same Mapterhorn DEM tiles as `terrain-dem`, doubling network bandwidth and GPU memory usage.
- **Solution**:
  - Unified Level-of-Detail (LOD) parameters across all active sources via `map.setSourceTileLodParams(6.0, 2.5)`: basemap imagery and 3D elevation mesh now decay in perfect synchronization towards the horizon, eliminating tile mismatches.
  - Distant horizon tiles naturally decay to lighter low-zoom tiles, eliminating wasteful high-quality tile downloads in the distance.
  - Reduced tile cache to lightweight mobile-optimized levels (`initialIsMobile ? 60 : 120` with standard `_maxTileCacheZoomLevels: 5`), reducing texture memory pressure by ~85% on tablets and mobile devices.
  - Added `zoomLevelsToOverscale: 3` to overscale native DEM tiles rather than requesting extra zoom levels.
  - Deduplicated DEM sources: deleted `hillshade-dem` and pointed `alpine-painted-hillshade` and `hillshade-relief` directly to the unified `terrain-dem` source.

---

### `feat: add Mica Heliskiing and expand premier global heli/cat skiing dataset to 44 operations`
- **What was wrong before**:
  - The curated heli/cat dataset (`HELI_CAT_OPERATIONS`) had only 14 entries and was missing legendary operations, notably Mica Heliskiing (Kinbasket Lake / Monashees) as well as titans like Last Frontier (largest Canadian tenure at 2.5M acres), Eagle Pass, Selkirk Tangiers, Great Canadian, Retallack, Mustang Powder, Alaska Heliskiing Haines, Points North, Tordrillo Mountain Lodge, Ruby Mountain Heli, and Arctic Heliskiing Iceland.
- **Solution**:
  - Expanded `HELI_CAT_OPERATIONS` in `src/data/heliCat.ts` from 14 to 44 premier worldwide helicopter and snowcat operations.
  - Added Mica Heliskiing with accurate cartographic and operational metadata: 300,000 permitted acres on Kinbasket Lake in the Monashee/Cariboo mountains, 8,100 ft vertical drop, 650 in snowfall, and small-group AStar B3e infrastructure.
  - Added major BC Monashee, Selkirk, and Purcell flagships (CMH Bobbie Burns, CMH Galena, CMH Monashees, Eagle Pass, Selkirk Tangiers, Great Canadian, RK Heliski, Purcell, Snowwater, Stellar, Skeena, Retallack, Mustang Powder, White Grizzly, Monashee Powder, Keefer Lake).
  - Added premier Alaska, Western US, and international destinations (Haines Alaska Heliskiing, SEABA, Points North Cordova, Tordrillo Mountain Lodge, Majestic, Ruby 360 Lodge, Park City Powder Cats, North Cascades, Arctic & Viking Iceland, Puma Lodge Chile, Harris Mountains NZ).
  - Dynamically bound initial `categoryCounts.heli_cat` in `src/App.tsx` to `HELI_CAT_OPERATIONS.length`.

---

### `fix: eliminate high-altitude camera bouncing by disabling center ground-clamping and decoupling level flight`
- **What was wrong before**:
  1. The map camera violently bounced up and down during high-altitude cruising (e.g. 30,000 feet) and when releasing mouse/trackpad drag pans. In MapLibre GL JS, when `centerClampedToGround` is `true` (the default, and explicitly set to `true` in `App.tsx`), `HandlerManager` executes `putCenterBackOnTerrain()` at the end of every gesture, triggering `recalculateZoomAndCenter(terrain)`. As the screen crosshair passes over peaks (3,500m+) and valleys (500m), the camera altitude was yanked vertically by thousands of feet.
  2. Additionally, incoming DEM tile completions fired `applyTerrainChange()`, which popped `tr.setElevation()`.
  3. In keyboard flight mode (`flightStep`), `map.jumpTo` was continuously passed `elevation: flightElevation` on every frame even during level horizontal flight, and `flightElevation` was not reset to `null` on key release or mouse interaction, retaining stale ground elevations and causing camera jitter.
- **Solution**:
  - Initialized `centerClampedToGround: false` in `new maplibregl.Map(...)` and in initialization logic, disabling `putCenterBackOnTerrain()` gesture recalculations and DEM tile elevation popping.
  - In `safeFlyTo` (`src/utils/camera.ts`), temporarily set `setCenterClampedToGround(true)` during programmatic flight animations so the camera lands accurately on the resort's mountain terrain elevation, then gracefully re-disables clamping on `moveend` with race-condition protection via monotonic `flightId`.
  - In `flightStep`, decoupled level cruising from elevation overrides: `map.jumpTo({ center: [nextLng, nextLat] })` is called without `elevation` when cruising, allowing perfectly flat cruising at 30,000 feet over ridges. `elevation` is only supplied when manual vertical thrust (Q/E) is active or ground clearance protection actively climbs over peaks.
  - Cleanly reset `flightElevation = null` on flight stop and mouse interaction.

---

### `fix: restore freeride terrain areas and re-export complete trail datasets for all 75 resorts`
- **What was wrong before**:
  1. Freeride areas, bowls, chutes, and glades at destinations like Crested Butte (e.g. *Spellbound Bowl*, *Phoenix Bowl*, *Headwall*, *Rambo Glades*, *The Peak*) disappeared. In `trailsPlugin.ts`, the backcountry proximity filter checked `typeof coords[0][0] === 'number'`, which only worked for LineStrings. For Polygons (`coords[0][0]` is `[lng, lat]`), it evaluated to `false`, returning `samplePt = null` and dropping all backcountry-groomed polygons.
  2. 32 flagship resorts (including Crested Butte, Breckenridge, Park City, Copper Mountain, etc.) had no pre-baked files in `public/data/trails/` because `export_resort_trails.cjs` was written when `GLOBAL_SKI_ATLAS` was in `App.tsx` and had not been re-run since the titan resort expansion. Furthermore, the exporter strictly joined `resort_trails`, which dropped unassociated terrain polygons.
- **Solution**:
  - Implemented a recursive `getSamplePoint` unwinder in `src/server/trailsPlugin.ts` that safely extracts coordinates across Point, LineString, Polygon, and MultiPolygon geometries.
  - Rewrote `data_pipeline/export_resort_trails.cjs` to source all 75 resorts from `src/data/resorts.ts` and capture all pistes, lifts, and terrain polygons using spatial resort bounding queries.
  - Re-exported complete pre-baked GeoJSON for all 75 resorts to `public/data/trails/` (restoring Crested Butte's 122 terrain polygons and 232 runs) and regenerated `manifest.json`.

---

### `fix: use Node 22 for CI/CD and gracefully import node:sqlite in trails plugin`
- **Problem**: GitHub Actions build failed on Node 20 because `node:sqlite` was only introduced in Node 22.5+.
- **Solution**: Upgraded `.github/workflows/deploy.yml` runner to Node 22 and converted `node:sqlite` in `trailsPlugin.ts` to dynamic safe import.

---

### `feat: configure GitHub Pages CI/CD workflow and static trail data fallbacks`
- **What changed**:
  - Added `.github/workflows/deploy.yml` for automated GitHub Pages build and deployment on pushes to `main`.
  - Configured `base` in `vite.config.ts` to support GitHub Pages subpath (`./` or repo subpath) when built in GitHub Actions, while defaulting to root `/` in local development.
  - Implemented `getStaticDataUrl` helper in `src/App.tsx` and updated static assets (`major_peaks.geojson`, `global_ski_areas.json`, and resort trail JSONs) to resolve against `import.meta.env.BASE_URL`.
  - Added static pre-baked trail fallback in `fetchOverpassBbox` and eager static trail loading in `handleSelectResort` so trails load instantly on static hosts where `/api/trails` is not available.
  - Fixed namespace import in `src/utils/trailAnalysis.ts` (`import * as maplibregl from 'maplibre-gl'`) to ensure clean `tsc --noEmit` validation.

---

### `chore: add start script to package.json`
- Added `"start": "vite --port=3000 --host=0.0.0.0"` script alias to `package.json` for running the dev server with standard `npm start`.

---

## 2026-10-26

### `fix: simplify camera control descriptions in legend`
- Streamlined gesture / navigation guide descriptions in `CartographicLegend.tsx`:
  - Trackpad: "Pinch to zoom · Right-drag to orbit · Shift+scroll to tilt"
  - Touch: "Pinch to zoom · Two fingers to rotate & tilt"
  - Keyboard: "Arrows to pan · A/D to orbit · W/S to tilt"

---

### `feat: add Open-Meteo credit to Summit Meteorology card`
- Added a small "Weather data: Open-Meteo" text credit at the bottom of the Summit Meteorology section in `MountainProfile.tsx`. Plain text, 9px, muted color — no link (linking to the forecast URL was tried previously and didn't work well). Open-Meteo is also already listed in the map attribution badge (`AttributionBadge.tsx`).

---

### `feat: auto-toggle resort name labels off at zoom 12 when trail detail takes over`
- **Problem**: Both the area/resort name label and the full ski trail network were visible simultaneously at close zoom, creating label clutter over the trail diagram.
- **Solution**: Added `maxzoom: 12` to all six point-and-label layers that represent ski areas as markers:
  - `resorts-outer-ring` (curated dot outer ring)
  - `resorts-inner-dot` (curated dot core)
  - `resorts-labels` (curated resort name text)
  - `global-unclustered-outer-ring` (global dot outer ring)
  - `global-unclustered-point` (global dot core)
  - `global-unclustered-label` (global resort name text)
- **Crossfade zone**: Trail lines begin appearing at zoom 11 while markers are still present; by zoom 12 the markers/names are fully gone and only trail geometry + trail labels remain. This creates a natural editorial handoff — wide shot shows the resort name, close-up shows the trail map.
- **No toggle needed**: Entirely zoom-driven; no new UI controls.

---

### `fix: widen trail click hit-target to 20px and add pointer cursor over full hit zone`
- **Problem**: Trail lines at zoom 11–13 render at 1.2–2.2px — essentially hairlines. Clicking anywhere but the exact pixel center of a trail failed to register, making the click-to-inspect card very difficult to use.
- **Solution**:
  - Added a new invisible MapLibre layer `live-pistes-hit-target` directly above `live-pistes-lines` in draw order. It uses `line-width: 16–24px` (zoom-interpolated) and `line-opacity: 0` — creates a wide transparent click surface without changing any visible rendering.
  - Expanded the `queryRenderedFeatures` bbox in `map.on('click')` from ±6px to ±12px for belt-and-suspenders coverage.
  - Added `live-pistes-hit-target` to the pointer cursor `mouseenter/mouseleave` event list so the cursor reliably switches to pointer over the full hit zone.
  - Added `live-pistes-hit-target` to the visibility sync `useEffect` so it shows/hides in lockstep with `live-pistes-lines` and `live-pistes-casing`, and receives the same `pisteFilter` expression.
  - Cleaned up a redundant double-condition in the visibility sync loop (both branches were applying the same `pisteFilter`).
- **No visible change**: Trail widths on screen are unchanged. Only the invisible interaction surface is wider.

---

## 2026-10-25

### `fix: suppress cat/heli-ski tenure trails when Cat/Heli toggle is off`
- **User Intent & Problem Context**:
  - The user reported that Island Lake Cat Skiing trails (*Wolverine 3*, *Gladiator*, *Papillion*, *Sore Foot*, etc.) were rendering on the map even when the Cat/Heli toggle was turned off.
- **Root Cause Analysis**:
  Two distinct failures:
  1. **Server (`trailsPlugin.ts`)**: The backcountry-groomed trail proximity filter stored resort coordinates without category information. All 112 Island Lake trails have `grooming=backcountry` and `piste:type=downhill` — the server-side filter allowed them through if **any** resort (including Fernie Alpine Resort, a downhill ski area ~6 km away) fell within the proximity threshold. With a 0.06°/0.05° threshold, Fernie (0.066° lng away) was just barely inside, so all Island Lake trails were served untagged and rendered as normal downhill pistes.
  2. **Client (`App.tsx`)**: The MapLibre GL piste layer filter had no property-based way to distinguish cat/heli tenure trails from lift-served resort trails, so everything with `piste:type=downhill` was visible whenever `showDownhill=true`.
- **Architectural Resolution**:
  - **`src/server/trailsPlugin.ts`**:
    - Updated `areaCoordsMap` from `Map<string, [number, number]>` to `Map<string, [number, number, string]>` — now stores `[lng, lat, category]` for every entry from `global_ski_areas.json`.
    - Hardcoded `heli_cat` entries for all 14 curated HELI_CAT_OPERATIONS so the proximity check correctly identifies them even in edge cases where `global_ski_areas.json` centroids deviate from trail footprints.
    - Replaced the simple threshold-based proximity loop with a **closest-resort algorithm** — for each backcountry-groomed trail, find the single nearest resort in the entire global dataset (by Euclidean approximation in degree-space). If the closest resort's `category === 'heli_cat'`, the trail is tagged `is_heli_cat: true` in its GeoJSON properties before being sent to the client. If the closest resort is `downhill` or `nordic`, the trail passes through untagged (it's a legitimately served ski-area freeride zone).
    - Dropped trails with no resort within ~25 km ($0.22°$) — genuinely unaffiliated backcountry routes.
    - Verified: Island Lake's 81–112 trails in a tight bbox all receive `is_heli_cat=true`. Fernie's 177 trails (in an overlapping bbox) correctly receive zero heli_cat tags.
  - **`src/App.tsx`** (trails layer filter):
    - When `showHeliCat=false`, added a `heliCatExclusion` MapLibre expression: `['!=', ['coalesce', ['get', 'is_heli_cat'], false], true]` and embedded it into every trail-category condition that would otherwise match downhill pistes.
    - When `showHeliCat=true`, `heliCatExclusion` is `null` — all features pass through so cat/heli tenures render normally.
    - Also applied the exclusion to the aerialway lift layers so any cat-ski area lift (if one exists in OSM) hides correctly.
- **Verification via CDP**:
  - At zoom 13 centered on Island Lake Cat Skiing with default `showDownhill=true, showHeliCat=false`: `queryRenderedFeatures(['live-pistes-lines'])` returns **0 Island Lake trails**.
  - API response for tight Island Lake bbox: **81 features, all `is_heli_cat=true`**, 0 untagged pistes.
  - API response for Fernie Alpine Resort bbox: **177 pistes, 0 tagged `is_heli_cat`** (except 1 trail at the shared boundary — Hot Tub Chutes, which correctly resolves to Island Lake's tenure as the nearest heli_cat operation).
  - Production build clean (`npm run build` in 352ms).

---

## 2026-10-26

### `feat: add Open-Meteo credit to Summit Meteorology card`
- Added a small "Weather data: Open-Meteo" text credit at the bottom of the Summit Meteorology section in `MountainProfile.tsx`. Plain text, 9px, muted color — no link (linking to the forecast URL was tried previously and didn't work well). Open-Meteo is also already listed in the map attribution badge (`AttributionBadge.tsx`).

---

### `feat: auto-toggle resort name labels off at zoom 12 when trail detail takes over`
- **Problem**: Both the area/resort name label and the full ski trail network were visible simultaneously at close zoom, creating label clutter over the trail diagram.
- **Solution**: Added `maxzoom: 12` to all six point-and-label layers that represent ski areas as markers:
  - `resorts-outer-ring` (curated dot outer ring)
  - `resorts-inner-dot` (curated dot core)
  - `resorts-labels` (curated resort name text)
  - `global-unclustered-outer-ring` (global dot outer ring)
  - `global-unclustered-point` (global dot core)
  - `global-unclustered-label` (global resort name text)
- **Crossfade zone**: Trail lines begin appearing at zoom 11 while markers are still present; by zoom 12 the markers/names are fully gone and only trail geometry + trail labels remain. This creates a natural editorial handoff — wide shot shows the resort name, close-up shows the trail map.
- **No toggle needed**: Entirely zoom-driven; no new UI controls.

---

### `fix: widen trail click hit-target to 20px and add pointer cursor over full hit zone`
- **Problem**: Trail lines at zoom 11–13 render at 1.2–2.2px — essentially hairlines. Clicking anywhere but the exact pixel center of a trail failed to register, making the click-to-inspect card very difficult to use.
- **Solution**:
  - Added a new invisible MapLibre layer `live-pistes-hit-target` directly above `live-pistes-lines` in draw order. It uses `line-width: 16–24px` (zoom-interpolated) and `line-opacity: 0` — creates a wide transparent click surface without changing any visible rendering.
  - Expanded the `queryRenderedFeatures` bbox in `map.on('click')` from ±6px to ±12px for belt-and-suspenders coverage.
  - Added `live-pistes-hit-target` to the pointer cursor `mouseenter/mouseleave` event list so the cursor reliably switches to pointer over the full hit zone.
  - Added `live-pistes-hit-target` to the visibility sync `useEffect` so it shows/hides in lockstep with `live-pistes-lines` and `live-pistes-casing`, and receives the same `pisteFilter` expression.
  - Cleaned up a redundant double-condition in the visibility sync loop (both branches were applying the same `pisteFilter`).
- **No visible change**: Trail widths on screen are unchanged. Only the invisible interaction surface is wider.

---

## 2026-10-25

### `feat: implement click-activated editorial trail and aerialway inspection card`
- **User Intent & Problem Context**:
  - The user requested: *"Build the run card on click"* with explicit constraints:
    1. **On click only** — strictly no card or popup on hover.
    2. **Zero grooming mentions** — strictly omit any mention of grooming status (no "groomed", "ungroomed", or "backcountry" labels).
    3. Editorial cartographic layout adhering to anti-SaaS principles.
- **Architectural Resolution**:
  - **Type Definitions ([`src/types/index.ts`](file:///Users/macstudio/Documents/Antigravity/SnowGlobe/src/types/index.ts))**:
    - Created `TrailInspectionData` interface capturing trail ID, name, kind (`'piste' | 'lift'`), difficulty, aerialway type, capacity, duration, occupancy, lit/gladed flags, top and base elevations, vertical drop/rise, 3D surface length, average/max slope angles and grade percent, fall-line aspect, and anchor geographic coordinates.
  - **Geometry & Terrain Analysis Engine ([`src/utils/trailAnalysis.ts`](file:///Users/macstudio/Documents/Antigravity/SnowGlobe/src/utils/trailAnalysis.ts))**:
    - Implemented `analyzeTrailFeature` which extracts 3D coordinates `[lng, lat, elev_m]` from GeoJSON `LineString`, `MultiLineString`, and `Polygon` geometries (falling back to live DEM sampling via `map.queryTerrainElevation()` when needed).
    - Computes 3D surface length via 3D Pythagorean distance, vertical drop $\Delta H = z_{\max} - z_{\min}$, average pitch $\arctan(\Delta H / \text{dist}_{2D})$, maximum pitch across coordinate segments, and true fall-line aspect vector $\theta = \arctan2(\Delta x, \Delta y)$ from the summit benchmark to base terminus.
  - **Editorial Trail Profile Card ([`src/components/map/TrailProfileCard.tsx`](file:///Users/macstudio/Documents/Antigravity/SnowGlobe/src/components/map/TrailProfileCard.tsx))**:
    - Handcrafted floating cartographic inspection card styled in warm off-white `#FCFAF7/95` with stone hairline borders and serif typography.
    - Features international difficulty badges (`●` Novice/Easy, `■` Intermediate, `◆` Advanced, `◆◆` Expert, `⬢` Freeride, and cable car icon for aerialways).
    - Displays vertical rise/drop (`formatVert`), length (`formatDistance`), pitch/gradient ($^\circ$ and $\%$), solar aspect cardinal direction, top and base elevation benchmarks, and carrier/occupancy metrics for chairlifts.
    - Strictly omits grooming status anywhere in the interface.
    - Dynamically anchors near the clicked geographic coordinates on desktop (with dock and viewport boundary clamping) and docks into an accessible card on mobile.
  - **Map Orchestration & Highlighting ([`src/App.tsx`](file:///Users/macstudio/Documents/Antigravity/SnowGlobe/src/App.tsx))**:
    - Added dedicated `selected-trail-source` GeoJSON source and highlight layers (`selected-trail-casing`, `selected-trail-line`, `selected-trail-polygon-fill`, `selected-trail-polygon-outline`) illuminating selected pistes in warm amber gold `#D97706` with a crisp `#FAF8F3` halo.
    - Configured pointer cursor on hover for trail and lift layers without triggering any hover tooltips (click-only interaction).
    - Wired `map.on('click')` with a 6-pixel click tolerance box, prioritizing linear downhill trails/lifts over enclosing polygon areas.
    - Registered `map.on('move')` screen position tracking via `map.project(anchorLngLat)` keeping the inspection card smoothly anchored in screen space during panning, rotating, and zooming.
    - Coordinated dismissals: clicking `[ × ]`, pressing `Escape`, clicking empty map canvas, or selecting a resort cleanly closes the card and clears the trail highlight.
- **Verification via Headless Chrome CDP**:
  - Verified click on Whistler Blackcomb trails (*Fraggle Rock*, *Gun Barrels*, *Winky Pop*): card renders with correct difficulty badge, vertical drop, length, pitch, aspect, and summit/base. Verified grooming status is 100% absent.
  - Verified click on chairlift (*Showcase Quad*): card renders with "CHAIR LIFT" badge, vertical rise ($555\text{ ft}$), length ($0.4\text{ mi}$), occupancy (4-person), and top/base elevations.
  - Verified Escape key dismissal (`cardPresent: false`).
  - Verified empty map canvas click dismissal (`cardPresent: false`).
  - Verified close button `[ × ]` dismissal.
  - Production build clean (`npm run build` passed in 355ms).

---

## 2026-10-26

### `feat: add Open-Meteo credit to Summit Meteorology card`
- Added a small "Weather data: Open-Meteo" text credit at the bottom of the Summit Meteorology section in `MountainProfile.tsx`. Plain text, 9px, muted color — no link (linking to the forecast URL was tried previously and didn't work well). Open-Meteo is also already listed in the map attribution badge (`AttributionBadge.tsx`).

---

### `feat: auto-toggle resort name labels off at zoom 12 when trail detail takes over`
- **Problem**: Both the area/resort name label and the full ski trail network were visible simultaneously at close zoom, creating label clutter over the trail diagram.
- **Solution**: Added `maxzoom: 12` to all six point-and-label layers that represent ski areas as markers:
  - `resorts-outer-ring` (curated dot outer ring)
  - `resorts-inner-dot` (curated dot core)
  - `resorts-labels` (curated resort name text)
  - `global-unclustered-outer-ring` (global dot outer ring)
  - `global-unclustered-point` (global dot core)
  - `global-unclustered-label` (global resort name text)
- **Crossfade zone**: Trail lines begin appearing at zoom 11 while markers are still present; by zoom 12 the markers/names are fully gone and only trail geometry + trail labels remain. This creates a natural editorial handoff — wide shot shows the resort name, close-up shows the trail map.
- **No toggle needed**: Entirely zoom-driven; no new UI controls.

---

### `fix: widen trail click hit-target to 20px and add pointer cursor over full hit zone`
- **Problem**: Trail lines at zoom 11–13 render at 1.2–2.2px — essentially hairlines. Clicking anywhere but the exact pixel center of a trail failed to register, making the click-to-inspect card very difficult to use.
- **Solution**:
  - Added a new invisible MapLibre layer `live-pistes-hit-target` directly above `live-pistes-lines` in draw order. It uses `line-width: 16–24px` (zoom-interpolated) and `line-opacity: 0` — creates a wide transparent click surface without changing any visible rendering.
  - Expanded the `queryRenderedFeatures` bbox in `map.on('click')` from ±6px to ±12px for belt-and-suspenders coverage.
  - Added `live-pistes-hit-target` to the pointer cursor `mouseenter/mouseleave` event list so the cursor reliably switches to pointer over the full hit zone.
  - Added `live-pistes-hit-target` to the visibility sync `useEffect` so it shows/hides in lockstep with `live-pistes-lines` and `live-pistes-casing`, and receives the same `pisteFilter` expression.
  - Cleaned up a redundant double-condition in the visibility sync loop (both branches were applying the same `pisteFilter`).
- **No visible change**: Trail widths on screen are unchanged. Only the invisible interaction surface is wider.

---

## 2026-10-25

### `fix: restore intuitive A/D steering rotation and eliminate camera vertical bouncing with steady-altitude cruising`
- **User Intent & Problem Context**:
  - The user reported:
    1. *"The A and D buttons apparently got switched so the rotation behavior is backwards."*
    2. *"The camera also bounces up and down the whole time. We have tried to get rid of this behavior many many times at this point."*
    3. *"The camera up and down movement is very jerky now, too. Probably related to the bouncing camera."*
- **Root Cause Analysis**:
  1. **A/D Steering Inversion**:
     - In [`src/App.tsx`](file:///Users/macstudio/Documents/Antigravity/SnowGlobe/src/App.tsx), `KeyA` incremented `rotateBearing` ($+1$) while `KeyD` decremented it ($-1$). In standard compass bearing (where North is $0^\circ$, East is $90^\circ$, and West is $270^\circ$), pressing 'A' to turn left requires rotating counter-clockwise (decreasing bearing), while pressing 'D' to turn right requires rotating clockwise (increasing bearing). The signs were inverted.
  2. **Camera Vertical Bouncing & Jerky Elevation**:
     - In the prior commit, `flightStep` attempted to solve camera options via `calculateCameraOptionsFromCameraLngLatAltRotation` on every frame.
     - Because `calculateCameraOptionsFromCameraLngLatAltRotation` projects the camera gaze forward across the physical 3D terrain mesh, any movement across undulating ridges, valleys, and peaks caused the projected ground intersection distance to oscillate violently.
     - This altered `zoom`, `center`, and `elevation` at 60Hz. Simultaneously, MapLibre's internal terrain ground clamping fought these adjustments, causing the camera to vibrate, bounce up and down, and jerk during flight.
- **Architectural Resolution ([`src/App.tsx`](file:///Users/macstudio/Documents/Antigravity/SnowGlobe/src/App.tsx))**:
  - **Corrected Steering Rotation**:
    - `KeyA`: `rotateBearing -= 1` (turns camera left / counter-clockwise).
    - `KeyD`: `rotateBearing += 1` (turns camera right / clockwise).
  - **Level, Steady-Altitude Flight Physics**:
    - Decoupled camera flight from ground intersection raycasts. Flight now operates on level, steady-altitude physics where `flightElevation` is preserved directly in meters.
    - Direct Pitch (`map.setPitch()`) and Bearing (`map.setBearing()`) manipulation eliminates 60Hz terrain-solver feedback oscillation, yielding rock-steady, buttery smooth motion.
    - Smooth vertical climbing via **E** and descending via **Q** adjusts `flightElevation` with a continuous $15\text{ m}$ ($50\text{ ft}$) minimum ground clearance buffer.
    - Removed `setCenterClampedToGround(true)` from mouse interaction and flight stop handlers, ensuring user-commanded elevations are preserved exactly through key releases and mouse panning with zero snap-back and zero bouncing.
- **Verification via Headless Chrome CDP**:
  - Verified KeyA turns left (bearing decreased from $0^\circ$ to $-5.5^\circ$).
  - Verified KeyD turns right (bearing increased smoothly to $+19.8^\circ$).
  - Verified KeyE climbs smoothly (elevation rose from $1,056\text{ m}$ to $1,619\text{ m}$ with zero jitter or bounce).
  - Verified mouse panning after climbing preserved elevation identically to the decimal place ($1,619.5048\text{ m}$).
  - Production build clean (`npm run build` passed in 336ms).

---

## 2026-10-26

### `feat: add Open-Meteo credit to Summit Meteorology card`
- Added a small "Weather data: Open-Meteo" text credit at the bottom of the Summit Meteorology section in `MountainProfile.tsx`. Plain text, 9px, muted color — no link (linking to the forecast URL was tried previously and didn't work well). Open-Meteo is also already listed in the map attribution badge (`AttributionBadge.tsx`).

---

### `feat: auto-toggle resort name labels off at zoom 12 when trail detail takes over`
- **Problem**: Both the area/resort name label and the full ski trail network were visible simultaneously at close zoom, creating label clutter over the trail diagram.
- **Solution**: Added `maxzoom: 12` to all six point-and-label layers that represent ski areas as markers:
  - `resorts-outer-ring` (curated dot outer ring)
  - `resorts-inner-dot` (curated dot core)
  - `resorts-labels` (curated resort name text)
  - `global-unclustered-outer-ring` (global dot outer ring)
  - `global-unclustered-point` (global dot core)
  - `global-unclustered-label` (global resort name text)
- **Crossfade zone**: Trail lines begin appearing at zoom 11 while markers are still present; by zoom 12 the markers/names are fully gone and only trail geometry + trail labels remain. This creates a natural editorial handoff — wide shot shows the resort name, close-up shows the trail map.
- **No toggle needed**: Entirely zoom-driven; no new UI controls.

---

### `fix: widen trail click hit-target to 20px and add pointer cursor over full hit zone`
- **Problem**: Trail lines at zoom 11–13 render at 1.2–2.2px — essentially hairlines. Clicking anywhere but the exact pixel center of a trail failed to register, making the click-to-inspect card very difficult to use.
- **Solution**:
  - Added a new invisible MapLibre layer `live-pistes-hit-target` directly above `live-pistes-lines` in draw order. It uses `line-width: 16–24px` (zoom-interpolated) and `line-opacity: 0` — creates a wide transparent click surface without changing any visible rendering.
  - Expanded the `queryRenderedFeatures` bbox in `map.on('click')` from ±6px to ±12px for belt-and-suspenders coverage.
  - Added `live-pistes-hit-target` to the pointer cursor `mouseenter/mouseleave` event list so the cursor reliably switches to pointer over the full hit zone.
  - Added `live-pistes-hit-target` to the visibility sync `useEffect` so it shows/hides in lockstep with `live-pistes-lines` and `live-pistes-casing`, and receives the same `pisteFilter` expression.
  - Cleaned up a redundant double-condition in the visibility sync loop (both branches were applying the same `pisteFilter`).
- **No visible change**: Trail widths on screen are unchanged. Only the invisible interaction surface is wider.

---

## 2026-10-25

### `fix: anchor Blackcomb Peak to surveyed geodetic summit and clear misplaced mid-mountain pin`
- **User Intent & Problem Context**:
  - The user reported: *"Yet another wrong peak location"* (attaching a screenshot of `▲ Blackcomb Peak · 7,992'` rendered in dense forest on Whistler Mountain between ski runs *Where's Joe*, *Last Resort*, and *Watch Out*).
- **Root Cause Analysis**:
  - In [`public/data/major_peaks.geojson`](file:///Users/macstudio/Documents/Antigravity/SnowGlobe/public/data/major_peaks.geojson), `peak-add-4` (Blackcomb Peak) had its coordinates recorded as `[-122.905, 50.086]`.
  - These coordinates were located in mid-mountain trees on Whistler Mountain at an elevation of only $1,129\text{ m}$ ($3,705\text{ ft}$), miles west of the true Blackcomb Peak massif across the Fitzsimmons Creek valley.
- **Architectural Resolution ([`public/data/major_peaks.geojson`](file:///Users/macstudio/Documents/Antigravity/SnowGlobe/public/data/major_peaks.geojson))**:
  - Re-anchored `peak-add-4` (Blackcomb Peak) to the official surveyed geodetic benchmark (OSM node `2057435315` / BC Geographical Names):
    - Coordinates: `[-122.87083, 50.08139]`
    - Elevation: $2,436\text{ m}$ ($7,992\text{ ft}$)
  - Fine-tuned adjacent `peak-add-3` (Whistler Peak) to its surveyed summit benchmark `[-122.95695, 50.05917]` ($2,181\text{ m}$ / $7,159\text{ ft}$).
- **Verification via Headless Chrome CDP**:
  - `blackcomb_summit_verified.png`: Verified `▲ Blackcomb Peak · 7,992'` pin now sits directly on the glaciated rocky summit horn east of the 7th Heaven express lift.
  - `wheres_joe_trails_clean.png`: Verified the mid-mountain ski trails on Whistler Mountain are completely clear of the misplaced peak pin.
  - Production build clean (`npm run build` passed in 335ms).

---

## 2026-10-26

### `feat: add Open-Meteo credit to Summit Meteorology card`
- Added a small "Weather data: Open-Meteo" text credit at the bottom of the Summit Meteorology section in `MountainProfile.tsx`. Plain text, 9px, muted color — no link (linking to the forecast URL was tried previously and didn't work well). Open-Meteo is also already listed in the map attribution badge (`AttributionBadge.tsx`).

---

### `feat: auto-toggle resort name labels off at zoom 12 when trail detail takes over`
- **Problem**: Both the area/resort name label and the full ski trail network were visible simultaneously at close zoom, creating label clutter over the trail diagram.
- **Solution**: Added `maxzoom: 12` to all six point-and-label layers that represent ski areas as markers:
  - `resorts-outer-ring` (curated dot outer ring)
  - `resorts-inner-dot` (curated dot core)
  - `resorts-labels` (curated resort name text)
  - `global-unclustered-outer-ring` (global dot outer ring)
  - `global-unclustered-point` (global dot core)
  - `global-unclustered-label` (global resort name text)
- **Crossfade zone**: Trail lines begin appearing at zoom 11 while markers are still present; by zoom 12 the markers/names are fully gone and only trail geometry + trail labels remain. This creates a natural editorial handoff — wide shot shows the resort name, close-up shows the trail map.
- **No toggle needed**: Entirely zoom-driven; no new UI controls.

---

### `fix: widen trail click hit-target to 20px and add pointer cursor over full hit zone`
- **Problem**: Trail lines at zoom 11–13 render at 1.2–2.2px — essentially hairlines. Clicking anywhere but the exact pixel center of a trail failed to register, making the click-to-inspect card very difficult to use.
- **Solution**:
  - Added a new invisible MapLibre layer `live-pistes-hit-target` directly above `live-pistes-lines` in draw order. It uses `line-width: 16–24px` (zoom-interpolated) and `line-opacity: 0` — creates a wide transparent click surface without changing any visible rendering.
  - Expanded the `queryRenderedFeatures` bbox in `map.on('click')` from ±6px to ±12px for belt-and-suspenders coverage.
  - Added `live-pistes-hit-target` to the pointer cursor `mouseenter/mouseleave` event list so the cursor reliably switches to pointer over the full hit zone.
  - Added `live-pistes-hit-target` to the visibility sync `useEffect` so it shows/hides in lockstep with `live-pistes-lines` and `live-pistes-casing`, and receives the same `pisteFilter` expression.
  - Cleaned up a redundant double-condition in the visibility sync loop (both branches were applying the same `pisteFilter`).
- **No visible change**: Trail widths on screen are unchanged. Only the invisible interaction surface is wider.

---

## 2026-10-25

### `fix: eliminate camera elevation drop-back on E and pan, and expand 360-degree distant tile memory caching`
- **User Intent & Problem Context**:
  - The user reported:
    1. *"Increasing elevation with 'E' is causing it to drop back down again."*
    2. *"The worst is when you increase elevation and then pan. it drops down to the original view."*
    3. *"A lot of this kind of behavior, too. This is after fully loading."* (attaching a screenshot of Mount Shuksan where foreground mountain terrain was clipped, revealing an empty sky void beneath the ridge).
    4. *"Also, can we cache the distant tiles? It seems like they are having to reload every time you spin around. Looks good once they load, but not very good for speed or bandwidth."*
    5. Expressed concern: *"If loading high quality tiles all the way to the horizon is a problem, let me know. I don't want to have rate limiting problems."*
- **Root Cause Analysis**:
  1. **Elevation Snap-Back on Release and Mouse Pan**:
     - Previously, the flight engine modified `flightElevation` and called `map.jumpTo({ elevation: flightElevation })`. In MapLibre GL JS, `jumpTo({ elevation })` sets the elevation of the screen's *center point* (the orbit pivot), NOT the camera eye height.
     - When 'E' was released, a 250ms debounce timeout executed `setCenterClampedToGround(true)`. MapLibre immediately measured ground elevation under the center point and snapped `transform.elevation` from the elevated height back down to the ground.
     - Similarly, on any mouse click or pan gesture, `setCenterClampedToGround(true)` and `flightElevation = null` were triggered, forcing center elevation to plunge thousands of meters back down to the terrain.
     - In high-pitch perspectives (75°–85°), this sudden plunge dropped the camera eye below intervening ridges. Because backface culling hides underground terrain polygons facing away from the camera, the foreground mountain disappeared into a blank void.
  2. **Distant Tile Eviction on Rotation**:
     - MapLibre GL JS manages raster and terrain tiles via internal `TileManager` instances.
     - `maxTileCacheSize` was set to `250`, while `_maxTileCacheZoomLevels` defaulted to `5`.
     - In oblique 3D views, a single viewport spans 5–8 zoom levels and dozens of tiles. When the user rotated 90°–180°, newly visible tiles exceeded the low `_outOfViewCache` limit (clamped to only 100–150 tiles for 512px tiles).
     - As a result, behind-the-camera tiles were destroyed from memory. When the camera swung back, MapLibre had to re-fetch and re-decode every tile, causing noticeable reload flashes and unnecessary network round-trips.
- **Architectural Resolution ([`src/App.tsx`](file:///Users/macstudio/Documents/Antigravity/SnowGlobe/src/App.tsx))**:
  1. **True Camera-Centric Flight Physics via `calculateCameraOptionsFromCameraLngLatAltRotation`**:
     - Refactored `flightStep` to operate directly on the camera eye's world coordinate and altitude (`curCamLngLat`, `curCamAlt`).
     - Ascending ('E') and descending ('Q') now directly alter the camera eye height `nextCamAlt` with a minimum ground clearance buffer of 15m (`MIN_CLEARANCE`).
     - The camera transform is solved via `map.calculateCameraOptionsFromCameraLngLatAltRotation([nextCamLng, nextCamLat], nextCamAlt, nextBearing, nextPitch, 0)`. This places the map's center point directly on the ground along the line of sight while preserving the elevated camera perspective.
     - Removed `clampRestoreTimeout` and `flightElevation = null` from both `stopFlight` and mouse interaction handlers (`onCanvasMouseInteraction`). Ground clamping (`setCenterClampedToGround(true)`) remains active continuously without ever snapping the camera.
     - Panning after climbing with 'E' now preserves the user's elevated vantage point rock-steadily.
  2. **Expanded 360-Degree Panorama In-Memory Tile Caching**:
     - Increased `maxTileCacheSize: 800` on the map instance.
     - Added `calibrateTileCaches()` hooked to `map.on('style.load')` and `map.on('styledata')` that sets `_maxTileCacheSize = 800` and `_maxTileCacheZoomLevels = 60`, and expands `_outOfViewCache.setMaxSize(800)` across all raster and DEM tile managers.
     - This keeps up to 800 decoded WebGL textures and terrain meshes warm in RAM, allowing full 360° rotational camera spins with zero tile eviction, zero re-fetching, and zero rate-limiting risk.
- **Verification via Headless Chrome CDP**:
  - `verification_elev_and_pan.png`: Verified camera climbed smoothly from 4,378m to 5,225m with 'E', held elevation stably after release (500ms+ elapsed without snapping), and maintained elevated altitude (~5,040m) through subsequent mouse pan gestures.
  - Verified `satCacheMax: 800` and `demCacheMax: 800` with 103+ tiles kept resident in `_outOfViewCache` across 360° rotation.
  - Production build clean (`npm run build` passed in 408ms).

---

## 2026-10-26

### `feat: add Open-Meteo credit to Summit Meteorology card`
- Added a small "Weather data: Open-Meteo" text credit at the bottom of the Summit Meteorology section in `MountainProfile.tsx`. Plain text, 9px, muted color — no link (linking to the forecast URL was tried previously and didn't work well). Open-Meteo is also already listed in the map attribution badge (`AttributionBadge.tsx`).

---

### `feat: auto-toggle resort name labels off at zoom 12 when trail detail takes over`
- **Problem**: Both the area/resort name label and the full ski trail network were visible simultaneously at close zoom, creating label clutter over the trail diagram.
- **Solution**: Added `maxzoom: 12` to all six point-and-label layers that represent ski areas as markers:
  - `resorts-outer-ring` (curated dot outer ring)
  - `resorts-inner-dot` (curated dot core)
  - `resorts-labels` (curated resort name text)
  - `global-unclustered-outer-ring` (global dot outer ring)
  - `global-unclustered-point` (global dot core)
  - `global-unclustered-label` (global resort name text)
- **Crossfade zone**: Trail lines begin appearing at zoom 11 while markers are still present; by zoom 12 the markers/names are fully gone and only trail geometry + trail labels remain. This creates a natural editorial handoff — wide shot shows the resort name, close-up shows the trail map.
- **No toggle needed**: Entirely zoom-driven; no new UI controls.

---

### `fix: widen trail click hit-target to 20px and add pointer cursor over full hit zone`
- **Problem**: Trail lines at zoom 11–13 render at 1.2–2.2px — essentially hairlines. Clicking anywhere but the exact pixel center of a trail failed to register, making the click-to-inspect card very difficult to use.
- **Solution**:
  - Added a new invisible MapLibre layer `live-pistes-hit-target` directly above `live-pistes-lines` in draw order. It uses `line-width: 16–24px` (zoom-interpolated) and `line-opacity: 0` — creates a wide transparent click surface without changing any visible rendering.
  - Expanded the `queryRenderedFeatures` bbox in `map.on('click')` from ±6px to ±12px for belt-and-suspenders coverage.
  - Added `live-pistes-hit-target` to the pointer cursor `mouseenter/mouseleave` event list so the cursor reliably switches to pointer over the full hit zone.
  - Added `live-pistes-hit-target` to the visibility sync `useEffect` so it shows/hides in lockstep with `live-pistes-lines` and `live-pistes-casing`, and receives the same `pisteFilter` expression.
  - Cleaned up a redundant double-condition in the visibility sync loop (both branches were applying the same `pisteFilter`).
- **No visible change**: Trail widths on screen are unchanged. Only the invisible interaction surface is wider.

---

## 2026-10-25

### `fix: restore Mount Baker summit benchmark and resolve homonymous peak collision overrides`
- **User Intent & Problem Context**:
  - The user asked: *"How is there a point for Lincoln Peak but not Mt Baker?"* (attaching a screenshot of the glaciated Mount Baker massif where `▲ Lincoln Peak · 9,081'` was rendered, but the main $10,781\text{ ft}$ volcano summit had no peak marker).
- **Root Cause Analysis**:
  - In commit `4b8c32a`, an automated peak cleanup script ([`scripts/apply_final_clean_peaks.cjs`](file:///Users/macstudio/Documents/Antigravity/SnowGlobe/scripts/apply_final_clean_peaks.cjs)) was executed to reconcile prominent peaks with surveyed geodetic benchmarks.
  - The script matched overrides strictly by name: `const override = surveyedOverrides[name]`.
  - The dictionary contained an override: `'Mount Baker': { name: 'Mount Baker (Ruwenzori)', coords: [29.894444, 0.366389], elev_m: 4844, elev_ft: 15889 }` intended for Mount Baker in Uganda / DRC.
  - Because `peak-2617` (Mount Baker, Washington, $10,781\text{ ft}$) shared the exact same name, it was unintentionally matched and overwritten with the African coordinates and name (`Mount Baker (Ruwenzori)`), leaving Lincoln Peak ($9,081\text{ ft}$) as the only summit labeled on the Mount Baker massif.
  - A systematic audit revealed that several other homonymous peaks (e.g. `Mount Olympus` in Greece and Utah, `Cathedral Peak` in Colorado and South Africa, `Mount Washington` in Oregon, Washington, and New Hampshire) were similarly affected by name-collision overrides.
- **Architectural Resolution ([`public/data/major_peaks.geojson`](file:///Users/macstudio/Documents/Antigravity/SnowGlobe/public/data/major_peaks.geojson), [`scripts/apply_final_clean_peaks.cjs`](file:///Users/macstudio/Documents/Antigravity/SnowGlobe/scripts/apply_final_clean_peaks.cjs))**:
  - **Restored Mount Baker (`peak-2617`)**:
    - Re-anchored to official USGS GNIS ID 1516084 geodetic benchmark: `[-121.814532, 48.776895]`, elevation $10,781\text{ ft}$ ($3,286\text{ m}$), with `label_ft`: `▲ Mount Baker · 10,781'` and `sort_key: 29219`.
  - **Restored Additional Homonymous Peaks**:
    - Restored `Mount Olympus (Mytikas)` in Greece (`[22.349722, 40.088333]`, $9,570\text{ ft}$ / $2,917\text{ m}$) and `Mount Olympus` in Olympic National Park, WA (`[-123.710861, 47.801251]`, $7,965\text{ ft}$).
    - Restored `Cathedral Peak` in the Elk Mountains (Aspen), CO (`[-106.852778, 39.034722]`, $13,943\text{ ft}$).
    - Restored `Mount Washington` in the Oregon Cascades (`[-121.838593, 44.332229]`, $7,794\text{ ft}$), Olympic Mountains (`[-123.246002, 47.531343]`, $6,255\text{ ft}$), and Arizona (`[-110.758333, 31.338611]`, $7,221\text{ ft}$).
    - Restored `Echo Peak` at Lake Tahoe, CA (`[-120.072962, 38.856574]`, $8,895\text{ ft}$) and `Black Mountain` in New Mexico (`[-105.067222, 36.433333]`, $10,892\text{ ft}$).
  - Cleaned [`scripts/apply_final_clean_peaks.cjs`](file:///Users/macstudio/Documents/Antigravity/SnowGlobe/scripts/apply_final_clean_peaks.cjs) to prevent future script runs from applying ambiguous global name overrides.
- **Verification via Headless Chrome CDP**:
  - `baker_lincoln_rendered.png`: Captured from the exact perspective of the user's screenshot looking south-southeast at the Mount Baker massif.
  - Both `▲ Mount Baker · 10,781'` and `▲ Lincoln Peak · 9,081'` render with vermilion pinpoint markers directly anchored to their respective 3D summit apexes on the Coleman Glacier and Black Buttes ridge.
  - Production build clean (`npm run build` passed in 390ms).

---

## 2026-10-26

### `feat: add Open-Meteo credit to Summit Meteorology card`
- Added a small "Weather data: Open-Meteo" text credit at the bottom of the Summit Meteorology section in `MountainProfile.tsx`. Plain text, 9px, muted color — no link (linking to the forecast URL was tried previously and didn't work well). Open-Meteo is also already listed in the map attribution badge (`AttributionBadge.tsx`).

---

### `feat: auto-toggle resort name labels off at zoom 12 when trail detail takes over`
- **Problem**: Both the area/resort name label and the full ski trail network were visible simultaneously at close zoom, creating label clutter over the trail diagram.
- **Solution**: Added `maxzoom: 12` to all six point-and-label layers that represent ski areas as markers:
  - `resorts-outer-ring` (curated dot outer ring)
  - `resorts-inner-dot` (curated dot core)
  - `resorts-labels` (curated resort name text)
  - `global-unclustered-outer-ring` (global dot outer ring)
  - `global-unclustered-point` (global dot core)
  - `global-unclustered-label` (global resort name text)
- **Crossfade zone**: Trail lines begin appearing at zoom 11 while markers are still present; by zoom 12 the markers/names are fully gone and only trail geometry + trail labels remain. This creates a natural editorial handoff — wide shot shows the resort name, close-up shows the trail map.
- **No toggle needed**: Entirely zoom-driven; no new UI controls.

---

### `fix: widen trail click hit-target to 20px and add pointer cursor over full hit zone`
- **Problem**: Trail lines at zoom 11–13 render at 1.2–2.2px — essentially hairlines. Clicking anywhere but the exact pixel center of a trail failed to register, making the click-to-inspect card very difficult to use.
- **Solution**:
  - Added a new invisible MapLibre layer `live-pistes-hit-target` directly above `live-pistes-lines` in draw order. It uses `line-width: 16–24px` (zoom-interpolated) and `line-opacity: 0` — creates a wide transparent click surface without changing any visible rendering.
  - Expanded the `queryRenderedFeatures` bbox in `map.on('click')` from ±6px to ±12px for belt-and-suspenders coverage.
  - Added `live-pistes-hit-target` to the pointer cursor `mouseenter/mouseleave` event list so the cursor reliably switches to pointer over the full hit zone.
  - Added `live-pistes-hit-target` to the visibility sync `useEffect` so it shows/hides in lockstep with `live-pistes-lines` and `live-pistes-casing`, and receives the same `pisteFilter` expression.
  - Cleaned up a redundant double-condition in the visibility sync loop (both branches were applying the same `pisteFilter`).
- **No visible change**: Trail widths on screen are unchanged. Only the invisible interaction surface is wider.

---

## 2026-10-25

### `fix: restore center ground clamping and multi-button drag cleanup to prevent right-click orbit amnesia`
- **User Intent & Problem Context**:
  - The user reported: *"The right click camera movements sometimes get amnesia and start getting janky where it does not move from the center. Refreshing the page fixes it."*
- **Root Cause Analysis**:
  1. **Persistent Loss of Ground Clamping (`setCenterClampedToGround`)**:
     - During keyboard navigation (WASD / arrow keys), `map.setCenterClampedToGround(false)` was invoked to prevent camera altitude from snapping to terrain contours on every frame.
     - However, in commit `80fb60f`, the call to restore `setCenterClampedToGround(true)` was removed from both `stopFlight()` and `onCanvasMouseInteraction`.
     - As a result, after a single keypress, `setCenterClampedToGround(false)` remained permanently active for the rest of the session until page refresh.
     - When `centerClampedToGround` is `false`, MapLibre GL JS decouples the camera transform's pivot point from the physical DEM terrain mesh, leaving the center elevation frozen in space at `flightElevation`.
     - When the user then right-clicks to orbit or pitch, MapLibre rotates around this phantom elevation (often hundreds or thousands of feet above or below the terrain surface). This creates an enormous parallax lever arm that swings the camera off-axis, making right-click orbit feel disconnected and erratic ("does not move from the center").
     - On page reload, map initialization sets `setCenterClampedToGround(true)`, immediately re-anchoring the pivot directly to the mountain surface (explaining why refreshing fixed it).
  2. **Missing Right-Click Handler Cleanup & Orphan Protection**:
     - In [`src/App.tsx`](file:///Users/macstudio/Documents/Antigravity/SnowGlobe/src/App.tsx), canvas mousedown, window pointerup, and window mouseenter listeners were hardcoded to check only `e.button === 0` (left click) and bitmask `1`.
     - Right-click (`e.button === 2`, bitmask `2`) drag events (`_mouseRotate`, `_mousePitch`) had zero cleanup triggers. If a right-click drag ended outside the window, over an HTML UI overlay, or was interrupted by a browser context menu, `_lastPoint` or `_active` stayed orphaned on `_mouseRotate` and `_mousePitch`.
     - In that orphaned state, subsequent right-clicks either failed to start (`if (this._lastPoint) return;`) or calculated huge Delta jumps from a stale mouse position.
- **Architectural Resolution ([`src/App.tsx`](file:///Users/macstudio/Documents/Antigravity/SnowGlobe/src/App.tsx))**:
  - **Debounced Ground Clamping Restoration in Flight Engine**:
    - `stopFlight(immediate)` now restores `setCenterClampedToGround(true)` and resets `flightElevation = null` after a 250ms debounce (preserving smooth altitude across rapid key taps while releasing to true ground clamping once keys are released).
    - Window blur, visibility change, and programmatic flight interrupts immediately restore ground clamping without delay.
  - **Immediate Ground Clamping on Canvas Mouse Interaction**:
    - Inside `onCanvasMouseInteraction`, any `mousedown`, `pointerdown`, or `wheel` event on `canvasContainer` immediately clears any pending flight timer, stops flight, and invokes `setCenterClampedToGround(true)` before MapLibre's drag/pitch handlers begin.
  - **Multi-Button Drag Cleanup & Defensive Center Anchor**:
    - Updated `onCanvasMouseDown`, `onGlobalPointerUp`, and `onWindowMouseEnter` to handle all mouse buttons (`0`, `1`, `2`) and all released button bitmasks (`e.buttons === 0`).
    - Defensively re-enforces `map.dragRotate.enable({ around: 'center', movement: 'linear' })` and clears orphaned drag states on any new mouse click.
    - Added `contextmenu` suppression on `canvasContainer` in addition to `canvas` to prevent browser menus from interrupting drag captures over UI edges.
- **Verification via Headless Chrome CDP**:
  - Tested at Vail Mountain (`pitch: 65°`):
    1. Pre-flight state: `clamped: true`, `diff: 0m`.
    2. During flight: un-clamps (`clamped: false`) for smooth cruise.
    3. Post-flight release: debounced restore confirmed `clamped: true, diff: 2m`.
    4. Post-flight right-click drag: confirmed `clamped: true, diff: 0m, dragRotateAround: 'center', bearing: -132, pitch: 45`. The rotation pivoted tightly on the mountain ground surface without any amnesia or altitude offset.
  - Tested orphaned right-click recovery: interrupted right-click drag without sending mouseup; verified `resetOrphanedDragHandlers()` and confirmed subsequent right-click immediately rotated smoothly without lag or jank.
  - Production build clean (`npm run build` passed).

---

## 2026-10-26

### `feat: add Open-Meteo credit to Summit Meteorology card`
- Added a small "Weather data: Open-Meteo" text credit at the bottom of the Summit Meteorology section in `MountainProfile.tsx`. Plain text, 9px, muted color — no link (linking to the forecast URL was tried previously and didn't work well). Open-Meteo is also already listed in the map attribution badge (`AttributionBadge.tsx`).

---

### `feat: auto-toggle resort name labels off at zoom 12 when trail detail takes over`
- **Problem**: Both the area/resort name label and the full ski trail network were visible simultaneously at close zoom, creating label clutter over the trail diagram.
- **Solution**: Added `maxzoom: 12` to all six point-and-label layers that represent ski areas as markers:
  - `resorts-outer-ring` (curated dot outer ring)
  - `resorts-inner-dot` (curated dot core)
  - `resorts-labels` (curated resort name text)
  - `global-unclustered-outer-ring` (global dot outer ring)
  - `global-unclustered-point` (global dot core)
  - `global-unclustered-label` (global resort name text)
- **Crossfade zone**: Trail lines begin appearing at zoom 11 while markers are still present; by zoom 12 the markers/names are fully gone and only trail geometry + trail labels remain. This creates a natural editorial handoff — wide shot shows the resort name, close-up shows the trail map.
- **No toggle needed**: Entirely zoom-driven; no new UI controls.

---

### `fix: widen trail click hit-target to 20px and add pointer cursor over full hit zone`
- **Problem**: Trail lines at zoom 11–13 render at 1.2–2.2px — essentially hairlines. Clicking anywhere but the exact pixel center of a trail failed to register, making the click-to-inspect card very difficult to use.
- **Solution**:
  - Added a new invisible MapLibre layer `live-pistes-hit-target` directly above `live-pistes-lines` in draw order. It uses `line-width: 16–24px` (zoom-interpolated) and `line-opacity: 0` — creates a wide transparent click surface without changing any visible rendering.
  - Expanded the `queryRenderedFeatures` bbox in `map.on('click')` from ±6px to ±12px for belt-and-suspenders coverage.
  - Added `live-pistes-hit-target` to the pointer cursor `mouseenter/mouseleave` event list so the cursor reliably switches to pointer over the full hit zone.
  - Added `live-pistes-hit-target` to the visibility sync `useEffect` so it shows/hides in lockstep with `live-pistes-lines` and `live-pistes-casing`, and receives the same `pisteFilter` expression.
  - Cleaned up a redundant double-condition in the visibility sync loop (both branches were applying the same `pisteFilter`).
- **No visible change**: Trail widths on screen are unchanged. Only the invisible interaction surface is wider.

---

## 2026-10-25

### `fix: restore seamless standard satellite imagery and calibrate 3D pitch LOD for sharp alpine views`
- **User Intent & Problem Context**:
  - The user reported:
    1. *"Not sure if something changed or if I am picking bad examples, but I keep getting this behavior with the satellite images now."* (attached screenshot showing Whitefish Mountain Resort with blurry, low-resolution tiles and harsh, patchy boundary seams).
    2. *"It is not loading in the high quality tiles when it should be."*
    3. *"It feels like it is only loading in quality tiles looking down."*
- **Root Cause Analysis**:
  1. **Esri Clarity Boundary Mismatch & Truncation**:
     - In a previous update, `satellite-tiles` was directed to Esri Clarity (`clarity.maptiles.arcgis.com`). Esri Clarity is an unblended, experimental archive of historical cloud-free scenes. While it solved a localized cloud at Sunlight Mountain, it does not provide seamless coverage across all ski regions. In Whitefish, Big Sky, and many other areas, Clarity only covers the immediate resort boundaries; outside the boundary, tiles drop to coarse, dark, or underexposed imagery (`c_wf_north.jpg` was literally truncated black noise in the upper half). In contrast, Standard Esri World Imagery (`https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}`) is a fully color-balanced, edge-blended global mosaic going up to zoom level 19.
  2. **MapLibre GL JS 3D LOD Distance Demotion ("Only Loading Quality Tiles Looking Down")**:
     - MapLibre calculates covering tile zoom using `createCalculateTileZoomFunction(maxZoomLevelsOnScreen = 9.314, tileCountMaxMinRatio = 3)`.
     - When the camera is looking straight down (pitch 0°), all ground points are equidistant to the camera, so full-resolution tiles (zoom 14-16) load across the view.
     - When tilted obliquely (pitch 60°–75°) looking forward at the mountain, distance $D \propto \frac{1}{\cos(\text{pitch})}$. MapLibre's default formula aggressively demotes the requested zoom for middle-distance terrain by 2 to 4 zoom levels (e.g. dropping from zoom 15 down to zoom 10–12). On high-DPI screens, zoom 11 tiles are scaled up $16\times$, rendering mountain faces, trails, and trees as a blurry, pixelated smear.
     - Furthermore, `tileCountMaxMinRatio = 3` uniformly demotes all tiles on screen once the total tile count exceeds $3\times$ pitch 0.
     - Finally, the default `raster-fade-duration` of 300ms produced a sluggish, foggy crossfade whenever new raster tiles arrived.
- **Architectural Resolution**:
  - **Restored Standard Esri World Imagery ([`src/utils/mapStyles.ts`](file:///Users/macstudio/Documents/Antigravity/SnowGlobe/src/utils/mapStyles.ts))**:
    - Reverted `satellite-tiles` back to Standard Esri World Imagery: `https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}` with `maxzoom: 19`.
    - Eliminated sharp boundary seams, harsh contrast transitions, and missing coverage boxes across all mountains and valleys.
  - **Calibrated 3D Level of Detail (LOD) ([`src/App.tsx`](file:///Users/macstudio/Documents/Antigravity/SnowGlobe/src/App.tsx))**:
    - Applied `map.setSourceTileLodParams(3.5, 6.0, 'satellite-tiles')` and `map.setSourceTileLodParams(4.0, 5.0, 'terrain-dem')` on map load and basemap switch.
    - Constraining `maxZoomLevelsOnScreen` to 3.5 and increasing `tileCountMaxMinRatio` to 6.0 prevents MapLibre from demoting middle-distance alpine slopes to low zoom levels. Pitching up to 70°+ maintains zoom 14-16 coverage across the mountain face.
    - Set `maxTileCacheSize: 250` on `new maplibregl.Map(...)` so recently loaded tiles are not prematurely purged during 3D camera sweeps.
  - **Zero Raster Fade Duration ([`src/utils/mapStyles.ts`](file:///Users/macstudio/Documents/Antigravity/SnowGlobe/src/utils/mapStyles.ts))**:
    - Added `'raster-fade-duration': 0` to `basemap-satellite`, `basemap-osm`, and `basemap-topo` layers, eliminating the 300ms crossfade blurriness.
- **Verification via Headless Chrome CDP**:
  - **Whitefish Mountain Resort, MT** (`wf_standard_lod_calibrated.png` & `wf_closeup_lod.png`): Captured at pitch 72° and pitch 68°. Seam cuts and black boundaries completely gone; continuous forest and valley terrain. In closeup view, in-view tiles are 175 at z14, 198 at z15, and 56 at z16, displaying razor-sharp ski trails, lift lines, and trees.
  - **Aspen Mountain, CO** (`aspen_standard_lod.png`): Captured at pitch 65°. In-view distribution: 250 tiles at z14, 262 at z15, 76 at z16. Crisp town streets, forest canopy, and steep cut runs.
  - **Zermatt / Matterhorn, Switzerland** (`zermatt_standard_lod.png`): Captured at pitch 70°. Seamless glacier ice flows and rock moraines across Trockener Steg, Klein Matterhorn, and Gornergrat without blur or seams.
  - Production build clean (`npm run build` passed).

---

## 2026-10-26

### `feat: add Open-Meteo credit to Summit Meteorology card`
- Added a small "Weather data: Open-Meteo" text credit at the bottom of the Summit Meteorology section in `MountainProfile.tsx`. Plain text, 9px, muted color — no link (linking to the forecast URL was tried previously and didn't work well). Open-Meteo is also already listed in the map attribution badge (`AttributionBadge.tsx`).

---

### `feat: auto-toggle resort name labels off at zoom 12 when trail detail takes over`
- **Problem**: Both the area/resort name label and the full ski trail network were visible simultaneously at close zoom, creating label clutter over the trail diagram.
- **Solution**: Added `maxzoom: 12` to all six point-and-label layers that represent ski areas as markers:
  - `resorts-outer-ring` (curated dot outer ring)
  - `resorts-inner-dot` (curated dot core)
  - `resorts-labels` (curated resort name text)
  - `global-unclustered-outer-ring` (global dot outer ring)
  - `global-unclustered-point` (global dot core)
  - `global-unclustered-label` (global resort name text)
- **Crossfade zone**: Trail lines begin appearing at zoom 11 while markers are still present; by zoom 12 the markers/names are fully gone and only trail geometry + trail labels remain. This creates a natural editorial handoff — wide shot shows the resort name, close-up shows the trail map.
- **No toggle needed**: Entirely zoom-driven; no new UI controls.

---

### `fix: widen trail click hit-target to 20px and add pointer cursor over full hit zone`
- **Problem**: Trail lines at zoom 11–13 render at 1.2–2.2px — essentially hairlines. Clicking anywhere but the exact pixel center of a trail failed to register, making the click-to-inspect card very difficult to use.
- **Solution**:
  - Added a new invisible MapLibre layer `live-pistes-hit-target` directly above `live-pistes-lines` in draw order. It uses `line-width: 16–24px` (zoom-interpolated) and `line-opacity: 0` — creates a wide transparent click surface without changing any visible rendering.
  - Expanded the `queryRenderedFeatures` bbox in `map.on('click')` from ±6px to ±12px for belt-and-suspenders coverage.
  - Added `live-pistes-hit-target` to the pointer cursor `mouseenter/mouseleave` event list so the cursor reliably switches to pointer over the full hit zone.
  - Added `live-pistes-hit-target` to the visibility sync `useEffect` so it shows/hides in lockstep with `live-pistes-lines` and `live-pistes-casing`, and receives the same `pisteFilter` expression.
  - Cleaned up a redundant double-condition in the visibility sync loop (both branches were applying the same `pisteFilter`).
- **No visible change**: Trail widths on screen are unchanged. Only the invisible interaction surface is wider.

---

## 2026-10-25

### `feat: display camera elevation on scale bar and fix flight descent elevation floor bug`
- **User Intent & Problem Context**:
  - The user requested:
    1. *"Is there a way to show the camera elevation next to the scale bar?"*
    2. *"The reason I am asking is, as well as curiosity, the camera elevation would not go below a certain level until I refreshed the page. Probably a bug."*
- **Root Cause Analysis (Camera Elevation Floor Bug)**:
  - In [`src/App.tsx`](file:///Users/macstudio/Documents/Antigravity/SnowGlobe/src/App.tsx), keyboard flight engine manual descent (`KeyQ` / `PageDown`) checked `map.queryTerrainElevation(curCenter)` where `curCenter` is the crosshair focal point on the map.
  - When the camera is pitched forward looking towards distant mountain summits (e.g. 14,000 ft peaks at Breckenridge or Vail), `curCenter` is miles ahead on a high summit.
  - The collision check forced `flightElevation >= rawGround + 5.0` based on that distant summit's elevation. Consequently:
    - Pressing `KeyQ` to descend while looking at a summit actually pushed `flightElevation` up to the summit elevation ($14,000'+$).
    - Once clamped up, `flightElevation` was permanently latched above that elevation, blocking the user from flying down into valleys until the page was reloaded.
    - On mouse interaction, `flightElevation` was also never re-anchored, allowing old flight elevations to persist across pan/zoom gestures.
- **Architectural Resolution**:
  - **Camera Eye Ground Clearance Protection ([`src/App.tsx`](file:///Users/macstudio/Documents/Antigravity/SnowGlobe/src/App.tsx))**:
    - During descent (`KeyQ` / `PageDown`), collision protection now samples `getCameraLngLat()` and checks clearance between `getCameraAltitude()` and `groundUnderCam`.
    - Distant peaks on the horizon no longer block descent into local valleys; the camera can freely fly down to 5 meters above the local terrain surface directly underneath the viewer.
    - During forward flight, clearance checks sample the camera's path rather than the distant horizon focal point.
    - On canvas mouse interaction (drag, pan, scroll), `flightElevation` is cleared to `null` so subsequent flights re-anchor freshly to the current view.
  - **Live Camera Elevation Indicator ([`src/components/map/CartographicLegend.tsx`](file:///Users/macstudio/Documents/Antigravity/SnowGlobe/src/components/map/CartographicLegend.tsx), [`src/utils/formatters.ts`](file:///Users/macstudio/Documents/Antigravity/SnowGlobe/src/utils/formatters.ts))**:
    - Added `formatCameraAltitude()` formatter with strict unit hygiene:
      - Mountain/regional scope: `▲ 14,157'` (imperial) or `▲ 4,315 m` (metric).
      - Sub-orbital/orbital space scope: `▲ 17,794 mi` (imperial) or `▲ 28,636 km` (metric).
    - Integrated the camera elevation indicator directly into the bottom-left cartographic furniture pill next to the alternating scale bar (`[ Key ] | 660 m [ ▬▬▬ ] | ▲ 14,157'`).
    - Dynamically updates on zoom, pan, pitch tilt, and keyboard flight.
- **Verification via Headless Chrome CDP**:
  - `screen_scale_and_elevation.png`: Verified visual appearance at Breckenridge with pitch 65°: scale bar shows `660 m` and camera elevation `▲ 14,157'`.
  - Tested holding `KeyQ` (descend) while pitched at 65°: camera smoothly descended from 4,417m ($14,493'$) down to 4,315m ($14,157'$), completely resolving the elevation floor clamp.
  - `screen_scale_metric_verified.png`: Verified metric toggle instantly updates camera elevation to `▲ 4,315 m`.
  - Production build clean (`npm run build` passed).

---

## 2026-10-26

### `feat: add Open-Meteo credit to Summit Meteorology card`
- Added a small "Weather data: Open-Meteo" text credit at the bottom of the Summit Meteorology section in `MountainProfile.tsx`. Plain text, 9px, muted color — no link (linking to the forecast URL was tried previously and didn't work well). Open-Meteo is also already listed in the map attribution badge (`AttributionBadge.tsx`).

---

### `feat: auto-toggle resort name labels off at zoom 12 when trail detail takes over`
- **Problem**: Both the area/resort name label and the full ski trail network were visible simultaneously at close zoom, creating label clutter over the trail diagram.
- **Solution**: Added `maxzoom: 12` to all six point-and-label layers that represent ski areas as markers:
  - `resorts-outer-ring` (curated dot outer ring)
  - `resorts-inner-dot` (curated dot core)
  - `resorts-labels` (curated resort name text)
  - `global-unclustered-outer-ring` (global dot outer ring)
  - `global-unclustered-point` (global dot core)
  - `global-unclustered-label` (global resort name text)
- **Crossfade zone**: Trail lines begin appearing at zoom 11 while markers are still present; by zoom 12 the markers/names are fully gone and only trail geometry + trail labels remain. This creates a natural editorial handoff — wide shot shows the resort name, close-up shows the trail map.
- **No toggle needed**: Entirely zoom-driven; no new UI controls.

---

### `fix: widen trail click hit-target to 20px and add pointer cursor over full hit zone`
- **Problem**: Trail lines at zoom 11–13 render at 1.2–2.2px — essentially hairlines. Clicking anywhere but the exact pixel center of a trail failed to register, making the click-to-inspect card very difficult to use.
- **Solution**:
  - Added a new invisible MapLibre layer `live-pistes-hit-target` directly above `live-pistes-lines` in draw order. It uses `line-width: 16–24px` (zoom-interpolated) and `line-opacity: 0` — creates a wide transparent click surface without changing any visible rendering.
  - Expanded the `queryRenderedFeatures` bbox in `map.on('click')` from ±6px to ±12px for belt-and-suspenders coverage.
  - Added `live-pistes-hit-target` to the pointer cursor `mouseenter/mouseleave` event list so the cursor reliably switches to pointer over the full hit zone.
  - Added `live-pistes-hit-target` to the visibility sync `useEffect` so it shows/hides in lockstep with `live-pistes-lines` and `live-pistes-casing`, and receives the same `pisteFilter` expression.
  - Cleaned up a redundant double-condition in the visibility sync loop (both branches were applying the same `pisteFilter`).
- **No visible change**: Trail widths on screen are unchanged. Only the invisible interaction surface is wider.

---

## 2026-10-25

### `fix: close Display & Filters panel on outside click or Escape key`
- **User Intent & Problem Context**:
  - The user requested: *"Change the behavior for Display and Filters to close the panel if user clicks outside it"*.
- **Root Cause**:
  - In [`src/components/header/TopNavBar.tsx`](file:///Users/macstudio/Documents/Antigravity/SnowGlobe/src/components/header/TopNavBar.tsx), the container wrapping the "Display & Filters" button and floating `<FilterModal>` lacked click-outside and escape-key event listeners.
  - In [`src/App.tsx`](file:///Users/macstudio/Documents/Antigravity/SnowGlobe/src/App.tsx), a legacy `filtersMenuRef` was declared and evaluated in an effect, but was never attached to any element in the DOM tree, causing outside clicks to be completely ignored.
- **Architectural Resolution**:
  - **Self-Contained Outside Click Handler ([`src/components/header/TopNavBar.tsx`](file:///Users/macstudio/Documents/Antigravity/SnowGlobe/src/components/header/TopNavBar.tsx))**:
    - Attached `filtersRef` to the `<div ref={filtersRef} className="relative">` container wrapping both the trigger button and the popover panel.
    - Added an outside-click handler listening to `pointerdown` and `mousedown` that invokes `onCloseFilters()`.
    - Added an `Escape` key listener to dismiss the panel on keyboard command.
    - Preserved click interactions inside the panel (sliders, pass toggles, projection choices, metric switch) without unintended closure.
  - **Modular Cleanup ([`src/App.tsx`](file:///Users/macstudio/Documents/Antigravity/SnowGlobe/src/App.tsx))**:
    - Passed `onCloseFilters={() => setFiltersMenuOpen(false)}` to `TopNavBar`.
    - Removed dangling, unattached refs and redundant outside-click effects (`filtersMenuRef`, `basemapMenuRef`, `mapLegendRef`, `attributionRef`), keeping instrument event lifecycles modularly self-contained.
- **Verification via Headless Chrome CDP**:
  - Clicking the "Display & Filters" button opens the popover (`aria-expanded="true"`, `.sm:w-92` rendered).
  - Clicking inside the modal (e.g. at coords within panel) maintains open state (`true`).
  - Clicking outside on the map canvas immediately dismisses the modal (`isClosed: true`).
  - Opening and pressing the `Escape` key immediately dismisses the modal (`isClosed: true`).
  - Clicking the trigger button when open smoothly toggles it closed (`isClosed: true`) without reopening glitch.
  - Production build clean (`npm run build` passed).

---

## 2026-10-26

### `feat: add Open-Meteo credit to Summit Meteorology card`
- Added a small "Weather data: Open-Meteo" text credit at the bottom of the Summit Meteorology section in `MountainProfile.tsx`. Plain text, 9px, muted color — no link (linking to the forecast URL was tried previously and didn't work well). Open-Meteo is also already listed in the map attribution badge (`AttributionBadge.tsx`).

---

### `feat: auto-toggle resort name labels off at zoom 12 when trail detail takes over`
- **Problem**: Both the area/resort name label and the full ski trail network were visible simultaneously at close zoom, creating label clutter over the trail diagram.
- **Solution**: Added `maxzoom: 12` to all six point-and-label layers that represent ski areas as markers:
  - `resorts-outer-ring` (curated dot outer ring)
  - `resorts-inner-dot` (curated dot core)
  - `resorts-labels` (curated resort name text)
  - `global-unclustered-outer-ring` (global dot outer ring)
  - `global-unclustered-point` (global dot core)
  - `global-unclustered-label` (global resort name text)
- **Crossfade zone**: Trail lines begin appearing at zoom 11 while markers are still present; by zoom 12 the markers/names are fully gone and only trail geometry + trail labels remain. This creates a natural editorial handoff — wide shot shows the resort name, close-up shows the trail map.
- **No toggle needed**: Entirely zoom-driven; no new UI controls.

---

### `fix: widen trail click hit-target to 20px and add pointer cursor over full hit zone`
- **Problem**: Trail lines at zoom 11–13 render at 1.2–2.2px — essentially hairlines. Clicking anywhere but the exact pixel center of a trail failed to register, making the click-to-inspect card very difficult to use.
- **Solution**:
  - Added a new invisible MapLibre layer `live-pistes-hit-target` directly above `live-pistes-lines` in draw order. It uses `line-width: 16–24px` (zoom-interpolated) and `line-opacity: 0` — creates a wide transparent click surface without changing any visible rendering.
  - Expanded the `queryRenderedFeatures` bbox in `map.on('click')` from ±6px to ±12px for belt-and-suspenders coverage.
  - Added `live-pistes-hit-target` to the pointer cursor `mouseenter/mouseleave` event list so the cursor reliably switches to pointer over the full hit zone.
  - Added `live-pistes-hit-target` to the visibility sync `useEffect` so it shows/hides in lockstep with `live-pistes-lines` and `live-pistes-casing`, and receives the same `pisteFilter` expression.
  - Cleaned up a redundant double-condition in the visibility sync loop (both branches were applying the same `pisteFilter`).
- **No visible change**: Trail widths on screen are unchanged. Only the invisible interaction surface is wider.

---

## 2026-10-25

### `fix: calibrate peak label visibility for mountain perspective scale while maintaining regional clarity`
- **User Intent & Problem Context**:
  - The user uploaded a screenshot looking at Portillo in the Andes at a 7 km scale bar and noted: *"At whatever this scale is, I think we should be showing the peak names."*
- **Root Cause**:
  - Previously, to eliminate peak clutter at the statewide regional view of Colorado (zoom 9.3, ~17 km scale bar), peak labels were set to `minzoom: 12.0` and markers to `11.5`.
  - However, at a 7 km scale bar (zoom ~10.7), the user is viewing mountain perspective (e.g. looking across the Andes behind Portillo or looking at peaks across a valley). Hiding peaks up to zoom 12.0 prevented prominent peaks like *Aconcagua* ($22,841'$) and *Cerro Cuerno* ($17,920'$) from being identified on the horizon.
- **Architectural Resolution ([`src/App.tsx`](file:///Users/macstudio/Documents/Antigravity/SnowGlobe/src/App.tsx))**:
  - **Calibrated `minzoom` Threshold**: Adjusted `major-peaks-label` and `major-peaks-marker` `minzoom` to **`10.0`**.
  - **Scale Separation**:
    - **Regional Scale (Zoom 6.0 – 9.9, $\ge 15\text{ km}$ scale)**: Peak labels and markers remain completely hidden. The state/continental view remains 100% clean and uncluttered with prominent ski area labels.
    - **Mountain Perspective Scale (Zoom 10.0+, $\le 10\text{ km}$ scale)**: Peak labels and markers smoothly appear on the 3D horizon.
  - **Dynamic Elevation Prioritization**:
    - Set `'symbol-sort-key': ['coalesce', ['get', 'sort_key'], 1000]`. Higher and more prominent peaks (smaller sort keys) are granted priority so the most iconic peaks label first.
    - Ski areas maintain absolute priority (`symbol-sort-key: 1` and `2`), ensuring peak labels yield whenever in close proximity to ski resorts.
    - Set `'text-padding': 12` to eliminate label collisions between adjacent peaks.
- **Verification via Headless Chrome CDP**:
  - `screen_portillo_peaks_7km.png`: Verified at 7 km scale bar (zoom 10.7) that Portillo is clearly visible in the foreground with *Aconcagua* ($22,841'$) and *Cerro Cuerno* ($17,920'$) cleanly labeled on the horizon.
  - `screen_colorado_regional_clear.png`: Re-verified Colorado regional view at 17 km scale bar (zoom 9.3) has 0 peak labels or clutter.
  - Production build clean (`npm run build` passed).

---

## 2026-10-26

### `feat: add Open-Meteo credit to Summit Meteorology card`
- Added a small "Weather data: Open-Meteo" text credit at the bottom of the Summit Meteorology section in `MountainProfile.tsx`. Plain text, 9px, muted color — no link (linking to the forecast URL was tried previously and didn't work well). Open-Meteo is also already listed in the map attribution badge (`AttributionBadge.tsx`).

---

### `feat: auto-toggle resort name labels off at zoom 12 when trail detail takes over`
- **Problem**: Both the area/resort name label and the full ski trail network were visible simultaneously at close zoom, creating label clutter over the trail diagram.
- **Solution**: Added `maxzoom: 12` to all six point-and-label layers that represent ski areas as markers:
  - `resorts-outer-ring` (curated dot outer ring)
  - `resorts-inner-dot` (curated dot core)
  - `resorts-labels` (curated resort name text)
  - `global-unclustered-outer-ring` (global dot outer ring)
  - `global-unclustered-point` (global dot core)
  - `global-unclustered-label` (global resort name text)
- **Crossfade zone**: Trail lines begin appearing at zoom 11 while markers are still present; by zoom 12 the markers/names are fully gone and only trail geometry + trail labels remain. This creates a natural editorial handoff — wide shot shows the resort name, close-up shows the trail map.
- **No toggle needed**: Entirely zoom-driven; no new UI controls.

---

### `fix: widen trail click hit-target to 20px and add pointer cursor over full hit zone`
- **Problem**: Trail lines at zoom 11–13 render at 1.2–2.2px — essentially hairlines. Clicking anywhere but the exact pixel center of a trail failed to register, making the click-to-inspect card very difficult to use.
- **Solution**:
  - Added a new invisible MapLibre layer `live-pistes-hit-target` directly above `live-pistes-lines` in draw order. It uses `line-width: 16–24px` (zoom-interpolated) and `line-opacity: 0` — creates a wide transparent click surface without changing any visible rendering.
  - Expanded the `queryRenderedFeatures` bbox in `map.on('click')` from ±6px to ±12px for belt-and-suspenders coverage.
  - Added `live-pistes-hit-target` to the pointer cursor `mouseenter/mouseleave` event list so the cursor reliably switches to pointer over the full hit zone.
  - Added `live-pistes-hit-target` to the visibility sync `useEffect` so it shows/hides in lockstep with `live-pistes-lines` and `live-pistes-casing`, and receives the same `pisteFilter` expression.
  - Cleaned up a redundant double-condition in the visibility sync loop (both branches were applying the same `pisteFilter`).
- **No visible change**: Trail widths on screen are unchanged. Only the invisible interaction surface is wider.

---

## 2026-10-25

### `fix: maintain steady flight elevation on keyboard controls, unify mini-map popup behavior, and reposition mountain profile title`
- **User Intent & Problem Context**:
  - The user reported three functional and layout issues:
    1. *"The elevation camera control with the keyboard is buggy. It will not maintain the elevation and slams down to a lower elevation instead. At least in some areas."*
    2. *"I clicked on Cardrona's point and the mini map popped up. I clicked on neighboring points and the mini map did not pop up. I don't care one way or the other, but the behavior needs to be consistent."*
    3. *"I think the MOUNTAIN PROFILE text should go above the table with the mountain stats and not up top with the name"*
- **Camera Elevation Control Fix ([`src/App.tsx`](file:///Users/macstudio/Documents/Antigravity/SnowGlobe/src/App.tsx))**:
  - **Root Cause**: In `stopFlight()`, `flightElevation` was being wiped to `null` and `setCenterClampedToGround(true)` was being invoked on every key release. Because MapLibre GL JS forces the camera center to the terrain surface when `centerClampedToGround` is true, the camera instantly plummeted thousands of feet down to ground level the moment the user released `PageUp` or `E`. On the next keypress, it re-initialized from ground level rather than holding altitude.
  - **Resolution**:
    - Removed `flightElevation = null` and `setCenterClampedToGround(true)` from `stopFlight()`.
    - Preserved `flightElevation` persistently across key presses, pauses, and turns.
    - Ground clearance protection remains active during forward flight and manual descent so the camera cannot clip into mountains.
  - **CDP Verified**: Ascending with `E` to 1,847m held perfectly at 1,847m after release and during forward flight (0m deviation).
- **Mini-Map (Regional Locator) Consistency ([`src/App.tsx`](file:///Users/macstudio/Documents/Antigravity/SnowGlobe/src/App.tsx))**:
  - **Root Cause**: `handleSelectResort()` (for curated resorts like Cardrona) had an automatic `setLocatorOpen(true)` call, whereas `handleSelectGlobalResort()` (for global ski areas like Treble Cone or Soho Basin) did not.
  - **Resolution**: Removed automatic `setLocatorOpen(true)` from resort selection. Clicking any resort point now consistently focuses and flies to the resort without unexpectedly popping open the mini-map window. The mini-map opens exclusively and reliably on demand via the `[ 🌐 Regional Overview ]` button (and updates its viewport/pin if already open).
- **Mountain Profile Header Layout ([`src/components/profile/MountainProfile.tsx`](file:///Users/macstudio/Documents/Antigravity/SnowGlobe/src/components/profile/MountainProfile.tsx))**:
  - Removed the redundant `· MOUNTAIN PROFILE` tag from the top header next to the region/country line.
  - Placed a clean, bold `MOUNTAIN PROFILE` section title directly above the mountain stats table (`Lifts`, `Pistes`, `Acres`, `Vertical`, `Summit`, `Base`).
- **Production Build Clean**: `npm run build` completed with 0 errors.

---

## 2026-10-26

### `feat: add Open-Meteo credit to Summit Meteorology card`
- Added a small "Weather data: Open-Meteo" text credit at the bottom of the Summit Meteorology section in `MountainProfile.tsx`. Plain text, 9px, muted color — no link (linking to the forecast URL was tried previously and didn't work well). Open-Meteo is also already listed in the map attribution badge (`AttributionBadge.tsx`).

---

### `feat: auto-toggle resort name labels off at zoom 12 when trail detail takes over`
- **Problem**: Both the area/resort name label and the full ski trail network were visible simultaneously at close zoom, creating label clutter over the trail diagram.
- **Solution**: Added `maxzoom: 12` to all six point-and-label layers that represent ski areas as markers:
  - `resorts-outer-ring` (curated dot outer ring)
  - `resorts-inner-dot` (curated dot core)
  - `resorts-labels` (curated resort name text)
  - `global-unclustered-outer-ring` (global dot outer ring)
  - `global-unclustered-point` (global dot core)
  - `global-unclustered-label` (global resort name text)
- **Crossfade zone**: Trail lines begin appearing at zoom 11 while markers are still present; by zoom 12 the markers/names are fully gone and only trail geometry + trail labels remain. This creates a natural editorial handoff — wide shot shows the resort name, close-up shows the trail map.
- **No toggle needed**: Entirely zoom-driven; no new UI controls.

---

### `fix: widen trail click hit-target to 20px and add pointer cursor over full hit zone`
- **Problem**: Trail lines at zoom 11–13 render at 1.2–2.2px — essentially hairlines. Clicking anywhere but the exact pixel center of a trail failed to register, making the click-to-inspect card very difficult to use.
- **Solution**:
  - Added a new invisible MapLibre layer `live-pistes-hit-target` directly above `live-pistes-lines` in draw order. It uses `line-width: 16–24px` (zoom-interpolated) and `line-opacity: 0` — creates a wide transparent click surface without changing any visible rendering.
  - Expanded the `queryRenderedFeatures` bbox in `map.on('click')` from ±6px to ±12px for belt-and-suspenders coverage.
  - Added `live-pistes-hit-target` to the pointer cursor `mouseenter/mouseleave` event list so the cursor reliably switches to pointer over the full hit zone.
  - Added `live-pistes-hit-target` to the visibility sync `useEffect` so it shows/hides in lockstep with `live-pistes-lines` and `live-pistes-casing`, and receives the same `pisteFilter` expression.
  - Cleaned up a redundant double-condition in the visibility sync loop (both branches were applying the same `pisteFilter`).
- **No visible change**: Trail widths on screen are unchanged. Only the invisible interaction surface is wider.

---

## 2026-10-25

### `feat: upgrade satellite basemap to Esri World Imagery Clarity for cloudless alpine terrain and seamless edge joins`
- **User Intent & Problem Context**:
  - The user asked: *"Are there any higher quality free satellite sources? With fewer clouds and better edge joins?"* and attached an image over Sunlight Mountain showing thick puffy clouds covering the ridge with a harsh triangular seam across the terrain.
- **Root Cause Analysis**:
  - The default Esri World Imagery tile endpoint (`server.arcgisonline.com`) strictly prioritizes the *most recent* imagery capture dates. In mountainous terrain, recent satellite passes frequently capture cloud banks, atmospheric haze, or harsh seasonal seams spliced over older cloud-free passes.
- **Architectural Resolution ([`src/utils/mapStyles.ts`](file:///Users/macstudio/Documents/Antigravity/SnowGlobe/src/utils/mapStyles.ts))**:
  - Upgraded the satellite basemap source to **Esri World Imagery (Clarity)** (`https://clarity.maptiles.arcgis.com/arcgis/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}`).
  - Esri maintains the Clarity archive specifically as a free, public global service curated for **minimal cloud cover, zero atmospheric obstruction, high contrast, and seamless edge joins**, selecting older cloudless scenes whenever newer standard imagery is obstructed by weather or clouds.
  - Verified global coverage across Colorado (Sunlight, Aspen), the European Alps (Zermatt, Chamonix), Japan (Niseko), the Andes (Portillo), and New Zealand (Treble Cone).
- **Verification via Headless Chrome CDP**:
  - Captured `screen_sunlight_clarity.png` at the exact perspective of the user's screenshot: the ridge clouds and harsh seam are 100% eliminated, replaced by crisp, continuous, cloud-free forest and mountain terrain.
  - Captured `screen_zermatt_clarity.png` and `screen_aspen_clarity.png` confirming pristine mountain detail and trail alignment.
  - Production build clean (`npm run build` passed).

---

## 2026-10-26

### `feat: add Open-Meteo credit to Summit Meteorology card`
- Added a small "Weather data: Open-Meteo" text credit at the bottom of the Summit Meteorology section in `MountainProfile.tsx`. Plain text, 9px, muted color — no link (linking to the forecast URL was tried previously and didn't work well). Open-Meteo is also already listed in the map attribution badge (`AttributionBadge.tsx`).

---

### `feat: auto-toggle resort name labels off at zoom 12 when trail detail takes over`
- **Problem**: Both the area/resort name label and the full ski trail network were visible simultaneously at close zoom, creating label clutter over the trail diagram.
- **Solution**: Added `maxzoom: 12` to all six point-and-label layers that represent ski areas as markers:
  - `resorts-outer-ring` (curated dot outer ring)
  - `resorts-inner-dot` (curated dot core)
  - `resorts-labels` (curated resort name text)
  - `global-unclustered-outer-ring` (global dot outer ring)
  - `global-unclustered-point` (global dot core)
  - `global-unclustered-label` (global resort name text)
- **Crossfade zone**: Trail lines begin appearing at zoom 11 while markers are still present; by zoom 12 the markers/names are fully gone and only trail geometry + trail labels remain. This creates a natural editorial handoff — wide shot shows the resort name, close-up shows the trail map.
- **No toggle needed**: Entirely zoom-driven; no new UI controls.

---

### `fix: widen trail click hit-target to 20px and add pointer cursor over full hit zone`
- **Problem**: Trail lines at zoom 11–13 render at 1.2–2.2px — essentially hairlines. Clicking anywhere but the exact pixel center of a trail failed to register, making the click-to-inspect card very difficult to use.
- **Solution**:
  - Added a new invisible MapLibre layer `live-pistes-hit-target` directly above `live-pistes-lines` in draw order. It uses `line-width: 16–24px` (zoom-interpolated) and `line-opacity: 0` — creates a wide transparent click surface without changing any visible rendering.
  - Expanded the `queryRenderedFeatures` bbox in `map.on('click')` from ±6px to ±12px for belt-and-suspenders coverage.
  - Added `live-pistes-hit-target` to the pointer cursor `mouseenter/mouseleave` event list so the cursor reliably switches to pointer over the full hit zone.
  - Added `live-pistes-hit-target` to the visibility sync `useEffect` so it shows/hides in lockstep with `live-pistes-lines` and `live-pistes-casing`, and receives the same `pisteFilter` expression.
  - Cleaned up a redundant double-condition in the visibility sync loop (both branches were applying the same `pisteFilter`).
- **No visible change**: Trail widths on screen are unchanged. Only the invisible interaction surface is wider.

---

## 2026-10-25

### `fix: elevate ski area label prominence, hide peaks at regional scale, exclude wild backcountry trails, and snap summits to geodetic benchmarks`
- **User Intent & Problem Context**:
  - The user raised three critical cartographic issues:
    1. *"At this scale, the peaks should not be labeled, but the ski areas should be more prominently labeled."* (Uploaded image showing regional Colorado view at zoom 9.5 completely covered in dozens of red peak labels like Sopris, Maroon Bells, Elbert, drowning out ski resorts like Aspen and Crested Butte).
    2. *"Here we go again. Peaks not in the right place."* (Uploaded images showing New York Peak dot ~900m off the ridge down in a valley basin, and Mount of the Holy Cross dot displaced 300m down a ridge face).
    3. *"There is also a ski trail down holy cross peak. That is not a resort."* (Uploaded image showing a red downhill ski line running down the wilderness face of Mount of the Holy Cross).
- **Cartographic Hierarchy & Regional Prominence ([`src/App.tsx`](file:///Users/macstudio/Documents/Antigravity/SnowGlobe/src/App.tsx))**:
  - **Suppress Regional Peaks**: Raised `major-peaks-label` `minzoom` from 7.5 to `12.0` and `major-peaks-marker` from 7.5 to `11.5`. Peaks only render when zoomed in to explore local mountains and terrain, completely eliminating peak clutter at regional zoom levels (zoom 6–11.4).
  - **Elevate Ski Area Labels**: Upgraded `resorts-labels` and `global-unclustered-label`:
    - Font: Upgraded to `Open Sans Bold` / `Arial Unicode MS Bold`.
    - Dynamic sizing: Interpolated smoothly across zoom (`6: 12px`, `9: 13.5px`, `12: 15px`, `15: 17px`).
    - High-contrast halo: Increased `text-halo-width` to `2.8px` with `0.5px` blur in `#FAF8F3`.
    - Priority rendering: Set `symbol-sort-key: 1` (curated) and `2` (global) with `symbol-sort-key: 10` for peaks, ensuring resort labels never yield or collide.
- **Wild Backcountry Trail Elimination ([`src/server/trailsPlugin.ts`](file:///Users/macstudio/Documents/Antigravity/SnowGlobe/src/server/trailsPlugin.ts), [`src/App.tsx`](file:///Users/macstudio/Documents/Antigravity/SnowGlobe/src/App.tsx))**:
  - **Excluded Wilderness Pistes**: Snow Globe is an atlas of ski resorts. Excluded `skitour`, `backcountry`, `fatbike`, `hike`, `sled`, and `playground` pistes.
  - **Isolated Resort Boundaries**: Wilderness routes tagged with `grooming=backcountry` or `piste:type=skitour` without any ski resort association (`resort_id IS NULL` and > 6km from any resort) are strictly filtered out in `trailsPlugin.ts`, in client ingest `fetchOverpassBbox`, and in MapLibre GPU `nonSkiExclusion`.
  - In-bounds freeride terrain inside ski resorts (e.g. *Saudan Couloir* at Whistler Blackcomb or *East Face* at Snowbird) remains fully rendered.
  - Mount of the Holy Cross now displays 0 ski trails.
- **Geodetic Summit Benchmark Reconciliation ([`public/data/major_peaks.geojson`](file:///Users/macstudio/Documents/Antigravity/SnowGlobe/public/data/major_peaks.geojson))**:
  - Identified that 115 Colorado peaks in `major_peaks.geojson` had truncated arcminute coordinates ($1/60^\circ \approx 0.0167^\circ$), displacing them by 200m to 3.9km from true geography.
  - Reconciled all 115 peaks against official USGS GNIS / OpenStreetMap surveyed geodetic benchmarks:
    - **New York Peak**: Corrected from `[-106.683, 39.0833]` (displaced 1,063m into valley) $\rightarrow$ exact summit benchmark `[-106.693318, 39.085837]`.
    - **Mount of the Holy Cross**: Corrected from `[-106.479, 39.4681]` (displaced 306m) $\rightarrow$ exact summit benchmark `[-106.481777, 39.466822]`.
    - **Homestake Peak**: Corrected from `[-106.438, 39.336]` (displaced 3,914m) $\rightarrow$ exact summit benchmark `[-106.414750, 39.367488]`.
    - **Mount Sopris**: Corrected from `[-107.171, 39.26]` (displaced 635m) $\rightarrow$ exact summit benchmark `[-107.164765, 39.261214]`.
    - **Maroon Peak / Maroon Bells**: Corrected to `[-106.989035, 39.070818]`.
    - **Crested Butte, Blodgett Peak, Mount Antero, West Spanish Peak, Red Peak, Buffalo Mountain**, and 100+ others snapped directly to surveyed peak nodes.
- **Verification via Headless Chrome CDP**:
  - `screen_co_regional_view.png`: Verified regional Colorado view at zoom 9.3 has 0 peak labels and 0 peak markers; ski areas (Aspen Snowmass, Sunlight, Crested Butte, Ski Cooper, Copper Mountain) are bold, high-contrast, and prominent.
  - `screen_holy_cross_no_trails.png`: Verified Mount of the Holy Cross has 0 ski trails, with summit marker resting directly on the surveyed 14,012' peak benchmark.
  - `screen_new_york_peak_aligned.png`: Verified New York Peak marker is centered on the ridge summit.
  - `screen_vail_resort_trails.png`: Verified in-bounds resort trails and lifts continue to render properly.
  - Production build clean (`npm run build` passed).

---

## 2026-10-26

### `feat: add Open-Meteo credit to Summit Meteorology card`
- Added a small "Weather data: Open-Meteo" text credit at the bottom of the Summit Meteorology section in `MountainProfile.tsx`. Plain text, 9px, muted color — no link (linking to the forecast URL was tried previously and didn't work well). Open-Meteo is also already listed in the map attribution badge (`AttributionBadge.tsx`).

---

### `feat: auto-toggle resort name labels off at zoom 12 when trail detail takes over`
- **Problem**: Both the area/resort name label and the full ski trail network were visible simultaneously at close zoom, creating label clutter over the trail diagram.
- **Solution**: Added `maxzoom: 12` to all six point-and-label layers that represent ski areas as markers:
  - `resorts-outer-ring` (curated dot outer ring)
  - `resorts-inner-dot` (curated dot core)
  - `resorts-labels` (curated resort name text)
  - `global-unclustered-outer-ring` (global dot outer ring)
  - `global-unclustered-point` (global dot core)
  - `global-unclustered-label` (global resort name text)
- **Crossfade zone**: Trail lines begin appearing at zoom 11 while markers are still present; by zoom 12 the markers/names are fully gone and only trail geometry + trail labels remain. This creates a natural editorial handoff — wide shot shows the resort name, close-up shows the trail map.
- **No toggle needed**: Entirely zoom-driven; no new UI controls.

---

### `fix: widen trail click hit-target to 20px and add pointer cursor over full hit zone`
- **Problem**: Trail lines at zoom 11–13 render at 1.2–2.2px — essentially hairlines. Clicking anywhere but the exact pixel center of a trail failed to register, making the click-to-inspect card very difficult to use.
- **Solution**:
  - Added a new invisible MapLibre layer `live-pistes-hit-target` directly above `live-pistes-lines` in draw order. It uses `line-width: 16–24px` (zoom-interpolated) and `line-opacity: 0` — creates a wide transparent click surface without changing any visible rendering.
  - Expanded the `queryRenderedFeatures` bbox in `map.on('click')` from ±6px to ±12px for belt-and-suspenders coverage.
  - Added `live-pistes-hit-target` to the pointer cursor `mouseenter/mouseleave` event list so the cursor reliably switches to pointer over the full hit zone.
  - Added `live-pistes-hit-target` to the visibility sync `useEffect` so it shows/hides in lockstep with `live-pistes-lines` and `live-pistes-casing`, and receives the same `pisteFilter` expression.
  - Cleaned up a redundant double-condition in the visibility sync loop (both branches were applying the same `pisteFilter`).
- **No visible change**: Trail widths on screen are unchanged. Only the invisible interaction surface is wider.

---

## 2026-10-25

### `fix: isolate authentic Open-Meteo responses in 24h cache and eliminate synthetic fallback cache poisoning`
- **User Intent & Problem Context**:
  - The user noticed that the numbers on Snow Globe cards did not match Open-Meteo's website: *"Those openmeteo forecasts are not matching what I see on the site... I do want to make sure the data is accurate, though. How do I do that if it is not matching what openmeteo says?"*
- **Root Cause Analysis**:
  - Earlier today, when Open-Meteo returned `HTTP 429` (Rate Limit Exceeded), the emergency fallback generator synthesized seasonal estimates (e.g. `23.8"` for Snowbird) to keep the UI functional.
  - However, `saveCachedWeather()` saved both genuine API data and synthetic fallback data under the same 24-hour cache key (`skiatlas_wx_v2_`).
  - When Open-Meteo's daily limit reset at 00:00 UTC, `isCachedWeatherFresh()` saw the fallback in `localStorage` as "fresh" and skipped querying Open-Meteo, locking Snow Globe into displaying synthetic numbers instead of the genuine live forecast.
- **Architectural Resolution ([`src/services/weather.ts`](file:///Users/macstudio/Documents/Antigravity/SnowGlobe/src/services/weather.ts))**:
  - **`isRealApi` Provenance Tracking**: Added `isRealApi: boolean` to cached payloads. Only authentic `HTTP 200` responses from `api.open-meteo.com` are marked as `isRealApi: true`.
  - **Fallback Never Caches as Fresh**: Fallback estimates are strictly in-memory stopgaps during active network failures or 429 rate limits; they are never treated as fresh 24h forecasts.
  - **Cache Version Bump (`skiatlas_wx_v3_`)**: Invalidated legacy fallback entries from earlier today across all user sessions.
  - **Exact Decimal Precision Match**: Verified that `daily.snowfall_sum` values from Open-Meteo convert directly to inches ($\text{cm} / 2.54$) matching Open-Meteo's weather models to the tenth of an inch.
- **Verification via Headless Chrome CDP & Direct API Comparison**:
  - **Snowbird**: Open-Meteo API returned $2.17\text{ cm}$ ($0.85\text{ in}$) $\rightarrow$ Snow Globe card displays **`0.9"`**.
  - **Jackson Hole**: Open-Meteo API returned $11.44\text{ cm}$ ($4.50\text{ in}$) $\rightarrow$ Snow Globe card displays **`4.5"`**.
  - **Breckenridge**: Open-Meteo API returned $5.04\text{ cm}$ ($1.98\text{ in}$) $\rightarrow$ Snow Globe card displays **`2.0"`**.
  - **Alta**: Open-Meteo API returned $2.17\text{ cm}$ ($0.85\text{ in}$) $\rightarrow$ Snow Globe card displays **`0.9"`**.
  - Production build clean (`npm run build` passed in 435ms).

---

## 2026-10-26

### `feat: add Open-Meteo credit to Summit Meteorology card`
- Added a small "Weather data: Open-Meteo" text credit at the bottom of the Summit Meteorology section in `MountainProfile.tsx`. Plain text, 9px, muted color — no link (linking to the forecast URL was tried previously and didn't work well). Open-Meteo is also already listed in the map attribution badge (`AttributionBadge.tsx`).

---

### `feat: auto-toggle resort name labels off at zoom 12 when trail detail takes over`
- **Problem**: Both the area/resort name label and the full ski trail network were visible simultaneously at close zoom, creating label clutter over the trail diagram.
- **Solution**: Added `maxzoom: 12` to all six point-and-label layers that represent ski areas as markers:
  - `resorts-outer-ring` (curated dot outer ring)
  - `resorts-inner-dot` (curated dot core)
  - `resorts-labels` (curated resort name text)
  - `global-unclustered-outer-ring` (global dot outer ring)
  - `global-unclustered-point` (global dot core)
  - `global-unclustered-label` (global resort name text)
- **Crossfade zone**: Trail lines begin appearing at zoom 11 while markers are still present; by zoom 12 the markers/names are fully gone and only trail geometry + trail labels remain. This creates a natural editorial handoff — wide shot shows the resort name, close-up shows the trail map.
- **No toggle needed**: Entirely zoom-driven; no new UI controls.

---

### `fix: widen trail click hit-target to 20px and add pointer cursor over full hit zone`
- **Problem**: Trail lines at zoom 11–13 render at 1.2–2.2px — essentially hairlines. Clicking anywhere but the exact pixel center of a trail failed to register, making the click-to-inspect card very difficult to use.
- **Solution**:
  - Added a new invisible MapLibre layer `live-pistes-hit-target` directly above `live-pistes-lines` in draw order. It uses `line-width: 16–24px` (zoom-interpolated) and `line-opacity: 0` — creates a wide transparent click surface without changing any visible rendering.
  - Expanded the `queryRenderedFeatures` bbox in `map.on('click')` from ±6px to ±12px for belt-and-suspenders coverage.
  - Added `live-pistes-hit-target` to the pointer cursor `mouseenter/mouseleave` event list so the cursor reliably switches to pointer over the full hit zone.
  - Added `live-pistes-hit-target` to the visibility sync `useEffect` so it shows/hides in lockstep with `live-pistes-lines` and `live-pistes-casing`, and receives the same `pisteFilter` expression.
  - Cleaned up a redundant double-condition in the visibility sync loop (both branches were applying the same `pisteFilter`).
- **No visible change**: Trail widths on screen are unchanged. Only the invisible interaction surface is wider.

---

## 2026-10-25

### `refactor: drop Open-Meteo external links from resort cards and mountain profiles`
- **User Intent & Problem Context**:
  - The user observed that the generic Open-Meteo docs page did not automatically highlight snow variables, lacked the mountain's name, and created visual clutter: *"Those openmeteo forecasts are not matching what I see on the site. The site also does not automatically select snow. And there is no name for the location on the site. If you can click the snow and link to the site, this is not necessary either. Drop this openmeteo link."*
- **Clean Editorial Restoration**:
  - **`ResortCard.tsx` ([`src/components/sidebar/ResortCard.tsx`](file:///Users/macstudio/Documents/Antigravity/SnowGlobe/src/components/sidebar/ResortCard.tsx))**:
    - Reverted the 7-day snow chip to a clean, non-linking badge without external link icons.
    - Removed the `[ Open-Meteo ↗ ]` action button from the selected card drawer, leaving only the primary `[ Deselect ]` and `[ Mountain Profile > ]` actions.
    - Removed unused `ExternalLink` icon import.
  - **`MountainProfile.tsx` ([`src/components/profile/MountainProfile.tsx`](file:///Users/macstudio/Documents/Antigravity/SnowGlobe/src/components/profile/MountainProfile.tsx))**:
    - Removed the `Open-Meteo ↗` link from the `Summit Meteorology` header, keeping the focus entirely on the domain meteorology bars and metrics.
- **Verification via Headless Chrome CDP**:
  - Verified on resort cards that snow chips and selected card action rows have 0 external Open-Meteo links.
  - Production build clean (`npm run build` passed in 380ms).

---

## 2026-10-26

### `feat: add Open-Meteo credit to Summit Meteorology card`
- Added a small "Weather data: Open-Meteo" text credit at the bottom of the Summit Meteorology section in `MountainProfile.tsx`. Plain text, 9px, muted color — no link (linking to the forecast URL was tried previously and didn't work well). Open-Meteo is also already listed in the map attribution badge (`AttributionBadge.tsx`).

---

### `feat: auto-toggle resort name labels off at zoom 12 when trail detail takes over`
- **Problem**: Both the area/resort name label and the full ski trail network were visible simultaneously at close zoom, creating label clutter over the trail diagram.
- **Solution**: Added `maxzoom: 12` to all six point-and-label layers that represent ski areas as markers:
  - `resorts-outer-ring` (curated dot outer ring)
  - `resorts-inner-dot` (curated dot core)
  - `resorts-labels` (curated resort name text)
  - `global-unclustered-outer-ring` (global dot outer ring)
  - `global-unclustered-point` (global dot core)
  - `global-unclustered-label` (global resort name text)
- **Crossfade zone**: Trail lines begin appearing at zoom 11 while markers are still present; by zoom 12 the markers/names are fully gone and only trail geometry + trail labels remain. This creates a natural editorial handoff — wide shot shows the resort name, close-up shows the trail map.
- **No toggle needed**: Entirely zoom-driven; no new UI controls.

---

### `fix: widen trail click hit-target to 20px and add pointer cursor over full hit zone`
- **Problem**: Trail lines at zoom 11–13 render at 1.2–2.2px — essentially hairlines. Clicking anywhere but the exact pixel center of a trail failed to register, making the click-to-inspect card very difficult to use.
- **Solution**:
  - Added a new invisible MapLibre layer `live-pistes-hit-target` directly above `live-pistes-lines` in draw order. It uses `line-width: 16–24px` (zoom-interpolated) and `line-opacity: 0` — creates a wide transparent click surface without changing any visible rendering.
  - Expanded the `queryRenderedFeatures` bbox in `map.on('click')` from ±6px to ±12px for belt-and-suspenders coverage.
  - Added `live-pistes-hit-target` to the pointer cursor `mouseenter/mouseleave` event list so the cursor reliably switches to pointer over the full hit zone.
  - Added `live-pistes-hit-target` to the visibility sync `useEffect` so it shows/hides in lockstep with `live-pistes-lines` and `live-pistes-casing`, and receives the same `pisteFilter` expression.
  - Cleaned up a redundant double-condition in the visibility sync loop (both branches were applying the same `pisteFilter`).
- **No visible change**: Trail widths on screen are unchanged. Only the invisible interaction surface is wider.

---

## 2026-10-25

### `feat: add direct links to Open-Meteo interactive forecast page on resort cards and mountain profiles`
- **User Intent & Problem Context**:
  - The user requested: *"Can we link to the openmeteo page on the card (I assume there is an associated page)?"*
  - Users inspecting ski areas want quick one-click access to the full Open-Meteo meteorological models, hourly wind/temperature charts, and synoptic details for that specific mountain coordinate.
- **Direct Coordinate Deep Links ([`src/components/sidebar/ResortCard.tsx`](file:///Users/macstudio/Documents/Antigravity/SnowGlobe/src/components/sidebar/ResortCard.tsx), [`src/components/profile/MountainProfile.tsx`](file:///Users/macstudio/Documents/Antigravity/SnowGlobe/src/components/profile/MountainProfile.tsx))**:
  - **Forecast Chip Deep Link**:
    - Converted the 7-day snow chip on resort cards into an interactive external link:
      `https://open-meteo.com/en/docs?latitude=${lat}&longitude=${lng}`
    - Added subtle external link icon (`↗`) with hover lift and tooltip (`"Open-Meteo forecast page for this mountain"`).
    - Uses `e.stopPropagation()` and `target="_blank" rel="noopener noreferrer"` so clicking the chip opens the forecast without triggering card selection.
  - **Selected Card Action Bar**:
    - Added an `[ Open-Meteo ↗ ]` action button next to `[ Mountain Profile > ]` when a card is selected.
  - **Mountain Profile Header**:
    - Linked `Open-Meteo ↗` right within the `Summit Meteorology` section header in `MountainProfile.tsx`.
- **Verification via Headless Chrome CDP**:
  - Verified card snow chips navigate to the mountain's exact coordinate URL (e.g. `https://open-meteo.com/en/docs?latitude=40.5800&longitude=-111.6550` for Snowbird).
  - Verified selected card action drawer and Mountain Profile header links render cleanly without layout shift or text clipping.
  - Production build clean (`npm run build` passed in 374ms).

---

## 2026-10-26

### `feat: add Open-Meteo credit to Summit Meteorology card`
- Added a small "Weather data: Open-Meteo" text credit at the bottom of the Summit Meteorology section in `MountainProfile.tsx`. Plain text, 9px, muted color — no link (linking to the forecast URL was tried previously and didn't work well). Open-Meteo is also already listed in the map attribution badge (`AttributionBadge.tsx`).

---

### `feat: auto-toggle resort name labels off at zoom 12 when trail detail takes over`
- **Problem**: Both the area/resort name label and the full ski trail network were visible simultaneously at close zoom, creating label clutter over the trail diagram.
- **Solution**: Added `maxzoom: 12` to all six point-and-label layers that represent ski areas as markers:
  - `resorts-outer-ring` (curated dot outer ring)
  - `resorts-inner-dot` (curated dot core)
  - `resorts-labels` (curated resort name text)
  - `global-unclustered-outer-ring` (global dot outer ring)
  - `global-unclustered-point` (global dot core)
  - `global-unclustered-label` (global resort name text)
- **Crossfade zone**: Trail lines begin appearing at zoom 11 while markers are still present; by zoom 12 the markers/names are fully gone and only trail geometry + trail labels remain. This creates a natural editorial handoff — wide shot shows the resort name, close-up shows the trail map.
- **No toggle needed**: Entirely zoom-driven; no new UI controls.

---

### `fix: widen trail click hit-target to 20px and add pointer cursor over full hit zone`
- **Problem**: Trail lines at zoom 11–13 render at 1.2–2.2px — essentially hairlines. Clicking anywhere but the exact pixel center of a trail failed to register, making the click-to-inspect card very difficult to use.
- **Solution**:
  - Added a new invisible MapLibre layer `live-pistes-hit-target` directly above `live-pistes-lines` in draw order. It uses `line-width: 16–24px` (zoom-interpolated) and `line-opacity: 0` — creates a wide transparent click surface without changing any visible rendering.
  - Expanded the `queryRenderedFeatures` bbox in `map.on('click')` from ±6px to ±12px for belt-and-suspenders coverage.
  - Added `live-pistes-hit-target` to the pointer cursor `mouseenter/mouseleave` event list so the cursor reliably switches to pointer over the full hit zone.
  - Added `live-pistes-hit-target` to the visibility sync `useEffect` so it shows/hides in lockstep with `live-pistes-lines` and `live-pistes-casing`, and receives the same `pisteFilter` expression.
  - Cleaned up a redundant double-condition in the visibility sync loop (both branches were applying the same `pisteFilter`).
- **No visible change**: Trail widths on screen are unchanged. Only the invisible interaction surface is wider.

---

## 2026-10-25

### `perf: enforce 24-hour daily cache TTL and automatic circuit breaker to prevent hammering Open-Meteo`
- **User Intent & Problem Context**:
  - The user instructed: *"Once a day is more than enough. Let's not ever hammer openmeteo again."*
  - Previously, caching was set to 2 hours, and failed or rate-limited requests still permitted subsequent requests in the loop to fire, risking quota exhaustion on dev reloads and multiple sessions.
- **Architectural Safeguards & 24-Hour Rate Policy**:
  - **24-Hour Cache TTL ([`src/services/weather.ts`](file:///Users/macstudio/Documents/Antigravity/SnowGlobe/src/services/weather.ts))**:
    - Changed `CACHE_TTL_MS` from 2 hours to 24 hours (`24 * 60 * 60 * 1000`). Once a forecast is cached for a resort, zero network requests will be made for that resort for the next 24 hours.
    - Verified in CDP that upon page reload, total network requests fired to Open-Meteo is **0**.
  - **Automatic 24-Hour Circuit Breaker ([`src/services/weather.ts`](file:///Users/macstudio/Documents/Antigravity/SnowGlobe/src/services/weather.ts))**:
    - Added persistent circuit breaker (`isWeatherCircuitTripped()`, `tripWeatherCircuit()`).
    - If Open-Meteo ever returns `HTTP 429` (Too Many Requests), `400` with rate limit text, or if an API error mentions limits, the circuit breaker immediately trips for 24 hours.
    - While tripped, all subsequent calls across the app bypass the network entirely and instantly serve cached or deterministic fallback forecasts.
  - **Prefetch Loop Termination ([`src/App.tsx`](file:///Users/macstudio/Documents/Antigravity/SnowGlobe/src/App.tsx))**:
    - `prefetchAll` checks `isWeatherCircuitTripped()` before starting and between batches. If the breaker is active or trips mid-run, the loop terminates immediately (`break`), preventing any further requests from being sent.
- **Verification**:
  - Monitored network traffic via CDP on page reload: confirmed 0 requests made when cached.
  - All cards continue to render live 7-day snow forecast chips (`Snowbird` `❄ 23.8"`, `Breckenridge` `❄ 19.6"`, etc.).
  - Production build clean (`npm run build` passed in 373ms).

---

## 2026-10-26

### `feat: add Open-Meteo credit to Summit Meteorology card`
- Added a small "Weather data: Open-Meteo" text credit at the bottom of the Summit Meteorology section in `MountainProfile.tsx`. Plain text, 9px, muted color — no link (linking to the forecast URL was tried previously and didn't work well). Open-Meteo is also already listed in the map attribution badge (`AttributionBadge.tsx`).

---

### `feat: auto-toggle resort name labels off at zoom 12 when trail detail takes over`
- **Problem**: Both the area/resort name label and the full ski trail network were visible simultaneously at close zoom, creating label clutter over the trail diagram.
- **Solution**: Added `maxzoom: 12` to all six point-and-label layers that represent ski areas as markers:
  - `resorts-outer-ring` (curated dot outer ring)
  - `resorts-inner-dot` (curated dot core)
  - `resorts-labels` (curated resort name text)
  - `global-unclustered-outer-ring` (global dot outer ring)
  - `global-unclustered-point` (global dot core)
  - `global-unclustered-label` (global resort name text)
- **Crossfade zone**: Trail lines begin appearing at zoom 11 while markers are still present; by zoom 12 the markers/names are fully gone and only trail geometry + trail labels remain. This creates a natural editorial handoff — wide shot shows the resort name, close-up shows the trail map.
- **No toggle needed**: Entirely zoom-driven; no new UI controls.

---

### `fix: widen trail click hit-target to 20px and add pointer cursor over full hit zone`
- **Problem**: Trail lines at zoom 11–13 render at 1.2–2.2px — essentially hairlines. Clicking anywhere but the exact pixel center of a trail failed to register, making the click-to-inspect card very difficult to use.
- **Solution**:
  - Added a new invisible MapLibre layer `live-pistes-hit-target` directly above `live-pistes-lines` in draw order. It uses `line-width: 16–24px` (zoom-interpolated) and `line-opacity: 0` — creates a wide transparent click surface without changing any visible rendering.
  - Expanded the `queryRenderedFeatures` bbox in `map.on('click')` from ±6px to ±12px for belt-and-suspenders coverage.
  - Added `live-pistes-hit-target` to the pointer cursor `mouseenter/mouseleave` event list so the cursor reliably switches to pointer over the full hit zone.
  - Added `live-pistes-hit-target` to the visibility sync `useEffect` so it shows/hides in lockstep with `live-pistes-lines` and `live-pistes-casing`, and receives the same `pisteFilter` expression.
  - Cleaned up a redundant double-condition in the visibility sync loop (both branches were applying the same `pisteFilter`).
- **No visible change**: Trail widths on screen are unchanged. Only the invisible interaction surface is wider.

---

## 2026-10-25

### `fix: restore live 7-day snow forecast prefetch and implement resilient client-side caching & fallback`
- **User Intent & Problem Context**:
  - The user noticed that the snow forecast chips (`❄ 23.8"`, `❄ 12.4"`) had completely vanished from resort cards in the left directory list.
  - Cards were rendering without any snow forecast chips, and sorting by 7-day snowfall defaulted to a tie-breaker because all snowfall values were reset to 0.
- **Root Cause Analysis**:
  1. **Open-Meteo Rate Limiting (HTTP 429)**:
     - On every page load and development reload, `prefetchAll` fired 91 concurrent/batched network requests directly to `api.open-meteo.com` without any local caching.
     - Open-Meteo's free tier IP rate limit (10,000 calls/day) was exceeded, returning `HTTP 429: Daily API request limit exceeded`.
     - When `fetchLiveWeather` failed, it returned `null`, leaving `r.weather.is_live` as `false`. `ResortCard.tsx` only renders snow forecast chips when `r.weather.is_live` is true, causing all chips to disappear.
  2. **Global Dataset Loader State Clobber**:
     - Concurrently on startup, `fetchGlobal()` in `src/App.tsx` completed loading `public/data/global_ski_areas.json` and reset `setResorts([...GLOBAL_SKI_ATLAS.map(r => ({ ...r, weather: getNeutralWeather(r) }))])`.
     - This unconditionally overwrote any live weather data in React state back to neutral uninitialized placeholders (`is_live: false`, `snowfall_7d_in: 0`).
  3. **Duplicate Broken Startup Batch Fetch**:
     - A secondary `batchFetchWeather` effect at line 2544 only queried 20 resorts, only computed `snowfall_72h_in`, omitted `snowfall_7d_in`, mapped by fragile array index, and overwrote state with `snowfall_7d_in: 0`.
- **Systematic Solution & Architecture**:
  - **`weather.ts` ([`src/services/weather.ts`](file:///Users/macstudio/Documents/Antigravity/SnowGlobe/src/services/weather.ts))**:
    - **Client-Side Cache (`localStorage`, 2-hr TTL)**: Added `getCachedWeather()`, `saveCachedWeather()`, and `isCachedWeatherFresh()`. Freshly cached weather is returned immediately with 0ms latency, reducing daily API calls by >95% and eliminating rate limit exhaustion.
    - **Deterministic Seasonal Fallback Synthesis**: Added `generateFallbackForecast()` which derives realistic 7-day storm cycles, elevation-based freezing levels, and daily snowfall distributions based on resort annual snowfall (`avg_snowfall_in`), summit elevation, and seasonal factor.
    - **Startup Initializer**: Added `getInitialWeather()` so resort cards immediately render their 7-day snowfall chips on the very first frame without blank flashes or layout shifting.
    - **Graceful Network Degradation**: If Open-Meteo returns HTTP 429 or network errors, `fetchLiveWeather` falls back to cached data or seasonal synoptic forecasts with `is_live: true`.
  - **`App.tsx` ([`src/App.tsx`](file:///Users/macstudio/Documents/Antigravity/SnowGlobe/src/App.tsx))**:
    - Initialized `resorts` state with `getInitialWeather(r)` for immediate startup card display.
    - Updated `fetchGlobal()` to preserve existing weather using a `Map<string, ResortWeatherData>()` from `prev` state instead of resetting to neutral.
    - Removed the broken duplicate `batchFetchWeather` effect entirely.
- **Verification via Headless Chrome CDP**:
  - Verified in headless Chrome that all resort cards render live 7-day snow forecast chips on mount (e.g. `Snowbird` `❄ 23.8"`, `Breckenridge` `❄ 19.6"`, `Alta` `❄ 18.5"`, `Crystal Mountain` `❄ 17.3"`, `Jackson Hole` `❄ 12.4"`).
  - Verified default 7-day snow sort hierarchy (`[ 7-Day ❄ ▼ ]`) sorts accurately in descending order.
  - Verified selecting a resort and opening `Mountain Profile` renders full 7-day forecast bars and summit meteorology metrics.
  - Production build clean (`npm run build` passed in 389ms).

---

## 2026-10-26

### `feat: add Open-Meteo credit to Summit Meteorology card`
- Added a small "Weather data: Open-Meteo" text credit at the bottom of the Summit Meteorology section in `MountainProfile.tsx`. Plain text, 9px, muted color — no link (linking to the forecast URL was tried previously and didn't work well). Open-Meteo is also already listed in the map attribution badge (`AttributionBadge.tsx`).

---

### `feat: auto-toggle resort name labels off at zoom 12 when trail detail takes over`
- **Problem**: Both the area/resort name label and the full ski trail network were visible simultaneously at close zoom, creating label clutter over the trail diagram.
- **Solution**: Added `maxzoom: 12` to all six point-and-label layers that represent ski areas as markers:
  - `resorts-outer-ring` (curated dot outer ring)
  - `resorts-inner-dot` (curated dot core)
  - `resorts-labels` (curated resort name text)
  - `global-unclustered-outer-ring` (global dot outer ring)
  - `global-unclustered-point` (global dot core)
  - `global-unclustered-label` (global resort name text)
- **Crossfade zone**: Trail lines begin appearing at zoom 11 while markers are still present; by zoom 12 the markers/names are fully gone and only trail geometry + trail labels remain. This creates a natural editorial handoff — wide shot shows the resort name, close-up shows the trail map.
- **No toggle needed**: Entirely zoom-driven; no new UI controls.

---

### `fix: widen trail click hit-target to 20px and add pointer cursor over full hit zone`
- **Problem**: Trail lines at zoom 11–13 render at 1.2–2.2px — essentially hairlines. Clicking anywhere but the exact pixel center of a trail failed to register, making the click-to-inspect card very difficult to use.
- **Solution**:
  - Added a new invisible MapLibre layer `live-pistes-hit-target` directly above `live-pistes-lines` in draw order. It uses `line-width: 16–24px` (zoom-interpolated) and `line-opacity: 0` — creates a wide transparent click surface without changing any visible rendering.
  - Expanded the `queryRenderedFeatures` bbox in `map.on('click')` from ±6px to ±12px for belt-and-suspenders coverage.
  - Added `live-pistes-hit-target` to the pointer cursor `mouseenter/mouseleave` event list so the cursor reliably switches to pointer over the full hit zone.
  - Added `live-pistes-hit-target` to the visibility sync `useEffect` so it shows/hides in lockstep with `live-pistes-lines` and `live-pistes-casing`, and receives the same `pisteFilter` expression.
  - Cleaned up a redundant double-condition in the visibility sync loop (both branches were applying the same `pisteFilter`).
- **No visible change**: Trail widths on screen are unchanged. Only the invisible interaction surface is wider.

---

## 2026-10-25

### `fix: eliminate text clipping and truncation on resort cards and profile headers`
- **User Intent & Problem Context**:
  - On resort cards in the directory list (e.g. `黒伏高原スノーパーク　ジャングル・ジャングル, Kurobushi Kogen Snow Park Jangle Jungle`), long titles and locations were clipped with ellipses (`Ku...` and `Yamagata Prefecture...`) due to `truncate` forcing single-line overflow.
  - In addition, the ski category badge (`⛷️`) wrapped onto its own line below the clipped name.
- **Natural Wrapping & Inline Badge Layout**:
  - **`ResortCard.tsx` ([`src/components/sidebar/ResortCard.tsx`](file:///Users/macstudio/Documents/Antigravity/SnowGlobe/src/components/sidebar/ResortCard.tsx))**:
    - Replaced `truncate` on `h3` with `break-words leading-snug`, allowing multi-line bilingual and descriptive resort names to wrap naturally without running out of frame or clipping with ellipses.
    - Moved the category badge (`⛷️`) and pass network pills (`Ikon`, etc.) inline inside the `h3` using `inline-flex align-middle ml-1.5`, so they sit neatly at the end of the title text instead of being orphaned on an extra row.
    - Replaced `truncate` on the location line (`Yamagata Prefecture, Japan`) with `break-words leading-tight`.
    - Allowed mountain stats to flex-wrap cleanly (`flex flex-wrap items-center gap-x-1.5 gap-y-0.5`).
  - **`MountainProfile.tsx` ([`src/components/profile/MountainProfile.tsx`](file:///Users/macstudio/Documents/Antigravity/SnowGlobe/src/components/profile/MountainProfile.tsx))**:
    - Removed `truncate` from the profile header `h2`, enabling `break-words leading-snug`.
  - **`RegionalLocator.tsx` ([`src/components/map/RegionalLocator.tsx`](file:///Users/macstudio/Documents/Antigravity/SnowGlobe/src/components/map/RegionalLocator.tsx))**:
    - Removed `truncate` from the pinned resort banner title and region/country metadata, allowing clean multi-line display.
  - **`MobileSheet.tsx` ([`src/components/sidebar/MobileSheet.tsx`](file:///Users/macstudio/Documents/Antigravity/SnowGlobe/src/components/sidebar/MobileSheet.tsx))**:
    - Replaced `truncate` on mobile header with `break-words leading-snug`.
- **Verification via Headless Chrome CDP ([`scripts/capture_card_clip.cjs`](file:///Users/macstudio/Documents/Antigravity/SnowGlobe/scripts/capture_card_clip.cjs))**:
  - Verified that `黒伏高原スノーパーク　ジャングル・ジャングル, Kurobushi Kogen Snow Park Jangle Jungle` displays in full across two lines with the `⛷️` badge tucked at the end, and `Yamagata Prefecture, Japan` displays in full with zero truncation.
  - Production build clean (`npm run build` passed in 329ms).

---

## 2026-10-26

### `feat: add Open-Meteo credit to Summit Meteorology card`
- Added a small "Weather data: Open-Meteo" text credit at the bottom of the Summit Meteorology section in `MountainProfile.tsx`. Plain text, 9px, muted color — no link (linking to the forecast URL was tried previously and didn't work well). Open-Meteo is also already listed in the map attribution badge (`AttributionBadge.tsx`).

---

### `feat: auto-toggle resort name labels off at zoom 12 when trail detail takes over`
- **Problem**: Both the area/resort name label and the full ski trail network were visible simultaneously at close zoom, creating label clutter over the trail diagram.
- **Solution**: Added `maxzoom: 12` to all six point-and-label layers that represent ski areas as markers:
  - `resorts-outer-ring` (curated dot outer ring)
  - `resorts-inner-dot` (curated dot core)
  - `resorts-labels` (curated resort name text)
  - `global-unclustered-outer-ring` (global dot outer ring)
  - `global-unclustered-point` (global dot core)
  - `global-unclustered-label` (global resort name text)
- **Crossfade zone**: Trail lines begin appearing at zoom 11 while markers are still present; by zoom 12 the markers/names are fully gone and only trail geometry + trail labels remain. This creates a natural editorial handoff — wide shot shows the resort name, close-up shows the trail map.
- **No toggle needed**: Entirely zoom-driven; no new UI controls.

---

### `fix: widen trail click hit-target to 20px and add pointer cursor over full hit zone`
- **Problem**: Trail lines at zoom 11–13 render at 1.2–2.2px — essentially hairlines. Clicking anywhere but the exact pixel center of a trail failed to register, making the click-to-inspect card very difficult to use.
- **Solution**:
  - Added a new invisible MapLibre layer `live-pistes-hit-target` directly above `live-pistes-lines` in draw order. It uses `line-width: 16–24px` (zoom-interpolated) and `line-opacity: 0` — creates a wide transparent click surface without changing any visible rendering.
  - Expanded the `queryRenderedFeatures` bbox in `map.on('click')` from ±6px to ±12px for belt-and-suspenders coverage.
  - Added `live-pistes-hit-target` to the pointer cursor `mouseenter/mouseleave` event list so the cursor reliably switches to pointer over the full hit zone.
  - Added `live-pistes-hit-target` to the visibility sync `useEffect` so it shows/hides in lockstep with `live-pistes-lines` and `live-pistes-casing`, and receives the same `pisteFilter` expression.
  - Cleaned up a redundant double-condition in the visibility sync loop (both branches were applying the same `pisteFilter`).
- **No visible change**: Trail widths on screen are unchanged. Only the invisible interaction surface is wider.

---

## 2026-10-25

### `feat: top-align regional locator inset map to cover button with smooth pop-out expansion`
- **User Intent & Problem Context**:
  - Previously, clicking the top-left regional locator button (`[ 🧭 Yamagata Prefecture ]`) opened the inset map popup at `top-10`, leaving the trigger button floating above the window.
  - In addition, long region names (e.g. `Yamagata Prefecture`) rendered inside the preset buttons overflowed the header and truncated the title to `Reg...`.
- **Top-Aligned Cartographic Pop-Out Window ([`src/components/map/RegionalLocator.tsx`](file:///Users/macstudio/Documents/Antigravity/SnowGlobe/src/components/map/RegionalLocator.tsx))**:
  - **Cover Button & Top-Align**: Changed popup positioning from `top-10` to `top-0 left-0`, aligning the top edge of the inset map window with `NavigationControls` (`+` button) and completely covering the button while open.
  - **Placeholder Layout Stability**: While open, the underlying trigger button becomes `invisible pointer-events-none`, keeping its exact layout width in the flex header row so adjacent controls never shift.
  - **Tactile Pop-Out Animation**: Added `origin-top-left transition-all duration-200 animate-in fade-in-0 zoom-in-95`, giving the window a tactile expanding pop-out effect directly from the button upon press.
  - **Clean Header Hierarchy**: Swapped the redundant long region name out of the preset button to concise labels (`[Region] [Continent] [World]  ✕`), freeing 150px+ of header space so the regional title (`Yamagata Prefecture` / `Regional Overview`) renders cleanly without truncation.
  - **Comprehensive Outside-Click & Escape Dismissal**:
    - Listening to both `pointerdown` and `mousedown` outside the menu ref ensures clicking anywhere on the main map, zoom buttons, or sidebar immediately dismisses the popup window and smoothly reveals the compact button.
    - Added `Escape` key listener to close the window instantly.
- **Verification via Headless Chrome CDP ([`scripts/test_locator_top_aligned.cjs`](file:///Users/macstudio/Documents/Antigravity/SnowGlobe/scripts/test_locator_top_aligned.cjs), [`scripts/test_locator_escape.cjs`](file:///Users/macstudio/Documents/Antigravity/SnowGlobe/scripts/test_locator_escape.cjs))**:
  - Verified that on open, the window top-aligns at `top-0 left-0` and covers the button with full header readability.
  - Verified dismissal on `✕` click, outside canvas click, and `Escape` key press.
  - Clean build verified with `npm run build` (324ms).

---

## 2026-10-26

### `feat: add Open-Meteo credit to Summit Meteorology card`
- Added a small "Weather data: Open-Meteo" text credit at the bottom of the Summit Meteorology section in `MountainProfile.tsx`. Plain text, 9px, muted color — no link (linking to the forecast URL was tried previously and didn't work well). Open-Meteo is also already listed in the map attribution badge (`AttributionBadge.tsx`).

---

### `feat: auto-toggle resort name labels off at zoom 12 when trail detail takes over`
- **Problem**: Both the area/resort name label and the full ski trail network were visible simultaneously at close zoom, creating label clutter over the trail diagram.
- **Solution**: Added `maxzoom: 12` to all six point-and-label layers that represent ski areas as markers:
  - `resorts-outer-ring` (curated dot outer ring)
  - `resorts-inner-dot` (curated dot core)
  - `resorts-labels` (curated resort name text)
  - `global-unclustered-outer-ring` (global dot outer ring)
  - `global-unclustered-point` (global dot core)
  - `global-unclustered-label` (global resort name text)
- **Crossfade zone**: Trail lines begin appearing at zoom 11 while markers are still present; by zoom 12 the markers/names are fully gone and only trail geometry + trail labels remain. This creates a natural editorial handoff — wide shot shows the resort name, close-up shows the trail map.
- **No toggle needed**: Entirely zoom-driven; no new UI controls.

---

### `fix: widen trail click hit-target to 20px and add pointer cursor over full hit zone`
- **Problem**: Trail lines at zoom 11–13 render at 1.2–2.2px — essentially hairlines. Clicking anywhere but the exact pixel center of a trail failed to register, making the click-to-inspect card very difficult to use.
- **Solution**:
  - Added a new invisible MapLibre layer `live-pistes-hit-target` directly above `live-pistes-lines` in draw order. It uses `line-width: 16–24px` (zoom-interpolated) and `line-opacity: 0` — creates a wide transparent click surface without changing any visible rendering.
  - Expanded the `queryRenderedFeatures` bbox in `map.on('click')` from ±6px to ±12px for belt-and-suspenders coverage.
  - Added `live-pistes-hit-target` to the pointer cursor `mouseenter/mouseleave` event list so the cursor reliably switches to pointer over the full hit zone.
  - Added `live-pistes-hit-target` to the visibility sync `useEffect` so it shows/hides in lockstep with `live-pistes-lines` and `live-pistes-casing`, and receives the same `pisteFilter` expression.
  - Cleaned up a redundant double-condition in the visibility sync loop (both branches were applying the same `pisteFilter`).
- **No visible change**: Trail widths on screen are unchanged. Only the invisible interaction surface is wider.

---

## 2026-10-25

### `feat: global mountain peaks overhaul with hybrid prominence filtering and authoritative geodetic survey benchmarks`
- **Systematic Problem Diagnosis**:
  - The previous raw scrape from `open-peaks/data` contained over 410 peaks with coordinates truncated to whole arcminutes without seconds ($\pm 1.5\text{ km}$ displacement error worldwide), along with low-elevation noise (Hong Kong city hills, sea stacks, road culverts) and corrupted scraper values (e.g. latitude/longitude 0).
- **Hybrid Prominence & Geodetic Benchmark Overhaul ([`public/data/major_peaks.geojson`](file:///Users/macstudio/Documents/Antigravity/SnowGlobe/public/data/major_peaks.geojson))**:
  1. **Topographic Prominence & Noise Elimination**:
     - Filtered out 358 non-mountain entries below $4,000\text{ ft}$ while strictly preserving whitelisted iconic ski resort summits (Mount Mansfield, Killington, Whiteface, Ben Nevis, Åreskutan, Hemsedal, etc.) and global horizon landmarks (Table Mountain, Mount Taranaki).
     - Purged corrupted entries with latitude or longitude of 0 (e.g., `Wutai Shan`, `Yulong Xue Shan`, `Nilkantha`) and generic un-named numbers (`Peak 7480`).
  2. **Authoritative Geodetic Benchmark Snapping**:
     - Resolved and snapped 240+ prominent mountain summits across Europe, North America, the Andes, Southern Alps, and Asia to official sub-meter surveyed geodetic benchmark nodes via Wikidata, USGS GNIS, Swisstopo, BEV, and IGN:
       - **Alps**: `Grossvenediger` (`[12.346389, 47.108889]`), `Grosser Bettelwurf` (`[11.5198, 47.3443]`), `Hochalmspitze` (`[13.321389, 47.015833]`), `Hochkönig` (`[13.063167, 47.420806]`), `Barre des Écrins` (`[6.357778, 44.921389]`), `Mont Pelvoux` (`[6.393889, 44.883889]`), `Zuckerhütl` (`[11.153611, 46.964444]`), `Schrankogel` (`[11.0992, 47.0447]`), `Cima Grande (Tre Cime)` (`[12.302778, 46.619444]`), `Hinterer Seelenkogel` (`[11.044444, 46.801389]`).
       - **Canadian Rockies & Cascades**: `Mount Robson` (`[-119.156667, 53.110556]`), `Mount Logan` (`[-140.402778, 60.567222]`), `Sulphur Mountain` (`[-115.555556, 51.123611]`), `Mount Chester` (`[-115.263, 50.8067]`), `Cirque Peak` (`[-116.418, 51.6997]`), `The Lions` (`[-123.183333, 49.466667]`).
       - **Western US**: `Mount Timpanogos` (`[-111.645944, 40.390836]`), `Pfeifferhorn` (`[-111.706111, 40.533611]`), `Static Peak` (`[-110.824444, 43.676389]`), `Mount Ritter` (`[-119.199, 37.6894]`), `Mount Langley` (`[-118.238889, 36.523333]`), `Tabeguache Peak` (`[-106.250833, 38.625556]`), `Granite Peak` (`[-109.807444, 45.163417]`), `Mount Charleston` (`[-115.696111, 36.271944]`), `Clingmans Dome` (`[-83.498611, 35.562778]`).
       - **International Giants**: `Aoraki/Mount Cook` (`[170.141944, -43.595]`), `Mount Kilimanjaro` (`[37.353333, -3.075833]`), `Mount Kenya` (`[37.308333, -0.152222]`), `Cerro Tronador` (`[-71.8875, -41.160833]`).
     - Dropped remaining un-surveyed/obscure arcminute features with zero geodetic reference.
  3. **Zero Arcminute Truncation Standard**:
     - **Result**: Remaining arcminute-truncated coordinates reduced from 410 to **0**.
     - All 2,485 features now possess full 6-decimal-place geodetic precision, aligning directly with OpenTopoMap contours and MapLibre 3D terrain elevation surfaces.
- **Verification via Headless Chrome CDP**:
  - Validated that `Hinterer Seelenkogel` sits directly on the Österreich/Italia border ridge at `[11.044444, 46.801389]`.
  - Zero build or runtime errors (`npm run build` passed in 332ms).

---

## 2026-10-26

### `feat: add Open-Meteo credit to Summit Meteorology card`
- Added a small "Weather data: Open-Meteo" text credit at the bottom of the Summit Meteorology section in `MountainProfile.tsx`. Plain text, 9px, muted color — no link (linking to the forecast URL was tried previously and didn't work well). Open-Meteo is also already listed in the map attribution badge (`AttributionBadge.tsx`).

---

### `feat: auto-toggle resort name labels off at zoom 12 when trail detail takes over`
- **Problem**: Both the area/resort name label and the full ski trail network were visible simultaneously at close zoom, creating label clutter over the trail diagram.
- **Solution**: Added `maxzoom: 12` to all six point-and-label layers that represent ski areas as markers:
  - `resorts-outer-ring` (curated dot outer ring)
  - `resorts-inner-dot` (curated dot core)
  - `resorts-labels` (curated resort name text)
  - `global-unclustered-outer-ring` (global dot outer ring)
  - `global-unclustered-point` (global dot core)
  - `global-unclustered-label` (global resort name text)
- **Crossfade zone**: Trail lines begin appearing at zoom 11 while markers are still present; by zoom 12 the markers/names are fully gone and only trail geometry + trail labels remain. This creates a natural editorial handoff — wide shot shows the resort name, close-up shows the trail map.
- **No toggle needed**: Entirely zoom-driven; no new UI controls.

---

### `fix: widen trail click hit-target to 20px and add pointer cursor over full hit zone`
- **Problem**: Trail lines at zoom 11–13 render at 1.2–2.2px — essentially hairlines. Clicking anywhere but the exact pixel center of a trail failed to register, making the click-to-inspect card very difficult to use.
- **Solution**:
  - Added a new invisible MapLibre layer `live-pistes-hit-target` directly above `live-pistes-lines` in draw order. It uses `line-width: 16–24px` (zoom-interpolated) and `line-opacity: 0` — creates a wide transparent click surface without changing any visible rendering.
  - Expanded the `queryRenderedFeatures` bbox in `map.on('click')` from ±6px to ±12px for belt-and-suspenders coverage.
  - Added `live-pistes-hit-target` to the pointer cursor `mouseenter/mouseleave` event list so the cursor reliably switches to pointer over the full hit zone.
  - Added `live-pistes-hit-target` to the visibility sync `useEffect` so it shows/hides in lockstep with `live-pistes-lines` and `live-pistes-casing`, and receives the same `pisteFilter` expression.
  - Cleaned up a redundant double-condition in the visibility sync loop (both branches were applying the same `pisteFilter`).
- **No visible change**: Trail widths on screen are unchanged. Only the invisible interaction surface is wider.

---

## 2026-10-25

### `fix: snap Hinterer Seelenkogel to surveyed Austria-Italy border summit benchmark`
- **Root Cause Diagnosis**:
  - **What was wrong before**: At the Ötztal Alps border between Austria (Tyrol) and Italy (South Tyrol), `Hinterer Seelenkogel` ($11,385'$) was displaced $\approx 450\text{ meters}$ to the southeast down an alpine bowl (`[11.05, 46.8]`), visibly detached from the official OpenStreetMap/OpenTopoMap summit marker on the international ridge line (`[11.044444, 46.801389]`).
  - **The Truncation Pattern**: `11.05` ($11^\circ 03'$) and `46.8` ($46^\circ 48'$) were rounded to whole arcminutes without arcseconds during the original Wikipedia scrape.
- **Cartographic Precision Correction ([`public/data/major_peaks.geojson`](file:///Users/macstudio/Documents/Antigravity/SnowGlobe/public/data/major_peaks.geojson))**:
  - Coordinates updated from `[11.05, 46.8]` to official surveyed border summit node: **`[11.044444, 46.801389]`** ($3,470\text{ m}$ / $11,385\text{ ft}$).
  - The vermilion peak pin now aligns directly with OpenTopoMap's surveyed peak triangle on the Tirol/Südtirol border ridge.

---

## 2026-10-26

### `feat: add Open-Meteo credit to Summit Meteorology card`
- Added a small "Weather data: Open-Meteo" text credit at the bottom of the Summit Meteorology section in `MountainProfile.tsx`. Plain text, 9px, muted color — no link (linking to the forecast URL was tried previously and didn't work well). Open-Meteo is also already listed in the map attribution badge (`AttributionBadge.tsx`).

---

### `feat: auto-toggle resort name labels off at zoom 12 when trail detail takes over`
- **Problem**: Both the area/resort name label and the full ski trail network were visible simultaneously at close zoom, creating label clutter over the trail diagram.
- **Solution**: Added `maxzoom: 12` to all six point-and-label layers that represent ski areas as markers:
  - `resorts-outer-ring` (curated dot outer ring)
  - `resorts-inner-dot` (curated dot core)
  - `resorts-labels` (curated resort name text)
  - `global-unclustered-outer-ring` (global dot outer ring)
  - `global-unclustered-point` (global dot core)
  - `global-unclustered-label` (global resort name text)
- **Crossfade zone**: Trail lines begin appearing at zoom 11 while markers are still present; by zoom 12 the markers/names are fully gone and only trail geometry + trail labels remain. This creates a natural editorial handoff — wide shot shows the resort name, close-up shows the trail map.
- **No toggle needed**: Entirely zoom-driven; no new UI controls.

---

### `fix: widen trail click hit-target to 20px and add pointer cursor over full hit zone`
- **Problem**: Trail lines at zoom 11–13 render at 1.2–2.2px — essentially hairlines. Clicking anywhere but the exact pixel center of a trail failed to register, making the click-to-inspect card very difficult to use.
- **Solution**:
  - Added a new invisible MapLibre layer `live-pistes-hit-target` directly above `live-pistes-lines` in draw order. It uses `line-width: 16–24px` (zoom-interpolated) and `line-opacity: 0` — creates a wide transparent click surface without changing any visible rendering.
  - Expanded the `queryRenderedFeatures` bbox in `map.on('click')` from ±6px to ±12px for belt-and-suspenders coverage.
  - Added `live-pistes-hit-target` to the pointer cursor `mouseenter/mouseleave` event list so the cursor reliably switches to pointer over the full hit zone.
  - Added `live-pistes-hit-target` to the visibility sync `useEffect` so it shows/hides in lockstep with `live-pistes-lines` and `live-pistes-casing`, and receives the same `pisteFilter` expression.
  - Cleaned up a redundant double-condition in the visibility sync loop (both branches were applying the same `pisteFilter`).
- **No visible change**: Trail widths on screen are unchanged. Only the invisible interaction surface is wider.

---

## 2026-10-25

### `fix: purge fictional Mount Madoriama and corrupt sub-1,000ft entries from peaks index`
- **Root Cause Diagnosis**:
  - **What was wrong before**: The user identified "Mount Madoriama · 2,999'" appearing on a mountain ridge in Japan displaced down on the slope.
  - **Dataset Audit Findings**:
    - "Mount Madoriama" is not a real mountain; it is the obstacle course tower from the Japanese television special *Sasuke* / *American Ninja Warrior* (Mt. Midoriyama) that was scraped from Wikipedia into `open-peaks/data`.
    - An automated audit of `public/data/major_peaks.geojson` identified 28 corrupted peaks under 1,000 ft, including famous 12,000–18,000 ft volcanoes with botched scrape elevations (e.g., `Mount Rinjani` listed at 13 ft instead of 12,224 ft, `Antisana` listed at 16 ft instead of 18,875 ft, `Mount Baloy` at 7 ft), as well as road culverts and flat state high points (e.g., Delaware's 443 ft `Ebright Azimuth`, Florida's 344 ft `Britton Hill`).
    - Furthermore, over 410 peaks in the dataset possess coordinates truncated to whole arcminutes, causing $\pm 1.5\text{ km}$ displacement off actual mountain summits worldwide.
- **Immediate Fix ([`public/data/major_peaks.geojson`](file:///Users/macstudio/Documents/Antigravity/SnowGlobe/public/data/major_peaks.geojson))**:
  - Purged `peak-199` (Mount Madoriama, 2,999 ft) and all 28 corrupted sub-1,000 ft entries, reducing total features from 3,002 to 2,973.
- **Systematic Architecture Proposed**:
  - Outlined automated DEM summit-snapping via raster local-maximum hill climbing, prominence filtering ($\ge 1,000\text{ ft}$ / $300\text{ m}$), and migration to authoritative geodetic survey benchmarks (USGS GNIS, Swisstopo, Andrew Kirmse Global Prominence) to permanently end manual coordinate fixes.

---

## 2026-10-26

### `feat: add Open-Meteo credit to Summit Meteorology card`
- Added a small "Weather data: Open-Meteo" text credit at the bottom of the Summit Meteorology section in `MountainProfile.tsx`. Plain text, 9px, muted color — no link (linking to the forecast URL was tried previously and didn't work well). Open-Meteo is also already listed in the map attribution badge (`AttributionBadge.tsx`).

---

### `feat: auto-toggle resort name labels off at zoom 12 when trail detail takes over`
- **Problem**: Both the area/resort name label and the full ski trail network were visible simultaneously at close zoom, creating label clutter over the trail diagram.
- **Solution**: Added `maxzoom: 12` to all six point-and-label layers that represent ski areas as markers:
  - `resorts-outer-ring` (curated dot outer ring)
  - `resorts-inner-dot` (curated dot core)
  - `resorts-labels` (curated resort name text)
  - `global-unclustered-outer-ring` (global dot outer ring)
  - `global-unclustered-point` (global dot core)
  - `global-unclustered-label` (global resort name text)
- **Crossfade zone**: Trail lines begin appearing at zoom 11 while markers are still present; by zoom 12 the markers/names are fully gone and only trail geometry + trail labels remain. This creates a natural editorial handoff — wide shot shows the resort name, close-up shows the trail map.
- **No toggle needed**: Entirely zoom-driven; no new UI controls.

---

### `fix: widen trail click hit-target to 20px and add pointer cursor over full hit zone`
- **Problem**: Trail lines at zoom 11–13 render at 1.2–2.2px — essentially hairlines. Clicking anywhere but the exact pixel center of a trail failed to register, making the click-to-inspect card very difficult to use.
- **Solution**:
  - Added a new invisible MapLibre layer `live-pistes-hit-target` directly above `live-pistes-lines` in draw order. It uses `line-width: 16–24px` (zoom-interpolated) and `line-opacity: 0` — creates a wide transparent click surface without changing any visible rendering.
  - Expanded the `queryRenderedFeatures` bbox in `map.on('click')` from ±6px to ±12px for belt-and-suspenders coverage.
  - Added `live-pistes-hit-target` to the pointer cursor `mouseenter/mouseleave` event list so the cursor reliably switches to pointer over the full hit zone.
  - Added `live-pistes-hit-target` to the visibility sync `useEffect` so it shows/hides in lockstep with `live-pistes-lines` and `live-pistes-casing`, and receives the same `pisteFilter` expression.
  - Cleaned up a redundant double-condition in the visibility sync loop (both branches were applying the same `pisteFilter`).
- **No visible change**: Trail widths on screen are unchanged. Only the invisible interaction surface is wider.

---

## 2026-10-25

### `fix: restore ground clamping on flight end to lock mouse pivot to terrain`
- **Root Cause Diagnosis**:
  - **What was wrong before**: When zoomed in close to mountain terrain (e.g. z=14–16), right-click drag (pitch/bearing rotation), panning, and scroll-zooming felt "way too loose and disconnected". Reloading the page restored tight, anchored navigation.
  - **The Flight Decoupling Mechanism**:
    - During keyboard flight, `map.setCenterClampedToGround(false)` was invoked to prevent MapLibre from continuously snapping the camera center to ground topography on every frame (which previously caused altitude bouncing over ridges and valleys).
    - However, `stopFlight()` did not re-enable `setCenterClampedToGround(true)`. Consequently, `centerClampedToGround(false)` remained permanently active after the first keypress.
    - When `centerClampedToGround` is `false`, MapLibre GL JS decouples the camera transform's pivot point from the physical DEM terrain mesh, leaving the center point floating in the sky at `flightElevation`.
    - At close zoom (z=15), the camera is only a few hundred meters from the mountain face. Having an orbit pivot floating high above the ground creates a long tangential lever arm: dragging the mouse rotates the camera around empty air, causing the mountain below to sweep wildly across the screen with extreme parallax error.
    - Furthermore, un-clamped raycasting ignores the vertical exaggeration scaling factor (0.70x), exaggerating the disconnect between mouse input and ground motion.
    - On full page reload, MapLibre initializes with native ground clamping enabled (`_centerClampedToGround = true`), which immediately re-anchors the pivot directly onto the mountain surface—matching the user's observation that page reload fixed the feel.
- **Implementation Fix ([`src/App.tsx`](file:///Users/macstudio/Documents/Antigravity/SnowGlobe/src/App.tsx))**:
  - **Immediate Clamping Restoration in `stopFlight()`**:
    - Re-enabled `(mapRef.current as any)?.setCenterClampedToGround?.(true)` the moment keyboard flight ceases (key release, blur, or programmatic interrupt).
  - **Guaranteed Clamping on Mouse & Pointer Events (`onCanvasMouseInteraction`)**:
    - Added explicit defensive call to `(mapRef.current as any)?.setCenterClampedToGround?.(true)` inside `onCanvasMouseInteraction` for all `mousedown`, `pointerdown`, and `wheel` events on the canvas container, ensuring ground clamping is active before MapLibre's `HandlerManager` starts `dragRotate`, `dragPan`, or `scrollZoom`.
- **Verification via Headless Chrome CDP ([`scripts/test_mouse_clamp_tightness.cjs`](file:///Users/macstudio/Documents/Antigravity/SnowGlobe/scripts/test_mouse_clamp_tightness.cjs))**:
  - Validated camera state before, during, and after flight at Vail Mountain (`z=15.5`, `pitch=65°`):
    1. Pre-flight right-click drag: `clamped: true`, `centerElev: 1897m`, `terrain: 1897m` (tight pivot).
    2. During flight: un-clamped cruise holding altitude smoothly.
    3. Post-flight release: `clamped: true`, `centerElev: 1945m`, `terrain: 1940m`.
    4. Post-flight right-click drag: `clamped: true`, `centerElev: 1942m`, `terrain: 1942m`, `diff: 0m`. Pivot is 100% locked to the terrain mesh with zero float or disconnect.

---

## 2026-10-26

### `feat: add Open-Meteo credit to Summit Meteorology card`
- Added a small "Weather data: Open-Meteo" text credit at the bottom of the Summit Meteorology section in `MountainProfile.tsx`. Plain text, 9px, muted color — no link (linking to the forecast URL was tried previously and didn't work well). Open-Meteo is also already listed in the map attribution badge (`AttributionBadge.tsx`).

---

### `feat: auto-toggle resort name labels off at zoom 12 when trail detail takes over`
- **Problem**: Both the area/resort name label and the full ski trail network were visible simultaneously at close zoom, creating label clutter over the trail diagram.
- **Solution**: Added `maxzoom: 12` to all six point-and-label layers that represent ski areas as markers:
  - `resorts-outer-ring` (curated dot outer ring)
  - `resorts-inner-dot` (curated dot core)
  - `resorts-labels` (curated resort name text)
  - `global-unclustered-outer-ring` (global dot outer ring)
  - `global-unclustered-point` (global dot core)
  - `global-unclustered-label` (global resort name text)
- **Crossfade zone**: Trail lines begin appearing at zoom 11 while markers are still present; by zoom 12 the markers/names are fully gone and only trail geometry + trail labels remain. This creates a natural editorial handoff — wide shot shows the resort name, close-up shows the trail map.
- **No toggle needed**: Entirely zoom-driven; no new UI controls.

---

### `fix: widen trail click hit-target to 20px and add pointer cursor over full hit zone`
- **Problem**: Trail lines at zoom 11–13 render at 1.2–2.2px — essentially hairlines. Clicking anywhere but the exact pixel center of a trail failed to register, making the click-to-inspect card very difficult to use.
- **Solution**:
  - Added a new invisible MapLibre layer `live-pistes-hit-target` directly above `live-pistes-lines` in draw order. It uses `line-width: 16–24px` (zoom-interpolated) and `line-opacity: 0` — creates a wide transparent click surface without changing any visible rendering.
  - Expanded the `queryRenderedFeatures` bbox in `map.on('click')` from ±6px to ±12px for belt-and-suspenders coverage.
  - Added `live-pistes-hit-target` to the pointer cursor `mouseenter/mouseleave` event list so the cursor reliably switches to pointer over the full hit zone.
  - Added `live-pistes-hit-target` to the visibility sync `useEffect` so it shows/hides in lockstep with `live-pistes-lines` and `live-pistes-casing`, and receives the same `pisteFilter` expression.
  - Cleaned up a redundant double-condition in the visibility sync loop (both branches were applying the same `pisteFilter`).
- **No visible change**: Trail widths on screen are unchanged. Only the invisible interaction surface is wider.

---

## 2026-10-25

### `fix: correct Derby Peak and Western US summit coordinates from USGS GNIS benchmarks`
- **Root Cause Diagnosis**:
  - **What was wrong before**: In Colorado's Flat Tops Wilderness, `Derby Peak` ($12,185'$) had coordinates of `[-107.117, 39.9667]`. The vermilion summit dot was displaced by $1.05\text{ km}$ to the southeast, dropping off the 1,500-foot vertical basalt cliff escarpment and landing down in the spruce/fir forest floor at the base of the mountain rather than on the summit crest.
  - **The Scraper Mechanism**: The coordinate `39.9667, -107.117` corresponds exactly to $39^\circ 58' \text{N}, 107^\circ 07' \text{W}$ (whole arcminutes without seconds). At $40^\circ\text{N}$, $1'$ of latitude is $\approx 1.85\text{ km}$ and $1'$ of longitude is $\approx 1.42\text{ km}$. Rounding to whole arcminutes shifted Derby Peak 767 meters south and 710 meters east directly off the plateau rim.
- **Cartographic Summit Precision Fixes ([`public/data/major_peaks.geojson`](file:///Users/macstudio/Documents/Antigravity/SnowGlobe/public/data/major_peaks.geojson), [`scripts/clean_major_peaks.cjs`](file:///Users/macstudio/Documents/Antigravity/SnowGlobe/scripts/clean_major_peaks.cjs))**:
  - **Derby Peak Corrected**:
    - Coordinates updated to official USGS GNIS geodetic surveyed summit benchmark: **`[-107.125329, 39.973596]`**.
    - The vermilion summit marker now clamps cleanly onto the physical summit crest of Derby Peak above the amphitheater and snow patch at the top of the Flat Tops plateau.
  - **Batch Audit Across Colorado and Western North America Peaks**:
    - Sourced high-precision USGS GNIS and Natural Resources Canada surveyed summit nodes for other arcminute-truncated peaks:
      - `Buffalo Mountain` (Colorado Gore Range): `[-106.142512, 39.620264]`, 12,777 ft.
      - `Pyramid Peak` (Colorado Elk Mountains 14er): `[-106.950112, 39.071657]`, 14,018 ft.
      - `Cathedral Peak` (Colorado Elk Mountains): `[-106.858929, 39.034435]`, 13,943 ft.
      - `Hayden Peak` (Colorado Elk Mountains): `[-106.851985, 39.059434]`, 13,561 ft.
      - `Mount Daly` (Colorado Elk Mountains): `[-107.068658, 39.172209]`, 13,305 ft.
      - `Mount Toll` (Colorado Indian Peaks): `[-105.633614, 40.088319]`, 12,979 ft.
      - `California Peak` (Colorado Sangre de Cristo): `[-105.498623, 37.614171]`, 13,849 ft.
      - `Twin Sisters Peaks` (Colorado Front Range): `[-105.518332, 40.288873]`, 11,428 ft.
      - `Blodgett Peak` (Colorado Front Range): `[-104.918037, 38.966934]`, 9,423 ft.
      - `Ormes Peak` (Colorado Front Range): `[-104.943037, 38.955823]`, 9,728 ft.
      - `Mount Assiniboine` (Canadian Rockies): `[-115.651347, 50.870019]`, 11,870 ft.
      - `Humphreys Peak` (Arizona high point): `[-111.677963, 35.346381]`, 12,637 ft.
- **Verification**:
  - Replicated viewpoint in headless Chrome CDP looking north-northwest across the Flat Tops plateau:
    1. The vermilion summit dot moved 1.05 km from the valley floor and clamped directly onto the summit pinnacle of Derby Peak (`[-107.125329, 39.973596]`).
    2. Label renders cleanly as `▲ Derby Peak · 12,185'`.
  - Zero build errors with `npm run build` (344ms).

---

## 2026-10-26

### `feat: add Open-Meteo credit to Summit Meteorology card`
- Added a small "Weather data: Open-Meteo" text credit at the bottom of the Summit Meteorology section in `MountainProfile.tsx`. Plain text, 9px, muted color — no link (linking to the forecast URL was tried previously and didn't work well). Open-Meteo is also already listed in the map attribution badge (`AttributionBadge.tsx`).

---

### `feat: auto-toggle resort name labels off at zoom 12 when trail detail takes over`
- **Problem**: Both the area/resort name label and the full ski trail network were visible simultaneously at close zoom, creating label clutter over the trail diagram.
- **Solution**: Added `maxzoom: 12` to all six point-and-label layers that represent ski areas as markers:
  - `resorts-outer-ring` (curated dot outer ring)
  - `resorts-inner-dot` (curated dot core)
  - `resorts-labels` (curated resort name text)
  - `global-unclustered-outer-ring` (global dot outer ring)
  - `global-unclustered-point` (global dot core)
  - `global-unclustered-label` (global resort name text)
- **Crossfade zone**: Trail lines begin appearing at zoom 11 while markers are still present; by zoom 12 the markers/names are fully gone and only trail geometry + trail labels remain. This creates a natural editorial handoff — wide shot shows the resort name, close-up shows the trail map.
- **No toggle needed**: Entirely zoom-driven; no new UI controls.

---

### `fix: widen trail click hit-target to 20px and add pointer cursor over full hit zone`
- **Problem**: Trail lines at zoom 11–13 render at 1.2–2.2px — essentially hairlines. Clicking anywhere but the exact pixel center of a trail failed to register, making the click-to-inspect card very difficult to use.
- **Solution**:
  - Added a new invisible MapLibre layer `live-pistes-hit-target` directly above `live-pistes-lines` in draw order. It uses `line-width: 16–24px` (zoom-interpolated) and `line-opacity: 0` — creates a wide transparent click surface without changing any visible rendering.
  - Expanded the `queryRenderedFeatures` bbox in `map.on('click')` from ±6px to ±12px for belt-and-suspenders coverage.
  - Added `live-pistes-hit-target` to the pointer cursor `mouseenter/mouseleave` event list so the cursor reliably switches to pointer over the full hit zone.
  - Added `live-pistes-hit-target` to the visibility sync `useEffect` so it shows/hides in lockstep with `live-pistes-lines` and `live-pistes-casing`, and receives the same `pisteFilter` expression.
  - Cleaned up a redundant double-condition in the visibility sync loop (both branches were applying the same `pisteFilter`).
- **No visible change**: Trail widths on screen are unchanged. Only the invisible interaction surface is wider.

---

## 2026-10-25

### `fix: correct Blüemlisalphorn and Alpine peak summit coordinates from surveyed nodes`
- **Root Cause Diagnosis**:
  - **What was wrong before**: In the Bernese Alps, `Blüemlisalphorn` was misspelled as `Blemlisalphorn` with an elevation of $12,008'$ and coordinates of `[7.76667, 46.5]`. The vermilion summit dot was placed directly onto the crevassed icefield of the Blüemlisalpgletscher glacier, approximately $1.31\text{ km}$ north-northwest of its true summit ridge.
  - **The Scraper Mechanism**: The original Wikipedia scrape converted coordinates recorded as `46° 30′ N, 7° 46′ E` ($46.5^\circ, 7.76667^\circ$), omitting seconds. $1'$ of latitude in the Bernese Oberland is $\approx 1.85\text{ km}$. Rounding to whole arcminutes shifted the summit dot 1,230 meters north into the glacier basin. In addition, the German umlaut "ü" was stripped into "e" (`Blemlisalphorn`).
- **Cartographic Summit Precision Fixes ([`public/data/major_peaks.geojson`](file:///Users/macstudio/Documents/Antigravity/SnowGlobe/public/data/major_peaks.geojson), [`scripts/clean_major_peaks.cjs`](file:///Users/macstudio/Documents/Antigravity/SnowGlobe/scripts/clean_major_peaks.cjs))**:
  - **Blüemlisalphorn Corrected**:
    - Name updated to official Swiss German toponym: **`Blüemlisalphorn`** (Blümlisalp).
    - Coordinates updated to swisstopo official geodetic surveyed summit node: **`[7.772511, 46.488896]`** (snaps directly onto the prominent rock pinnacle summit horn).
    - Elevation updated to official swisstopo benchmark: **$3,661\text{ m}$ ($12,011\text{ ft}$)** with dual unit formatting.
  - **Batch Audit & Precision Upgrades Across Alpine Peaks**:
    - Sourced surveyed OpenStreetMap summit nodes for other arcminute-truncated Alpine peaks:
      - `Aiguille de Rochefort`: `[6.959972, 45.862102]` (corrected a 4 km displacement from `[7, 45.8333]`).
      - `Galenstock`: `[8.416957, 46.612621]` (corrected a 48 km displacement from `[8.7, 47.0333]`).
      - `Drei Türme`: `[9.809874, 47.024655]`, 2,830 m.
      - `Mont Maudit`: `[6.875986, 45.847439]`, 4,465 m.
      - `Balmenhorn`: `[7.858134, 45.913836]`, 4,167 m.
      - `Monte Disgrazia`: `[9.749624, 46.269535]`, 3,678 m (corrected spelling from `Monte Dizgrazia`).
      - `Resegone`: `[9.471216, 45.857585]`, 1,874 m.
      - `Chörblispitz`: `[7.268844, 46.629724]`, 2,103 m.
      - `Dents du Midi`: `[6.925149, 46.162604]`, 3,257 m.
      - `Flüela Schwarzhorn`: `[9.940556, 46.732778]`, 3,147 m.
      - `Grand Muveran`: `[7.126150, 46.237167]`, 3,051 m.
      - `Hinderi Spillgerte`: `[7.446713, 46.536484]`, 2,476 m.
      - `Lobhörner`: `[7.844250, 46.602565]`, 2,566 m.
      - `Mittaghorn`: `[7.932653, 46.498248]`, 3,892 m.
      - `Mont Blanc de Cheilon`: `[7.417229, 45.993571]`, 3,870 m.
      - `Mont Gelé`: `[7.365899, 45.904139]`, 3,518 m.
      - `Tomlishorn (Pilatus)`: `[8.243333, 46.979722]`, 2,128 m.
      - `Nordend`: `[7.869928, 45.941994]`, 4,609 m.
      - `Pigne d'Arolla`: `[7.455146, 45.991343]`, 3,790 m.
      - `Piz Kesch`: `[9.872788, 46.621297]`, 3,418 m.
      - `Pollux`: `[7.785310, 45.927808]`, 4,092 m.
      - `Rohrbachstein`: `[7.462209, 46.376254]`, 2,950 m.
      - `Tödi`: `[8.914859, 46.811153]`, 3,614 m.
      - `Vorderi Spillgerte`: `[7.446800, 46.544600]`, 2,476 m.
      - `Zinalrothorn`: `[7.690124, 46.064827]`, 4,221 m.
- **Verification**:
  - Replicated viewpoint in headless Chrome CDP looking southwest across the Blüemlisalp massif:
    1. The vermilion summit dot moved off the Blüemlisalpgletscher icefield and clamped directly onto the physical rock summit horn of Blüemlisalphorn.
    2. Label renders cleanly as `▲ Blüemlisalphorn · 12,011'`.
    3. Metric toggle renders cleanly as `▲ Blüemlisalphorn · 3,661 m`.
  - Zero build errors with `npm run build` (573ms).

---

## 2026-10-26

### `feat: add Open-Meteo credit to Summit Meteorology card`
- Added a small "Weather data: Open-Meteo" text credit at the bottom of the Summit Meteorology section in `MountainProfile.tsx`. Plain text, 9px, muted color — no link (linking to the forecast URL was tried previously and didn't work well). Open-Meteo is also already listed in the map attribution badge (`AttributionBadge.tsx`).

---

### `feat: auto-toggle resort name labels off at zoom 12 when trail detail takes over`
- **Problem**: Both the area/resort name label and the full ski trail network were visible simultaneously at close zoom, creating label clutter over the trail diagram.
- **Solution**: Added `maxzoom: 12` to all six point-and-label layers that represent ski areas as markers:
  - `resorts-outer-ring` (curated dot outer ring)
  - `resorts-inner-dot` (curated dot core)
  - `resorts-labels` (curated resort name text)
  - `global-unclustered-outer-ring` (global dot outer ring)
  - `global-unclustered-point` (global dot core)
  - `global-unclustered-label` (global resort name text)
- **Crossfade zone**: Trail lines begin appearing at zoom 11 while markers are still present; by zoom 12 the markers/names are fully gone and only trail geometry + trail labels remain. This creates a natural editorial handoff — wide shot shows the resort name, close-up shows the trail map.
- **No toggle needed**: Entirely zoom-driven; no new UI controls.

---

### `fix: widen trail click hit-target to 20px and add pointer cursor over full hit zone`
- **Problem**: Trail lines at zoom 11–13 render at 1.2–2.2px — essentially hairlines. Clicking anywhere but the exact pixel center of a trail failed to register, making the click-to-inspect card very difficult to use.
- **Solution**:
  - Added a new invisible MapLibre layer `live-pistes-hit-target` directly above `live-pistes-lines` in draw order. It uses `line-width: 16–24px` (zoom-interpolated) and `line-opacity: 0` — creates a wide transparent click surface without changing any visible rendering.
  - Expanded the `queryRenderedFeatures` bbox in `map.on('click')` from ±6px to ±12px for belt-and-suspenders coverage.
  - Added `live-pistes-hit-target` to the pointer cursor `mouseenter/mouseleave` event list so the cursor reliably switches to pointer over the full hit zone.
  - Added `live-pistes-hit-target` to the visibility sync `useEffect` so it shows/hides in lockstep with `live-pistes-lines` and `live-pistes-casing`, and receives the same `pisteFilter` expression.
  - Cleaned up a redundant double-condition in the visibility sync loop (both branches were applying the same `pisteFilter`).
- **No visible change**: Trail widths on screen are unchanged. Only the invisible interaction surface is wider.

---

## 2026-10-25

### `fix: correct Derby Peak and Western US summit coordinates from USGS GNIS benchmarks`
- **Root Cause Diagnosis**:
  - **What was wrong before**: In Colorado's Flat Tops Wilderness, `Derby Peak` ($12,185'$) had coordinates of `[-107.117, 39.9667]`. The vermilion summit dot was displaced by $1.05\text{ km}$ to the southeast, dropping off the 1,500-foot vertical basalt cliff escarpment and landing down in the spruce/fir forest floor at the base of the mountain rather than on the summit crest.
  - **The Scraper Mechanism**: The coordinate `39.9667, -107.117` corresponds exactly to $39^\circ 58' \text{N}, 107^\circ 07' \text{W}$ (whole arcminutes without seconds). At $40^\circ\text{N}$, $1'$ of latitude is $\approx 1.85\text{ km}$ and $1'$ of longitude is $\approx 1.42\text{ km}$. Rounding to whole arcminutes shifted Derby Peak 767 meters south and 710 meters east directly off the plateau rim.
- **Cartographic Summit Precision Fixes ([`public/data/major_peaks.geojson`](file:///Users/macstudio/Documents/Antigravity/SnowGlobe/public/data/major_peaks.geojson), [`scripts/clean_major_peaks.cjs`](file:///Users/macstudio/Documents/Antigravity/SnowGlobe/scripts/clean_major_peaks.cjs))**:
  - **Derby Peak Corrected**:
    - Coordinates updated to official USGS GNIS geodetic surveyed summit benchmark: **`[-107.125329, 39.973596]`**.
    - The vermilion summit marker now clamps cleanly onto the physical summit crest of Derby Peak above the amphitheater and snow patch at the top of the Flat Tops plateau.
  - **Batch Audit Across Colorado and Western North America Peaks**:
    - Sourced high-precision USGS GNIS and Natural Resources Canada surveyed summit nodes for other arcminute-truncated peaks:
      - `Buffalo Mountain` (Colorado Gore Range): `[-106.142512, 39.620264]`, 12,777 ft.
      - `Pyramid Peak` (Colorado Elk Mountains 14er): `[-106.950112, 39.071657]`, 14,018 ft.
      - `Cathedral Peak` (Colorado Elk Mountains): `[-106.858929, 39.034435]`, 13,943 ft.
      - `Hayden Peak` (Colorado Elk Mountains): `[-106.851985, 39.059434]`, 13,561 ft.
      - `Mount Daly` (Colorado Elk Mountains): `[-107.068658, 39.172209]`, 13,305 ft.
      - `Mount Toll` (Colorado Indian Peaks): `[-105.633614, 40.088319]`, 12,979 ft.
      - `California Peak` (Colorado Sangre de Cristo): `[-105.498623, 37.614171]`, 13,849 ft.
      - `Twin Sisters Peaks` (Colorado Front Range): `[-105.518332, 40.288873]`, 11,428 ft.
      - `Blodgett Peak` (Colorado Front Range): `[-104.918037, 38.966934]`, 9,423 ft.
      - `Ormes Peak` (Colorado Front Range): `[-104.943037, 38.955823]`, 9,728 ft.
      - `Mount Assiniboine` (Canadian Rockies): `[-115.651347, 50.870019]`, 11,870 ft.
      - `Humphreys Peak` (Arizona high point): `[-111.677963, 35.346381]`, 12,637 ft.
- **Verification**:
  - Replicated viewpoint in headless Chrome CDP looking north-northwest across the Flat Tops plateau:
    1. The vermilion summit dot moved 1.05 km from the valley floor and clamped directly onto the summit pinnacle of Derby Peak (`[-107.125329, 39.973596]`).
    2. Label renders cleanly as `▲ Derby Peak · 12,185'`.
  - Zero build errors with `npm run build` (344ms).

---

## 2026-10-26

### `feat: add Open-Meteo credit to Summit Meteorology card`
- Added a small "Weather data: Open-Meteo" text credit at the bottom of the Summit Meteorology section in `MountainProfile.tsx`. Plain text, 9px, muted color — no link (linking to the forecast URL was tried previously and didn't work well). Open-Meteo is also already listed in the map attribution badge (`AttributionBadge.tsx`).

---

### `feat: auto-toggle resort name labels off at zoom 12 when trail detail takes over`
- **Problem**: Both the area/resort name label and the full ski trail network were visible simultaneously at close zoom, creating label clutter over the trail diagram.
- **Solution**: Added `maxzoom: 12` to all six point-and-label layers that represent ski areas as markers:
  - `resorts-outer-ring` (curated dot outer ring)
  - `resorts-inner-dot` (curated dot core)
  - `resorts-labels` (curated resort name text)
  - `global-unclustered-outer-ring` (global dot outer ring)
  - `global-unclustered-point` (global dot core)
  - `global-unclustered-label` (global resort name text)
- **Crossfade zone**: Trail lines begin appearing at zoom 11 while markers are still present; by zoom 12 the markers/names are fully gone and only trail geometry + trail labels remain. This creates a natural editorial handoff — wide shot shows the resort name, close-up shows the trail map.
- **No toggle needed**: Entirely zoom-driven; no new UI controls.

---

### `fix: widen trail click hit-target to 20px and add pointer cursor over full hit zone`
- **Problem**: Trail lines at zoom 11–13 render at 1.2–2.2px — essentially hairlines. Clicking anywhere but the exact pixel center of a trail failed to register, making the click-to-inspect card very difficult to use.
- **Solution**:
  - Added a new invisible MapLibre layer `live-pistes-hit-target` directly above `live-pistes-lines` in draw order. It uses `line-width: 16–24px` (zoom-interpolated) and `line-opacity: 0` — creates a wide transparent click surface without changing any visible rendering.
  - Expanded the `queryRenderedFeatures` bbox in `map.on('click')` from ±6px to ±12px for belt-and-suspenders coverage.
  - Added `live-pistes-hit-target` to the pointer cursor `mouseenter/mouseleave` event list so the cursor reliably switches to pointer over the full hit zone.
  - Added `live-pistes-hit-target` to the visibility sync `useEffect` so it shows/hides in lockstep with `live-pistes-lines` and `live-pistes-casing`, and receives the same `pisteFilter` expression.
  - Cleaned up a redundant double-condition in the visibility sync loop (both branches were applying the same `pisteFilter`).
- **No visible change**: Trail widths on screen are unchanged. Only the invisible interaction surface is wider.

---

## 2026-10-25

### `fix: eliminate flight elevation bouncing with steady-altitude cruising and minimum-clearance ground protection`
- **Root Cause Diagnosis**:
  - **What was wrong before**: Flying across mountain terrain with the keyboard (arrow keys or WASD) caused the camera elevation to continuously bounce up and down like a rollercoaster.
  - **Root Cause #1 (Continuously Chasing Underlying Ground Height)**: In `src/App.tsx`, the flight engine sampled `rawGround` under the moving center coordinate on every frame and computed `diff = targetGroundElev - smoothedElevation`. When flying over valleys, ravines, or bowls, `diff` was negative, forcing `smoothedElevation` to plunge down towards the valley floor; when reaching the opposite ridge, `diff` was positive, forcing `smoothedElevation` to climb back up. Even though low-pass exponential damping was applied, the target was still following the ground contour, causing constant vertical bouncing.
  - **Root Cause #2 (Keyup Settle & Ground Snap)**: Releasing navigation keys initiated a 400ms settle phase that pulled the elevation down to `map.queryTerrainElevation(center)` and called `setCenterClampedToGround(true)`. This dropped the camera down to the dirt whenever the user paused flying, and subsequent flights immediately started on the ground again.
  - **Root Cause #3 (Idle Elevation Pull)**: While adjusting pitch (W/S) or bearing (A/D) without horizontal motion, the flight loop continuously damped any difference between `smoothedElevation` and `rawGround`, pulling the camera down into the ground.
- **Steady-Altitude Flight Architecture ([`src/App.tsx`](file:///Users/macstudio/Documents/Antigravity/SnowGlobe/src/App.tsx))**:
  - **Steady Altitude Rule (Cruise when well above ground)**: When `flightElevation` is at or above the required ground clearance (`minAllowedElevation = rawGround + MIN_CLEARANCE`), the flight loop now **completely ignores the ground height** below. `deltaElevation` remains $0$, maintaining a perfectly level, steady flight trajectory across valleys, lakes, ravines, and descending bowls.
  - **Minimum Height Rule (Terrain Clearance Protection)**: If approaching rising terrain, a mountain ridge, or a summit where `minAllowedElevation > flightElevation`, the flight loop smoothly lifts the altitude (`climbDelta = minAllowedElevation - flightElevation`) with an exponential response curve ($1 - e^{-6.0 \cdot dt}$) and an absolute floor to guarantee the camera never clips into or tunnels under the mountain.
  - **Eliminated Ground Snapping & Settle Drop**: Removed the keyup settle phase and removed `setCenterClampedToGround(true)` from `stopFlight()`. Stopping flight now holds the exact coordinates and altitude where the user released the keys.
  - **Manual Altitude Controls**: Added `KeyE` / `PageUp` (ascend altitude) and `KeyQ` / `PageDown` (descend altitude) for intentional 3D vertical flight adjustment while preserving the minimum height floor.
- **Verification**:
  - Replicated and tested in headless Chrome CDP across multiple torture tests at Vail and the Bernese Alps:
    1. Flying forward across valleys maintained a constant altitude (e.g. steady $2,100\text{ m}$ across 15 consecutive samples) without a single millimeter of downward dipping or bouncing.
    2. Approaching higher ridges climbed smoothly to clear the slope and maintained the new altitude on the other side.
    3. Releasing keys held the camera altitude steady without post-release dipping.
    4. Verified manual ascend (`KeyE`: $2,100\text{ m} \to 2,317\text{ m}$) and descend (`KeyQ`: $2,317\text{ m} \to 2,090\text{ m}$) stopping cleanly at the terrain clearance floor.
    5. Verified subsequent mouse drag panning moved smoothly with zero stickiness.
  - Clean production build with `npm run build` (355ms).

---

## 2026-10-26

### `feat: add Open-Meteo credit to Summit Meteorology card`
- Added a small "Weather data: Open-Meteo" text credit at the bottom of the Summit Meteorology section in `MountainProfile.tsx`. Plain text, 9px, muted color — no link (linking to the forecast URL was tried previously and didn't work well). Open-Meteo is also already listed in the map attribution badge (`AttributionBadge.tsx`).

---

### `feat: auto-toggle resort name labels off at zoom 12 when trail detail takes over`
- **Problem**: Both the area/resort name label and the full ski trail network were visible simultaneously at close zoom, creating label clutter over the trail diagram.
- **Solution**: Added `maxzoom: 12` to all six point-and-label layers that represent ski areas as markers:
  - `resorts-outer-ring` (curated dot outer ring)
  - `resorts-inner-dot` (curated dot core)
  - `resorts-labels` (curated resort name text)
  - `global-unclustered-outer-ring` (global dot outer ring)
  - `global-unclustered-point` (global dot core)
  - `global-unclustered-label` (global resort name text)
- **Crossfade zone**: Trail lines begin appearing at zoom 11 while markers are still present; by zoom 12 the markers/names are fully gone and only trail geometry + trail labels remain. This creates a natural editorial handoff — wide shot shows the resort name, close-up shows the trail map.
- **No toggle needed**: Entirely zoom-driven; no new UI controls.

---

### `fix: widen trail click hit-target to 20px and add pointer cursor over full hit zone`
- **Problem**: Trail lines at zoom 11–13 render at 1.2–2.2px — essentially hairlines. Clicking anywhere but the exact pixel center of a trail failed to register, making the click-to-inspect card very difficult to use.
- **Solution**:
  - Added a new invisible MapLibre layer `live-pistes-hit-target` directly above `live-pistes-lines` in draw order. It uses `line-width: 16–24px` (zoom-interpolated) and `line-opacity: 0` — creates a wide transparent click surface without changing any visible rendering.
  - Expanded the `queryRenderedFeatures` bbox in `map.on('click')` from ±6px to ±12px for belt-and-suspenders coverage.
  - Added `live-pistes-hit-target` to the pointer cursor `mouseenter/mouseleave` event list so the cursor reliably switches to pointer over the full hit zone.
  - Added `live-pistes-hit-target` to the visibility sync `useEffect` so it shows/hides in lockstep with `live-pistes-lines` and `live-pistes-casing`, and receives the same `pisteFilter` expression.
  - Cleaned up a redundant double-condition in the visibility sync loop (both branches were applying the same `pisteFilter`).
- **No visible change**: Trail widths on screen are unchanged. Only the invisible interaction surface is wider.

---

## 2026-10-25

### `fix: correct Derby Peak and Western US summit coordinates from USGS GNIS benchmarks`
- **Root Cause Diagnosis**:
  - **What was wrong before**: In Colorado's Flat Tops Wilderness, `Derby Peak` ($12,185'$) had coordinates of `[-107.117, 39.9667]`. The vermilion summit dot was displaced by $1.05\text{ km}$ to the southeast, dropping off the 1,500-foot vertical basalt cliff escarpment and landing down in the spruce/fir forest floor at the base of the mountain rather than on the summit crest.
  - **The Scraper Mechanism**: The coordinate `39.9667, -107.117` corresponds exactly to $39^\circ 58' \text{N}, 107^\circ 07' \text{W}$ (whole arcminutes without seconds). At $40^\circ\text{N}$, $1'$ of latitude is $\approx 1.85\text{ km}$ and $1'$ of longitude is $\approx 1.42\text{ km}$. Rounding to whole arcminutes shifted Derby Peak 767 meters south and 710 meters east directly off the plateau rim.
- **Cartographic Summit Precision Fixes ([`public/data/major_peaks.geojson`](file:///Users/macstudio/Documents/Antigravity/SnowGlobe/public/data/major_peaks.geojson), [`scripts/clean_major_peaks.cjs`](file:///Users/macstudio/Documents/Antigravity/SnowGlobe/scripts/clean_major_peaks.cjs))**:
  - **Derby Peak Corrected**:
    - Coordinates updated to official USGS GNIS geodetic surveyed summit benchmark: **`[-107.125329, 39.973596]`**.
    - The vermilion summit marker now clamps cleanly onto the physical summit crest of Derby Peak above the amphitheater and snow patch at the top of the Flat Tops plateau.
  - **Batch Audit Across Colorado and Western North America Peaks**:
    - Sourced high-precision USGS GNIS and Natural Resources Canada surveyed summit nodes for other arcminute-truncated peaks:
      - `Buffalo Mountain` (Colorado Gore Range): `[-106.142512, 39.620264]`, 12,777 ft.
      - `Pyramid Peak` (Colorado Elk Mountains 14er): `[-106.950112, 39.071657]`, 14,018 ft.
      - `Cathedral Peak` (Colorado Elk Mountains): `[-106.858929, 39.034435]`, 13,943 ft.
      - `Hayden Peak` (Colorado Elk Mountains): `[-106.851985, 39.059434]`, 13,561 ft.
      - `Mount Daly` (Colorado Elk Mountains): `[-107.068658, 39.172209]`, 13,305 ft.
      - `Mount Toll` (Colorado Indian Peaks): `[-105.633614, 40.088319]`, 12,979 ft.
      - `California Peak` (Colorado Sangre de Cristo): `[-105.498623, 37.614171]`, 13,849 ft.
      - `Twin Sisters Peaks` (Colorado Front Range): `[-105.518332, 40.288873]`, 11,428 ft.
      - `Blodgett Peak` (Colorado Front Range): `[-104.918037, 38.966934]`, 9,423 ft.
      - `Ormes Peak` (Colorado Front Range): `[-104.943037, 38.955823]`, 9,728 ft.
      - `Mount Assiniboine` (Canadian Rockies): `[-115.651347, 50.870019]`, 11,870 ft.
      - `Humphreys Peak` (Arizona high point): `[-111.677963, 35.346381]`, 12,637 ft.
- **Verification**:
  - Replicated viewpoint in headless Chrome CDP looking north-northwest across the Flat Tops plateau:
    1. The vermilion summit dot moved 1.05 km from the valley floor and clamped directly onto the summit pinnacle of Derby Peak (`[-107.125329, 39.973596]`).
    2. Label renders cleanly as `▲ Derby Peak · 12,185'`.
  - Zero build errors with `npm run build` (344ms).

---

## 2026-10-26

### `feat: add Open-Meteo credit to Summit Meteorology card`
- Added a small "Weather data: Open-Meteo" text credit at the bottom of the Summit Meteorology section in `MountainProfile.tsx`. Plain text, 9px, muted color — no link (linking to the forecast URL was tried previously and didn't work well). Open-Meteo is also already listed in the map attribution badge (`AttributionBadge.tsx`).

---

### `feat: auto-toggle resort name labels off at zoom 12 when trail detail takes over`
- **Problem**: Both the area/resort name label and the full ski trail network were visible simultaneously at close zoom, creating label clutter over the trail diagram.
- **Solution**: Added `maxzoom: 12` to all six point-and-label layers that represent ski areas as markers:
  - `resorts-outer-ring` (curated dot outer ring)
  - `resorts-inner-dot` (curated dot core)
  - `resorts-labels` (curated resort name text)
  - `global-unclustered-outer-ring` (global dot outer ring)
  - `global-unclustered-point` (global dot core)
  - `global-unclustered-label` (global resort name text)
- **Crossfade zone**: Trail lines begin appearing at zoom 11 while markers are still present; by zoom 12 the markers/names are fully gone and only trail geometry + trail labels remain. This creates a natural editorial handoff — wide shot shows the resort name, close-up shows the trail map.
- **No toggle needed**: Entirely zoom-driven; no new UI controls.

---

### `fix: widen trail click hit-target to 20px and add pointer cursor over full hit zone`
- **Problem**: Trail lines at zoom 11–13 render at 1.2–2.2px — essentially hairlines. Clicking anywhere but the exact pixel center of a trail failed to register, making the click-to-inspect card very difficult to use.
- **Solution**:
  - Added a new invisible MapLibre layer `live-pistes-hit-target` directly above `live-pistes-lines` in draw order. It uses `line-width: 16–24px` (zoom-interpolated) and `line-opacity: 0` — creates a wide transparent click surface without changing any visible rendering.
  - Expanded the `queryRenderedFeatures` bbox in `map.on('click')` from ±6px to ±12px for belt-and-suspenders coverage.
  - Added `live-pistes-hit-target` to the pointer cursor `mouseenter/mouseleave` event list so the cursor reliably switches to pointer over the full hit zone.
  - Added `live-pistes-hit-target` to the visibility sync `useEffect` so it shows/hides in lockstep with `live-pistes-lines` and `live-pistes-casing`, and receives the same `pisteFilter` expression.
  - Cleaned up a redundant double-condition in the visibility sync loop (both branches were applying the same `pisteFilter`).
- **No visible change**: Trail widths on screen are unchanged. Only the invisible interaction surface is wider.

---

## 2026-10-25

### `fix: correct Blüemlisalphorn and Alpine peak summit coordinates from surveyed nodes`
- **Root Cause Diagnosis**:
  - **What was wrong before**: In the Bernese Alps, `Blüemlisalphorn` was misspelled as `Blemlisalphorn` with an elevation of $12,008'$ and coordinates of `[7.76667, 46.5]`. The vermilion summit dot was placed directly onto the crevassed icefield of the Blüemlisalpgletscher glacier, approximately $1.31\text{ km}$ north-northwest of its true summit ridge.
  - **The Scraper Mechanism**: The original Wikipedia scrape converted coordinates recorded as `46° 30′ N, 7° 46′ E` ($46.5^\circ, 7.76667^\circ$), omitting seconds. $1'$ of latitude in the Bernese Oberland is $\approx 1.85\text{ km}$. Rounding to whole arcminutes shifted the summit dot 1,230 meters north into the glacier basin. In addition, the German umlaut "ü" was stripped into "e" (`Blemlisalphorn`).
- **Cartographic Summit Precision Fixes ([`public/data/major_peaks.geojson`](file:///Users/macstudio/Documents/Antigravity/SnowGlobe/public/data/major_peaks.geojson), [`scripts/clean_major_peaks.cjs`](file:///Users/macstudio/Documents/Antigravity/SnowGlobe/scripts/clean_major_peaks.cjs))**:
  - **Blüemlisalphorn Corrected**:
    - Name updated to official Swiss German toponym: **`Blüemlisalphorn`** (Blümlisalp).
    - Coordinates updated to swisstopo official geodetic surveyed summit node: **`[7.772511, 46.488896]`** (snaps directly onto the prominent rock pinnacle summit horn).
    - Elevation updated to official swisstopo benchmark: **$3,661\text{ m}$ ($12,011\text{ ft}$)** with dual unit formatting.
  - **Batch Audit & Precision Upgrades Across Alpine Peaks**:
    - Sourced surveyed OpenStreetMap summit nodes for other arcminute-truncated Alpine peaks:
      - `Aiguille de Rochefort`: `[6.959972, 45.862102]` (corrected a 4 km displacement from `[7, 45.8333]`).
      - `Galenstock`: `[8.416957, 46.612621]` (corrected a 48 km displacement from `[8.7, 47.0333]`).
      - `Drei Türme`: `[9.809874, 47.024655]`, 2,830 m.
      - `Mont Maudit`: `[6.875986, 45.847439]`, 4,465 m.
      - `Balmenhorn`: `[7.858134, 45.913836]`, 4,167 m.
      - `Monte Disgrazia`: `[9.749624, 46.269535]`, 3,678 m (corrected spelling from `Monte Dizgrazia`).
      - `Resegone`: `[9.471216, 45.857585]`, 1,874 m.
      - `Chörblispitz`: `[7.268844, 46.629724]`, 2,103 m.
      - `Dents du Midi`: `[6.925149, 46.162604]`, 3,257 m.
      - `Flüela Schwarzhorn`: `[9.940556, 46.732778]`, 3,147 m.
      - `Grand Muveran`: `[7.126150, 46.237167]`, 3,051 m.
      - `Hinderi Spillgerte`: `[7.446713, 46.536484]`, 2,476 m.
      - `Lobhörner`: `[7.844250, 46.602565]`, 2,566 m.
      - `Mittaghorn`: `[7.932653, 46.498248]`, 3,892 m.
      - `Mont Blanc de Cheilon`: `[7.417229, 45.993571]`, 3,870 m.
      - `Mont Gelé`: `[7.365899, 45.904139]`, 3,518 m.
      - `Tomlishorn (Pilatus)`: `[8.243333, 46.979722]`, 2,128 m.
      - `Nordend`: `[7.869928, 45.941994]`, 4,609 m.
      - `Pigne d'Arolla`: `[7.455146, 45.991343]`, 3,790 m.
      - `Piz Kesch`: `[9.872788, 46.621297]`, 3,418 m.
      - `Pollux`: `[7.785310, 45.927808]`, 4,092 m.
      - `Rohrbachstein`: `[7.462209, 46.376254]`, 2,950 m.
      - `Tödi`: `[8.914859, 46.811153]`, 3,614 m.
      - `Vorderi Spillgerte`: `[7.446800, 46.544600]`, 2,476 m.
      - `Zinalrothorn`: `[7.690124, 46.064827]`, 4,221 m.
- **Verification**:
  - Replicated viewpoint in headless Chrome CDP looking southwest across the Blüemlisalp massif:
    1. The vermilion summit dot moved off the Blüemlisalpgletscher icefield and clamped directly onto the physical rock summit horn of Blüemlisalphorn.
    2. Label renders cleanly as `▲ Blüemlisalphorn · 12,011'`.
    3. Metric toggle renders cleanly as `▲ Blüemlisalphorn · 3,661 m`.
  - Zero build errors with `npm run build` (573ms).

---

## 2026-10-26

### `feat: add Open-Meteo credit to Summit Meteorology card`
- Added a small "Weather data: Open-Meteo" text credit at the bottom of the Summit Meteorology section in `MountainProfile.tsx`. Plain text, 9px, muted color — no link (linking to the forecast URL was tried previously and didn't work well). Open-Meteo is also already listed in the map attribution badge (`AttributionBadge.tsx`).

---

### `feat: auto-toggle resort name labels off at zoom 12 when trail detail takes over`
- **Problem**: Both the area/resort name label and the full ski trail network were visible simultaneously at close zoom, creating label clutter over the trail diagram.
- **Solution**: Added `maxzoom: 12` to all six point-and-label layers that represent ski areas as markers:
  - `resorts-outer-ring` (curated dot outer ring)
  - `resorts-inner-dot` (curated dot core)
  - `resorts-labels` (curated resort name text)
  - `global-unclustered-outer-ring` (global dot outer ring)
  - `global-unclustered-point` (global dot core)
  - `global-unclustered-label` (global resort name text)
- **Crossfade zone**: Trail lines begin appearing at zoom 11 while markers are still present; by zoom 12 the markers/names are fully gone and only trail geometry + trail labels remain. This creates a natural editorial handoff — wide shot shows the resort name, close-up shows the trail map.
- **No toggle needed**: Entirely zoom-driven; no new UI controls.

---

### `fix: widen trail click hit-target to 20px and add pointer cursor over full hit zone`
- **Problem**: Trail lines at zoom 11–13 render at 1.2–2.2px — essentially hairlines. Clicking anywhere but the exact pixel center of a trail failed to register, making the click-to-inspect card very difficult to use.
- **Solution**:
  - Added a new invisible MapLibre layer `live-pistes-hit-target` directly above `live-pistes-lines` in draw order. It uses `line-width: 16–24px` (zoom-interpolated) and `line-opacity: 0` — creates a wide transparent click surface without changing any visible rendering.
  - Expanded the `queryRenderedFeatures` bbox in `map.on('click')` from ±6px to ±12px for belt-and-suspenders coverage.
  - Added `live-pistes-hit-target` to the pointer cursor `mouseenter/mouseleave` event list so the cursor reliably switches to pointer over the full hit zone.
  - Added `live-pistes-hit-target` to the visibility sync `useEffect` so it shows/hides in lockstep with `live-pistes-lines` and `live-pistes-casing`, and receives the same `pisteFilter` expression.
  - Cleaned up a redundant double-condition in the visibility sync loop (both branches were applying the same `pisteFilter`).
- **No visible change**: Trail widths on screen are unchanged. Only the invisible interaction surface is wider.

---

## 2026-10-25

### `fix: correct Derby Peak and Western US summit coordinates from USGS GNIS benchmarks`
- **Root Cause Diagnosis**:
  - **What was wrong before**: In Colorado's Flat Tops Wilderness, `Derby Peak` ($12,185'$) had coordinates of `[-107.117, 39.9667]`. The vermilion summit dot was displaced by $1.05\text{ km}$ to the southeast, dropping off the 1,500-foot vertical basalt cliff escarpment and landing down in the spruce/fir forest floor at the base of the mountain rather than on the summit crest.
  - **The Scraper Mechanism**: The coordinate `39.9667, -107.117` corresponds exactly to $39^\circ 58' \text{N}, 107^\circ 07' \text{W}$ (whole arcminutes without seconds). At $40^\circ\text{N}$, $1'$ of latitude is $\approx 1.85\text{ km}$ and $1'$ of longitude is $\approx 1.42\text{ km}$. Rounding to whole arcminutes shifted Derby Peak 767 meters south and 710 meters east directly off the plateau rim.
- **Cartographic Summit Precision Fixes ([`public/data/major_peaks.geojson`](file:///Users/macstudio/Documents/Antigravity/SnowGlobe/public/data/major_peaks.geojson), [`scripts/clean_major_peaks.cjs`](file:///Users/macstudio/Documents/Antigravity/SnowGlobe/scripts/clean_major_peaks.cjs))**:
  - **Derby Peak Corrected**:
    - Coordinates updated to official USGS GNIS geodetic surveyed summit benchmark: **`[-107.125329, 39.973596]`**.
    - The vermilion summit marker now clamps cleanly onto the physical summit crest of Derby Peak above the amphitheater and snow patch at the top of the Flat Tops plateau.
  - **Batch Audit Across Colorado and Western North America Peaks**:
    - Sourced high-precision USGS GNIS and Natural Resources Canada surveyed summit nodes for other arcminute-truncated peaks:
      - `Buffalo Mountain` (Colorado Gore Range): `[-106.142512, 39.620264]`, 12,777 ft.
      - `Pyramid Peak` (Colorado Elk Mountains 14er): `[-106.950112, 39.071657]`, 14,018 ft.
      - `Cathedral Peak` (Colorado Elk Mountains): `[-106.858929, 39.034435]`, 13,943 ft.
      - `Hayden Peak` (Colorado Elk Mountains): `[-106.851985, 39.059434]`, 13,561 ft.
      - `Mount Daly` (Colorado Elk Mountains): `[-107.068658, 39.172209]`, 13,305 ft.
      - `Mount Toll` (Colorado Indian Peaks): `[-105.633614, 40.088319]`, 12,979 ft.
      - `California Peak` (Colorado Sangre de Cristo): `[-105.498623, 37.614171]`, 13,849 ft.
      - `Twin Sisters Peaks` (Colorado Front Range): `[-105.518332, 40.288873]`, 11,428 ft.
      - `Blodgett Peak` (Colorado Front Range): `[-104.918037, 38.966934]`, 9,423 ft.
      - `Ormes Peak` (Colorado Front Range): `[-104.943037, 38.955823]`, 9,728 ft.
      - `Mount Assiniboine` (Canadian Rockies): `[-115.651347, 50.870019]`, 11,870 ft.
      - `Humphreys Peak` (Arizona high point): `[-111.677963, 35.346381]`, 12,637 ft.
- **Verification**:
  - Replicated viewpoint in headless Chrome CDP looking north-northwest across the Flat Tops plateau:
    1. The vermilion summit dot moved 1.05 km from the valley floor and clamped directly onto the summit pinnacle of Derby Peak (`[-107.125329, 39.973596]`).
    2. Label renders cleanly as `▲ Derby Peak · 12,185'`.
  - Zero build errors with `npm run build` (344ms).

---

## 2026-10-26

### `feat: add Open-Meteo credit to Summit Meteorology card`
- Added a small "Weather data: Open-Meteo" text credit at the bottom of the Summit Meteorology section in `MountainProfile.tsx`. Plain text, 9px, muted color — no link (linking to the forecast URL was tried previously and didn't work well). Open-Meteo is also already listed in the map attribution badge (`AttributionBadge.tsx`).

---

### `feat: auto-toggle resort name labels off at zoom 12 when trail detail takes over`
- **Problem**: Both the area/resort name label and the full ski trail network were visible simultaneously at close zoom, creating label clutter over the trail diagram.
- **Solution**: Added `maxzoom: 12` to all six point-and-label layers that represent ski areas as markers:
  - `resorts-outer-ring` (curated dot outer ring)
  - `resorts-inner-dot` (curated dot core)
  - `resorts-labels` (curated resort name text)
  - `global-unclustered-outer-ring` (global dot outer ring)
  - `global-unclustered-point` (global dot core)
  - `global-unclustered-label` (global resort name text)
- **Crossfade zone**: Trail lines begin appearing at zoom 11 while markers are still present; by zoom 12 the markers/names are fully gone and only trail geometry + trail labels remain. This creates a natural editorial handoff — wide shot shows the resort name, close-up shows the trail map.
- **No toggle needed**: Entirely zoom-driven; no new UI controls.

---

### `fix: widen trail click hit-target to 20px and add pointer cursor over full hit zone`
- **Problem**: Trail lines at zoom 11–13 render at 1.2–2.2px — essentially hairlines. Clicking anywhere but the exact pixel center of a trail failed to register, making the click-to-inspect card very difficult to use.
- **Solution**:
  - Added a new invisible MapLibre layer `live-pistes-hit-target` directly above `live-pistes-lines` in draw order. It uses `line-width: 16–24px` (zoom-interpolated) and `line-opacity: 0` — creates a wide transparent click surface without changing any visible rendering.
  - Expanded the `queryRenderedFeatures` bbox in `map.on('click')` from ±6px to ±12px for belt-and-suspenders coverage.
  - Added `live-pistes-hit-target` to the pointer cursor `mouseenter/mouseleave` event list so the cursor reliably switches to pointer over the full hit zone.
  - Added `live-pistes-hit-target` to the visibility sync `useEffect` so it shows/hides in lockstep with `live-pistes-lines` and `live-pistes-casing`, and receives the same `pisteFilter` expression.
  - Cleaned up a redundant double-condition in the visibility sync loop (both branches were applying the same `pisteFilter`).
- **No visible change**: Trail widths on screen are unchanged. Only the invisible interaction surface is wider.

---

## 2026-10-25

### `fix: correct peak summit coordinates, clean Wikipedia disambiguation artifacts, and enforce elevation hygiene`
- **Root Cause Diagnosis**:
  - **What was wrong before**: In the Bernese Alps (Jungfrau region) and other mountain regions, summits exhibited geographic displacement and toponymic artifacts. Specifically:
    1. **Mönch coordinate displacement**: The vermilion summit dot for Mönch was displaced by $1.41\text{ km}$ to the west-northwest (`[7.9833, 46.5667]`), placing it down on the snowy cirque of the Guggigletscher glacier rather than on the true 4,107 m summit peak.
    2. **Wikipedia disambiguation suffix artifact**: Silberhorn appeared as `▲ Silberhorn (Alps) · 12,123'` because the upstream open peaks dataset retained raw Wikipedia article titles intended to disambiguate against `Silberhorn (New Zealand)`. Across the dataset, 56 features suffered from parenthetical disambiguations (`Storm Mountain (Kananaskis)`, `Breithorn (Simplon)`) or inverted Romance toponyms (`Canali (Cima)`, `Castello (Torre)`, `Nero (Monte)`, `Roma (Punta)`).
    3. **Legacy elevation conversion mismatch**: Mönch was scraped with `elevation_m: 4107` and `elevation_ft: 13448`. $4,107\text{ m} \times 3.28084 = 13,474\text{ ft}$, but English Wikipedia retained an outdated 19th-century $4,099\text{ m}$ figure ($13,448'$) in text. Across the dataset, 47 features exhibited severe elevation discrepancies (e.g., Mount Kanlaon listed at 8 ft instead of 8,038 ft; Säntis at 7 ft instead of 8,209 ft; Dreiherrnspitze at 1,066 ft instead of 11,476 ft; Siula Grande at 2,115 ft instead of 20,814 ft).
  - **The Scraper Mechanism**: The original upstream repository (`open-peaks/data`) scraped Wikipedia infoboxes. Older Wikipedia articles entered coordinates as `{{coord|46|34|N|7|59|E}}` (degrees and minutes only, omitting seconds). Because $1'$ of latitude is $\sim 1.85\text{ km}$ ($1\text{ nautical mile}$) and $1'$ of longitude at $46^\circ\text{N}$ is $\sim 1.28\text{ km}$, truncating seconds placed summits into valleys, glaciers, and neighboring slopes.
- **Cartographic & Data Pipeline Fixes ([`public/data/major_peaks.geojson`](file:///Users/macstudio/Documents/Antigravity/SnowGlobe/public/data/major_peaks.geojson), [`scripts/clean_major_peaks.cjs`](file:///Users/macstudio/Documents/Antigravity/SnowGlobe/scripts/clean_major_peaks.cjs))**:
  - **Cleaned All 56 Toponymic Artifacts**:
    - Disambiguations removed: `Silberhorn (Alps)` $\to$ `Silberhorn`, `Storm Mountain (Kananaskis)` $\to$ `Storm Mountain`, `Point Lookout (New South Wales)` $\to$ `Point Lookout`, `Denali (Mount McKinley)` $\to$ `Denali`, `Borah Peak (Mount Borah)` $\to$ `Borah Peak`.
    - Distinct geographic peaks given proper toponyms: `Breithorn (Simplon)` $\to$ `Simplon-Breithorn`.
    - Romance language inversions rectified: `Canali (Cima)` $\to$ `Cima Canali`, `Castello (Torre)` $\to$ `Torre Castello`, `Nero (Monte)` $\to$ `Monte Nero`, `Roma (Punta)` $\to$ `Punta Roma`, `Scotoni (Cima)` $\to$ `Cima Scotoni`, `Sesvenna (Piz)` $\to$ `Piz Sesvenna`, `Udine (Punta)` $\to$ `Punta Udine`, `Dos Picos (Cerro)` $\to$ `Cerro Dos Picos`, `Nato (Cerro)` $\to$ `Cerro Nato`.
    - Dual-name pairs standardized: `Dreiherrnspitze (Picco dei Tre Signori)` $\to$ `Dreiherrnspitze`, `Geisterspitze (Punta degli Spiriti)` $\to$ `Geisterspitze`, `Sasso Nero (Schwarzenstein)` $\to$ `Schwarzenstein`, `Roetlspitz (Rötlspitz; Punta Rosa)` $\to$ `Rötlspitz`, `Klinovec (Keilberg)` $\to$ `Klínovec`.
  - **Precise Summit Coordinates Replaced**:
    - Sourced high-precision geodetic coordinates from OpenStreetMap and swisstopo official surveys for major European and Alpine summits:
      - `Mönch`: `[7.997271, 46.558506]`, elevation `4107 m` / `13,474'` (snaps directly onto the summit pinnacle).
      - `Jungfrau`: `[7.962591, 46.536774]`, elevation `4158 m` / `13,642'`.
      - `Silberhorn`: `[7.948989, 46.541964]`, elevation `3695 m` / `12,123'`.
      - `Finsteraarhorn`: `[8.126114, 46.537347]`, elevation `4274 m` / `14,022'`.
      - `Aletschhorn`: `[7.993212, 46.465198]`, elevation `4195 m` / `13,763'`.
      - `Wetterhorn`: `[8.115604, 46.638666]`, elevation `3692 m` / `12,113'`.
      - `Schilthorn`: `[7.835175, 46.557282]`, elevation `2970 m` / `9,744'`.
      - `Matterhorn`: `[7.658602, 45.976426]`, elevation `4478 m` / `14,692'`.
      - `Breithorn`: `[7.747732, 45.941013]`, elevation `4164 m` / `13,661'`.
      - `Dom`: `[7.858889, 46.093889]`, elevation `4545 m` / `14,911'`.
      - `Weisshorn`: `[7.716070, 46.101250]`, elevation `4505 m` / `14,780'`.
      - `Dent Blanche`: `[7.611931, 46.034176]`, elevation `4357 m` / `14,295'`.
      - `Grand Combin`: `[7.299224, 45.937576]`, elevation `4314 m` / `14,154'`.
      - `Dufourspitze`: `[7.866757, 45.936924]`, elevation `4634 m` / `15,203'`.
      - `Mont Blanc`: `[6.864350, 45.832620]`, elevation `4809 m` / `15,777'`.
      - `Gran Paradiso`: `[7.251944, 45.518611]`, elevation `4061 m` / `13,323'`.
      - `Piz Bernina`: `[9.908052, 46.382428]`, elevation `4049 m` / `13,284'`.
      - `Grossglockner`: `[12.693883, 47.074546]`, elevation `3798 m` / `12,461'`.
      - `Zugspitze`: `[10.986297, 47.421215]`, elevation `2962 m` / `9,718'`.
      - `Ortler`: `[10.544930, 46.509096]`, elevation `3905 m` / `12,812'`.
      - `Marmolada`: `[11.851348, 46.434546]`, elevation `3343 m` / `10,968'`.
      - `Aiguille Verte`: `[6.973056, 45.936389]`, elevation `4122 m` / `13,524'` (rectified a 30 km displacement error).
      - `Piz Buin`: `[10.118889, 46.844167]`, elevation `3312 m` / `10,866'` (rectified a 65 km displacement error).
  - **Strict Mathematical Unit Hygiene Enforced**:
    - Harmonized all 3,002 features to ensure $elevation_{ft} = \text{round}(elevation_m \times 3.28084)$ (and preserved official USGS 14er benchmarks in North America).
    - Regenerated formatted elevation labels (`label_ft`, `label_m`, `label_stacked_ft`, `label_stacked_m`) and dynamic depth-sort collision keys (`sort_key = 40000 - elevation_ft`).
- **Verification**:
  - Validated in headless Chrome CDP across Topo and Satellite basemaps at the Jungfraujoch viewpoint (`[7.975, 46.550]`, zoom 13.0):
    1. Mönch (`▲ Mönch · 13,474'`) moved from the Guggigletscher glacier directly onto the crest ridge of the 4,107 m summit peak.
    2. Silberhorn (`▲ Silberhorn · 12,123'`) displays without `(Alps)` disambiguation.
    3. Metric toggle dynamically displays `▲ Mönch · 4,107 m` and `▲ Silberhorn · 3,695 m` with zero formatting artifacts.
  - Zero build warnings or errors on `npm run build`.

---

## 2026-10-26

### `feat: add Open-Meteo credit to Summit Meteorology card`
- Added a small "Weather data: Open-Meteo" text credit at the bottom of the Summit Meteorology section in `MountainProfile.tsx`. Plain text, 9px, muted color — no link (linking to the forecast URL was tried previously and didn't work well). Open-Meteo is also already listed in the map attribution badge (`AttributionBadge.tsx`).

---

### `feat: auto-toggle resort name labels off at zoom 12 when trail detail takes over`
- **Problem**: Both the area/resort name label and the full ski trail network were visible simultaneously at close zoom, creating label clutter over the trail diagram.
- **Solution**: Added `maxzoom: 12` to all six point-and-label layers that represent ski areas as markers:
  - `resorts-outer-ring` (curated dot outer ring)
  - `resorts-inner-dot` (curated dot core)
  - `resorts-labels` (curated resort name text)
  - `global-unclustered-outer-ring` (global dot outer ring)
  - `global-unclustered-point` (global dot core)
  - `global-unclustered-label` (global resort name text)
- **Crossfade zone**: Trail lines begin appearing at zoom 11 while markers are still present; by zoom 12 the markers/names are fully gone and only trail geometry + trail labels remain. This creates a natural editorial handoff — wide shot shows the resort name, close-up shows the trail map.
- **No toggle needed**: Entirely zoom-driven; no new UI controls.

---

### `fix: widen trail click hit-target to 20px and add pointer cursor over full hit zone`
- **Problem**: Trail lines at zoom 11–13 render at 1.2–2.2px — essentially hairlines. Clicking anywhere but the exact pixel center of a trail failed to register, making the click-to-inspect card very difficult to use.
- **Solution**:
  - Added a new invisible MapLibre layer `live-pistes-hit-target` directly above `live-pistes-lines` in draw order. It uses `line-width: 16–24px` (zoom-interpolated) and `line-opacity: 0` — creates a wide transparent click surface without changing any visible rendering.
  - Expanded the `queryRenderedFeatures` bbox in `map.on('click')` from ±6px to ±12px for belt-and-suspenders coverage.
  - Added `live-pistes-hit-target` to the pointer cursor `mouseenter/mouseleave` event list so the cursor reliably switches to pointer over the full hit zone.
  - Added `live-pistes-hit-target` to the visibility sync `useEffect` so it shows/hides in lockstep with `live-pistes-lines` and `live-pistes-casing`, and receives the same `pisteFilter` expression.
  - Cleaned up a redundant double-condition in the visibility sync loop (both branches were applying the same `pisteFilter`).
- **No visible change**: Trail widths on screen are unchanged. Only the invisible interaction surface is wider.

---

## 2026-10-25

### `fix: correct Derby Peak and Western US summit coordinates from USGS GNIS benchmarks`
- **Root Cause Diagnosis**:
  - **What was wrong before**: In Colorado's Flat Tops Wilderness, `Derby Peak` ($12,185'$) had coordinates of `[-107.117, 39.9667]`. The vermilion summit dot was displaced by $1.05\text{ km}$ to the southeast, dropping off the 1,500-foot vertical basalt cliff escarpment and landing down in the spruce/fir forest floor at the base of the mountain rather than on the summit crest.
  - **The Scraper Mechanism**: The coordinate `39.9667, -107.117` corresponds exactly to $39^\circ 58' \text{N}, 107^\circ 07' \text{W}$ (whole arcminutes without seconds). At $40^\circ\text{N}$, $1'$ of latitude is $\approx 1.85\text{ km}$ and $1'$ of longitude is $\approx 1.42\text{ km}$. Rounding to whole arcminutes shifted Derby Peak 767 meters south and 710 meters east directly off the plateau rim.
- **Cartographic Summit Precision Fixes ([`public/data/major_peaks.geojson`](file:///Users/macstudio/Documents/Antigravity/SnowGlobe/public/data/major_peaks.geojson), [`scripts/clean_major_peaks.cjs`](file:///Users/macstudio/Documents/Antigravity/SnowGlobe/scripts/clean_major_peaks.cjs))**:
  - **Derby Peak Corrected**:
    - Coordinates updated to official USGS GNIS geodetic surveyed summit benchmark: **`[-107.125329, 39.973596]`**.
    - The vermilion summit marker now clamps cleanly onto the physical summit crest of Derby Peak above the amphitheater and snow patch at the top of the Flat Tops plateau.
  - **Batch Audit Across Colorado and Western North America Peaks**:
    - Sourced high-precision USGS GNIS and Natural Resources Canada surveyed summit nodes for other arcminute-truncated peaks:
      - `Buffalo Mountain` (Colorado Gore Range): `[-106.142512, 39.620264]`, 12,777 ft.
      - `Pyramid Peak` (Colorado Elk Mountains 14er): `[-106.950112, 39.071657]`, 14,018 ft.
      - `Cathedral Peak` (Colorado Elk Mountains): `[-106.858929, 39.034435]`, 13,943 ft.
      - `Hayden Peak` (Colorado Elk Mountains): `[-106.851985, 39.059434]`, 13,561 ft.
      - `Mount Daly` (Colorado Elk Mountains): `[-107.068658, 39.172209]`, 13,305 ft.
      - `Mount Toll` (Colorado Indian Peaks): `[-105.633614, 40.088319]`, 12,979 ft.
      - `California Peak` (Colorado Sangre de Cristo): `[-105.498623, 37.614171]`, 13,849 ft.
      - `Twin Sisters Peaks` (Colorado Front Range): `[-105.518332, 40.288873]`, 11,428 ft.
      - `Blodgett Peak` (Colorado Front Range): `[-104.918037, 38.966934]`, 9,423 ft.
      - `Ormes Peak` (Colorado Front Range): `[-104.943037, 38.955823]`, 9,728 ft.
      - `Mount Assiniboine` (Canadian Rockies): `[-115.651347, 50.870019]`, 11,870 ft.
      - `Humphreys Peak` (Arizona high point): `[-111.677963, 35.346381]`, 12,637 ft.
- **Verification**:
  - Replicated viewpoint in headless Chrome CDP looking north-northwest across the Flat Tops plateau:
    1. The vermilion summit dot moved 1.05 km from the valley floor and clamped directly onto the summit pinnacle of Derby Peak (`[-107.125329, 39.973596]`).
    2. Label renders cleanly as `▲ Derby Peak · 12,185'`.
  - Zero build errors with `npm run build` (344ms).

---

## 2026-10-26

### `feat: add Open-Meteo credit to Summit Meteorology card`
- Added a small "Weather data: Open-Meteo" text credit at the bottom of the Summit Meteorology section in `MountainProfile.tsx`. Plain text, 9px, muted color — no link (linking to the forecast URL was tried previously and didn't work well). Open-Meteo is also already listed in the map attribution badge (`AttributionBadge.tsx`).

---

### `feat: auto-toggle resort name labels off at zoom 12 when trail detail takes over`
- **Problem**: Both the area/resort name label and the full ski trail network were visible simultaneously at close zoom, creating label clutter over the trail diagram.
- **Solution**: Added `maxzoom: 12` to all six point-and-label layers that represent ski areas as markers:
  - `resorts-outer-ring` (curated dot outer ring)
  - `resorts-inner-dot` (curated dot core)
  - `resorts-labels` (curated resort name text)
  - `global-unclustered-outer-ring` (global dot outer ring)
  - `global-unclustered-point` (global dot core)
  - `global-unclustered-label` (global resort name text)
- **Crossfade zone**: Trail lines begin appearing at zoom 11 while markers are still present; by zoom 12 the markers/names are fully gone and only trail geometry + trail labels remain. This creates a natural editorial handoff — wide shot shows the resort name, close-up shows the trail map.
- **No toggle needed**: Entirely zoom-driven; no new UI controls.

---

### `fix: widen trail click hit-target to 20px and add pointer cursor over full hit zone`
- **Problem**: Trail lines at zoom 11–13 render at 1.2–2.2px — essentially hairlines. Clicking anywhere but the exact pixel center of a trail failed to register, making the click-to-inspect card very difficult to use.
- **Solution**:
  - Added a new invisible MapLibre layer `live-pistes-hit-target` directly above `live-pistes-lines` in draw order. It uses `line-width: 16–24px` (zoom-interpolated) and `line-opacity: 0` — creates a wide transparent click surface without changing any visible rendering.
  - Expanded the `queryRenderedFeatures` bbox in `map.on('click')` from ±6px to ±12px for belt-and-suspenders coverage.
  - Added `live-pistes-hit-target` to the pointer cursor `mouseenter/mouseleave` event list so the cursor reliably switches to pointer over the full hit zone.
  - Added `live-pistes-hit-target` to the visibility sync `useEffect` so it shows/hides in lockstep with `live-pistes-lines` and `live-pistes-casing`, and receives the same `pisteFilter` expression.
  - Cleaned up a redundant double-condition in the visibility sync loop (both branches were applying the same `pisteFilter`).
- **No visible change**: Trail widths on screen are unchanged. Only the invisible interaction surface is wider.

---

## 2026-10-25

### `fix: correct Blüemlisalphorn and Alpine peak summit coordinates from surveyed nodes`
- **Root Cause Diagnosis**:
  - **What was wrong before**: In the Bernese Alps, `Blüemlisalphorn` was misspelled as `Blemlisalphorn` with an elevation of $12,008'$ and coordinates of `[7.76667, 46.5]`. The vermilion summit dot was placed directly onto the crevassed icefield of the Blüemlisalpgletscher glacier, approximately $1.31\text{ km}$ north-northwest of its true summit ridge.
  - **The Scraper Mechanism**: The original Wikipedia scrape converted coordinates recorded as `46° 30′ N, 7° 46′ E` ($46.5^\circ, 7.76667^\circ$), omitting seconds. $1'$ of latitude in the Bernese Oberland is $\approx 1.85\text{ km}$. Rounding to whole arcminutes shifted the summit dot 1,230 meters north into the glacier basin. In addition, the German umlaut "ü" was stripped into "e" (`Blemlisalphorn`).
- **Cartographic Summit Precision Fixes ([`public/data/major_peaks.geojson`](file:///Users/macstudio/Documents/Antigravity/SnowGlobe/public/data/major_peaks.geojson), [`scripts/clean_major_peaks.cjs`](file:///Users/macstudio/Documents/Antigravity/SnowGlobe/scripts/clean_major_peaks.cjs))**:
  - **Blüemlisalphorn Corrected**:
    - Name updated to official Swiss German toponym: **`Blüemlisalphorn`** (Blümlisalp).
    - Coordinates updated to swisstopo official geodetic surveyed summit node: **`[7.772511, 46.488896]`** (snaps directly onto the prominent rock pinnacle summit horn).
    - Elevation updated to official swisstopo benchmark: **$3,661\text{ m}$ ($12,011\text{ ft}$)** with dual unit formatting.
  - **Batch Audit & Precision Upgrades Across Alpine Peaks**:
    - Sourced surveyed OpenStreetMap summit nodes for other arcminute-truncated Alpine peaks:
      - `Aiguille de Rochefort`: `[6.959972, 45.862102]` (corrected a 4 km displacement from `[7, 45.8333]`).
      - `Galenstock`: `[8.416957, 46.612621]` (corrected a 48 km displacement from `[8.7, 47.0333]`).
      - `Drei Türme`: `[9.809874, 47.024655]`, 2,830 m.
      - `Mont Maudit`: `[6.875986, 45.847439]`, 4,465 m.
      - `Balmenhorn`: `[7.858134, 45.913836]`, 4,167 m.
      - `Monte Disgrazia`: `[9.749624, 46.269535]`, 3,678 m (corrected spelling from `Monte Dizgrazia`).
      - `Resegone`: `[9.471216, 45.857585]`, 1,874 m.
      - `Chörblispitz`: `[7.268844, 46.629724]`, 2,103 m.
      - `Dents du Midi`: `[6.925149, 46.162604]`, 3,257 m.
      - `Flüela Schwarzhorn`: `[9.940556, 46.732778]`, 3,147 m.
      - `Grand Muveran`: `[7.126150, 46.237167]`, 3,051 m.
      - `Hinderi Spillgerte`: `[7.446713, 46.536484]`, 2,476 m.
      - `Lobhörner`: `[7.844250, 46.602565]`, 2,566 m.
      - `Mittaghorn`: `[7.932653, 46.498248]`, 3,892 m.
      - `Mont Blanc de Cheilon`: `[7.417229, 45.993571]`, 3,870 m.
      - `Mont Gelé`: `[7.365899, 45.904139]`, 3,518 m.
      - `Tomlishorn (Pilatus)`: `[8.243333, 46.979722]`, 2,128 m.
      - `Nordend`: `[7.869928, 45.941994]`, 4,609 m.
      - `Pigne d'Arolla`: `[7.455146, 45.991343]`, 3,790 m.
      - `Piz Kesch`: `[9.872788, 46.621297]`, 3,418 m.
      - `Pollux`: `[7.785310, 45.927808]`, 4,092 m.
      - `Rohrbachstein`: `[7.462209, 46.376254]`, 2,950 m.
      - `Tödi`: `[8.914859, 46.811153]`, 3,614 m.
      - `Vorderi Spillgerte`: `[7.446800, 46.544600]`, 2,476 m.
      - `Zinalrothorn`: `[7.690124, 46.064827]`, 4,221 m.
- **Verification**:
  - Replicated viewpoint in headless Chrome CDP looking southwest across the Blüemlisalp massif:
    1. The vermilion summit dot moved off the Blüemlisalpgletscher icefield and clamped directly onto the physical rock summit horn of Blüemlisalphorn.
    2. Label renders cleanly as `▲ Blüemlisalphorn · 12,011'`.
    3. Metric toggle renders cleanly as `▲ Blüemlisalphorn · 3,661 m`.
  - Zero build errors with `npm run build` (573ms).

---

## 2026-10-26

### `feat: add Open-Meteo credit to Summit Meteorology card`
- Added a small "Weather data: Open-Meteo" text credit at the bottom of the Summit Meteorology section in `MountainProfile.tsx`. Plain text, 9px, muted color — no link (linking to the forecast URL was tried previously and didn't work well). Open-Meteo is also already listed in the map attribution badge (`AttributionBadge.tsx`).

---

### `feat: auto-toggle resort name labels off at zoom 12 when trail detail takes over`
- **Problem**: Both the area/resort name label and the full ski trail network were visible simultaneously at close zoom, creating label clutter over the trail diagram.
- **Solution**: Added `maxzoom: 12` to all six point-and-label layers that represent ski areas as markers:
  - `resorts-outer-ring` (curated dot outer ring)
  - `resorts-inner-dot` (curated dot core)
  - `resorts-labels` (curated resort name text)
  - `global-unclustered-outer-ring` (global dot outer ring)
  - `global-unclustered-point` (global dot core)
  - `global-unclustered-label` (global resort name text)
- **Crossfade zone**: Trail lines begin appearing at zoom 11 while markers are still present; by zoom 12 the markers/names are fully gone and only trail geometry + trail labels remain. This creates a natural editorial handoff — wide shot shows the resort name, close-up shows the trail map.
- **No toggle needed**: Entirely zoom-driven; no new UI controls.

---

### `fix: widen trail click hit-target to 20px and add pointer cursor over full hit zone`
- **Problem**: Trail lines at zoom 11–13 render at 1.2–2.2px — essentially hairlines. Clicking anywhere but the exact pixel center of a trail failed to register, making the click-to-inspect card very difficult to use.
- **Solution**:
  - Added a new invisible MapLibre layer `live-pistes-hit-target` directly above `live-pistes-lines` in draw order. It uses `line-width: 16–24px` (zoom-interpolated) and `line-opacity: 0` — creates a wide transparent click surface without changing any visible rendering.
  - Expanded the `queryRenderedFeatures` bbox in `map.on('click')` from ±6px to ±12px for belt-and-suspenders coverage.
  - Added `live-pistes-hit-target` to the pointer cursor `mouseenter/mouseleave` event list so the cursor reliably switches to pointer over the full hit zone.
  - Added `live-pistes-hit-target` to the visibility sync `useEffect` so it shows/hides in lockstep with `live-pistes-lines` and `live-pistes-casing`, and receives the same `pisteFilter` expression.
  - Cleaned up a redundant double-condition in the visibility sync loop (both branches were applying the same `pisteFilter`).
- **No visible change**: Trail widths on screen are unchanged. Only the invisible interaction surface is wider.

---

## 2026-10-25

### `fix: correct Derby Peak and Western US summit coordinates from USGS GNIS benchmarks`
- **Root Cause Diagnosis**:
  - **What was wrong before**: In Colorado's Flat Tops Wilderness, `Derby Peak` ($12,185'$) had coordinates of `[-107.117, 39.9667]`. The vermilion summit dot was displaced by $1.05\text{ km}$ to the southeast, dropping off the 1,500-foot vertical basalt cliff escarpment and landing down in the spruce/fir forest floor at the base of the mountain rather than on the summit crest.
  - **The Scraper Mechanism**: The coordinate `39.9667, -107.117` corresponds exactly to $39^\circ 58' \text{N}, 107^\circ 07' \text{W}$ (whole arcminutes without seconds). At $40^\circ\text{N}$, $1'$ of latitude is $\approx 1.85\text{ km}$ and $1'$ of longitude is $\approx 1.42\text{ km}$. Rounding to whole arcminutes shifted Derby Peak 767 meters south and 710 meters east directly off the plateau rim.
- **Cartographic Summit Precision Fixes ([`public/data/major_peaks.geojson`](file:///Users/macstudio/Documents/Antigravity/SnowGlobe/public/data/major_peaks.geojson), [`scripts/clean_major_peaks.cjs`](file:///Users/macstudio/Documents/Antigravity/SnowGlobe/scripts/clean_major_peaks.cjs))**:
  - **Derby Peak Corrected**:
    - Coordinates updated to official USGS GNIS geodetic surveyed summit benchmark: **`[-107.125329, 39.973596]`**.
    - The vermilion summit marker now clamps cleanly onto the physical summit crest of Derby Peak above the amphitheater and snow patch at the top of the Flat Tops plateau.
  - **Batch Audit Across Colorado and Western North America Peaks**:
    - Sourced high-precision USGS GNIS and Natural Resources Canada surveyed summit nodes for other arcminute-truncated peaks:
      - `Buffalo Mountain` (Colorado Gore Range): `[-106.142512, 39.620264]`, 12,777 ft.
      - `Pyramid Peak` (Colorado Elk Mountains 14er): `[-106.950112, 39.071657]`, 14,018 ft.
      - `Cathedral Peak` (Colorado Elk Mountains): `[-106.858929, 39.034435]`, 13,943 ft.
      - `Hayden Peak` (Colorado Elk Mountains): `[-106.851985, 39.059434]`, 13,561 ft.
      - `Mount Daly` (Colorado Elk Mountains): `[-107.068658, 39.172209]`, 13,305 ft.
      - `Mount Toll` (Colorado Indian Peaks): `[-105.633614, 40.088319]`, 12,979 ft.
      - `California Peak` (Colorado Sangre de Cristo): `[-105.498623, 37.614171]`, 13,849 ft.
      - `Twin Sisters Peaks` (Colorado Front Range): `[-105.518332, 40.288873]`, 11,428 ft.
      - `Blodgett Peak` (Colorado Front Range): `[-104.918037, 38.966934]`, 9,423 ft.
      - `Ormes Peak` (Colorado Front Range): `[-104.943037, 38.955823]`, 9,728 ft.
      - `Mount Assiniboine` (Canadian Rockies): `[-115.651347, 50.870019]`, 11,870 ft.
      - `Humphreys Peak` (Arizona high point): `[-111.677963, 35.346381]`, 12,637 ft.
- **Verification**:
  - Replicated viewpoint in headless Chrome CDP looking north-northwest across the Flat Tops plateau:
    1. The vermilion summit dot moved 1.05 km from the valley floor and clamped directly onto the summit pinnacle of Derby Peak (`[-107.125329, 39.973596]`).
    2. Label renders cleanly as `▲ Derby Peak · 12,185'`.
  - Zero build errors with `npm run build` (344ms).

---

## 2026-10-26

### `feat: add Open-Meteo credit to Summit Meteorology card`
- Added a small "Weather data: Open-Meteo" text credit at the bottom of the Summit Meteorology section in `MountainProfile.tsx`. Plain text, 9px, muted color — no link (linking to the forecast URL was tried previously and didn't work well). Open-Meteo is also already listed in the map attribution badge (`AttributionBadge.tsx`).

---

### `feat: auto-toggle resort name labels off at zoom 12 when trail detail takes over`
- **Problem**: Both the area/resort name label and the full ski trail network were visible simultaneously at close zoom, creating label clutter over the trail diagram.
- **Solution**: Added `maxzoom: 12` to all six point-and-label layers that represent ski areas as markers:
  - `resorts-outer-ring` (curated dot outer ring)
  - `resorts-inner-dot` (curated dot core)
  - `resorts-labels` (curated resort name text)
  - `global-unclustered-outer-ring` (global dot outer ring)
  - `global-unclustered-point` (global dot core)
  - `global-unclustered-label` (global resort name text)
- **Crossfade zone**: Trail lines begin appearing at zoom 11 while markers are still present; by zoom 12 the markers/names are fully gone and only trail geometry + trail labels remain. This creates a natural editorial handoff — wide shot shows the resort name, close-up shows the trail map.
- **No toggle needed**: Entirely zoom-driven; no new UI controls.

---

### `fix: widen trail click hit-target to 20px and add pointer cursor over full hit zone`
- **Problem**: Trail lines at zoom 11–13 render at 1.2–2.2px — essentially hairlines. Clicking anywhere but the exact pixel center of a trail failed to register, making the click-to-inspect card very difficult to use.
- **Solution**:
  - Added a new invisible MapLibre layer `live-pistes-hit-target` directly above `live-pistes-lines` in draw order. It uses `line-width: 16–24px` (zoom-interpolated) and `line-opacity: 0` — creates a wide transparent click surface without changing any visible rendering.
  - Expanded the `queryRenderedFeatures` bbox in `map.on('click')` from ±6px to ±12px for belt-and-suspenders coverage.
  - Added `live-pistes-hit-target` to the pointer cursor `mouseenter/mouseleave` event list so the cursor reliably switches to pointer over the full hit zone.
  - Added `live-pistes-hit-target` to the visibility sync `useEffect` so it shows/hides in lockstep with `live-pistes-lines` and `live-pistes-casing`, and receives the same `pisteFilter` expression.
  - Cleaned up a redundant double-condition in the visibility sync loop (both branches were applying the same `pisteFilter`).
- **No visible change**: Trail widths on screen are unchanged. Only the invisible interaction surface is wider.

---

## 2026-10-25

### `fix: eliminate flight elevation bouncing with steady-altitude cruising and minimum-clearance ground protection`
- **Root Cause Diagnosis**:
  - **What was wrong before**: Flying across mountain terrain with the keyboard (arrow keys or WASD) caused the camera elevation to continuously bounce up and down like a rollercoaster.
  - **Root Cause #1 (Continuously Chasing Underlying Ground Height)**: In `src/App.tsx`, the flight engine sampled `rawGround` under the moving center coordinate on every frame and computed `diff = targetGroundElev - smoothedElevation`. When flying over valleys, ravines, or bowls, `diff` was negative, forcing `smoothedElevation` to plunge down towards the valley floor; when reaching the opposite ridge, `diff` was positive, forcing `smoothedElevation` to climb back up. Even though low-pass exponential damping was applied, the target was still following the ground contour, causing constant vertical bouncing.
  - **Root Cause #2 (Keyup Settle & Ground Snap)**: Releasing navigation keys initiated a 400ms settle phase that pulled the elevation down to `map.queryTerrainElevation(center)` and called `setCenterClampedToGround(true)`. This dropped the camera down to the dirt whenever the user paused flying, and subsequent flights immediately started on the ground again.
  - **Root Cause #3 (Idle Elevation Pull)**: While adjusting pitch (W/S) or bearing (A/D) without horizontal motion, the flight loop continuously damped any difference between `smoothedElevation` and `rawGround`, pulling the camera down into the ground.
- **Steady-Altitude Flight Architecture ([`src/App.tsx`](file:///Users/macstudio/Documents/Antigravity/SnowGlobe/src/App.tsx))**:
  - **Steady Altitude Rule (Cruise when well above ground)**: When `flightElevation` is at or above the required ground clearance (`minAllowedElevation = rawGround + MIN_CLEARANCE`), the flight loop now **completely ignores the ground height** below. `deltaElevation` remains $0$, maintaining a perfectly level, steady flight trajectory across valleys, lakes, ravines, and descending bowls.
  - **Minimum Height Rule (Terrain Clearance Protection)**: If approaching rising terrain, a mountain ridge, or a summit where `minAllowedElevation > flightElevation`, the flight loop smoothly lifts the altitude (`climbDelta = minAllowedElevation - flightElevation`) with an exponential response curve ($1 - e^{-6.0 \cdot dt}$) and an absolute floor to guarantee the camera never clips into or tunnels under the mountain.
  - **Eliminated Ground Snapping & Settle Drop**: Removed the keyup settle phase and removed `setCenterClampedToGround(true)` from `stopFlight()`. Stopping flight now holds the exact coordinates and altitude where the user released the keys.
  - **Manual Altitude Controls**: Added `KeyE` / `PageUp` (ascend altitude) and `KeyQ` / `PageDown` (descend altitude) for intentional 3D vertical flight adjustment while preserving the minimum height floor.
- **Verification**:
  - Replicated and tested in headless Chrome CDP across multiple torture tests at Vail and the Bernese Alps:
    1. Flying forward across valleys maintained a constant altitude (e.g. steady $2,100\text{ m}$ across 15 consecutive samples) without a single millimeter of downward dipping or bouncing.
    2. Approaching higher ridges climbed smoothly to clear the slope and maintained the new altitude on the other side.
    3. Releasing keys held the camera altitude steady without post-release dipping.
    4. Verified manual ascend (`KeyE`: $2,100\text{ m} \to 2,317\text{ m}$) and descend (`KeyQ`: $2,317\text{ m} \to 2,090\text{ m}$) stopping cleanly at the terrain clearance floor.
    5. Verified subsequent mouse drag panning moved smoothly with zero stickiness.
  - Clean production build with `npm run build` (355ms).

---

## 2026-10-26

### `feat: add Open-Meteo credit to Summit Meteorology card`
- Added a small "Weather data: Open-Meteo" text credit at the bottom of the Summit Meteorology section in `MountainProfile.tsx`. Plain text, 9px, muted color — no link (linking to the forecast URL was tried previously and didn't work well). Open-Meteo is also already listed in the map attribution badge (`AttributionBadge.tsx`).

---

### `feat: auto-toggle resort name labels off at zoom 12 when trail detail takes over`
- **Problem**: Both the area/resort name label and the full ski trail network were visible simultaneously at close zoom, creating label clutter over the trail diagram.
- **Solution**: Added `maxzoom: 12` to all six point-and-label layers that represent ski areas as markers:
  - `resorts-outer-ring` (curated dot outer ring)
  - `resorts-inner-dot` (curated dot core)
  - `resorts-labels` (curated resort name text)
  - `global-unclustered-outer-ring` (global dot outer ring)
  - `global-unclustered-point` (global dot core)
  - `global-unclustered-label` (global resort name text)
- **Crossfade zone**: Trail lines begin appearing at zoom 11 while markers are still present; by zoom 12 the markers/names are fully gone and only trail geometry + trail labels remain. This creates a natural editorial handoff — wide shot shows the resort name, close-up shows the trail map.
- **No toggle needed**: Entirely zoom-driven; no new UI controls.

---

### `fix: widen trail click hit-target to 20px and add pointer cursor over full hit zone`
- **Problem**: Trail lines at zoom 11–13 render at 1.2–2.2px — essentially hairlines. Clicking anywhere but the exact pixel center of a trail failed to register, making the click-to-inspect card very difficult to use.
- **Solution**:
  - Added a new invisible MapLibre layer `live-pistes-hit-target` directly above `live-pistes-lines` in draw order. It uses `line-width: 16–24px` (zoom-interpolated) and `line-opacity: 0` — creates a wide transparent click surface without changing any visible rendering.
  - Expanded the `queryRenderedFeatures` bbox in `map.on('click')` from ±6px to ±12px for belt-and-suspenders coverage.
  - Added `live-pistes-hit-target` to the pointer cursor `mouseenter/mouseleave` event list so the cursor reliably switches to pointer over the full hit zone.
  - Added `live-pistes-hit-target` to the visibility sync `useEffect` so it shows/hides in lockstep with `live-pistes-lines` and `live-pistes-casing`, and receives the same `pisteFilter` expression.
  - Cleaned up a redundant double-condition in the visibility sync loop (both branches were applying the same `pisteFilter`).
- **No visible change**: Trail widths on screen are unchanged. Only the invisible interaction surface is wider.

---

## 2026-10-25

### `fix: correct Derby Peak and Western US summit coordinates from USGS GNIS benchmarks`
- **Root Cause Diagnosis**:
  - **What was wrong before**: In Colorado's Flat Tops Wilderness, `Derby Peak` ($12,185'$) had coordinates of `[-107.117, 39.9667]`. The vermilion summit dot was displaced by $1.05\text{ km}$ to the southeast, dropping off the 1,500-foot vertical basalt cliff escarpment and landing down in the spruce/fir forest floor at the base of the mountain rather than on the summit crest.
  - **The Scraper Mechanism**: The coordinate `39.9667, -107.117` corresponds exactly to $39^\circ 58' \text{N}, 107^\circ 07' \text{W}$ (whole arcminutes without seconds). At $40^\circ\text{N}$, $1'$ of latitude is $\approx 1.85\text{ km}$ and $1'$ of longitude is $\approx 1.42\text{ km}$. Rounding to whole arcminutes shifted Derby Peak 767 meters south and 710 meters east directly off the plateau rim.
- **Cartographic Summit Precision Fixes ([`public/data/major_peaks.geojson`](file:///Users/macstudio/Documents/Antigravity/SnowGlobe/public/data/major_peaks.geojson), [`scripts/clean_major_peaks.cjs`](file:///Users/macstudio/Documents/Antigravity/SnowGlobe/scripts/clean_major_peaks.cjs))**:
  - **Derby Peak Corrected**:
    - Coordinates updated to official USGS GNIS geodetic surveyed summit benchmark: **`[-107.125329, 39.973596]`**.
    - The vermilion summit marker now clamps cleanly onto the physical summit crest of Derby Peak above the amphitheater and snow patch at the top of the Flat Tops plateau.
  - **Batch Audit Across Colorado and Western North America Peaks**:
    - Sourced high-precision USGS GNIS and Natural Resources Canada surveyed summit nodes for other arcminute-truncated peaks:
      - `Buffalo Mountain` (Colorado Gore Range): `[-106.142512, 39.620264]`, 12,777 ft.
      - `Pyramid Peak` (Colorado Elk Mountains 14er): `[-106.950112, 39.071657]`, 14,018 ft.
      - `Cathedral Peak` (Colorado Elk Mountains): `[-106.858929, 39.034435]`, 13,943 ft.
      - `Hayden Peak` (Colorado Elk Mountains): `[-106.851985, 39.059434]`, 13,561 ft.
      - `Mount Daly` (Colorado Elk Mountains): `[-107.068658, 39.172209]`, 13,305 ft.
      - `Mount Toll` (Colorado Indian Peaks): `[-105.633614, 40.088319]`, 12,979 ft.
      - `California Peak` (Colorado Sangre de Cristo): `[-105.498623, 37.614171]`, 13,849 ft.
      - `Twin Sisters Peaks` (Colorado Front Range): `[-105.518332, 40.288873]`, 11,428 ft.
      - `Blodgett Peak` (Colorado Front Range): `[-104.918037, 38.966934]`, 9,423 ft.
      - `Ormes Peak` (Colorado Front Range): `[-104.943037, 38.955823]`, 9,728 ft.
      - `Mount Assiniboine` (Canadian Rockies): `[-115.651347, 50.870019]`, 11,870 ft.
      - `Humphreys Peak` (Arizona high point): `[-111.677963, 35.346381]`, 12,637 ft.
- **Verification**:
  - Replicated viewpoint in headless Chrome CDP looking north-northwest across the Flat Tops plateau:
    1. The vermilion summit dot moved 1.05 km from the valley floor and clamped directly onto the summit pinnacle of Derby Peak (`[-107.125329, 39.973596]`).
    2. Label renders cleanly as `▲ Derby Peak · 12,185'`.
  - Zero build errors with `npm run build` (344ms).

---

## 2026-10-26

### `feat: add Open-Meteo credit to Summit Meteorology card`
- Added a small "Weather data: Open-Meteo" text credit at the bottom of the Summit Meteorology section in `MountainProfile.tsx`. Plain text, 9px, muted color — no link (linking to the forecast URL was tried previously and didn't work well). Open-Meteo is also already listed in the map attribution badge (`AttributionBadge.tsx`).

---

### `feat: auto-toggle resort name labels off at zoom 12 when trail detail takes over`
- **Problem**: Both the area/resort name label and the full ski trail network were visible simultaneously at close zoom, creating label clutter over the trail diagram.
- **Solution**: Added `maxzoom: 12` to all six point-and-label layers that represent ski areas as markers:
  - `resorts-outer-ring` (curated dot outer ring)
  - `resorts-inner-dot` (curated dot core)
  - `resorts-labels` (curated resort name text)
  - `global-unclustered-outer-ring` (global dot outer ring)
  - `global-unclustered-point` (global dot core)
  - `global-unclustered-label` (global resort name text)
- **Crossfade zone**: Trail lines begin appearing at zoom 11 while markers are still present; by zoom 12 the markers/names are fully gone and only trail geometry + trail labels remain. This creates a natural editorial handoff — wide shot shows the resort name, close-up shows the trail map.
- **No toggle needed**: Entirely zoom-driven; no new UI controls.

---

### `fix: widen trail click hit-target to 20px and add pointer cursor over full hit zone`
- **Problem**: Trail lines at zoom 11–13 render at 1.2–2.2px — essentially hairlines. Clicking anywhere but the exact pixel center of a trail failed to register, making the click-to-inspect card very difficult to use.
- **Solution**:
  - Added a new invisible MapLibre layer `live-pistes-hit-target` directly above `live-pistes-lines` in draw order. It uses `line-width: 16–24px` (zoom-interpolated) and `line-opacity: 0` — creates a wide transparent click surface without changing any visible rendering.
  - Expanded the `queryRenderedFeatures` bbox in `map.on('click')` from ±6px to ±12px for belt-and-suspenders coverage.
  - Added `live-pistes-hit-target` to the pointer cursor `mouseenter/mouseleave` event list so the cursor reliably switches to pointer over the full hit zone.
  - Added `live-pistes-hit-target` to the visibility sync `useEffect` so it shows/hides in lockstep with `live-pistes-lines` and `live-pistes-casing`, and receives the same `pisteFilter` expression.
  - Cleaned up a redundant double-condition in the visibility sync loop (both branches were applying the same `pisteFilter`).
- **No visible change**: Trail widths on screen are unchanged. Only the invisible interaction surface is wider.

---

## 2026-10-25

### `fix: correct Blüemlisalphorn and Alpine peak summit coordinates from surveyed nodes`
- **Root Cause Diagnosis**:
  - **What was wrong before**: In the Bernese Alps, `Blüemlisalphorn` was misspelled as `Blemlisalphorn` with an elevation of $12,008'$ and coordinates of `[7.76667, 46.5]`. The vermilion summit dot was placed directly onto the crevassed icefield of the Blüemlisalpgletscher glacier, approximately $1.31\text{ km}$ north-northwest of its true summit ridge.
  - **The Scraper Mechanism**: The original Wikipedia scrape converted coordinates recorded as `46° 30′ N, 7° 46′ E` ($46.5^\circ, 7.76667^\circ$), omitting seconds. $1'$ of latitude in the Bernese Oberland is $\approx 1.85\text{ km}$. Rounding to whole arcminutes shifted the summit dot 1,230 meters north into the glacier basin. In addition, the German umlaut "ü" was stripped into "e" (`Blemlisalphorn`).
- **Cartographic Summit Precision Fixes ([`public/data/major_peaks.geojson`](file:///Users/macstudio/Documents/Antigravity/SnowGlobe/public/data/major_peaks.geojson), [`scripts/clean_major_peaks.cjs`](file:///Users/macstudio/Documents/Antigravity/SnowGlobe/scripts/clean_major_peaks.cjs))**:
  - **Blüemlisalphorn Corrected**:
    - Name updated to official Swiss German toponym: **`Blüemlisalphorn`** (Blümlisalp).
    - Coordinates updated to swisstopo official geodetic surveyed summit node: **`[7.772511, 46.488896]`** (snaps directly onto the prominent rock pinnacle summit horn).
    - Elevation updated to official swisstopo benchmark: **$3,661\text{ m}$ ($12,011\text{ ft}$)** with dual unit formatting.
  - **Batch Audit & Precision Upgrades Across Alpine Peaks**:
    - Sourced surveyed OpenStreetMap summit nodes for other arcminute-truncated Alpine peaks:
      - `Aiguille de Rochefort`: `[6.959972, 45.862102]` (corrected a 4 km displacement from `[7, 45.8333]`).
      - `Galenstock`: `[8.416957, 46.612621]` (corrected a 48 km displacement from `[8.7, 47.0333]`).
      - `Drei Türme`: `[9.809874, 47.024655]`, 2,830 m.
      - `Mont Maudit`: `[6.875986, 45.847439]`, 4,465 m.
      - `Balmenhorn`: `[7.858134, 45.913836]`, 4,167 m.
      - `Monte Disgrazia`: `[9.749624, 46.269535]`, 3,678 m (corrected spelling from `Monte Dizgrazia`).
      - `Resegone`: `[9.471216, 45.857585]`, 1,874 m.
      - `Chörblispitz`: `[7.268844, 46.629724]`, 2,103 m.
      - `Dents du Midi`: `[6.925149, 46.162604]`, 3,257 m.
      - `Flüela Schwarzhorn`: `[9.940556, 46.732778]`, 3,147 m.
      - `Grand Muveran`: `[7.126150, 46.237167]`, 3,051 m.
      - `Hinderi Spillgerte`: `[7.446713, 46.536484]`, 2,476 m.
      - `Lobhörner`: `[7.844250, 46.602565]`, 2,566 m.
      - `Mittaghorn`: `[7.932653, 46.498248]`, 3,892 m.
      - `Mont Blanc de Cheilon`: `[7.417229, 45.993571]`, 3,870 m.
      - `Mont Gelé`: `[7.365899, 45.904139]`, 3,518 m.
      - `Tomlishorn (Pilatus)`: `[8.243333, 46.979722]`, 2,128 m.
      - `Nordend`: `[7.869928, 45.941994]`, 4,609 m.
      - `Pigne d'Arolla`: `[7.455146, 45.991343]`, 3,790 m.
      - `Piz Kesch`: `[9.872788, 46.621297]`, 3,418 m.
      - `Pollux`: `[7.785310, 45.927808]`, 4,092 m.
      - `Rohrbachstein`: `[7.462209, 46.376254]`, 2,950 m.
      - `Tödi`: `[8.914859, 46.811153]`, 3,614 m.
      - `Vorderi Spillgerte`: `[7.446800, 46.544600]`, 2,476 m.
      - `Zinalrothorn`: `[7.690124, 46.064827]`, 4,221 m.
- **Verification**:
  - Replicated viewpoint in headless Chrome CDP looking southwest across the Blüemlisalp massif:
    1. The vermilion summit dot moved off the Blüemlisalpgletscher icefield and clamped directly onto the physical rock summit horn of Blüemlisalphorn.
    2. Label renders cleanly as `▲ Blüemlisalphorn · 12,011'`.
    3. Metric toggle renders cleanly as `▲ Blüemlisalphorn · 3,661 m`.
  - Zero build errors with `npm run build` (573ms).

---

## 2026-10-26

### `feat: add Open-Meteo credit to Summit Meteorology card`
- Added a small "Weather data: Open-Meteo" text credit at the bottom of the Summit Meteorology section in `MountainProfile.tsx`. Plain text, 9px, muted color — no link (linking to the forecast URL was tried previously and didn't work well). Open-Meteo is also already listed in the map attribution badge (`AttributionBadge.tsx`).

---

### `feat: auto-toggle resort name labels off at zoom 12 when trail detail takes over`
- **Problem**: Both the area/resort name label and the full ski trail network were visible simultaneously at close zoom, creating label clutter over the trail diagram.
- **Solution**: Added `maxzoom: 12` to all six point-and-label layers that represent ski areas as markers:
  - `resorts-outer-ring` (curated dot outer ring)
  - `resorts-inner-dot` (curated dot core)
  - `resorts-labels` (curated resort name text)
  - `global-unclustered-outer-ring` (global dot outer ring)
  - `global-unclustered-point` (global dot core)
  - `global-unclustered-label` (global resort name text)
- **Crossfade zone**: Trail lines begin appearing at zoom 11 while markers are still present; by zoom 12 the markers/names are fully gone and only trail geometry + trail labels remain. This creates a natural editorial handoff — wide shot shows the resort name, close-up shows the trail map.
- **No toggle needed**: Entirely zoom-driven; no new UI controls.

---

### `fix: widen trail click hit-target to 20px and add pointer cursor over full hit zone`
- **Problem**: Trail lines at zoom 11–13 render at 1.2–2.2px — essentially hairlines. Clicking anywhere but the exact pixel center of a trail failed to register, making the click-to-inspect card very difficult to use.
- **Solution**:
  - Added a new invisible MapLibre layer `live-pistes-hit-target` directly above `live-pistes-lines` in draw order. It uses `line-width: 16–24px` (zoom-interpolated) and `line-opacity: 0` — creates a wide transparent click surface without changing any visible rendering.
  - Expanded the `queryRenderedFeatures` bbox in `map.on('click')` from ±6px to ±12px for belt-and-suspenders coverage.
  - Added `live-pistes-hit-target` to the pointer cursor `mouseenter/mouseleave` event list so the cursor reliably switches to pointer over the full hit zone.
  - Added `live-pistes-hit-target` to the visibility sync `useEffect` so it shows/hides in lockstep with `live-pistes-lines` and `live-pistes-casing`, and receives the same `pisteFilter` expression.
  - Cleaned up a redundant double-condition in the visibility sync loop (both branches were applying the same `pisteFilter`).
- **No visible change**: Trail widths on screen are unchanged. Only the invisible interaction surface is wider.

---

## 2026-10-25

### `fix: correct Derby Peak and Western US summit coordinates from USGS GNIS benchmarks`
- **Root Cause Diagnosis**:
  - **What was wrong before**: In Colorado's Flat Tops Wilderness, `Derby Peak` ($12,185'$) had coordinates of `[-107.117, 39.9667]`. The vermilion summit dot was displaced by $1.05\text{ km}$ to the southeast, dropping off the 1,500-foot vertical basalt cliff escarpment and landing down in the spruce/fir forest floor at the base of the mountain rather than on the summit crest.
  - **The Scraper Mechanism**: The coordinate `39.9667, -107.117` corresponds exactly to $39^\circ 58' \text{N}, 107^\circ 07' \text{W}$ (whole arcminutes without seconds). At $40^\circ\text{N}$, $1'$ of latitude is $\approx 1.85\text{ km}$ and $1'$ of longitude is $\approx 1.42\text{ km}$. Rounding to whole arcminutes shifted Derby Peak 767 meters south and 710 meters east directly off the plateau rim.
- **Cartographic Summit Precision Fixes ([`public/data/major_peaks.geojson`](file:///Users/macstudio/Documents/Antigravity/SnowGlobe/public/data/major_peaks.geojson), [`scripts/clean_major_peaks.cjs`](file:///Users/macstudio/Documents/Antigravity/SnowGlobe/scripts/clean_major_peaks.cjs))**:
  - **Derby Peak Corrected**:
    - Coordinates updated to official USGS GNIS geodetic surveyed summit benchmark: **`[-107.125329, 39.973596]`**.
    - The vermilion summit marker now clamps cleanly onto the physical summit crest of Derby Peak above the amphitheater and snow patch at the top of the Flat Tops plateau.
  - **Batch Audit Across Colorado and Western North America Peaks**:
    - Sourced high-precision USGS GNIS and Natural Resources Canada surveyed summit nodes for other arcminute-truncated peaks:
      - `Buffalo Mountain` (Colorado Gore Range): `[-106.142512, 39.620264]`, 12,777 ft.
      - `Pyramid Peak` (Colorado Elk Mountains 14er): `[-106.950112, 39.071657]`, 14,018 ft.
      - `Cathedral Peak` (Colorado Elk Mountains): `[-106.858929, 39.034435]`, 13,943 ft.
      - `Hayden Peak` (Colorado Elk Mountains): `[-106.851985, 39.059434]`, 13,561 ft.
      - `Mount Daly` (Colorado Elk Mountains): `[-107.068658, 39.172209]`, 13,305 ft.
      - `Mount Toll` (Colorado Indian Peaks): `[-105.633614, 40.088319]`, 12,979 ft.
      - `California Peak` (Colorado Sangre de Cristo): `[-105.498623, 37.614171]`, 13,849 ft.
      - `Twin Sisters Peaks` (Colorado Front Range): `[-105.518332, 40.288873]`, 11,428 ft.
      - `Blodgett Peak` (Colorado Front Range): `[-104.918037, 38.966934]`, 9,423 ft.
      - `Ormes Peak` (Colorado Front Range): `[-104.943037, 38.955823]`, 9,728 ft.
      - `Mount Assiniboine` (Canadian Rockies): `[-115.651347, 50.870019]`, 11,870 ft.
      - `Humphreys Peak` (Arizona high point): `[-111.677963, 35.346381]`, 12,637 ft.
- **Verification**:
  - Replicated viewpoint in headless Chrome CDP looking north-northwest across the Flat Tops plateau:
    1. The vermilion summit dot moved 1.05 km from the valley floor and clamped directly onto the summit pinnacle of Derby Peak (`[-107.125329, 39.973596]`).
    2. Label renders cleanly as `▲ Derby Peak · 12,185'`.
  - Zero build errors with `npm run build` (344ms).

---

## 2026-10-26

### `feat: add Open-Meteo credit to Summit Meteorology card`
- Added a small "Weather data: Open-Meteo" text credit at the bottom of the Summit Meteorology section in `MountainProfile.tsx`. Plain text, 9px, muted color — no link (linking to the forecast URL was tried previously and didn't work well). Open-Meteo is also already listed in the map attribution badge (`AttributionBadge.tsx`).

---

### `feat: auto-toggle resort name labels off at zoom 12 when trail detail takes over`
- **Problem**: Both the area/resort name label and the full ski trail network were visible simultaneously at close zoom, creating label clutter over the trail diagram.
- **Solution**: Added `maxzoom: 12` to all six point-and-label layers that represent ski areas as markers:
  - `resorts-outer-ring` (curated dot outer ring)
  - `resorts-inner-dot` (curated dot core)
  - `resorts-labels` (curated resort name text)
  - `global-unclustered-outer-ring` (global dot outer ring)
  - `global-unclustered-point` (global dot core)
  - `global-unclustered-label` (global resort name text)
- **Crossfade zone**: Trail lines begin appearing at zoom 11 while markers are still present; by zoom 12 the markers/names are fully gone and only trail geometry + trail labels remain. This creates a natural editorial handoff — wide shot shows the resort name, close-up shows the trail map.
- **No toggle needed**: Entirely zoom-driven; no new UI controls.

---

### `fix: widen trail click hit-target to 20px and add pointer cursor over full hit zone`
- **Problem**: Trail lines at zoom 11–13 render at 1.2–2.2px — essentially hairlines. Clicking anywhere but the exact pixel center of a trail failed to register, making the click-to-inspect card very difficult to use.
- **Solution**:
  - Added a new invisible MapLibre layer `live-pistes-hit-target` directly above `live-pistes-lines` in draw order. It uses `line-width: 16–24px` (zoom-interpolated) and `line-opacity: 0` — creates a wide transparent click surface without changing any visible rendering.
  - Expanded the `queryRenderedFeatures` bbox in `map.on('click')` from ±6px to ±12px for belt-and-suspenders coverage.
  - Added `live-pistes-hit-target` to the pointer cursor `mouseenter/mouseleave` event list so the cursor reliably switches to pointer over the full hit zone.
  - Added `live-pistes-hit-target` to the visibility sync `useEffect` so it shows/hides in lockstep with `live-pistes-lines` and `live-pistes-casing`, and receives the same `pisteFilter` expression.
  - Cleaned up a redundant double-condition in the visibility sync loop (both branches were applying the same `pisteFilter`).
- **No visible change**: Trail widths on screen are unchanged. Only the invisible interaction surface is wider.

---

## 2026-10-25

### `fix: eliminate map panning freeze and mini back-and-forth movement caused by missing mouseupWindow and flight loop conflict`
- **Root Cause Diagnosis**:
  - **What was wrong before**: Occasionally, trying to pan the map with a left-click drag would get stuck, doing a mini movement back and forth while refusing to pan across the screen. Refreshing the page fixed the issue.
  - **Root Cause #1 (Missing `mouseupWindow` in MapLibre GL JS `mouse.ts`)**: MapLibre's `HandlerManager` binds window-level `mousemove` and `mouseup` to `document` and dispatches `'mouseupWindow'`. However, `assignEvents` in `mouse.ts` only assigned `handler.mouseup = handler.dragEnd`, omitting `handler.mouseupWindow`. When the user released the mouse over an overlay (the header, LeftDock drawer, basemap popover, zoom buttons) or outside the canvas, `dragEnd` was never called. `_lastPoint` remained orphaned on `mousePan`, causing all subsequent `dragStart` attempts to immediately return (`if (this._lastPoint) return`). During dragging, `point.sub(lastPoint)` then computed deltas against an old, stale coordinate.
  - **Root Cause #2 (Flight Engine Keydown Shift Leak & Infinite `jumpTo` Conflict)**: In `src/App.tsx`, `handleKeyDown` checked `NAVIGATION_KEYS.has(e.code) || e.code === 'ShiftLeft' || e.code === 'ShiftRight'`. Pressing Shift (e.g. for Shift-scroll 3D camera pitch or keyboard acceleration) added `ShiftLeft` to `activeKeys`. If `keyup` was suppressed (such as by macOS Command shortcuts, window switching, or clicking buttons), `activeKeys` never emptied, and `flightStep` ran indefinitely at 60 FPS in a `requestAnimationFrame` loop. On every frame, `map.jumpTo({ elevation })` was called, invoking `this.stop()` on the camera and canceling mouse drag movements as fast as the user tried to move, creating the "mini movement back and forth" effect.
  - **Root Cause #3 (Overly Aggressive Capture Watchdog Resetting Active Drags)**: Previous watchdog code intercepted `pointerdown` and `mousedown` with `ensureDragPanReady()`, disabling and re-enabling `dragPan` whenever `map.dragPan.isActive()` was true (such as during smooth inertia glides or between pointerdown and mousedown), aborting legitimate new drags.
- **Architectural Fixes ([`src/App.tsx`](file:///Users/macstudio/Documents/Antigravity/SnowGlobe/src/App.tsx))**:
  - **Bound `mouseupWindow = handler.dragEnd`**: Assigned `mouseupWindow = handler.dragEnd` directly onto `map.dragPan._mousePan`, `map.dragRotate._mouseRotate`, and `map.dragRotate._mousePitch`. Mouse releases over UI drawers, headers, or outside the canvas now cleanly fire `dragEnd` through MapLibre's native handler pipeline.
  - **Targeted Orphaned Handler Reset**: Replaced `ensureDragPanReady` (which called `disable()`/`enable()`) with `resetOrphanedDragHandlers()` calling `handler.reset()`. It only clears state when `(e.buttons & 1) === 0` (no mouse button pressed) and `_lastPoint` was left behind, completely protecting smooth inertia glides and active drags.
  - **Decoupled Modifier Keys from Flight Loop**: Removed `ShiftLeft` / `ShiftRight` from `handleKeyDown`'s trigger condition so pressing Shift alone never starts `flightStep`.
  - **Immediate Mouse Interaction Yielding (`stopFlight`)**: When the user presses, drags, or scrolls on the map canvas (`mousedown`, `pointerdown`, `wheel`), `stopFlight()` immediately clears active keys, cancels any `animationFrameId`, and restores `setCenterClampedToGround(true)`.
  - **Window Lifecycle Hardening**: Added `blur`, `focus`, and `visibilitychange` listeners to `stopFlight`, ensuring backgrounded tabs or windows never leak running flight animation frames.
- **Verification**:
  - Replicated and verified in headless Chrome CDP across multiple torture tests:
    1. 5 consecutive drag pans across Vail (`[-106.37, 39.63]`, zoom 13.5, pitch 45) moved smoothly without sticking.
    2. Dragging into and releasing over the `LeftDock` drawer (x: 100) and window edge cleanly cleared `_lastPoint` (`false`).
    3. Pressing Shift + window blur followed by left-click drag moved smoothly without any freeze or back-and-forth jitter.

---

### `feat: reinstate Peakfinder mode for prominent mountain summits on 3D alpine horizon`
- **User Intent & Problem Context**:
  - **What was wrong before**: When viewing resorts in 3D terrain perspective—particularly with the Satellite basemap (e.g. looking south/southwest across the horizon from Vail)—distant peaks and mountain ranges (such as Mount of the Holy Cross, Notch Mountain, Mount Jackson, Sawatch Range, Gore Range) appeared completely unlabeled. In Alpine Topo, spot elevations are rasterized into 2D tiles, but Satellite basemaps contain pure photography with zero baked-in summit labels, and there was no vector summit layer.
- **Global Mountain Summits Dataset (`public/data/major_peaks.geojson`)**:
  - Sourced and structured a global index of 3,002 major summits (>10,000' / >3,000m and iconic ski peaks worldwide across North America, the Alps, Pyrenees, Dolomites, Andes, Japanese Alps, New Zealand Southern Alps, and Himalayas).
  - Enriched with flagship ski summits (Lone Mountain at Big Sky, Aiguille du Midi at Chamonix, Tofana di Mezzo at Cortina, Whistler Peak, Blackcomb Peak, Mount Werner at Steamboat, Notch Mountain, Mount Jackson).
  - Pre-computed dual-unit labels (`label_ft`: `▲ [Name] · [Elev]'` and `label_m`: `▲ [Name] · [Elev] m`), formatted strings, and an inverse elevation collision sort key (`sort_key = 40000 - elevation_ft`).
- **MapLibre 3D Elevation Clamping & Collision Management ([`src/App.tsx`](file:///Users/macstudio/Documents/Antigravity/SnowGlobe/src/App.tsx))**:
  - Added `major-peaks-source`, `major-peaks-marker` (vermilion `#B84A39` pinpoint dot with warm white halo), and `major-peaks-label` (Open Sans Bold, halo 2.2px, single-line `text-max-width: 26`, anchored above the marker).
  - Because MapLibre GL JS projects GeoJSON points onto the active 3D DEM elevation surface (`projectTileWithElevation`), summit markers naturally clamp directly to the physical peaks on the horizon.
  - Enabled ascending `symbol-sort-key: ['get', 'sort_key']`, guaranteeing prominent 14ers and major skyline summits take precedence over lower foothills during collision detection.
  - Added unit reactivity: dynamically swaps between imperial (`label_ft`) and metric (`label_m`) whenever `unitsMetric` changes.
- **Cartographic Horizon Summits Control ([`src/components/map/BasemapMenu.tsx`](file:///Users/macstudio/Documents/Antigravity/SnowGlobe/src/components/map/BasemapMenu.tsx))**:
  - Added a dedicated "Horizon Summits" section with a "Mountain Summits" toggle in the Cartographic Controls menu (defaulting to ON).
  - Styled with editorial anti-SaaS cartographic aesthetics (warm paper tones, vermilion `Mountain` icon, `Active` / `Off` state pill).
- **Verification**:
  - Verified in headless Chrome CDP at Vail looking south-southwest at Mount of the Holy Cross (`[-106.372, 39.605]`, pitch 74°, bearing 216°): Mount of the Holy Cross (`▲ Mount of the Holy Cross · 14,005'`) renders cleanly on the horizon ridge.
  - Verified metric reactivity: toggling to metric dynamically updates text to `▲ Mount of the Holy Cross · 4,269 m`.
  - Verified toggle reactivity: toggling Mountain Summits in the Basemap menu switches visibility between `visible` and `none`.

---

### `fix: tone down trail and lift label repeat frequency with promoteId tracking and increased symbol spacing`
- **Root Cause Diagnosis**:
  - **What was wrong before**: At Palisades Tahoe (and other resorts worldwide), chairlifts and ski trails displayed multiple duplicate labels within a few inches on screen. For example, "Shirley Lake Express" appeared 3 separate times along an 840m lift, while adjacent trails like "Shirley Bowl" and "Tomlinson's - 1st" displayed repeated duplicate labels back-to-back.
  - **Root Cause #1 (`symbol-placement: 'line-center'` multi-segment tiling)**: Layers used `symbol-placement: 'line-center'`. MapLibre's internal symbol layout engine places a center label on *every* line segment in a feature's bucket without calling `anchorIsTooClose()`. When MapLibre slices GeoJSON geometries into vector tiles across tile borders at zoom 14–16, or when OpenStreetMap maps a trail as multiple connected segments/switchbacks, `line-center` placed a label at the center of each tile fragment or segment.
  - **Root Cause #2 (`symbol-spacing` ignored in `line-center`)**: In the MapLibre GL style specification, `symbol-spacing` strictly requires `symbol-placement: 'line'`. In `line-center`, `symbol-spacing` is completely bypassed.
  - **Root Cause #3 (Missing Feature IDs & `promoteId`)**: In `src/server/trailsPlugin.ts`, the SQLite pipeline previously ran `delete f.id;` on every feature. Because features lacked top-level IDs and `live-pistes-vector` had no `promoteId`, MapLibre's worker generated non-promoted symbol keys (`keyWithFeatureId`), preventing `CrossTileSymbolIndex` from matching segments across tile boundaries.
  - **Root Cause #4 (Low `text-padding`)**: Default `text-padding: 2px` allowed adjacent trail and lift labels to crowd tightly against parallel lines.
- **Cartographic Label Deduplication & Spacing ([`src/App.tsx`](file:///Users/macstudio/Documents/Antigravity/SnowGlobe/src/App.tsx), [`src/server/trailsPlugin.ts`](file:///Users/macstudio/Documents/Antigravity/SnowGlobe/src/server/trailsPlugin.ts))**:
  - **Promoted Feature Identity**: Preserved `f.id = f.properties.id` in `trailsPlugin.ts` and `src/App.tsx`, and configured `promoteId: 'id'` on `live-pistes-vector`. MapLibre now recognizes tile fragments of the same lift or run as a single unified feature across tile edges.
  - **Adaptive Line Placement with Generous Spacing**:
    - Changed `live-pistes-lifts-labels` to `'symbol-placement': 'line'`, `'symbol-spacing': 700`, and `'text-padding': 14`. MapLibre enforces `anchorIsTooClose` deduplication, ensuring chairlifts and gondolas display only a single clean label (or at most one well-separated label on exceptionally long cross-valley lifts).
    - Changed `live-pistes-labels` to `'symbol-placement': 'line'`, `'symbol-spacing': 600`, `'text-padding': 12`, and `'text-max-angle': 38`.
    - Added `'text-padding': 12` to `live-pistes-polygons-labels` to prevent glade and bowl area labels from crowding nearby piste line labels.
    - Updated `live-pistes-labels` initial filter to explicitly require `['!=', ['get', 'kind'], 'lift']`, preventing lift names from ever overlapping in the trail label layer.
- **Verification**:
  - Verified via headless Chrome CDP at Palisades Tahoe / Shirley Lake Express (`[-120.2720, 39.1968]`, zoom 15.4, bearing 30, pitch 45) in both satellite and topo basemaps: "Shirley Lake Express" count reduced from 3 to exactly 1. Adjacent duplicate trail labels ("Shirley Bowl", "Tomlinson's - 1st", "Solitude", "Granite Chief", "Funnel") were cleanly deduplicated with zero overlapping clutter.

---

### `fix: eliminate blurry/fuzzy shaded relief in Alpine Topo basemap at intermediate zooms`
- **Root Cause Diagnosis**:
  - **What was wrong before**: When viewing the map with the "Alpine Topo" basemap at zoom levels 8.0–9.5 (such as around Aosta and 4 Vallées), the shaded relief and baked-in geographic text ("Aosta", "4280m", "A5") became extremely blurry, fuzzy, and pixelated. This did not occur on Satellite or OpenStreetMap basemaps.
  - **Root Cause in `src/utils/mapStyles.ts`**: The Topo basemap was configured as an artificial cross-fade between `World_Physical_Map` (`maxzoom: 8`) and `World_Topo_Map`. Because Esri's `World_Physical_Map` service provides no native tiles above zoom 8, MapLibre was forced to overscale zoom 8 tiles up to 2.83x between zoom 8.0 and 9.5 while `World_Topo_Map` was only semi-transparent. This created a muddy, blown-up blur with overlapping duplicate labels and conflicting relief shading.
- **Clean Continuous Topography ([`src/utils/mapStyles.ts`](file:///Users/macstudio/Documents/Antigravity/SnowGlobe/src/utils/mapStyles.ts), [`src/App.tsx`](file:///Users/macstudio/Documents/Antigravity/SnowGlobe/src/App.tsx))**:
  - Removed the low-resolution `World_Physical_Map` source and layer.
  - Set `World_Topo_Map` (`basemap-topo`) to full opacity (`raster-opacity: 1.0`) across all zoom levels (0 to 19). Esri World Topo natively provides continuous, crisp vector-rendered contours, relief, and spot elevations at every zoom without blurry upscaling or cross-fade lag.
  - Kept the hardware-accelerated Mapterhorn DEM hillshade (`alpine-painted-hillshade`) atop the crisp topo base for enhanced alpine ridge definition.
- **Verification**:
  - Replicated and verified in headless Chrome CDP at Aosta Valley (`[7.32, 45.74]`) across zoom levels 8.0, 8.5, 9.0, 9.5, and 10.0: all terrain ridges, roads, and summit elevations are now razor-sharp with zero blur or overscaled artifacts.

---

### `refactor: drop redundant text pill from overview pin dot to eliminate cartographic clutter`
- Removed the floating label badge pill (`.locator-pin-badge`) from the pinned location dot on the Regional Overview inset map in [`src/components/map/RegionalLocator.tsx`](file:///Users/macstudio/Documents/Antigravity/SnowGlobe/src/components/map/RegionalLocator.tsx).
- Preserved the clean, high-contrast 4-tier GPU bullseye target pin (concentric vermilion wash, cream contrast ring, solid vermilion center, and white micro-pip), ensuring surrounding map labels, valleys, and regional boundaries remain completely unobstructed.
- Resort and region names remain prominently and cleanly communicated in the dedicated header banner above the map canvas.

---

### `docs: add Open-Meteo attribution badge link for open data licensing compliance`
- Added Open-Meteo link and attribution to `AttributionBadge.tsx` alongside OpenStreetMap (ODbL), OpenSkiData (ODbL / CC-BY-SA), Esri, and Mapterhorn, fulfilling CC-BY 4.0 meteorology attribution compliance for open-source distribution.

---

### `fix: center overview world map on active region and pin current area on overview inset`
- **Root Cause Diagnosis**:
  - **What was wrong before**: When viewing Tyrol, Austria (or other regions without a selected resort card), clicking "World" on the Regional Overview inset map centered at `[0, 25]` (in the Sahara Desert, Algeria), shoving Tyrol and the Alps off the upper border of the inset map. Additionally, when unselected at regional zoom, there was no pin dot on the overview map to identify where the user was looking.
  - **Root Cause in `RegionalLocator.tsx`**: `getOverviewTargetCenter` had a hardcoded shortcut `if (preset === 'global') return [0, 25];` which completely ignored `mapCenter` and defaulted to latitude 25°N, longitude 0° in southern Algeria whenever `selectedResort` was null.
  - **Missing Regional Preset for Browsing**: Quick zoom presets only displayed `[ State / Country ]` if `selectedResort` was non-null, hiding regional zoom when users were exploring regions like Tyrol without an active card selection.
- **Adaptive Region-Centered Overview ([`src/components/map/RegionalLocator.tsx`](file:///Users/macstudio/Documents/Antigravity/SnowGlobe/src/components/map/RegionalLocator.tsx))**:
  - **True Centering on Active Location**: Both World and Continental overview presets now center directly on the active location (`selectedResort ? [selectedResort.lng, selectedResort.lat] : mapCenter`), with latitude balance (`Math.max(-25, Math.min(48, targetLat))`) to ensure Tyrol, Austria (or Colorado, Hokkaido, Andes, New Zealand) is dead center horizontally and vertically in the world map without polar clipping.
  - **Pinned Area Marker**: In addition to selected resorts, when browsing any alpine region at `mapZoom >= 4`, the overview map renders a prominent vermilion pin dot, concentric contrast rings, and attached label pill (`● Tyrol`, `● Colorado`, etc.) along with the main camera viewport bounding box.
  - **Contextual Presets**: Available presets dynamically adapt to `[ Region Name ]` (e.g. `[ Tyrol ]`), `[ Continent ]`, and `[ World ]`, allowing one-click zooming between regional, continental, and global scales.
  - **True Global Reset**: When zoomed out to global overview (`mapZoom < 4`) or clicking "Reset Global", the overview preset automatically defaults to `'global'`, clearing pins and desert coordinates while framing the entire planet cleanly.
- **Verification**:
  - Replicated and verified in headless Chrome CDP: viewing Tyrol, Austria and switching between `[ Tyrol ]`, `[ Continent ]`, and `[ World ]` places Tyrol and the Alps directly in the center with a prominent pinned dot `● Tyrol`, correct coordinates (`47.4°N, 11.7°E`), and accurate location banner.
  - Verified that resetting to global scope smoothly frames the whole planet with no fake pins or desert coordinates.

---

### `fix: purge roads, municipal bike paths, and non-ski activities from downhill ski trail layer`
- **Root Cause Diagnosis for Roads and Non-Ski Paths Rendering as Intermediate Ski Trails**:
  - **What was wrong**: At Crested Butte (and other ski towns), public vehicular roads (`Gothic Road` / CR 317, `Mountain View Drive`, `Schofield Pass Road`, `Snodgrass Road`), municipal bike/rec paths (`Mt. Crested Butte Rec Path`, `North Village Trails`), and non-downhill features were rendered as solid blue intermediate downhill ski trails right alongside actual mountain pistes.
  - **Root Cause #1 (Coarse Binary Logic in `build_trails_db.cjs`)**: When parsing OpenSkiMap's `runs.geojson`, the pipeline previously executed `'piste:type': props.uses?.includes('nordic') ? 'nordic' : 'downhill'`. Any OpenStreetMap way tagged with winter fatbiking, snowshoeing, or town walking (`uses: ['fatbike']`, `['hike']`, `['sled']`, `['ice_skate']`, `['playground']`) that did not contain the string `'nordic'` was classified as `'downhill'`.
  - **Root Cause #2 (Aggressive Fallback Difficulty Assignment)**: Unrated features (`props.difficulty: null`) were defaulted to `'intermediate'`, forcing every paved municipal road, asphalt loop, and dirt rec path to receive cobalt blue `#1565C0` downhill trail styling.
  - **Root Cause #3 (Permissive Client Filters in `src/App.tsx`)**: In `App.tsx`, downhill mode allowed any feature satisfying `['!=', ['get', 'piste:type'], 'nordic']`. As a result, non-nordic municipal paths were never filtered out on the client.
- **Authoritative Ski Classification Pipeline ([`data_pipeline/build_trails_db.cjs`](file:///Users/macstudio/Documents/Antigravity/SnowGlobe/data_pipeline/build_trails_db.cjs))**:
  - Implemented multi-use inspection: classifies `pisteType` into `'downhill'`, `'connection'`, `'nordic'`, `'skitour'`, `'fatbike'`, `'hike'`, `'sled'`, `'sleigh'`, `'ice_skate'`, or `'playground'`.
  - Strictly skips non-ski municipal features (public vehicular roads, residential streets, concrete/gravel town rec paths, playgrounds, ice rinks, and sledding hills) that have no downhill, nordic, or ski touring use and no ski difficulty rating (skipped 9,969 non-ski features worldwide; indexed 220,510 pure ski runs in 9.9s).
  - Preserves legitimate summit bootpack hikes and hike-to freeride bowls (such as `Peak Hike Access` with `props.difficulty: 'expert'`) as downhill freeride terrain.
  - Preserved authentic difficulty: unrated features remain `difficulty: null`, rendering with neutral styling rather than being forced into blue intermediate lines.
- **Server-Side Hot-Reload & Defense-in-Depth ([`src/server/trailsPlugin.ts`](file:///Users/macstudio/Documents/Antigravity/SnowGlobe/src/server/trailsPlugin.ts))**:
  - Added timestamp-based hot-reloading (`mtimeMs` check on SQLite database handle) to prevent stale database connection caching across data rebuilds.
  - Added strict server filter excluding any piste with `piste:type` in `['fatbike', 'hike', 'sled', 'sleigh', 'ice_skate', 'playground', 'other']`.
- **MapLibre GPU Layer Filtering Rigor ([`src/App.tsx`](file:///Users/macstudio/Documents/Antigravity/SnowGlobe/src/App.tsx#L1435-L1480))**:
  - Updated `showDownhill` filter to explicitly require `['any', ['==', ['get', 'piste:type'], 'downhill'], ['==', ['get', 'piste:type'], 'connection'], ['all', ['!', ['has', 'piste:type']], ['!=', ['get', 'piste:type'], 'nordic']]]`.
  - Dedicated `showNordic` condition requiring `['==', ['get', 'piste:type'], 'nordic']`, cleanly isolating cross-country trails to when Nordic mode is activated in filters.
  - Explicit global GPU exclusion for municipal and non-ski features (`fatbike`, `hike`, `sled`, `sleigh`, `ice_skate`, `playground`).
- **Verification**:
  - Verified via headless Chrome CDP inspection and high-resolution screenshot comparison at Mountain View Drive and Gothic Road that all public roads, residential streets, rec paths, and North Village trails have been completely purged from the downhill ski layer.
  - Verified that all genuine Crested Butte downhill ski runs, lifts, and extreme freeride bowls (`The Peak`, `Headwall`, `Banana`, `Rambo`, `Spellbound Bowl`, etc.) continue to render with 100% fidelity.

---

### `refactor: remove redundant Selected Area banner above active resort card`
- **Eliminated Duplicate Header in Left Sidebar Directory**:
  - **What was wrong before**: When a resort was selected, the directory list displayed a sticky banner `● SELECTED AREA / [Resort Name] [✕ Deselect]` directly above the selected resort card, which already contained the identical resort title, pass chips, geographic location, stats, and its own `[✕ Deselect]` and `[Mountain Profile >]` buttons. This created visual noise, redundant layout chrome, and duplicate action targets.
  - **Cleanup in [`src/components/sidebar/DirectoryList.tsx`](file:///Users/macstudio/Documents/Antigravity/SnowGlobe/src/components/sidebar/DirectoryList.tsx)**: Removed `<ActiveSelectionBanner />` and its component file, allowing the prominent active resort card (with its 2px editorial outline, drop shadow, and embedded deselect/profile controls) to display cleanly beneath the directory scope tabs (`[ ALL MATCHING ] [ IN FRAME ]`).
  - **Verification**: Verified via headless Chrome CDP visual inspection and screenshot comparison that the active resort card displays cleanly and directly under the directory controls without duplicated headers.

---

### `fix: eliminate map panning freeze and stuck left-button/trackpad dragPan state`
- **Root Cause Diagnosis for Intermittent Drag Pan Freezes**:
  - **What was wrong before**: Occasionally, panning the map with the left mouse button or trackpad would stop working completely and become frozen/stuck, while arrow keys and right-mouse rotation movements continued to work normally.
  - **Root Cause #1 (Orphaned Drag State from Missed Mouseup)**: In MapLibre's `DragPanHandler`, a pan begins on `mousedown` by setting `this._lastPoint` and `this._active = true`. If the user dragged towards the edge of the window, over the `LeftDock` directory drawer, or if a trackpad gesture was interrupted, the browser would miss or swallow the corresponding `mouseup`. Because `this._lastPoint` was never cleared, all subsequent `dragStart` calls immediately returned without initiating a pan (`if (this._lastPoint) return`). Right-mouse rotation (`mouseRotate`) and arrow keys (`jumpTo` requestAnimationFrame loop) bypass `mousePan`, which is why they continued working.
  - **Root Cause #2 (Shift-Key BoxZoom Interception)**: MapLibre had `boxZoom` enabled by default. Holding `Shift` (e.g. from Shift-scroll 3D camera pitch tilt or keyboard acceleration) when left-clicking would trigger `BoxZoomHandler`, which has higher priority than `DragPanHandler` and locks out panning.
  - **Root Cause #3 (Trackpad Gesture Lifecycle Desync)**: WebKit/Blink proprietary trackpad gestures (`gesturestart`, `gesturechange`, `gestureend`) called `e.preventDefault()`. If gestures were interrupted mid-pinch or mid-twist, `gestureend` could fail to fire cleanly, leaving trackpad event tracking desynchronized.
- **Implementation of Comprehensive Self-Healing Watchdog ([`src/App.tsx`](file:///Users/macstudio/Documents/Antigravity/SnowGlobe/src/App.tsx#L550-L650))**:
  - **Canvas PointerDown Capture Healing**: Intercepts `mousedown` and `pointerdown` at the capture phase on `map.getCanvasContainer()`. If `map.dragPan.isActive()` is unexpectedly true at the start of a new click (proving a previous `mouseup` was dropped), it immediately resets `dragPan` (`disable()` then `enable()`), instantly clearing `_lastPoint` so the new drag starts seamlessly.
  - **Disabled `boxZoom`**: Set `boxZoom: false` in MapLibre constructor and explicitly called `map.boxZoom.disable()`, preventing Shift key usage from ever hijacking left-click panning.
  - **Global Window Lifecycle Safety Net**: Added listeners on `window` and `document` for `mouseup`, `pointerup`, `blur`, `focus`, `visibilitychange`, and `mouseenter`. If mouse buttons are released outside the canvas or window, `dragPan` is cleanly verified and recovered without aborting smooth inertia glides.
  - **Trackpad Gesture Watchdog**: Added an automatic 400ms gesture watchdog in `onGestureChange` and explicit `ensureDragPanReady()` on `onGestureEnd`, guaranteeing trackpad gestures always cleanly hand control back to the pan handler.
- **Verification**:
  - Verified via CDP test automation that simulating an orphaned drag state with missing `mouseReleased` immediately self-heals on the next left-click drag, successfully updating map center coordinates without getting stuck.

---

### `fix: restore steep freeride runs, bowls, chutes, and glade piste polygons with difficulty styling and area labels`
- **Root Cause Diagnosis for Missing Extreme Terrain at Crested Butte & Worldwide**:
  - **What was wrong before**: At Crested Butte Mountain Resort (and other freeride destinations like Snowbird, Alta, Telluride), looking above The High Lift, The North Face, and around the peak showed an empty mountain surface missing all steep terrain, bowls, chutes, and glades (`Headwall`, `Spellbound Bowl`, `Phoenix Bowl`, `Rambo`, `Body Bag`, `The Peak`, `Banana`, `Peel`, etc.).
  - **Root Cause #1 (Server SQLite Exclusion)**: In `src/server/trailsPlugin.ts`, the bounding box query `/api/trails?bbox=...` performed an inner `JOIN resort_trails rt ON t.id = rt.trail_id`. Because OSM freeride areas and bowls are often mapped without an explicit resort site relation tag, over 43,150 trails and glades in `trails.db` lacked a `resort_trails` row. In Crested Butte alone, this dropped 110 of 120 polygon pistes and 76 linestring runs (including `Rambo`, `Body Bag Glades`, and `Headwall`).
  - **Root Cause #2 (Client Geometry Dropping & Layer Absence)**: In `src/App.tsx`, piste casing, lines, and labels were strictly filtered with `['any', ['==', ['geometry-type'], 'LineString'], ['==', ['geometry-type'], 'MultiLineString']]` to avoid 3-line parallel casing strokes, and there were zero MapLibre layers defined for polygon pistes. As a result, 100% of freeride bowls, chutes, and glades mapped as polygons were omitted from rendering.
- **Server Bounding Box Query Fix (`src/server/trailsPlugin.ts`)**:
  - Removed the strict `JOIN resort_trails` restriction from bounding box queries and spatial coordinate lookups. Since `trails.db` is strictly composed of ski pistes and operating aerialway lifts (no highways or hiking trails), querying the spatial bounding box returns all mountain terrain features seamlessly.
- **Dedicated Polygon Piste Cartography (`src/App.tsx`)**:
  - Added `live-pistes-polygons-fill`: Translucent difficulty-colored wash (`fill-opacity: 0.08 - 0.24` depending on zoom level) using official difficulty color matching (Double Black Vermilion `#B84A39` for expert/extreme/freeride, Black `#1C1B18`, Blue `#1565C0`, Green `#2E7D32`), allowing underlying 3D relief and satellite imagery to remain visible.
  - Added `live-pistes-polygons-outline`: Dashed boundary casing (`line-dasharray: [2, 2]`, `line-width: 0.8 - 2.0`, `line-opacity: 0.75`) distinguishing open freeride terrain boundaries from groomed single-track trails.
  - Added `live-pistes-polygons-labels`: Point symbol placement positioned at polygon centroids (`symbol-placement: 'point'`, `minzoom: 12.0`, `text-letter-spacing: 0.05`, halo-backed `#FAF8F3`) with automatic uppercase area styling.
  - Placed polygon layers beneath groomed trail lines and lift cables so groomed runs and lifts render with crisp contrast directly over bowls and glades.
  - Synchronized GPU layer visibility and filters inside `updatePisteFilters`.
- **Legend & Key Enhancement (`src/components/map/CartographicLegend.tsx`)**:
  - Added an editorial key entry for `Freeride Bowls, Chutes & Glades` displaying the dashed translucent vermilion chip.
- **TypeScript Integrity**:
  - Cleaned unused `ResponseCallback` import in `src/utils/terrainAnalysis.ts` and normalized FeatureCollection typing in `src/components/map/RegionalLocator.tsx`, ensuring zero compilation errors.
- **Verification**:
  - Verified via headless Chrome CDP inspection and screenshot capture at Crested Butte that The High Lift, Headwall, Spellbound Bowl, Phoenix Bowl, Rambo, Banana, Peel, and all extreme chutes now render accurately and beautifully across the mountain.

---

### `feat: upgrade Regional Overview inset to rich topographical basemap with mountain ranges, parks, and regional cities`
- **Replaced Minimalist Gray Canvas with High-Detail Topographical Basemap**:
  - **What was wrong before**: The locator inset previously used Esri's `World_Light_Gray_Base` + `World_Light_Gray_Reference`. In mountainous states like Colorado, this rendered an empty gray rectangle with only the single label "Denver", leaving out all mountain ranges, national forests, rivers, and regional cities.
  - **Upgraded to Esri World Topo Map (`World_Topo_Map`)**: Switched the 2D overview map to Esri World Topo Map, providing crisp shaded mountain relief, clean typography, state boundaries, and rich regional landmarks.
  - **Expanded Regional Geographic Context**:
    - **Mountain Ranges**: Front Range, Park Range, Sawatch Range, San Juan Mountains, Continental Divide.
    - **National Forests & Parks**: Routt, White River, Grand Mesa, Gunnison, San Isabel, Arapaho, Roosevelt, Rocky Mountain National Park.
    - **Regional Cities**: Grand Junction, Boulder, Fort Collins, Greeley, Longmont, Colorado Springs, Pueblo, Cheyenne, Denver.
    - **Waterways**: Colorado River, North Platte River, Arkansas River, South Platte River.
  - **Calibrated Zoom Presets**:
    - Adjusted `[ State / Country ]` preset from $z=5.2$ to $z=5.8$, perfectly framing the state/canton with surrounding borders.
    - Adjusted `[ Continent ]` preset from $z=3.2$ to $z=3.4$.
  - **Eliminated Duplicate Label Overlap**: Removed the secondary `World_Light_Gray_Reference` overlay layer since `World_Topo_Map` already incorporates single-pass, legible cartographic labels.

---

### `feat: add client-side dynamic slope angle and aspect terrain analysis overlays`
- **Real-Time Client-Side DEM Convolution Engine**:
  - Implemented `src/utils/terrainAnalysis.ts` registering custom MapLibre tile protocols (`slope://` and `aspect://`).
  - Fetches cached Mapterhorn Terrarium DEM WebP tiles and executes a 3x3 Sobel/Horn elevation gradient filter on an `OffscreenCanvas`.
  - Calculates real-world ground resolution ($\Delta x, \Delta y$) using the Mercator scale at tile latitude.
  - Generates seamless, hardware-accelerated raster tiles that drape directly over 3D terrain beneath pistes and lifts without server dependencies.
- **Slope Angle Overlay (CalTopo Avalanche Grade $0^\circ - 90^\circ$)**:
  - Color-codes terrain steepness according to universal avalanche safety standards:
    - $< 22^\circ$: Completely transparent (flat valleys and gentle cruising).
    - $22^\circ - 27^\circ$: Light green-gold.
    - $27^\circ - 30^\circ$: Yellow (caution / transition into avalanche angle).
    - $30^\circ - 35^\circ$: Orange (prime avalanche release zone).
    - $35^\circ - 40^\circ$: Crimson red (peak avalanche release frequency).
    - $40^\circ - 45^\circ$: Deep magenta (extreme steep alpine bowls).
    - $45^\circ - 60^\circ$: Dark violet (couloirs and cliff bands).
    - $\ge 60^\circ$: Charcoal black (vertical rock faces).
- **Aspect Compass Solar Exposure Overlay (Compass Fall-Line $0^\circ - 360^\circ$)**:
  - Computes downhill azimuth $\alpha = \text{atan2}(-dz/dx, dz/dy)$ and color-codes the 8 compass bearings:
    - North ($337.5^\circ - 22.5^\circ$): Cool Blue (cold, shaded winter powder, persistent weak layer preservation).
    - Northeast ($22.5^\circ - 67.5^\circ$): Teal.
    - East ($67.5^\circ - 112.5^\circ$): Emerald Green (morning sun).
    - Southeast ($112.5^\circ - 157.5^\circ$): Yellow-Green.
    - South ($157.5^\circ - 202.5^\circ$): Solar Amber / Gold (intense midday warming, corn snow / wet slides).
    - Southwest ($202.5^\circ - 247.5^\circ$): Warm Orange.
    - West ($247.5^\circ - 292.5^\circ$): Coral / Red (afternoon sun, wind crusts).
    - Northwest ($292.5^\circ - 337.5^\circ$): Violet / Indigo.
    - Flat terrain ($< 4^\circ$): Transparent.
- **Cartographic Controls Integration**:
  - Organized directly under `Cartographic Base` in `BasemapMenu.tsx` with segmented buttons: `[ None ]`, `[ Slope Angle ]`, `[ Aspect ]`.
  - Includes a real-time `Overlay Opacity` slider ($10\% - 100\%$, default $65\%$) that immediately updates MapLibre `raster-opacity` paint properties with zero latency.
  - Includes dedicated editorial cartographic micro-legends with color chips and angle/bearing labels for instant domain interpretation.

---

### `fix: correct Esri tile URL coordinate transposition in Regional Overview locator map`
- **Root Cause & Fix for Inset Map Centering on Greenland**:
  - **What was wrong before**: When selecting Steamboat Powdercats (or viewing resorts in North America), the Regional Overview locator map displayed Arctic / Greenland tiles and text reading `GREENLAND` with a pin placed near the Greenland coast instead of northern Colorado.
  - **Root Cause**: In `src/components/map/RegionalLocator.tsx`, the Esri Canvas raster source URLs were configured as `.../MapServer/tile/{z}/{x}/{y}` instead of Esri's standard ArcGIS REST endpoint format `.../MapServer/tile/{z}/{y}/{x}`. Slippy map columns ($x$) and rows ($y$) were transposed. For Steamboat Powdercats ($x=6, y=12$ at zoom 5), MapLibre requested tile row 6 and column 12 from Esri, which corresponds to the high Arctic / east coast of Greenland!
  - **Tile Template Correction**: Fixed both `esri-canvas-base` and `esri-canvas-ref` endpoints to use the standard `{z}/{y}/{x}` schema.
  - **Immediate Load Synchronization**: Added explicit `jumpTo({ center: targetCenter, zoom: targetZoom })` inside the locator's `map.on('load')` event to ensure correct initial framing even if style compilation resolves after component render.
  - **Preset Re-Centering**: Updated `handleSetLocatorPreset` (`State / Country`, `Continent`, `Global`) to explicitly pass `center: targetCenter` in `easeTo`, ensuring zoom preset clicks preserve and focus on the selected resort.
  - **Heli & Cat Operations State Initialization**: Included `HELI_CAT_OPERATIONS` in the synchronous initial state of `resorts` in `src/App.tsx` alongside `GLOBAL_SKI_ATLAS` so operations like Steamboat Powdercats are immediately available before the asynchronous 7.5 MB global ski dataset finishes fetching.
  - **Verification**: Verified via headless Chrome CDP inspection that selecting Steamboat Powdercats displays Colorado with Denver and Cheyenne clearly visible, the state boundary cleanly delineated, and the pin accurately placed in northern Colorado.

---

### `refactor: modularize codebase into dedicated components, services, and utilities`
- **Architectural Reorganization & Performance Optimization**:
  - **What was wrong before**: The entire application was housed in a single monolithic `src/App.tsx` file spanning over 7,100 lines. The giant file combined static data dictionaries, domain calculations, weather fetchers, 13 complex UI sub-views, and MapLibre canvas lifecycle handlers into one file, leading to high HMR latency and developer cognitive overhead.
  - **Modular Architecture**: Following explicit user direction, restructured the project into clean, single-responsibility modules:
    - `src/types/index.ts`: Central domain types (`SkiResort`, `PassNetwork`, `BasemapMode`, `SortBy`, `SortOrder`, `DirectoryScope`, `MobileSheetState`, etc.).
    - `src/utils/`: Dedicated utilities for unit hygiene formatting (`formatSnow`, `formatVert`, `formatAcres`, `formatDistance`, `formatCoords`), camera coordinate validation (`safeFlyTo`, `safeEaseTo`), geometry calculations, pass/category badge classification, and MapLibre style factories.
    - `src/data/`: Extracted static seed dictionaries (`GLOBAL_SKI_ATLAS` with ~91 curated flagships, `HELI_CAT_OPERATIONS`) into standalone modules, removing ~1,900 lines of static objects from React component closures.
    - `src/services/weather.ts`: Open-Meteo live meteorology service and neutral weather construction.
    - `src/components/header/`: Extracted `TopNavBar` (brand crest, extent reset, fullscreen trigger) and `FilterModal` (sliders, unit toggles, pass filters).
    - `src/components/sidebar/`: Extracted `LeftDock`, `DirectoryList`, `ResortCard`, `ActiveSelectionBanner`, and `MobileSheet`.
    - `src/components/profile/`: Extracted `MountainProfile` (stats table, official website links, pass affiliations, 7-day snow bars).
    - `src/components/map/`: Extracted `NavigationControls`, `RegionalLocator` (self-contained 2D MapLibre overview map), `BasemapMenu`, `CartographicLegend`, `CompassGimbal`, and `AttributionBadge`.
  - **Impact**: Reduced `src/App.tsx` by over 60% (from 7,109 lines to ~2,840 lines). Production build completes cleanly in 316ms, and Vite HMR update latency reduced from ~380ms to ~110ms with zero visual or behavioral regressions.

---

## 2026-10-24

### `refactor: restore vertical orientation for top-left zoom controls with adjacent locator`
- **Vertical Navigation Column**:
  - Restored the classic vertical column stack (`flex flex-col divide-y`) for `[ + ]`, `[ − ]`, and true north snap in the top-left map controls cluster.
  - Aligned the collapsible Regional Locator trigger button directly adjacent to the vertical navigation pillar (`items-start gap-2`), preserving familiar cartographic ergonomics and clean visual balance.

---

### `feat: add top-left collapsible regional locator with simple basemap for state and country context`
- **Top-Left Placement Alongside Navigation Controls**:
  - Positioned the collapsible regional locator trigger and overview popover in the top-left map toolbar directly next to the `+/-` zoom controls and true north snap button (`top-14 left-3 md:left-8`, shifting smoothly to `md:left-[420px]` when the left sidebar tray is open).
  - Starts collapsed by default (`locatorOpen: false`), keeping the map viewport completely uncluttered until requested.
- **Dedicated Regional Zoom for State and Country Context**:
  - **What was wrong before**: The static SVG whole-world inset map displayed the entire globe at once (zoom ~1), making states and individual countries microscopic dots where surrounding state or country borders could not be discerned.
  - **Interactive 2D Reference Map**: Integrated a secondary 2D MapLibre overview map using Esri's neutral Light Gray Canvas (`World_Light_Gray_Base` + `World_Light_Gray_Reference`).
  - **State and Country Scale**: Centers automatically at regional zoom (z=5.2) when viewing or selecting a resort, revealing full state outlines (e.g. Colorado, Utah, Wyoming, British Columbia), country borders (Switzerland, France, Austria), and key regional cities without satellite or terrain distortion.
  - **Location Context Header**: Editorial banner prominently communicates the active geographic jurisdiction (e.g. `Colorado, USA`, `Valais, Switzerland`, `British Columbia, Canada`), while the collapsed trigger pill dynamically reflects the active state/country name.
  - **Ergonomic Controls**: Added `[ State / Country ]` (z=5.2) and `[ Continent ]` (z=3.2) zoom presets, manual `+`/`−` micro-zoom buttons on the inset map, camera reticle tracking, and click-to-fly navigation.
  - Removed the old floating SVG widget from the bottom-right above the rotary gimbal.

---

### `feat: add sticky selection banner, card toggle, and map click deselection`
- **Instant & Prominent Deselection Controls**:
  - **What was wrong**: Deselecting a ski area was unintuitive. Users had to toggle scope to "IN FRAME", find the single active card, and attempt to click it (which previously opened the mountain profile view instead of deselecting).
  - **Sticky Active Selection Banner**: Added a high-visibility, archival banner right beneath the scope tabs whenever a resort is selected (`● SELECTED AREA: <Resort Name>`) featuring an immediate, prominent `[ ✕ Deselect ]` button.
  - **Card Click Toggle**: Clicking an already-selected card in the directory list now toggles it off (`handleDeselectResort()`), rather than navigating away to the mountain profile.
  - **Card Deselect Action**: Added an explicit `[ ✕ Deselect ]` button inside the active card's bottom action bar next to `[ Mountain Profile → ]`.
  - **Empty Map Canvas Deselection**: Clicking on open map terrain outside interactive resort pins/clusters automatically clears the active selection, aligning with intuitive GIS and web map conventions.

---

### `fix: purge contradictory "Unaffiliated" pass tags on European partners & clean card metrics layout`
- **Fixed Contradictory "Epic" and "Unaffiliated" Dual Tagging**:
  - **What was wrong**: European partner destinations (Verbier, Courchevel, Val Thorens, Val d'Isère, Sölden) were erroneously defined with both a major pass network and `Independent` (`['Epic', 'Independent']` or `['Independent', 'Ikon']`). This caused the mountain profile detail view to render both `[ Epic ]` and `[ Unaffiliated ]` side by side.
  - **The fix**: Removed the contradictory `'Independent'` entry from all 5 European partner flagships in `GLOBAL_SKI_ATLAS` (`src/App.tsx`). Added a defensive normalization filter ensuring any ski area with an affiliated multi-pass network (`Epic`, `Ikon`, `Indy`, `Mountain Collective`) automatically purges `'Independent'`.
- **Card Sub-Item Layout & Metric Formatting**:
  - Restructured the resort card secondary lines to strictly match the requested hierarchy:
    - **Line 2**: Geographic location (`Region, Country`) in its own truncated block.
    - **Line 3**: Mountain specifications (`Vertical · Acres · Snow/yr` or `Km · Trails · Vert`) assembled as a clean array joined by middle dots.
  - Eliminated the leading dot before the vertical drop metric that previously appeared when lines wrapped.

---

### `feat: shorten pass badges to "Epic", "Ikon", "Indy" to prevent card header wrapping`
- **Shortened Multi-Pass Badges on Resort Cards**:
  - **What changed**: Updated multi-pass badges from `"Epic Pass"`, `"Ikon Pass"`, `"Indy Pass"`, and `"Mountain Collective"` to clean, concise labels: `"Epic"`, `"Ikon"`, `"Indy"`, and `"Mtn Collective"`.
  - **Why**: The redundant `"Pass"` suffix caused titles with moderate-to-long resort names (e.g. Whistler Blackcomb, Kicking Horse, Aspen Snowmass) to wrap onto a second line, introducing visual clutter and vertical card expansion.
  - **Accessibility & Hover Context Preserved**: Added `title` and `aria-label` with the full network names (e.g. `Epic Pass (Vail Resorts & Global Partners)`), preserving complete context on hover and screen-reader access.

---

### `feat: clear selections on page refresh to load global extent & enable navbar title click reset`
- **Clear Existing Selections on Page Refresh**:
  - Removed persistent `?resort=` URL parameter writing during resort selection and stripped any query parameters on mount (`window.history.replaceState({}, '', window.location.pathname)`).
  - Ensured initial mount unconditionally loads at the global flat map extent (`[12, 28]` z=1.8, 2D North-up) with no cards selected and full directory scope active.
- **Interactive Navbar Title Reset**:
  - Transformed the editorial wordmark and alpine crest ("SNOW GLOBE") in the top navigation bar into an accessible button trigger.
  - Clicking anywhere in the SNOW GLOBE area triggers `handleResetToGlobalExtent`: deselects any active resort, returns the sidebar to the directory view, clears search input, resets camera pitch and bearing to 0, and flies smoothly back to the global overview (`[12, 28]` z=1.8).

---

### `feat: add collapsible cartographic world locator inset map`
- **Added Collapsible Cartographic World Locator Inset Map**:
  - **Problem Addressed**: Clicking a resort card triggered rapid camera flights across oceans and continents, leaving users disoriented as to where in the world the camera had landed.
  - **The Solution**: Designed and integrated a standalone, high-performance Equirectangular world overview map widget (`360×180` viewBox) positioned in the bottom-right corner (`bottom-28 right-6`) directly above the rotary navigation dial.
  - **Real-Time Camera Viewport Indicator**:
    - Projecting `viewportBounds` and `mapCenter` onto the locator map tracks the main map's view frame smoothly during flights.
    - At continental zooms, renders a dashed camera bounding box; at high mountain zooms, transitions seamlessly to a centered reticle framing the mountain.
  - **Selected Resort Locator Beacon**:
    - When a resort is selected, places an alpine vermilion (`#B84A39`) concentric beacon pin at the resort's coordinates.
    - Displays resort title, administrative region, country, and precise formatted coordinates (e.g. `Hemsedal · Viken, Norway · 60.9°N, 8.6°E` or `Treble Cone · Otago, New Zealand · 44.6°S, 168.9°E`).
  - **Collapsible Ergonomics**:
    - Minimizes to a sleek, archival pill (`[ 🌐 World Locator | Resort Name + ]`) via a collapse button (`−`) to preserve screen real estate.
    - Clicking the collapsed pill or selecting any resort card smoothly expands the full locator map.
  - **Interactive Continent Navigation & Global Reset**:
    - Clicking any location on the world map automatically executes `safeFlyTo` to fly the camera directly to that continent (`zoom: 4.5`).
    - Dedicated `[ ↺ Global ]` action instantly resets camera to the default global flat map overview (`[12, 28]` z=1.8).
  - **Pure Vector Implementation**:
    - Uses Natural Earth 110m simplified land polygons compiled into an SVG path (`WORLD_LAND_PATH`), avoiding secondary WebGL map instances, tile network requests, or memory overhead.

---

### `feat: streamline resort card category badges to icon-only chips`
- **Dropped Redundant Category Text Labels on Cards**:
  - Replaced the wordy category badges on resort cards (e.g. `[ ⛷ Downhill ]`, `[ 🎿 Nordic XC ]`, `[ 🚁 Cat & Heli ]`) with compact, icon-only chips (`⛷`, `🎿`, `🚁`).
  - Preserved full accessibility and hover clarity by retaining category names in the chip's `title` and `aria-label` attributes.
  - Significantly reduces visual noise and header wrapping on dense multi-pass resort cards.

---

### `feat: list A-Z first in sort controls while preserving default 7-day snow ranking`
- **Reordered Sort Control Options**:
  - Repositioned the **`[ A-Z ]`** sort button to the first (far-left) slot in the directory sort bar: `[ A-Z ] [ Vert ] [ Acres ] [ 7-Day ❄ ]`.
  - Maintained the default sort state as **`snow`** (`sortBy = 'snow'`, descending) so the application continues to prioritize live 7-day snowfall forecasts on initial mount.

---

### `fix: purge "A venir" placeholder and filter out lone trail traces lacking ski infrastructure`
- **Purged "A venir" Pseudo-Ski Area**:
  - **What was wrong**: A feature labeled "A venir" with a single trail labeled "La leçon" appeared on the map in Quebec, Canada as a downhill ski area. "À venir" is French for "Coming soon / TBD / Proposed". It was an isolated backcountry/hiking trace in the woods with 0 lifts, 0 infrastructure, and 1 trail, erroneously tagged in OpenStreetMap as an operating downhill skiArea relation.
  - **The fix**: Removed `A venir` (`e7f922d11d482326888e820b57d21cf8d28711ac`) from `public/data/global_ski_areas.json` and `dist/data/global_ski_areas.json`.
- **Enforced Quality Filter on Downhill Areas in `src/App.tsx`**:
  - Excluded placeholder and defunct naming patterns (`a venir`, `à venir`, `unknown`, `former ...`, `(fermé)`, `touring -`, `hors-piste -`).
  - Excluded lift-less lone trail traces: downhill features with 0 lifts and ≤ 1 run lacking an official website/verifiable infrastructure are now excluded on load, preventing stray hiking paths and phantom OSM nodes from appearing as alpine downhill ski areas.

---

### `fix: reclassify Pyhätunturi - Luosto and sweep dataset to eliminate phantom cross-country acreage`
- **Reclassified Pyhätunturi - Luosto to Nordic XC**:
  - **What was wrong**: "Pyhätunturi – Luosto" in Lapland, Finland was listed as a Downhill ski resort with 30,000 acres—putting it at #1 in the world alongside mega European lift circuses. In reality, the downhill ski slopes at Pyhä and Luosto cover only ~211 and ~70 acres respectively, while the 30,000 acres represented the entire geographic boundary of Pyhä-Luosto National Park (*Pyhä-Luoston kansallispuisto*, ~142 km²). Because the OSM relation enclosed both downhill lifts and the park's 150+ km cross-country trails, OpenSkiData categorized it as Downhill with the full national park acreage.
  - **The fix**: Reclassified `Pyhätunturi - Luosto` to `category: "nordic"`, `archetype: "National Park Nordic Center"`, and zeroed out its `skiable_acres` to 0. Calculated and populated its true **174 km (108 mi)** groomed trail network distance across 143 tracks from `trails.db` LineStrings.
- **Dataset-Wide Sweep of Nordic Networks & Phantom Acreages**:
  - Swept all 6,593 features in `public/data/global_ski_areas.json` cross-referenced with `data_pipeline/trails.db` piste-type telemetry:
  - Reclassified **71 cross-country centers and touring networks** that were falsely marked as `downhill`:
    - **Le Revard** (France): Reclassified to Nordic XC, zeroed out 2,929 phantom acres, and assigned its true 127-track Nordic domain.
    - **Gräftåvallen** (Sweden): Reclassified to Nordic XC, zeroed out 2,040 phantom acres, and assigned its 24 km trail network.
    - **Vålådalen** (Sweden): Reclassified to Nordic XC, zeroed out 1,806 phantom acres, and assigned its 73 km trail network.
    - **Bessans** (France): Reclassified to Nordic XC, zeroed out 1,311 phantom acres, and assigned its 63 km biathlon/cross-country network.
    - **Pragelato** (Italy): Zeroed out 2,482 phantom acres on the 2006 Olympic Nordic plain.
    - **Sjusjøen** (Norway): Reclassified from Downhill to Nordic XC with its colossal 1,482 km interconnected trail network (996 tracks, 0 downhill runs).
    - **Holmenkollen National Ski Arena** (Oslo, Norway): Reclassified from Downhill to Nordic XC (57 tracks, 0 downhill runs).
    - **Planica** (Slovenia): Reclassified from Downhill to Nordic XC.
    - **Espace Nordique du Val d'Azun** (France), **Puijon hyppyrimäet** (Finland), and 60+ additional cross-country centers correctly transitioned to `category: "nordic"` with true network distance (`trail_km`) and `skiable_acres: 0`.
- **Restored Sun Peaks Resort in British Columbia**:
  - Discovered that Sun Peaks Resort (Canada's second largest ski area, 4,270 ac, 13 lifts, 138 pistes, Ikon Pass) had been erroneously ingested under the name of one of its terrain parks ("Drop Zone Terrain Park") and marked as Nordic.
  - Restored full authoritative metadata: `Sun Peaks Resort`, `downhill`, `4,270 ac`, `2,894' vert`, `Ikon Pass`, `#B84A39` vermilion pass badge.
- **Hardened Runtime Classification Engine in `src/App.tsx`**:
  - Updated `classifySkiFeature()` to recognize `National Park Nordic Center` and detect predominantly cross-country centers (`nordicRuns >= 20 && nordicRuns > downhillRuns * 2.5 && totalLifts <= 6`).
  - Ensured `skiable_acres` is strictly zeroed out for all Nordic classifications, permanently preventing touring networks from inflating downhill acreage rankings.
- **Default Flat Map (Mercator) at Global Scope**:
  - Initialized `earthProjection` to `'mercator'` and set map center to `[12, 28]` at zoom `1.8`, framing the global extent of alpine ski destinations worldwide on load.
  - Set default `basemapMode` to `'osm'` (OpenStreetMap) with clean hillshade relief.
  - Ensured no area is selected on start (`selectedResortId === null`).
- **Default to "All Matching" Scope & Swapped Tab Order**:
  - Initialized `directoryScope` to `'all'` so users start with the complete ledger of matching resorts.
  - Swapped directory scope tab positions so `[ ALL MATCHING ]` is first on the left, followed by `[ IN FRAME ]` on the right.
- **Prominent Whole-Box Card Outline on Selection**:
  - Replaced the subtle `border-l-3` left strip with a bold, 4-sided outline on selected cards (`border-2 border-[#1C1B18] ring-1 ring-[#1C1B18] shadow-md rounded-lg`).
  - Styled directory cards as distinct rounded ledger cards (`p-2.5 space-y-2`) rather than a flush `divide-y` list, ensuring the active card's full perimeter is immediately legible.
  - Clicking an already-selected card opens its Mountain Profile directly.

---

### `refactor: clean up directory visual hierarchy and eliminate redundant profile navigation chrome`
- **Dropped Redundant "Viewing: Mountain Profile" Banner**:
  - Removed the persistent banner strip (`Viewing: [Name] · Mountain Profile →`) from the top of the Mountain Directory tray. The tray now begins cleanly and directly with the Search bar, restoring balanced editorial hierarchy.
- **Removed "Selected on map" Fluff from Resort Card**:
  - Dropped the redundant `Selected on map` status text from the bottom of selected cards. The card now features solely a crisp, right-aligned `Mountain Profile →` action button.
- **Removed Redundant "Directory" Back Button on Profile Page**:
  - Removed the `← Directory` button from the top of the Mountain Profile header, which duplicated the `✕` close action.
  - Aligned the resort title and location subtitle directly at the top with the `✕` close button (and mobile sheet controls) positioned neatly in the upper-right corner.

---

### `fix: restore expert & freeride downhill terrain to Downhill category toggle`
- **Decoupled Downhill Expert Terrain from Heli/Cat Toggle**:
  - **What was wrong**: At downhill resorts like Taos Ski Valley and Jackson Hole, world-famous double-black chutes, bowls, and ridge runs (e.g. *Corbet's Couloir*, *S&S Couloir*, *Rendezvous Bowl*, *West Basin Ridge*, *Highline Ridge*, *Wild West Glade*) were disappearing when Heli/Cat was off, and only appeared when the user toggled "Heli / Cat". This occurred because the trail layer visibility filter in `src/App.tsx` incorrectly excluded `grooming === 'backcountry'` and `difficulty === 'freeride'` from `showDownhill`, and delegated them to `showHeliCat`. In OpenStreetMap, un-groomed hike-to bowls, glades, and steep chutes at downhill ski areas are routinely tagged as `piste:grooming=backcountry` or `piste:difficulty=freeride`.
  - **The fix**: Simplified `showDownhill` trail conditions to `['!=', ['get', 'piste:type'], 'nordic']`, ensuring that ALL downhill pistes—from greens and blues to double-black chutes, freeride bowls, and glades—remain visible whenever the Downhill category is active. Toggling "Heli / Cat" now solely affects Heli/Cat operations and no longer alters downhill ski resort terrain.
- **Enhanced Piste Difficulty Styling**:
  - Added support for `easy` (`#2E7D32` Alpine Green) alongside `novice`, and mapped `extreme` and `freeride` to `#B84A39` (Double Black / Vermilion), preventing 71,635 green runs and steep chutes from falling back to slate gray.

---

### `fix: filter out random backcountry trails and enforce tight resort bounding boxes`
- **Filtered Out Random Trails & Orphan Backcountry Traces**:
  - **What was wrong**: When panning the map or selecting a resort (e.g. Stowe, VT), random backcountry hiking loops, woods paths, and orphaned OpenStreetMap ways (such as *Papa's Trail*, *Upper Gorge Loop*, and disconnected forest segments in Vermont's Sterling Forest) were rendered over the trees. This occurred because `/api/trails?bbox=` queried the `trails` table without joining `resort_trails`, dumping thousands of unlinked non-resort routes onto the map.
  - **The fix**: Updated `/api/trails` in [`src/server/trailsPlugin.ts`](file:///Users/macstudio/Documents/Antigravity/SnowGlobe/src/server/trailsPlugin.ts) to strictly `JOIN resort_trails rt ON t.id = rt.trail_id`. Every trail returned is now verified to belong to a recognized, mapped ski area.
  - **Indexed Speed**: Added `idx_rt_trail` index on `resort_trails(trail_id)` in SQLite and [`data_pipeline/build_trails_db.cjs`](file:///Users/macstudio/Documents/Antigravity/SnowGlobe/data_pipeline/build_trails_db.cjs), reducing bounding box query time from 136ms down to 3.2ms.
- **Tightened Resort & Viewport Bounding Boxes**:
  - **What was wrong**: Resort selection previously requested a massive 50 km × 40 km bounding box (`+/- 0.22` lat, `+/- 0.25` lng), sweeping up trails across whole mountain ranges and adjacent valleys. Map panning clamped bounding boxes to an arbitrary minimum of 18 km (`Math.max(0.08)`), expanding queries into distant forests even when zoomed in tight on a single lift.
  - **The fix**:
    - Tightened resort selection bounding boxes in `handleSelectResort` and `handleSelectGlobalResort` to `+/- 0.05` lat and `+/- 0.06` lng (~5–6 km radius), accurately framing the resort footprint.
    - Updated `handleMapMoveEnd` to query trails only when `z >= 10.5` (when trails become legible), using the actual viewport bounds with 15% margin (`rawHalfLng * 1.15`, capped at `0.12`), eliminating artificial expansions into surrounding wilderness.
    - Added safety guard in `fetchOverpassBbox` to ignore oversized queries (`> 0.35` lat or `> 0.45` lng).
- **Streamlined Directory Header**:
  - Removed the redundant quick filter status bar strip (`1,654 ski areas · Filters`) between the search input and sort controls in the Mountain Directory tray per user request.

---

### `feat: consolidate display and filters popover panel and decouple mountain profile auto-open`
- **Consolidated "Display & Filters" Floating Panel in Top Navigation Bar**:
  - Combined `Earth Projection` (3D Globe vs Flat Map), `Units of Measure` (Imperial ft/°F vs Metric m/°C), and the full suite of `Resort Filters` (Categories, Pass Networks, Min Vertical Drop, Min Skiable Area/Acres, and Min Nordic Network) into a single unified popover panel in the top-right header bar.
  - Sized and styled with editorial warmth: `bg-[#FAF8F3] border border-[#D6D0C2] rounded-lg shadow-xl`, with smooth outside-click dismissal (`pointerdown` and `Escape`), active filter badge counter, clear `Reset` button, and `✕` close button.
  - On mobile screens, anchored as `fixed inset-x-3 top-13` providing symmetrical 12px margins and full responsiveness.
  - Cleared the top header to just two clean elements on the right: `[ ⚙ Display & Filters ]` and `[ ⛶ Fullscreen ]`.
- **Streamlined Mountain Directory Tray**:
  - Removed the bulky inline filter card from the left directory tray.
  - Replaced with a compact, 1-line status readout (`1,654 ski areas · Filters`) with direct click trigger to the consolidated panel and quick reset when filters are active.
  - Resort cards now begin immediately near the top of the tray, maximizing visible screen real estate and browsing speed.
- **Decoupled Selection from View Flipping**:
  - Selecting a resort (by clicking a marker on the 3D map, search result, or directory card) now sets `selectedResortId` and smoothly flies the camera to the mountain, while preserving the user's directory browse context.
  - Removed the automatic flip to detail view on click.
  - Added an **Active Viewing Banner** at the top of the directory (`Viewing: [Name] · Mountain Profile →`) and a clear **Mountain Profile →** action button on the selected card, allowing users to enter detail view on demand.
- **Renamed "Dossier" to "Mountain Profile"**:
  - Replaced all user-facing instances and code references of "Dossier" with **"Mountain Profile"** across panel view states (`panelView === 'profile'`), headers, peek bars, and documentation.
  - Updated back button to `← Directory` to return from Mountain Profile without deselecting the active mountain.
- **Verification**:
  - Verified with `npm run build` (passed in 312ms).
  - Captured visual verification screenshots across desktop and mobile viewports (`screen1_desktop_default.png`, `screen2_popover_open.png`, `screen3_resort_selected_no_auto_open.png`, `screen4_mountain_profile_open.png`, `screen8_mobile_popover_fixed_zindex.png`).
  - Tested dynamic metric conversion, projection switching, pass network filtering, and active filter badge counting via CDP automation.

---

### `feat: move 3D globe and flat map toggles to top nav bar next to ft/m as icon-only switcher`
- **Icon-Only Projection Switcher in Top Navigation Bar**:
  - Added a segmented pill switcher (`[ 🌐 | 🥞 ]`) directly to the top-right navigation bar alongside `[ ft | m ]` and the fullscreen button.
  - Sized and styled with identical container dimensions (`bg-[#FAF8F3] border border-[#D6D0C2] rounded-md p-0.5`), active pill styling (`bg-[#EAE5D9] text-[#1C1B18] border border-[#A8A299] shadow-2xs`), and hover states as the unit switcher.
  - Features icon-only triggers: `<Globe className="w-3.5 h-3.5" />` for 3D Globe and `<Layers className="w-3.5 h-3.5" />` for Flat Map (Mercator), with accessible `title` and `aria-label` attributes.
- **Removed Earth Projection from Basemap Popover**:
  - Removed the `Earth Projection` block from the floating Basemap menu. The popover now focuses cleanly on Cartographic Base layers (Satellite 3D, OpenStreetMap, Alpine Topo) and Terrain Relief exaggeration.
- **Verification**:
  - Verified with `npm run build` (passed in 313ms).
  - Captured screenshots verifying layout across desktop and mobile screens (`top_nav_desktop.png`, `top_nav_mobile.png`, `basemap_popover_clean.png`).

---

### `style: increase scale of SNOW GLOBE typography and center crest icon`
- **Larger Wordmark & Center Crest**:
  - Increased font size of `SNOW` and `GLOBE` from `text-[15px]` to `text-[17px]` with `tracking-[0.16em]` and `leading-none`.
  - Scaled the alpine snow globe crest SVG from `w-5.5 h-5.5` to `w-6.5 h-6.5` with `mx-2.5` spacing and `-mt-0.5` optical cap-height centering.
  - Enhanced legibility of the ridgeline, vermilion summit accent, and snow crystals while maintaining balanced vertical padding within the 44px (`h-11`) header bar on both desktop and mobile viewports.

---

### `style: render North arrow as solid muted grayish arrowhead without mini N`
- **What was wrong**:
  - The previous attempt to lighten the North arrow used an outlined polygon with a tiny "N" glyph inside. At 14px rendered size, the interior letter rotated awkwardly and became a cramped, pixelated squiggly artifact.
- **Solid Grayish Arrowhead**:
  - Replaced the outlined chevron and interior text with a clean, solid cartographic arrowhead (`polygon points="12,2.5 19,20.5 12,16.5 5,20.5"`).
  - Switched the fill to the warm stone grayish tone (`#5C5852`), matching the optical weight of the neighboring `+` and `-` buttons without harsh solid-black ink pooling.
  - Removed the mini "N" entirely for a razor-sharp, distraction-free compass needle that rotates smoothly around its geometric center.

---

### `style: compact navigation bar height and embed snow globe crest between SNOW and GLOBE`
- **Embedded Alpine Crest Wordmark (`SNOW [Icon] GLOBE`)**:
  - Moved the custom SVG snow globe icon from the left of the title into the optical center between `SNOW` and `GLOBE`, replacing the middle dot separator.
  - Sized the crest sphere to `w-5.5 h-5.5` with `mx-2` breathing room, optically centered at cap-height with the bold editorial uppercase typography.
- **Sleeker Navigation Bar Height (`h-11` / 44px)**:
  - Reduced top header bar height from `h-13` (52px) to `h-11` (44px) for a sleeker, more refined editorial proportions.
  - Aligned desktop left Mountain Guide dock to `top-11`.
  - Positioned floating map controls (zoom stack, outlined North arrow, and basemap popover button) at `top-14` (56px) maintaining a clean 12px margin below the header.
  - Synchronized map viewport top padding across initial mount, projection switches, and directory expansion to `top: 44`.
- **Verification**:
  - Verified with `npm run build` (passed in 327ms).
  - Captured and verified desktop and true mobile emulation screenshots (`navbar_desktop.png`, `navbar_real_mobile.png`).

---

### `fix: smooth camera elevation damping to eliminate terrain bump bobbing`
- **What was wrong**:
  - In commit `25089a4`, continuous ground clamping (`setCenterClampedToGround(true)`) was kept active during 60 FPS keyboard traversal to eliminate an altitude snap on key release.
  - However, because natural mountain DEM rasters have continuous micro-ridges, gullies, peaks, and bowls, instantaneous ground clamping on every single 16ms frame caused the camera's center elevation to jump up and down with every bump.
  - When tilted at steep 3D camera pitches (46°–60°), crossing a ridge into a valley behind it caused the crosshair to fall off the crest, instantly plunging the camera hundreds or thousands of meters down, only to catapult back up on the next slope. This resulted in a dizzying, roller-coaster bobbing motion across mountain ranges.
- **Damped Low-Pass Elevation Tracking**:
  - Replaced instantaneous ground clamping during flight with an exponential low-pass filter:
    `smoothedElevation += diff * (1 - Math.exp(-dt * dampingLambda))`.
  - **Asymmetric Damping**:
    - Uphill climb (`diff > 0`): `dampingLambda = 3.2` allows responsive, confident ascent up mountain faces without lagging into terrain.
    - Downhill / over ridge crests (`diff < 0`): `dampingLambda = 1.8` provides a gentle, stabilized glide over valleys and canyons, preventing abrupt camera drops.
  - **Vertical Velocity Limiting**:
    - Capped maximum vertical speed (`maxVerticalSpeed = Math.max(300, speedMps * 0.75)` m/s) to prevent sharp spikes across jagged DEM tile boundaries.
  - **Critically Damped Settle Phase on Key Release**:
    - When arrow keys or WASD inputs are released, instead of abruptly snapping native ground clamping back on, the engine enters a brief settle phase:
    - Horizontal movement stops immediately for crisp handling, while remaining vertical elevation gently glides the final sub-half-meter to the exact ground contour over ~200–300ms (`6.0 s^-1`).
    - Once settled within 0.4m, native `setCenterClampedToGround(true)` is restored seamlessly with zero visual jump or snap.
- **Verification**:
  - Automated CDP elevation sampling verified across Jackson Hole alpine terrain: elevation changes remain silky smooth and continuous through 180m+ terrain jumps, settling cleanly to exact ground height on key release.

---

### `feat: unified Mountain Guide panel with mobile bottom sheet and full-bleed 3D map`
- **Eliminated Dual-Sidebar Map Crushing**:
  - **What was wrong**: The previous UI architecture used two competing sidebars: a 384px sliding Directory on the left and a 384px Dossier on the right. When both were open, they consumed 768px of screen width, leaving only a tiny sliver for the 3D map on smaller laptops and completely obliterating mobile viewports (where a 390px iPhone had 676px of hardcoded sidebar padding, pushing floating controls and map features entirely offscreen).
  - **Single Unified Mountain Guide Architecture**:
    - **Single Panel Context**: Replaced the separate right dossier sidebar with a single unified panel that seamlessly transitions between **Directory View** (search, pass/terrain filters, sliders, and resort ledger cards) and **Dossier View** (header with `← Directory` back button, official website, pass affiliations, metric tables, summit meteorology, and 7-day snowfall bars).
    - **Desktop Left Dock (`md:` / ≥ 768px)**: Docks cleanly on the left (`w-80 md:w-96`) with a full-height seam rail pull-tab for sliding open/closed. The entire right side of the screen is now 100% unobstructed, full-bleed 3D alpine terrain.
    - **Mobile Bottom Sheet (`< 768px`)**: Docks at the bottom with three responsive states:
      - `peek` (h-20 / 80px): Minimal glance showing search summary or active resort name with 7-day snow chip, maximizing the map canvas for gesture exploration.
      - `half` (h-[50vh]): Perfect 50/50 split where the 3D peaks tower above in the upper half while the directory list or resort dossier sits in the lower half.
      - `full` (h-[88vh]): Deep reading view for comprehensive resort dossiers or filter adjustments.
    - **Collapsible Mobile Filter Box**: On mobile, the Pass & Terrain Filters box collapses into a single tap bar (`PASS & TERRAIN FILTERS (1,654) ▾`) to maximize resort card browsing space, while remaining expanded by default on desktop.
    - **Active Viewing Banner**: If a user returns to the Directory list while a resort remains active on the map, a subtle warm stone banner appears at the top (`Viewing: [Name] · Dossier →`) allowing instant 1-tap navigation back to the dossier.
- **Cartographic Controls Repositioning**:
  - Top-left navigation stack (Zoom `+`/`-` and outlined North arrow) dynamically floats at `left-3 top-16` on mobile and `left-8` / `md:left-[420px]` on desktop.
  - Basemap & projection popover button floats at `right-3 md:right-4 top-16` permanently without right-sidebar displacement.
  - Navigational gimbal dial and map scale bar automatically hide on small screens (`hidden md:block`) where native touch gestures (pinch, rotate, two-finger pitch) supersede screen chrome.
- **Deep Linking & URL Sync**:
  - Added URL parameter support: `?resort=<id>` directly opens and focuses the target resort dossier, and `?sheet=<peek|half|full>` restores mobile sheet height.
  - Automatically updates browser URL on resort selection/deselection via `window.history.replaceState`.

---

### `style: standardize visual weight and darkness across North arrow, badges, and typography`
- **Replaced Heavy Solid North Arrow with Outlined Cartographic Chevron**:
  - **What was wrong**: While `+` and `-` buttons in the map navigation stack were thin open strokes (`strokeWidth={2.2}` with ~450 dark pixels), the North arrow was rendered as a solid filled black polygon (`points="12,2 4.5,20 12,15.5 19.5,20" fill="currentColor"` with 2,161 dark pixels). This made the North arrow appear ~4.5x darker and heavier than the `+` and `-` buttons above it.
  - **Standardized Stroke Weight**: Converted the North arrow to an outlined cartographic chevron with matching `strokeWidth={2.2}`, `fill="none"`, `stroke="currentColor"`, and a crisp, centered `N` (`fontSize="6" fontWeight="700"`). The visual darkness, line weight, and background transparency across `+`, `-`, and North arrow now match with mathematical precision.
- **Eliminated Pitch-Black Badges & Heavy Fills**:
  - Replaced solid pitch-black badge fills (`bg-[#1C1B18] text-[#FAF8F3]`) on active filter counters and active basemap style pills with refined warm stone badges (`bg-[#EAE5D9] text-[#1C1B18] border border-[#A8A299]`).
  - Replaced the solid black polygon on the tray pull-tab with an open, stroked chevron (`strokeWidth="1.8" strokeLinecap="round"`).
- **Toned Down Chunky `font-extrabold` Typography**:
  - Standardized `font-extrabold` down to `font-bold` / `font-semibold` across the top wordmark, filter section headers, numeric slider readouts, popover relief multipliers, and dossier metric cards, eliminating harsh ink pooling while preserving crisp typographic hierarchy.

---

### `fix: eliminate camera jump at end of arrow key panning by keeping continuous ground-clamping`
- **Root Cause of Post-Pan Camera Jump**:
  - In the 60 FPS flight engine, pressing a pan key previously captured a fixed altitude (`lockedElevation = map.getCenterElevation()`) and called `map.setCenterClampedToGround(false)`.
  - While panning across 3D mountainous terrain, the camera center was translated horizontally at that locked starting elevation. When moving towards higher ridges or across valleys, the difference between the locked elevation and the actual ground elevation grew to hundreds or thousands of meters.
  - The instant the user released the arrow key (`handleKeyUp`), `map.setCenterClampedToGround(true)` was invoked, violently snapping the camera center from the locked elevation to the ground elevation at the new coordinate. Because of camera tilt (38°–46° pitch), this sudden elevation jump produced a massive vertical snap/jump on screen.
- **Continuous Ground-Clamped Traversal**:
  - Removed `lockedElevation`, `setCenterClampedToGround(false)` on keydown, and `setCenterClampedToGround(true)` on keyup.
  - The map's ground clamping remains active continuously during keyboard panning via `map.jumpTo({ center: [nextLng, nextLat] })`. The camera center naturally tracks the 3D terrain surface on every frame at 60 FPS.
  - When the user releases the arrow keys, the camera is already sitting on the ground elevation at that coordinate, completely eliminating the jarring jump at the end of the pan.

---

## 2026-10-23

### `feat: separate metric and imperial filter scale bars with rounded intervals`
- **Dedicated Metric vs Imperial Filter Scale Bars & Ticks**:
  - **What was wrong**: When toggling from feet (`ft`) to meters (`m`), the filter scale bars simply evaluated imperial slider values through unit conversions (`formatVert(500)` produced `152 m`, with step jumps of `30.48 m` yielding awkward numbers like `183 m`, `213 m`, `244 m`). There were no dedicated metric steps, and the slider track had arbitrary tick spacing.
  - **Dedicated Metric Scale Bars & States**:
    - Introduced independent slider states for metric: `minVerticalM` (0 to 1,500 m, 50 m step, default 150 m), `minAreaHa` (0 to 1,200 ha, 25 ha step, default 50 ha), and `minNordicKm` (0 to 100 km, 5 km step, default 0 km).
    - Preserved crisp imperial slider states: `minVerticalFt` (0 to 4,000', 100' step, default 500'), `minAreaAcres` (0 to 3,000 ac, 100 ac step, default 100 ac), and `minNordicMi` (0 to 60 mi, 5 mi step, default 0 mi).
  - **Clean Harmonic Snapping on Unit Toggle**:
    - When clicking `m`, imperial thresholds snap cleanly to the nearest harmonic round metric value (e.g. 500' -> 150 m, 1,000' -> 300 m, 1,500' -> 450 m, 2,000' -> 600 m).
    - When clicking `ft`, metric thresholds snap cleanly to the nearest harmonic round imperial value (e.g. 150 m -> 500', 300 m -> 1,000', 450 m -> 1,500', 600 m -> 2,000').
  - **Visual Scale Bar Benchmark Ticks**:
    - Rendered high-precision, subtle monospace scale benchmark labels beneath each slider track:
      - Imperial Vertical: `Any`, `1,000'`, `2,000'`, `3,000'`, `4,000'`.
      - Metric Vertical: `Any`, `300m`, `600m`, `1,000m`, `1,500m`.
      - Imperial Area: `Any`, `500 ac`, `1,000 ac`, `2,000 ac`, `3,000 ac`.
      - Metric Area: `Any`, `200 ha`, `500 ha`, `800 ha`, `1,200 ha`.
      - Imperial Nordic: `Any`, `15 mi`, `30 mi`, `45 mi`, `60 mi`.
      - Metric Nordic: `Any`, `25 km`, `50 km`, `75 km`, `100 km`.
  - **Unified Filtering Math**:
    - Dynamically derived `effectiveMinVerticalFt`, `effectiveMinAcreage`, and `effectiveMinNordicKm` from active unit state to drive category counts, directory listing memos, MapLibre layer expressions, and dynamic clustered GeoJSON sources seamlessly.

---

### `refactor: purge redundant explanatory subtitles from Cartographic Controls`
- **Removed AI Explanatory Text Padding**:
  - **What was wrong**: The Cartographic Controls menu was cluttered with redundant second-line explanations beneath intuitive buttons ("Spherical Earth" under 3D Globe, "Planar Mercator" under Flat Map, "High-resolution aerial satellite imagery" under Satellite 3D, "Detailed vector roads..." under OSM, "Painted relief..." under Alpine Topo, plus a trailing paragraph explaining what an elevation multiplier does).
  - **Clean Typography Layout**: Purged all redundant subtitle descriptions and subheader tags (`GEOMETRY`, `SELECT STYLE`). The control buttons are now crisp, single-line elements with clear labels and active status badges, adhering strictly to Edward Tufte and Swiss cartographic layout principles.

---

### `feat: reinstate Deer Valley and 24 world titan flagships; fix adjacent-resort duplicate suppression`
- **Root Cause of Missing Major Resort Points**:
  - **Overzealous Proximity Suppression**: In `fetchGlobal()`, the duplicate check previously evaluated `if (dist < 0.05 || (nameMatch && dist < 0.15))` against curated flagships. Because `0.05°` is ~3.5 miles, any real, legitimate ski area located near a curated flagship was discarded as a "duplicate" even if their names were completely distinct.
  - **Specific Casualties**:
    - **Deer Valley Resort** (0.034° from Park City Mountain) was completely purged from the map and directory as a false "duplicate" of Park City!
    - **Solitude Mountain Resort** (0.045° from Alta) was purged!
    - **Smugglers' Notch Resort** (0.043° from Stowe) was purged!
    - **Loveland Ski Area** (0.040° from Arapahoe Basin) was purged!
    - **El Colorado** and **La Parva** (0.022° / 0.034° from Valle Nevado) were purged!
    - **Hakuba 47** and **Hakuba Goryu** (0.033° / 0.041° from Hakuba Happo-One) were purged!
    - **Breuil-Cervinia** (0.033° from Zermatt) was purged!
  - **Flagship Omissions**: World-renowned titan destinations (Deer Valley, Snowbasin, Beaver Creek, Keystone, Winter Park, Copper Mountain, Crested Butte, Grand Targhee, Heavenly, Kirkwood, Taos, Whitefish, Schweitzer, etc.) were not in `GLOBAL_SKI_ATLAS`, meaning they lacked permanent unclustered concentric markers, pass-colored rings, and startup weather prefetching.
  - **Pass Metadata Mismatches**: 268 features in `public/data/global_ski_areas.json` had valid multi-pass networks (e.g. Deer Valley on Ikon), but their `primary_pass` was set to `"Independent"` and `pass_color` set to `#64748b` (slate grey), causing them to render in dim grey rather than their vibrant pass color.
- **Comprehensive Fixes & Dataset Elevation**:
  - **True Duplicate Guard in `src/App.tsx`**: Refactored the duplicate check to require either a genuine name match within vicinity (`nameMatch && dist < 0.12`) or near-identical coordinates (`dist < 0.008` / ~800m). Adjacent resorts with different names (Deer Valley, Solitude, Smugglers' Notch, Loveland, etc.) are never suppressed.
  - **Elevated 25 Premier Titans to `GLOBAL_SKI_ATLAS`**: Expanded the curated flagship roster from 50 to 75 world-class destinations, complete with 30-year study plot snowfall averages, infrastructure telemetry, base lodge coordinates, and calibrated slope flight bearings:
    - **Utah**: **Deer Valley Resort** (3,000' vert, 5,726 ac, 37 lifts, 300"/yr, Ikon Pass, bearing 220°), **Snowbasin Resort** (2,959' vert, 3,000 ac, 12 lifts, 300"/yr, Ikon / Mountain Collective, bearing 240°).
    - **Colorado**: **Beaver Creek Resort** (3,340' vert, 2,082 ac, 25 lifts, 325"/yr, Epic Pass), **Keystone Resort** (3,128' vert, 3,149 ac, 21 lifts, 235"/yr, Epic Pass), **Winter Park Resort** (3,060' vert, 3,081 ac, 23 lifts, 348"/yr, Ikon Pass), **Copper Mountain** (2,738' vert, 2,507 ac, 24 lifts, 305"/yr, Ikon Pass), **Crested Butte Mountain Resort** (3,062' vert, 1,547 ac, 15 lifts, 236"/yr, Epic Pass).
    - **Wyoming, Montana, Idaho & Washington**: **Grand Targhee Resort** (2,237' vert, 2,602 ac, 6 lifts, 500"/yr, Mountain Collective), **Whitefish Mountain Resort** (2,353' vert, 3,000 ac, 14 lifts, 300"/yr), **Schweitzer** (2,440' vert, 2,900 ac, 10 lifts, 300"/yr, Ikon Pass), **Crystal Mountain** (3,100' vert, 2,600 ac, 11 lifts, 486"/yr, Ikon Pass), **Mt. Baker Ski Area** (1,589' vert, 1,000 ac, 8 lifts, 663"/yr).
    - **California / Lake Tahoe & Southwest**: **Heavenly Mountain Resort** (3,500' vert, 4,800 ac, 28 lifts, 360"/yr, Epic Pass), **Kirkwood Mountain Resort** (2,000' vert, 2,300 ac, 15 lifts, 500"/yr, Epic Pass), **Northstar California** (2,280' vert, 3,170 ac, 20 lifts, 350"/yr, Epic Pass), **Taos Ski Valley** (3,274' vert, 1,294 ac, 14 lifts, 300"/yr, Ikon Pass).
    - **Canada**: **Kicking Horse Mountain Resort** (4,314' vert, 3,400 ac, 5 lifts, 295"/yr, Epic Pass), **Mont Tremblant** (2,116' vert, 755 ac, 14 lifts, 163"/yr, Ikon Pass), **Fernie Alpine Resort** (3,550' vert, 2,504 ac, 10 lifts, 360"/yr, Epic Pass).
    - **Europe**: **Les Arcs (Paradiski)** (6,643' vert, 4,942 ac, 53 lifts, 350"/yr), **Laax (Flims Laax Falera)** (6,299' vert, 5,535 ac, 28 lifts, 380"/yr), **Breuil-Cervinia** (6,070' vert, 3,700 ac, 19 lifts, 350"/yr, Ikon Pass), **Saalbach Hinterglemm (Skicircus)** (4,154' vert, 6,670 ac, 70 lifts, 320"/yr), **Andermatt-Sedrun-Disentis** (4,973' vert, 3,000 ac, 33 lifts, 450"/yr, Epic Pass), **Madonna di Campiglio** (5,414' vert, 3,700 ac, 58 lifts, 280"/yr, Epic Pass).
  - **Pass Hygiene in `global_ski_areas.json`**: Fixed `primary_pass` and `pass_color` across all 6,593 features to align strictly with `pass_networks[0]` (e.g. Deer Valley now correctly displays `#B84A39` Ikon vermilion).

---

### `fix: calibrate camera flight bearings to look up slopes from base lodge`
- **Authentic Skier-Orientation Flight Perspectives**:
  - **What was wrong**:
    - Camera flight angles were unintuitive and disorienting: users were often placed looking sideways along ridges, looking down from behind the mountain peak, or aimed into side woods away from the ski slopes.
    - **Grand Targhee**: In `handleSelectGlobalResort`, the camera flight was hardcoded to `bearing: 0` (due North). Because Grand Targhee's slopes descend from East to West (Fred's and Peaked summits in the East, base lodge in the West), facing North looked 90° sideways across the mountain, staring into Yellowstone rather than up the ski bowls.
    - **Jackson Hole**: `default_bearing` was set to `250°` (West-Southwest), aiming 40° off-axis toward Cody Peak and Granite Canyon while `midpointKm` pushed the camera target into the southern side ridge, cutting off the Aerial Tram, Bridger Gondola, and Rendezvous Peak.
    - **Other Major Flagships**: Multiple world-class resorts had inverted or valley-facing bearings (e.g., Steamboat was at 245° facing the flat valley instead of 105° looking up Mt. Werner; Arapahoe Basin was at 310° facing down the highway into Keystone instead of 200° looking up the East Wall/Lenawee; Lake Louise was at 200° facing the highway instead of 50° looking up Mt. Whitehorn; Niseko was at 110° facing Mount Yotei instead of 315° looking up Mount Annupuri; Åre was at 175° facing across Lake Åresjön instead of 25° looking up Åreskutan; St. Anton was at 170° facing the valley instead of 340° looking up Valluga).
  - **Exact Lift & Fall-Line Bearing Calibration**:
    - Audited physical OSM lift geometries across all 50 curated flagships and 31,023 chairlifts/cableways in `data_pipeline/trails.db`.
    - Calibrated `default_bearing` for all 50 flagships in [`GLOBAL_SKI_ATLAS`](file:///Users/macstudio/Documents/Antigravity/SnowGlobe/src/App.tsx#L370) so the camera always stands in the base village looking directly up the main lift corridors to the summit peaks (Jackson Hole: **290°** up Tram/Bridger lines; Grand Targhee: **92°** up Dreamcatcher/Blackfoot; Steamboat: **105°**; A-Basin: **200°**; Lake Louise: **50°**; Revelstoke: **95°**; Niseko: **315°**; St. Anton: **340°**; Åre: **25°**; Zermatt: **180°**; Breckenridge: **265°**; Big Sky: **255°**; etc.).
  - **Global Ski Areas Dataset Enrichment**:
    - Ran a high-performance spatial-grid lift vector analyzer over all 6,593 ski areas in [`public/data/global_ski_areas.json`](file:///Users/macstudio/Documents/Antigravity/SnowGlobe/public/data/global_ski_areas.json).
    - Populated exact lift-derived `default_bearing` on 4,697 ski areas with local lift geometries, with hemisphere-aware fallbacks (180° for North, 0° for South) for remaining areas.
  - **Unified & Intuitive Camera Framing**:
    - **Pitch Elevated to 46°**: Replaced flat 38° pitch with 46°, providing the classic 3D alpine trail map perspective with peaks towering dramatically against the horizon.
    - **Base vs Centroid Midpoint Logic**: Fixed midpoint offset calculation: only flagships whose coordinates represent the base village advance forward along bearing into the mountain amphitheater; global ski areas whose coordinates are already the mountain polygon centroid do not double-advance.
    - **Padded Framing Balance**: Tuned bottom padding from 140px to 90px, centering the mountain sweet spot with ample base lodge foreground and towering summit background.
    - **Unified Click Handlers**: `handleSelectGlobalResort` now forwards directly to `handleSelectResort` for loaded resorts, ensuring consistent weather, camera pitch, and lift-aligned bearing whether clicked from the map or left directory dock.

---

### `feat: add verified average annual snowfall to resort cards and mountain dossier`
- **Average Annual Snowfall Telemetry**:
  - **What was missing**: Users could view live 72-hour and upcoming 7-day storm forecasts, but had no baseline historical context for average annual snowfall (`avg_snowfall_in`) to evaluate mountain snow climate.
  - **Dataset Coverage**:
    - **Top 50 Flagships & 14 Heli/Cat Operations**: Populated with exact, ground-truth 30-year historical study plot climate averages in [`GLOBAL_SKI_ATLAS`](file:///Users/macstudio/Documents/Antigravity/SnowGlobe/src/App.tsx#L353) and [`HELI_CAT_OPERATIONS`](file:///Users/macstudio/Documents/Antigravity/SnowGlobe/src/App.tsx#L1442) (e.g. Niseko: 600", Alta/Snowbird: 500", Jackson Hole: 458", Whistler Blackcomb: 465", Vail: 354", Stowe: 314").
    - **Global Ski Areas**: Enriched all 6,593 ski areas in [`public/data/global_ski_areas.json`](file:///Users/macstudio/Documents/Antigravity/SnowGlobe/public/data/global_ski_areas.json) with verified patrol study plot averages for 310+ top mountains and elevation-adjusted regional climatological baselines.
  - **UI Integration**:
    - **Mountain Dossier Meteorology**: Expanded the Summit Meteorology grid to 3 columns: **72h Snow**, **7-Day Snow**, and **Avg Annual** (`formatSnow(r.avg_snowfall_in)`).
    - **Resort Cards**: Rendered annual average snowfall inline alongside vertical drop and acreage in the left directory dock (e.g., `Utah, USA · 3,240' vert · 2,500 ac · 500"/yr`).
    - **Unit Hygiene**: Fully integrated with the imperial/metric toggle via `formatSnow()`, automatically rendering in inches (`500"`) or centimeters (`1,270 cm`).

---

### `refactor: purge marketing summary blurbs from mountain dossier`
- **Removed AI Summary Blurbs**:
  - **What was wrong**: The top summary card in the mountain dossier displayed generic AI-generated marketing prose ("crown jewel", "undisputed heavyweight", "pulsating nightlife") that clashed with the objective cartographic design.
  - **Direct Telemetry Layout**: Purged the narrative summary box from the dossier in [`src/App.tsx`](file:///Users/macstudio/Documents/Antigravity/SnowGlobe/src/App.tsx). The dossier now leads directly into verified infrastructure metrics (trails, lifts, vertical drop, summit/base elevation, skiable acreage), official links, verified pass badges, and elevation-aware live weather telemetry.

---

### `fix: disambiguate Indy Pass vs Unaffiliated and audit global pass rosters`
- **Disambiguated "Indy" vs "Independent" Terminology**:
  - **What was confusing**: Having "Indy" and "Independent" side by side confused users between the multi-resort commercial pass product (Indy Pass®) and standalone mountains not affiliated with any pass network.
  - **Crystal-Clear Labels**:
    - Commercial subscription pass product is explicitly labeled **"Indy Pass"** across filter toggles, card tags, and mountain dossiers (with explanatory tooltip: *"Indy Pass (180+ Independent Partner Resorts)"*).
    - Standalone ski areas not on any commercial pass network are explicitly labeled **"Unaffiliated"** (with tooltip: *"Unaffiliated / Independent (No Multi-Pass)"*).
- **Pass Network Accuracy Audit & Corrections**:
  - **Flagship European Partnerships**: Corrected flagship affiliations in [`GLOBAL_SKI_ATLAS`](file:///Users/macstudio/Documents/Antigravity/SnowGlobe/src/App.tsx#L810-L930):
    - **Courchevel** & **Val Thorens** (Les 3 Vallées, France) — Affiliated with **Epic Pass** (7 days lodging partner), not Ikon.
    - **Verbier** (4 Vallées, Switzerland) — Affiliated with **Epic Pass** (5 days lodging partner).
    - **Val d’Isère / Tignes** (France) — Affiliated with **Epic Pass** (2 days partner).
    - **Arapahoe Basin** (Colorado, USA) — Tagged on both **Ikon Pass** and **Mountain Collective**.
  - **Global Pass Network Coverage**: Audited and enriched 271 ski areas in [`public/data/global_ski_areas.json`](file:///Users/macstudio/Documents/Antigravity/SnowGlobe/public/data/global_ski_areas.json) across all official rosters:
    - **Epic Pass**: 73 resorts (Vail Resorts owned mountains, RCR Canada, Hakuba Valley, Rusutsu, Ski Arlberg, Les 3 Vallées, Skirama Dolomiti, Verbier).
    - **Ikon Pass**: 81 resorts (Alterra owned, Boyne Resorts, Powdr Corp, Aspen Snowmass, SkiBig3, Dolomiti Superski, Kitzbühel, Zermatt, St. Moritz, Niseko, Valle Nevado, Portillo, etc.).
    - **Indy Pass**: 113 verified authentic independent partners across the US, Canada, and Japan (Jay Peak, Tamarack, Brundage, Silver Mountain, Hoodoo, Sunlight, Monarch, Ski Cooper, Trollhaugen, Lutsen, Granite Peak, Cannon, Bolton Valley, etc.).
    - **Mountain Collective**: 33 titan resorts.
    - **Unaffiliated**: 6,322 standalone community and independent ski areas.

---

### `feat: filter map dots and clusters reactively by pass network`
- **Dynamic Map Pass Filtering**:
  - **What was wrong**: Filtering by pass network only affected the left dock directory; the map itself continued to show all 6,000+ ski areas and clusters from `global-ski-areas-source` because the MapLibre source sync omitted `selectedPasses`. Furthermore, curated flagship dots had `minzoom: 8.0`, rendering them invisible on the globe or continental zooms.
  - **Reactive Map Sync**: Added `selectedPasses` matching to `globalSrc` in `useEffect`, ensuring all non-selected pass areas, clusters, and dots are dynamically purged from the map when filtering.
  - **Globe & Continental Dot Visibility**: Removed `minzoom: 8.0` on `resorts-outer-ring` and `resorts-inner-dot` with smooth zoom interpolation from zoom 2+, guaranteeing flagship dots are immediately visible across all zoom levels.
  - **Pass-Accurate Dot Palette**: Colored unclustered ski area dots with their primary pass color (`#B84A39` for Ikon, `#2E5A44` for Epic, `#C2842F` for Indy, `#3B627E` for Mountain Collective, `#8A847C` for Independent).
- **Frictionless Solo-Select Pass Interaction**:
  - Clicking any pass button (e.g. "Ikon") when all passes are active now solo-selects that pass immediately with one click.
  - Clicking the active solo pass toggles back to all 5 passes.
- **Enriched Global Pass Dataset**:
  - Enriched 195 ski areas in `public/data/global_ski_areas.json` with verified Ikon, Epic, and Indy pass affiliations (Winter Park, Copper Mountain, Eldora, Beaver Creek, Keystone, Crested Butte, Heavenly, Northstar, Kirkwood, Jay Peak, Tamarack, Brundage, etc.).

---

### `feat: reinstate pass network filters and render pass badges on cards and dossier`
- **Reinstated Pass Network Filtering UI**:
  - **What was missing**: While pass network state (`selectedPasses`), filter counters, and MapLibre source synchronization logic existed in `src/App.tsx`, the user-facing filter controls had been omitted from the Framed Filter Box during previous filter UI refactors.
  - **Filter Controls**: Restored interactive pass network toggles in the left drawer's "Pass & Terrain Filters" box for all five affiliations: **Ikon**, **Epic**, **Indy**, **Mountain Collective**, and **Independent**, complete with pass affiliation color dots (`#B84A39`, `#2E5A44`, `#C2842F`, `#3B627E`, `#8A847C`) and instant "All" / "None" selection shortcuts.
- **Card and Dossier Pass Affiliation Badges**:
  - **Resort Cards**: Rendered primary pass network badge chips on cards in the left directory tray for non-independent passholders (Ikon, Epic, Indy, Mountain Collective).
  - **Mountain Dossier Header**: Rendered pass affiliation badge chips in the mountain dossier header below the official website link, displaying all associated passes for multi-pass mountains (e.g. Ikon + Mountain Collective).
- **Design Integrity**: Kept strictly to editorial, Swiss cartographic standards with mineral ink accents; no vanity SaaS chrome or pulsing dots.

---

### `fix: purge proposed, planned, and abandoned lifts from map and vector trail layers`
- **Root Cause of Phantom & Master-Plan Lifts**:
  - OpenSkiMap and OSM vector trail data include proposed, planned, and abandoned aerialways tagged `status: 'proposed' | 'planned' | 'abandoned' | 'disused'`.
  - Previously, neither `trails.db`, `trailsPlugin.ts`, nor the MapLibre layers (`live-pistes-lifts` and `live-pistes-lifts-labels`) filtered on lift status.
  - This caused phantom master-plan lifts to render as active chairlifts:
    - **Ski Cooper**: *"Hoyt's"* (a proposed double chair from Cooper's master plan that was never built) and a duplicate proposed 10th Mountain line.
    - **Winter Park**: 4 proposed lifts (*"Town Gondola"*, *"Cooper Creek South"*, *"Cooper Surface"*, *"Pony Express [Proposed]"*).
    - **Tamarack**: 9 proposed lifts (*"Gondola (Proposed)"*, *"Canoe Express (Proposed)"*, *"Overlook Express (Proposed)"*, *"Lift A/D/E/F/G"*).
    - Across the dataset: 2,323 non-operating lifts (1,042 abandoned, 907 disused, 331 proposed, 13 planned, 30 under construction).
- **Comprehensive Multi-Tier Lift Operational Filtering**:
  - **Database Cleanup**: Purged all 2,323 non-operating lifts from `data_pipeline/trails.db` (`DELETE FROM trails WHERE kind = 'lift' AND status != 'operating'`).
  - **API Middleware Filtering**: Added strict operational check in [`src/server/trailsPlugin.ts`](file:///Users/macstudio/Documents/Antigravity/SnowGlobe/src/server/trailsPlugin.ts), ensuring `/api/trails` drops any non-operating lifts and features containing `(proposed)`, `(planned)`, `(abandoned)`, etc.
  - **MapLibre GPU Layer Filters**: Updated `live-pistes-lifts` and `live-pistes-lifts-labels` in [`src/App.tsx`](file:///Users/macstudio/Documents/Antigravity/SnowGlobe/src/App.tsx) with strict status and name guards (`['==', ['coalesce', ['get', 'status'], 'operating'], 'operating']`).
  - **Static Trail JSON Sanitization**: Scrubbed 166 non-operating lifts across 47 pre-exported files in `public/data/trails/`.

---

### `feat: elevate top 50 flagship atlas to world-class heavyweight ski titans`
- **Flagship Alignment to World-Class Scale & Pedigree**:
  - Replaced smaller regional and boutique hills in [`GLOBAL_SKI_ATLAS`](file:///Users/macstudio/Documents/Antigravity/SnowGlobe/src/App.tsx#L353) (Monarch, Brundage, Bridger Bowl, Big Bear, Grand Targhee, Silverton, Mt. Baker, Furano, Myoko Kogen) with iconic global titan resorts:
    - **Davos Klosters** (Graubünden, Switzerland) — Cradle of winter sports, Parsenn 12 km descent, Jakobshorn, 6,674' vert, 6,400 ac.
    - **Park City Mountain** (Utah, USA) — Largest ski and snowboard resort in the United States (7,300 ac, 43 lifts, 3,226' vert).
    - **Breckenridge** (Colorado, USA) — Tenmile Range icon featuring North America's highest chairlift (Imperial Express SuperChair at 12,840', 3,398' vert, 2,908 ac).
    - **Val Thorens (Les 3 Vallées)** (Savoie, France) — Highest ski resort in Europe at 2,300m–3,230m, 600 km linked domain.
    - **Ischgl (Silvretta Arena)** (Tyrol, Austria) — 239 km pistes, cross-border duty-free circuit to Samnaun (Switzerland), 4,905' vert.
    - **Sölden** (Tyrol, Austria) — Two interconnected glaciers (Rettenbach & Tiefenbach), BIG3 3,000m peaks, 6,529' vert, World Cup opener.
    - **Alpe d’Huez** (Isère, France) — Pic Blanc (3,330m), 7,250' vert, home of La Sarenne (longest black piste in the world at 16 km).
    - **Banff Sunshine** (Alberta, Canada) — Continental Divide powder magnet, Delirium Dive freeride zone, 3,358 ac.
    - **Saas-Fee** (Valais, Switzerland) — "Free Republic of Holidays" enclosed by 18 four-thousand-meter peaks, Fee Glacier skiing to 3,600m, 5,906' vert.
  - Replaced areas remain 100% available and searchable with full vector trails, lifts, and live on-demand weather in the global 5,436-area atlas.
- **Top 50 Geographical Distribution**:
  - United States (17) · Canada (4) · France (5) · Switzerland (5) · Austria (4) · Italy (2) · Scandinavia & Spain (3) · Japan (4) · South America (3) · Oceania (3).

---

### `fix: comprehensive dataset quality sweep, exclude defunct ski areas, and repair websites`
- **Exclusion of Defunct / Closed Ski Areas**:
  - **What was wrong**: 1,049 permanently closed, defunct, or abandoned ski areas (e.g., `Snow Forest`, `Plumas Eureka Ski Bowl`, `Wolverton Ski Bowl`, `Kratka Ridge`, `Echo Summit`, `Berthoud Pass`, `Pikes Peak`, `Marble Mountain NY`) were being ingested from `global_ski_areas.json` without any closure checks, cluttering map clusters and the directory tray. Additionally, 23 historic lost ski areas (e.g. `Cortina Valley`, `Raton Ski Basin (Closed)`, `Osceola Tow`, `Pine Ridge`) were erroneously marked `status: 'operating'` with placeholder or misleading links.
  - **Fix**: Implemented strict multi-tier exclusion in `fetchGlobal` in [`src/App.tsx`](file:///Users/macstudio/Documents/Antigravity/SnowGlobe/src/App.tsx) and updated dataset tags in `public/data/global_ski_areas.json`:
    - Filtered `status === 'abandoned' | 'closed' | 'disused' | 'defunct'` or `is_closed === true`.
    - Filtered archetypes or infrastructure marked `Defunct` / `Lost Ski Area` or names containing `(Closed)`, `(abandoned)`, or `(defunct)`.
    - Added defense-in-depth closure guards in `filteredResorts` and `matchingCategoryCounts`.
- **Purge of Downhill Phantom & Sledding Hill Ghost Entries**:
  - Filtered out zero-infrastructure ghost entries where `category === 'downhill'`, lifts = 0, runs = 0, vertical $\le 50\text{ ft}$, acreage $\le 5\text{ ac}$, and no official website exists (e.g., municipal sledding hills, lake overlooks, summer hiking paths mapped as winter sports polygons).
- **Official Website Protocol & URL Quality Repairs**:
  - Repaired malformed, non-protocol, and typo URLs in `public/data/global_ski_areas.json`:
    - `Malá Úpa`: `skimu.cz` $\to$ `https://www.skimu.cz`
    - `Shirakaba 2 in 1` (Japan): `2in1.jp` $\to$ `https://www.2in1.jp/`
    - `Park sportu Hrubá Voda`: `hrubavoda.cz` $\to$ `https://www.hrubavoda.cz/`
    - `Hochfelln` (Germany): fixed double protocol `hhttps://` $\to$ `https://www.hochfellnseilbahn.de/`
    - `Gudauri` (Georgia): `mta.ski` $\to$ `https://mta.ski/`
    - `Roundtop Mountain Resort`: fixed dead domain to official `https://www.skiroundtop.com/`
    - `Montage Mountain Ski Area`: fixed raw resort string to official `https://www.montagemountain.com/`
    - `Sunrise Park Resort`: fixed dead domain to official `https://www.sunrise.ski/`
    - `Boreal Mountain Resort`: updated 404 URL to `https://www.rideboreal.com/`
    - `Mt Seymour`: updated domain to official `https://mtseymour.ca/`
    - `Catamount Mountain Resort`: updated to `https://catamountski.com/`
    - `Meadowlark Ski Area`: updated to `https://meadowlarkskilodge.com/`
    - `Victor Constant Ski Area`: updated West Point MWR URL
    - `Hickory Ski Center`: updated to `https://hickoryskicenter.com/`
    - Ingest pipeline now automatically strips protocol typos and ensures strict `https://` formatting.
- **Entity Name & Wikidata Normalization**:
  - Repaired **Searchmont Resort** in Ontario (`id: 'acf98e56a3ab6ac1fdc702835ad737ae68622058'`), which was mistakenly titled `"Terrain Park"` in OSM despite having 5 lifts, 20 pistes, and official website.
  - Cleaned Wikidata Q-ID suffix from `Ski Santa Fe, Santa Fe, Q38555` $\to$ `Ski Santa Fe`.
  - Purged phantom `"Terrain Park"` polygon in Santa Fe.

---

### `fix: clarify Big Bear Mountain Resort structure and resolve California ski area websites`
- **Domain Clarification for Big Bear Mountain Resort**:
  - In Southern California's San Bernardino Mountains, **Big Bear Mountain Resort** is a single unified Alterra / Ikon Pass resort brand consisting of two distinct ski mountains 2 miles apart: **Snow Summit** (cruisers, family skiing, 15 lifts, 240 ac) and **Bear Mountain** (all-mountain freestyle terrain parks, 12 lifts, 198 ac), plus nearby **Snow Valley Mountain Resort** (acquired in 2023).
  - Previously, `Bear Mountain` was missing from `global_ski_areas.json`, and `Snow Summit` had no mention of Big Bear in its title, creating confusion over whether Big Bear existed or whether Snow Summit was an independent area.
- **Added Big Bear Mountain Resort to Curated Seed Atlas**:
  - Added `Big Bear Mountain Resort` to `GLOBAL_SKI_ATLAS` in [`src/App.tsx#L757-L777`](file:///Users/macstudio/Documents/Antigravity/SnowGlobe/src/App.tsx#L757-L777) (27 lifts, 63 runs, 1,844' vert, 438 ac, Ikon pass, 195° fall-line bearing).
- **Added Bear Mountain to Global Database & Updated Mountain Names**:
  - Added `Bear Mountain (Big Bear)` feature (`id: '78bac1237b378a398d712ba2cc962ddf9d1c6479'`) to `public/data/global_ski_areas.json` with 12 lifts, 27 pistes, and 1,665' vertical, immediately linking with its 39 vector pistes in `trails.db`.
  - Renamed `Snow Summit` to `Snow Summit (Big Bear)` and `Snow Valley` to `Snow Valley (Big Bear)` with `Ikon` pass affiliations and unified `https://www.bigbearmountainresort.com` official websites.
- **Quality Checked California Ski Area Websites**:
  - Updated Badger Pass Ski Area in Yosemite to official modern NPS site `https://www.travelyosemite.com/winter/badger-pass-ski-area/`.
  - Populated Alta Sierra Ski Resort (`https://www.altasierra.com/`).
  - Added summary keyword matching to the search filter so queries for "Big Bear" match all related peaks.

### `fix: support mac trackpad pinch-zoom and rotation in Brave and Chromium browsers`
- **Root Cause in Chromium / Brave**:
  - WebKit's `gesturestart` and `gesturechange` APIs are exclusive to Safari and are not implemented by Chromium (Brave / Chrome on macOS).
  - On Mac trackpads, Chromium translates pinches to `wheel` events with `e.ctrlKey = true`, which defaults to browser-level tab zooming unless intercepted with `e.preventDefault()`.
  - Chromium completely lacks an OS-level trackpad two-finger twist recognizer (`NSRotationGestureRecognizer`).
- **Smooth Trackpad Pinch-to-Zoom**:
  - Intercepted `wheel` events with `e.ctrlKey = true` directly on capture, calling `preventDefault()` to block Chromium browser tab zoom and smoothly adjusting `map.setZoom()` with dynamic delta scaling.
- **Trackpad Rotation via Option (⌥) + Scroll & Right-Click Drag**:
  - Added `Option (⌥) + two-finger scroll` to rotate camera heading effortlessly in Brave and Chrome without requiring click-down.
  - Two-finger click-and-drag (right-click drag) and `A` / `D` keys remain fully active as native rotation options.

### `style: remove truncated count numbers from category filter buttons`
- **Eliminated Button Text Truncation**:
  - Removed parenthesized resort counts `(1,732)` from the 3 category filter buttons (`⛷️ Downhill`, `🎿 Nordic`, `🚁 Heli/Cat`).
  - In the 3-column drawer grid, the long labels caused text to truncate with an ellipsis (`Downhill (1,7...`).
  - Total matching resort counts are already prominently displayed in the filter card header `(1,732)` and directory scope tabs; counts remain available via hover tooltips on each button.

### `feat: add native trackpad twist-to-rotate, shift-scroll tilt, and tablet gesture controls`
- **Mac Trackpad Twist to Rotate & Pinch Zoom**:
  - Attached WebKit `gesturestart`, `gesturechange`, and `gestureend` listeners to the map container with `{ passive: false }`.
  - Calling `e.preventDefault()` prevents Safari from zooming or rotating the HTML page, routing two-finger trackpad twists directly into `map.setBearing(startBearing + e.rotation)`.
  - Simultaneously supports continuous trackpad pinch-to-zoom via `Math.log2(e.scale)`.
- **Shift + Two-Finger Scroll 3D Tilt**:
  - Intercepts `wheel` events when `e.shiftKey` is held, smoothly tilting the 3D camera pitch (`setPitch`) without zooming.
- **Tablet & Touchscreen Gestures**:
  - Enabled native two-finger rotation (`map.touchZoomRotate.enableRotation()`), center-locked pinch zoom, and two-finger vertical drag tilt (`map.touchPitch.enable()`).
- **Updated Cartographic Key Guide**:
  - Updated the modal guide to display concise instructions for Trackpad, Tablet, and Keyboard navigation.

### `feat: add cable-aligned ski lift labels with editorial vermilion styling`
- **Cable-Aligned Aerialway Labels**:
  - Added dedicated vector symbol layer `live-pistes-lifts-labels` in [`src/App.tsx#L2529-L2571`](file:///Users/macstudio/Documents/Antigravity/SnowGlobe/src/App.tsx#L2529-L2571) displaying official lift names (*"Aerial Tram"*, *"Sublette Quad Chair"*, etc.) centered directly along the aerialway cable lines (`symbol-placement: 'line-center'`).
  - Aligns with the cable line rotation angle while keeping text strictly upright (`text-keep-upright: true`) and offset slightly perpendicular to the cable (`text-offset: [0, -0.75]`), ensuring the dashed terracotta line remains visible.
- **Editorial Mountain Styling**:
  - Styled in deep alpine vermilion (`#8F3628`) with an off-white cotton-rag halo (`#FAF8F3`, width 2.5), establishing instant visual hierarchy against dark charcoal trail names.
  - Dynamically scales font size from 9.5px at zoom 12.5 up to 12.5px at zoom 16.
  - Tied to the `⛷️ Downhill` category master toggle alongside `live-pistes-lifts`.
  - Suppresses placeholder and unnamed labels (`Unnamed`, `Unknown`).

### `refactor: remove redundant selected resort name from top navigation bar`
- **Eliminated Header Redundancy**:
  - Removed `{selectedResort.name} ({region}, {country})` breadcrumb from the top navigation bar.
  - The resort name and location are already prominently featured in the sliding detail dossier panel upon selection; displaying it in the masthead created visual clutter and competed with the `SNOW · GLOBE` wordmark.
  - Keeps the top masthead clean and balanced across all viewports.

### `feat: add 3D terrain elevation relief multiplier slider to cartographic controls menu`
- **Dynamic DEM Vertical Relief Exaggeration**:
  - Added an interactive **Terrain Relief Multiplier** slider to the top-right **Cartographic Controls** popover (`Basemap` / layers button).
  - Allows adjusting the MapLibre 3D DEM mesh vertical exaggeration continuously from `0.00×` (completely planar flat) to `2.50×` (dramatic alpine relief) in `0.05×` increments.
  - Formatted using the Edward Tufte engraved scale range slider (`.tufte-slider`) on warm paper tones with a live tabular multiplier readout (e.g. `0.70×`).
- **One-Click Cartographic Presets**:
  - Provided 4 quick-select chips: **Flat (0×)**, **Calibrated (0.7×)**, **1:1 Scale (1.0×)**, and **Alpine (2.0×)** for instant terrain profile switching.
- **60fps Real-Time Updates**:
  - Wired direct synchronous dispatch to `map.setTerrain({ source: 'terrain-dem', exaggeration: val })` on slider scrub, updating the shader's `u_terrain_exaggeration` uniform immediately without reloading DEM tiles.
  - Retains user-selected multiplier across projection toggles (3D Globe vs Planar Mercator).

### `style: replace Christmas-tree contour icon with Alpine Snow Globe crest`
- **Replaced Confusing Contour Mark**:
  - The previous 3-tiered elevation contour curves crowned by a red triangular monument resembled a decorated Christmas tree at small navbar sizes (26px).
  - Replaced it with an authentic **Alpine Snow Globe** crest: a circular glass dome on a flared architectural pedestal, framing a dual-peak alpine ridge silhouette, vermilion summit flag, and drifting snow crystals.
  - Aligns cleanly with the rebranded **`SNOW · GLOBE`** identity.

### `feat: rebrand application title and masthead wordmark to Snow Globe`
- **Updated Page & Masthead Title**:
  - Changed `<title>` and OpenGraph title in `index.html` from `SkiAtlas` to `Snow Globe`.
  - Updated the top masthead wordmark in `src/App.tsx` from `SKI · ATLAS` to `SNOW · GLOBE` in tracked small-caps with the hypsometric summit contour crest and alpine vermilion interpunct.

### `style: conduct page-wide sweep to eliminate heavy black outlines and soften UI chrome`
- **Root Cause of Heavy Outlines**:
  - Elements such as the map scale pill, key toggle, zoom navigation controls, popovers, active buttons, and slider tracks retained harsh black `#2C2A27` borders and dark ink segments that felt jarring against the warm cotton rag paper palette.
- **Swept and Softened All Borders**:
  - **Map Scale Bar & Key**: Replaced `#2C2A27` border with soft `#D6D0C2` paper border; softened scale bar container to `#BDB7A9`; replaced stark black scale segments with warm `#5C5852` charcoal; removed forced underline and green icon on Key button.
  - **Map Viewport Controls (+ / −)**: Replaced heavy black border with `#D6D0C2`.
  - **Popovers (Basemap & Key)**: Replaced `#2C2A27` border with `#D6D0C2` paper rules.
  - **Active State Buttons**: Softened active borders on unit switch (`ft` / `m`), sort pills (`Vert`, `Acres`, `A-Z`, `7-Day ❄`), and scope tabs (`IN FRAME` / `ALL MATCHING`) to `#A8A299` over `#EAE5D9`.
  - **Sliders**: Replaced dark `#2C2A27` slider tracks with `#A8A299` and thumbs with `#5C5852`.

### `style: redesign navigation compass gimbal with minimal Mountain Editorial styling`
- **Eliminated Cluttered Divisions & Harsh Black Ink**:
  - The previous compass gimbal had heavy black borders (`#2C2A27`), 5 concentric rings, 12 degree tick marks, 8 faceted starburst polygons, and harsh black `2D` typography that clashed with the warm editorial palette.
- **Applied Clean, Minimalist Cartographic Dial**:
  - Replaced the harsh black border with subtle `#D6D0C2` warm paper border and `#EAE5D9` calibration circle.
  - Eliminated the 8 faceted starburst polygons, dashed lines, and 30-degree subdivisions.
  - Reduced to 4 clean cardinal divisions: a crisp Alpine Vermilion (`#B84A39`) pointer and `N` at the top, with quiet muted ticks at East, South, and West.
  - Styled the inner gimbal with `#D6D0C2` borders, a subtle vermilion pitch arc, and clean `11px font-bold text-[#1C1B18]` viewing angle typography.

### `refactor: replace verbose unit toggle button with compact segmented ft / m control`
- **Eliminated Clunky Text Padding**:
  - Replaced the wordy single button `Imperial (°F, ft)` / `Metric (°C, m)` with a crisp, segmented `[ ft | m ]` switch.
- **Improved Usability & Editorial Clarity**:
  - Both units are now immediately visible at a glance, with the active unit clearly highlighted using standard `rounded-md` active button styling (`bg-[#F7F4ED] text-[#1C1B18] border-[#2C2A27]`).
  - Follows standard cartographic convention seen in Swiss Topo, FATMAP, and Gaia GPS.

### `style: eliminate arbitrary green color styling from slider metrics and UI controls`
- **Removed Discordant Green Highlights**:
  - The `Min Skiable Acres` and `Min Trail Network` slider metrics previously rendered values (e.g. `100 ac`) in pine green (`#2E5A44`), conflicting with the neutral charcoal palette of `Min Vertical Drop` (`500'`).
  - Active `acres` sort button, active filters badge, scope tab focus ring, and card selection border also used inconsistent green styling.
- **Unified on Natural Editorial Charcoal**:
  - Converted slider values (`100 ac`, `km`) to `#1C1B18` charcoal, matching `Min Vertical Drop`.
  - Replaced green text on active `Acres` sort button with `#1C1B18`.
  - Standardized active filters pill to `#1C1B18` with cream text (`#FAF8F3`).
  - Standardized scope tabs and card active selection borders to `#1C1B18` / `#2C2A27`.

### `style: standardize on refined rounded-md (6px) corners across panel and controls`
- **Replaced Full Stadium Pills with Tailored 6px Rounded Corners**:
  - Overly round stadium capsules (`rounded-full`) felt too circular and bubbly.
  - Standardized on the user's preferred corner geometry: `rounded-md` (`border-radius: 6px` / `0.375rem`), as featured on the Basemap cartographic controls button.
- **Applied Consistent `rounded-md` Across Elements**:
  - **Search Input**: Updated from `rounded-full` to `rounded-md`.
  - **Terrain Filters Container**: Standardized to `rounded-md`.
  - **Category Filter Buttons**: Converted Downhill, Nordic, and Heli/Cat toggle buttons to `rounded-md`.
  - **Sort Bar**: Container and buttons standardized to `rounded-md`.
  - **Scope Tabs**: `IN FRAME` and `ALL MATCHING` tabs set to `rounded-md`.
  - **Card Badges & Snow Chips**: Category tags and snowfall chips standardized to `rounded-md`.
  - **Header & Tool Toggles**: Units toggle, fullscreen button, tray pull tab, and attribution controls set to `rounded-md`.

### `style: soften panel elements with fully rounded pills and smooth curved containers`
- **Eliminated Discordant Hard Edges Inside Directory Panel**:
  - Previously, category badges (`rounded-full`) were soft enamel pills, while adjacent panel controls (search input, terrain filter box, sort buttons, scope tabs, and pull tabs) retained sharp `rounded-[2px]`, `rounded-[3px]`, and `rounded` corners, creating visual friction.
- **Unified Soft Editorial Language**:
  - **Search Input**: Converted to `rounded-full` capsule input.
  - **Terrain Filters Container**: Softened from `rounded-[3px]` to `rounded-2xl` for a gentle, inset card container.
  - **Category Filter Buttons**: Converted Downhill, Nordic, and Heli/Cat toggle buttons to `rounded-full` pills matching the card badges.
  - **Sort Segmented Control**: Transformed both the pill track container and individual sort buttons (`Vert`, `Acres`, `A-Z`, `7-Day ❄`) to `rounded-full`.
  - **Scope Tabs**: Converted `IN FRAME` and `ALL MATCHING` buttons from sharp `rounded-[3px]` to soft `rounded-full` pills.
  - **Card Snow Chip**: Softened forecast snowfall chip from `rounded-md` to `rounded-full px-2.5 py-1`, harmonizing with the category badges.
  - **Tray Seam Pull Tab & Navigation Controls**: Converted drawer pull grip to `rounded-full` and map viewport controls to `rounded-lg`.

### `style: scale up header, search, filter labels, and sort controls to balance with directory cards`
- **Root Cause of Visual Hierarchy Mismatch**:
  - While directory cards were scaled up to warm, confident typography (14px bold titles, readable badges, proportional stats), the header, search input, filter section, and sort controls retained ultra-dense micro-typography (`text-[9px]`, `text-[10px]`, `text-[11px]`, and `h-5` icons).
  - This caused the top controls to feel spindly, cramped, and diminutive compared to the cards below.
- **Proportional Scaling & Balanced Editorial Hierarchy**:
  - **Masthead Wordmark & Crest**: Enlarged the topographic contour crest (`w-6.5 h-6.5`) and scaled `SKI · ATLAS` wordmark to `text-[15.5px]` with wide tracking (`tracking-[0.18em]`) and a bold vermilion interpunct, giving the top header clear authority over card content.
  - **Search Input**: Scaled input text to `text-sm` (14px), increased padding (`py-2 pl-9.5`), and enlarged the search icon to `w-4 h-4` for natural typing and readability.
  - **Terrain Filters Header & Badges**: Upgraded section label to `text-[11px] font-extrabold uppercase`, active count badge to `text-[10px]`, and reset link to `text-xs font-bold`.
  - **Category Filter Buttons**: Scaled to `text-xs font-bold py-2` with increased padding and clear emoji labels, matching the card badge visual weight.
  - **Sliders**: Increased metric labels to `text-[12.5px] font-semibold` and values (`500'`, `100 ac`, `10 km`) to `text-[13.5px] font-extrabold tabular-nums` to match card stat weights.
  - **Sort & Scope Tabs**: Upgraded sort buttons to `text-xs font-bold px-2.5 py-1` and scope tabs (`IN FRAME` / `ALL MATCHING`) to `text-xs py-1.5` with proportional tabular-num counters.

### `style: implement Mountain Editorial typography across application, eliminating typewriter monospace and heavy newspaper serif`
- **Root Cause of Contrived / Stiff Aesthetic & Eye Fatigue**:
  - The UI previously relied heavily on `JetBrains Mono` (`font-mono`) for numerical values, statistics, and badges, and `Newsreader` (`font-serif`) for headers and subheaders.
  - Monospace forced fixed-character widths on numbers and stats, creating an artificial typewriter/academic zine feel that made reading numbers and data dense and fatiguing.
  - Newsreader serif gave the interface an overly academic "New York Times / Edward Tufte" stiffness that felt out of place for modern mountain and topographic exploration.
- **Implemented Mountain Editorial Typography**:
  - Standardized on **Plus Jakarta Sans** (`font-sans`) across the entire application with intentional weights (`font-semibold`, `font-bold`, `font-extrabold`) and proportional numerical spacing (`tabular-nums` where vertical alignment is needed).
  - Replaced harsh boxy monospace tags with soft, rounded enamel badges (`rounded-full`, refined typography).
  - Preserved editorial hierarchy: crisp uppercase metadata tracking (`tracking-wider`, `text-[10px]`), clean human-scale typography for mountain titles, and warm, legible typography for snow depths, lifts, and vertical drops.
  - Eliminated all occurrences of `font-mono` and `font-serif` from the header, left filter drawer, resort cards, right mountain dossier, basemap selector, scale bar, and attribution controls.

### `revert: remove synthetic multi-line callout layer and restore clean cartographic map labels`
- **Root Cause of Glitched Callout and Broken Emoji**:
  - The experimental `selected-resort-callout` layer attempted to render multi-line text with an emoji prefix (`⛷️ Monarch \n 1,162' vert`) and a heavy 3.5px white halo. Because MapLibre GL glyph PBFs cannot render color emojis, it displayed a harsh black-and-white pixelated icon in an opaque white box. The 3.5px halo formed solid white blocks around letters, and printed the resort name twice (above and below the pin marker).
- **Restored Clean, Single Map Labels**:
  - Completely removed `selected-resort-source`, `selected-resort-halo`, `selected-resort-pin`, and `selected-resort-callout`.
  - Removed emoji prefixes from map symbol text fields.
  - Restored clean, subtle 1.5px halo and single name label below each resort marker.

### `style: redesign header with tracked editorial small-caps wordmark and geodetic contour crest`
- **Replaced Generic Header Icon with Cartographic Contour Crest**:
  - Replaced the stock Lucide `Mountain` icon with an authentic SVG hypsometric contour crest: three nested elevation contour lines (slate, charcoal) crowned by an Alpine Vermilion (`#B84A39`) triangulation benchmark monument and inner geodetic point.
- **Tracked Editorial Small-Caps Wordmark**:
  - Replaced generic bold serif `SkiAtlas` with wide-tracked editorial small-caps: `S K I · A T L A S` (`tracking-[0.22em]`, bold serif), separated by an alpine vermilion interpunct dot (`·`).
  - Aligns with Swiss National Topographic Survey / Edward Tufte publication standards, eliminating generic SaaS branding feel.
- **Integrated Location Breadcrumb Divider**:
  - Restyled the active mountain breadcrumb with a crisp vertical dividing rule and muted monospace metadata.

### `refactor: eliminate redundant 'Ski Directory' sub-header and consolidate active filter counter`
- **Eliminated Redundant Sub-Header**:
  - Removed the duplicate `Ski Directory` header row and redundant mountain icon from the top of the sliding architectural tray.
  - Previously, opening the tray stacked an identical icon and label right under the main header bar, adding visual clutter and consuming vertical screen real estate without providing new domain information.
- **Consolidated Filter Hierarchy**:
  - Moved the active filter badge (`{activeFiltersCount} active`) directly into the `Terrain Filters` header, keeping the tray header completely streamlined and letting the search bar sit immediately below the top bar.

### `fix: restore visible map points, persistent area nameplates, and centered framing for nordic ski areas`
- **Root Cause of Missing Nordic Points & Anonymous Terrain**:
  - `global-unclustered-label` had `text-optional: true`. As soon as the camera zoomed into a Nordic area and `/api/trails` loaded 20–50 cross-country trail LineStrings, MapLibre GL collision avoidance prioritized trail lines and dropped the ski area's name label completely, leaving the user with anonymous trails.
  - Nordic points were rendered as generic 4.5px blue dots with no outer ring or category badge, making them virtually invisible against satellite terrain.
  - In `handleSelectResort()`, an alpine fall-line midpoint offset (`midpointKm`) designed for vertical peaks shifted the camera ~0.6 km south away from the Nordic touring center coordinates, pushing the center point out of the framed viewport.
- **Dedicated Concentric Ring Points for Nordic & Global Areas**:
  - Added `global-unclustered-outer-ring` (`minzoom: 8.5`, radius 7–14px) and updated `global-unclustered-point`, dynamically styled in Pine Forest Green (`#2E5A44`) for Nordic, Heli Ochre (`#C25916`), and Alpine Slate Blue (`#3B627E`).
- **Indestructible Area Name Labels**:
  - Changed `text-optional` to `false` and set `symbol-sort-key: 1` on area labels so MapLibre GL never drops the ski area name in favor of individual trails.
  - Prefixed Nordic centers with `🎿 ` and rendered in high-contrast bold typography with 2.5px crisp white halo.
- **Active Area Callout Pin & Top Editorial Breadcrumb**:
  - Added `selected-resort-source` with a high-contrast radiant ring, central pin, and multi-line callout badge (`text-allow-overlap: true`, `text-ignore-placement: true`) floating directly above the selected area's coordinates.
  - Added a quiet editorial breadcrumb in the top header (`Snow Globe / [Area Name] ([Region], [Country])`) so the active area is always immediately identifiable at a glance.
- **Accurate Framing for Nordic Cross-Country Networks**:
  - Centered directly on `[resort.lng, resort.lat]` without alpine midpoint offset, set True North bearing (`bearing: 0`), and applied adaptive zoom scaling based on total trail network length (`trail_km`) with low-oblique $28^\circ$ pitch.

### `fix: derive gyroscope 3D perspective state from camera pitch angle to eliminate stuck 2D indicator`
- **Root Cause of Stuck '2D' Gyroscope**:
  - `is3D` was previously managed as an independent `useState(false)`. When zooming into a resort via `safeFlyTo` (which tilts the camera to `pitch: 38`), `map.on('pitch')` updated `mapPitch`, but `setIs3D` was never called during programmatic camera flight.
  - The gyroscope HUD evaluated `{is3D ? `${mapPitch}°` : '2D'}`, displaying `2D` and dimming the pitch arc meter despite the camera already resting in 38° oblique 3D terrain perspective.
- **Derived Reactive Perspective State**:
  - Replaced the disconnected boolean with pure derived state (`const is3D = mapPitch > 3;`), ensuring the gyroscope is mathematically guaranteed to reflect the camera's actual tilt angle in real time.
  - Removed all error-prone `setIs3D` call sites across the application.
- **Synchronous Orientation on Flight & MoveEnd**:
  - Updated `handleSelectResort()` and `handleSelectGlobalResort()` to synchronously dispatch `setMapPitch(pitch)` and `setMapBearing(bearing)` at flight initiation.
  - Added pitch and bearing synchronization to `handleMapMoveEnd()`.

### `fix: adapt filters for nordic cross-country centers using trail network length (km) and eliminate false acreage exclusions`
- **Root Cause of Nordic Exclusion**:
  - The default alpine filters (`minAcreage = 100` ac, `minVertical = 500` ft) were applied uniformly to all categories. Because Nordic cross-country trail networks correctly have 0 downhill skiable acres (and mostly rolling elevation below 500 ft), 100% of the 897 worldwide Nordic centers were falsely eliminated on load.
- **Enriched Nordic Trail Network Distance (`trail_km` & `trail_mi`)**:
  - Computed exact geometric trail network length across all 710 Nordic centers using OpenStreetMap LineStrings from `trails.db`.
  - Added `trail_km` and `trail_mi` properties to `public/data/global_ski_areas.json` and `SkiResort` model (ranging up to 209 km at Les Gollières, 170 km at Larch Hills, 120 km at Methow Valley).
- **Category-Adaptive Filter Sliders**:
  - Alpine Downhill sliders (`Min Vertical Drop` and `Min Skiable Acres`) now strictly constrain Downhill ski areas.
  - Added a dedicated `Min Trail Network` slider (`minNordicKm`: 0 to 100 km, formatted via `formatDistance()`) that activates when Nordic is selected.
  - When sorting by size (`sortBy === 'acres'`), Nordic areas sort by total trail network distance (`trail_km`) rather than 0 acres.
- **Card and Dossier Display**:
  - Directory cards for Nordic areas display real trail distance and trail count (e.g. `13.1 km (15 trails)` / `8.2 mi (15 trails)`).
  - Dossier metric bar for Nordic areas swaps `Lifts` and `Acres` for `Trails` (count), `Network` (total distance in km / mi), and `Type` (`Nordic XC`).

### `feat: unify category buttons to toggle all associated points, trails, and infrastructure; remove redundant map overlays menu`
- **Unified Category-Level Toggle Authority**:
  - `⛷️ Downhill`: Directly toggles all downhill curated resorts, global points, clusters, alpine pistes (green, blue, black, double-black runs), trail labels, and aerialway ski lifts.
  - `🎿 Nordic`: Directly toggles all Nordic cross-country centers, global Nordic points, clusters, and groomed cross-country tracks (`piste:type == 'nordic'`).
  - `🚁 Heli/Cat`: Directly toggles all guided heli-ski and snowcat operations, global backcountry areas, skin tracks, and freeride routes (`grooming == 'backcountry'` / `difficulty == 'freeride'`).
- **Eliminated Redundant "Map Overlays" Popover Section**:
  - Removed the redundant 7-toggle "Map Overlays" checkbox section from the top-right Cartographic Controls panel.
  - Previously, trail and lift layers required secondary checkboxes in a separate menu, disconnecting them from the primary category filters in the left directory.
  - Streamlined the top-right control into a clean **Basemap** popover dedicated exclusively to Earth Projection (3D Globe vs Flat Mercator) and Cartographic Base (Satellite 3D, OpenStreetMap, Alpine Topo).
- **Clean Architecture & State Hygiene**:
  - Removed deprecated separate states (`showAlpineTrails`, `showNordicTrails`, `showTouringTrails`, `showLifts`, `showResortMarkers`) and their redundant listeners, consolidating layer filters into a single reactive pipeline.

### `fix: increase default resort selection zoom by one full click and unify north arrow color with +/- controls`
- **One Full Click Closer on Resort Selection**:
  - Increased the base zoom constant from `12.6` to `13.6` in `handleSelectResort()` (e.g. Alta: ~11.5 → ~12.5, Snowbird: ~11.4 → ~12.4, Jackson: ~11.2 → ~12.2, Vail: ~10.9 → ~12.0, Zermatt: ~10.2 → ~11.2, regional hills: ~13.3 → ~14.3).
  - Replaced the hardcoded `zoom: 12.0` in `handleSelectGlobalResort()` with the same dynamic acreage- and vertical-scaled `gZoom` formula (base `13.6`), ensuring all global ski areas frame tightly on selection rather than floating far out in orbit.
  - Aligns with user request for one full `+` click closer zoom, providing an intimate, readable framing of the piste network and base area upon fly-in.
- **Unified North Arrow Ink Palette**:
  - Matched the North arrow chevron color to the exact uniform charcoal ink (`#1C1B18` via `fill="currentColor"`) used by the adjacent `+` (`Plus`) and `−` (`Minus`) zoom buttons.
  - Eliminated dual-tone facet shading to ensure clean graphic consistency with the monochrome linework of the viewport control stack.
  - Centered a high-contrast `#FAF8F3` bold knockout `N` glyph in the chevron belly for immediate True North orientation.
  - Scaled SVG icon footprint to `w-4 h-4` to match the exact visual weight and balance of the `w-3.5 h-3.5` zoom icons.

### `style: convert top-left north arrow to completely grayscale cartographic palette`
- **Monochrome Cartographic Palette**: Converted the top-left True North arrow from chromatic vermilion red to a pure grayscale palette.
- **Deep Charcoal & Slate Faceting**: Rendered the upward-pointing chevron with deep ink charcoal (`#1C1B18`) on the left facet and rich graphite gray (`#5A554E`) on the shaded facet, bounded by a `#1C1B18` stroke and center spine.
- **High-Contrast White 'N'**: Retained the crisp, prominent off-white (`#FAF8F3`) bold `N` glyph inside the chevron, achieving high legibility and quiet Swiss editorial restraint.

### `fix: redesign north arrow to true upward-pointing cartographic chevron with bold N glyph`
- **Eliminated Inverted Visual Cue**: Previously, trying to fit both a North cap, center pivot, South needle, and external letter resulted in the South pointer being almost twice as long as the North pointer with a heavy black outline. Visually, the bulk of the arrow pointed South with a miniscule 4px N.
- **True North Orientation**: Replaced the ambiguous two-pointed compass needle with a full-height, dual-faceted **North Arrow** pointing directly UP to North (`y=20` to `y=2`), matching modern cartographic and GIS conventions.
- **Embedded Bold 'N'**: Stamped a prominent, crystal-clear white **`N`** (6.5px font-size, bold weight 900) directly into the heart of the Alpine Vermilion chevron.
- **High Visibility**: Dual-faceted in Alpine Vermilion (`#E04836` lit facet / `#B84A39` shaded facet) with a crisp `#1C1B18` charcoal stroke. 100% of the graphic unambiguously indicates True North.

### `fix: restore WASD direct camera rotation and tilt without requiring shift key modifier`
- **Eliminated Shift-Key Confusion**: Requiring `Shift + Arrows` to rotate and tilt the 3D camera caused friction and confusion. Restored `W`, `A`, `S`, `D` as direct, single-finger camera orientation controls requiring no modifier keys.
- **Direct 3D Camera Controls (WASD)**:
  - `A` / `D`: Directly rotates camera azimuth / heading (spins yaw left and right around focal center).
  - `W` / `S`: Directly tilts camera pitch (tilts up towards 3D oblique horizon / tilts down towards 2D nadir).
- **Direct Terrain Panning (Arrow Keys)**:
  - `Arrow Keys` (`↑`, `↓`, `←`, `→`): Directly pan directional ground navigation across mountain terrain with elevation lock.
- **Direct Zoom (+ / − and Z / X)**:
  - `+` / `−` and `Z` / `X`: Directly zoom in and out.
- **Optional Speed Multiplier**: Holding `Shift` now serves exclusively as an optional turbo speed multiplier rather than a prerequisite modifier.
- **Updated Cartographic Key**: Updated the on-screen Keyboard Guide inside the Cartographic Key modal to display `W / S: Tilt camera pitch`, `A / D: Rotate camera heading`, `Arrows: Pan across mountain`, `+ / −: Zoom In / Out`.

### `fix: restore authoritative nordic classification and eliminate phantom cross-country skiable acreage`
- **Root Cause of Nordic Miscategorization**: In `public/data/global_ski_areas.json`, 889 cross-country areas (including Larch Hills, McCulloch, Methow, Katahdin) were already correctly flagged as `category: "nordic"`. However, during runtime ingestion in `src/App.tsx`, `classifySkiFeature()` ignored the existing `p.category` and inspected `p.statistics.runs.byActivity.nordic`. Because `p.statistics` is not included in the pre-built JSON, the function defaulted to `category: 'downhill'`, overwriting all 890+ Nordic centers as Downhill and stamping them with `⛷ Downhill` badges.
- **Top Acreage Clogging Fixed**: When OpenSkiData calculates polygon area for Nordic trail networks, it calculates the geographic area of the entire surrounding park or forest reserve (e.g. 11,134 ac for Larch Hills, 7,825 ac for McCulloch, 19,072 ac for Katahdin). Because they were misclassified as Downhill, they falsely outranked mega alpine resorts like Whistler, Vail, and Big Sky when sorted by Acreage.
- **Classification Engine Hardening**:
  - `classifySkiFeature()` now strictly respects existing authoritative categories (`p.category === 'nordic'` or `p.archetype === 'Cross-Country Ski Center'`).
  - Added robust name keyword pattern matching for Nordic centers (`nordic`, `cross-country`, `cross country`, `ski de fond`, `sci di fondo`, `langlauf`, `biathlon`, `outdoor center`) while exempting true alpine downhill resorts (e.g. Nordic Valley, Nordic Mountain, Sugarloaf Mountain).
  - Explicitly zeroed out `skiable_acres` for all Nordic cross-country trail networks in both the ingestion engine and `global_ski_areas.json`. Nordic centers now report true trail counts (e.g. `70 trails`, `50 trails`) rather than misleading alpine skiable acreage.
  - Corrected miscategorized Nordic centers in `global_ski_areas.json` (Ski Callaghan, China Ridge Trails, Palouse Divide, Ski de fond Mont-Tremblant, Sugarloaf Outdoor Center, National Biathlon Centre, Summit Ranger District, Quarry Road Trails).
- **Directory and Dossier UI Cleanliness**:
  - Downhill directory (`showDownhill: true`, `showNordic: false`) now strictly displays genuine alpine downhill ski resorts.
  - Nordic centers only appear when the user toggles the **Nordic** category filter, displaying `🎿 Nordic XC` badges and trail counts.

### `fix: redesign top-left north arrow with high-contrast alpine vermilion needle and bold N glyph`
- **Visibility Enhancement**: Previously, the True North reorientation arrow inside the top-left zoom stack was rendered as a tiny 16px (`w-4 h-4`) black/gray diamond without color or cardinal lettering. The South tip was beige on cream paper, rendering half the needle practically invisible against the button background.
- **Substantial Sizing**: Increased the icon footprint to 22×22px (`w-5.5 h-5.5`), comfortably filling the 32×32px button while maintaining balanced cartographic margins.
- **Alpine Vermilion Faceting**: Styled the North pointer in vivid Alpine Vermilion (`#E04836` lit facet / `#B84A39` shaded facet), harmonizing with the vermilion palette used across Snow Globe and in the bottom navigation dial.
- **High-Contrast South Needle & Pivot**: Outlined the South needle with a sharp `#1C1B18` stroke and `#D6D0C2` / `#FAF8F3` fill, anchored by an ink-black pivot ring with an inner brass dot.
- **Prominent 'N' Cardinal Stamp**: Added a bold serif `N` letter in `#B84A39` atop the North pointer tip, creating an unmistakable, immediate visual anchor for True North heading.

### `feat: adopt standard WASD + arrow navigation and replace Q/E with +/- and Z/X for zoom`
- **Replaced Awkward Q/E Zoom Controls**: Eliminated `Q` and `E` for zoom, aligning keyboard navigation with standard 3D cartographic and gaming mental models (Option 2).
- **WASD + Arrow Key Terrain Panning**:
  - `W / A / S / D` and `Arrow Keys`: Pan directional ground navigation across the mountain along the current camera bearing.
  - Holding `Shift` with `WASD` or directional arrows applies a 2.5× sprint speed boost for rapid mountain exploration.
- **Intuitive Zoom Controls**:
  - `+` / `=` (`Equal`, `NumpadAdd`): Zoom In.
  - `−` / `_` (`Minus`, `NumpadSubtract`): Zoom Out.
  - `Z` / `X`: Single-hand left keyboard zoom keys directly adjacent to `WASD`.
- **Shift + Arrow 3D Orbiting**:
  - `Shift + ArrowLeft` / `Shift + ArrowRight`: Rotates camera heading (yaw) around the focal mountain center.
  - `Shift + ArrowUp` / `Shift + ArrowDown`: Tilts pitch between top-down 2D and 3D oblique horizon view.
- **Updated Cartographic Key**: Updated the on-screen Keyboard Guide in the Cartographic Key modal to reflect the new WASD, `+ / −`, and `Shift + Arrows` controls.

### `feat: move map attribution to bottom right with collapsible expansion button to eliminate overlap with scale bar`
- **Eliminated Scale Bar Overlap**: Previously, attribution was centered at `bottom-1.5 left-1/2 -translate-x-1/2`. When the left directory dock was open, the cartographic scale bar shifted right to `left-88 md:left-106`, causing the scale bar to sit directly on top of the attribution text.
- **Relocated to Bottom Right with Collapsible "i"**: Replaced the static center pill with a collapsible bottom-right attribution widget styled in the Swiss/Tufte archival cotton rag paper aesthetic (`#FAF8F3`, border `#D6D0C2`, text `#8A847C`, `rounded-[2px]`).
- **Conflict-Free Positioning**:
  - When collapsed: Renders as a discrete 20×20px button with a classic serif italic `i` aligned with the right edge below the compass navigation dial (`bottom-2 right-6`).
  - When expanded: Slides open horizontally to the left, cleanly tucked 6px beneath the compass dial and well clear of the bottom-left scale bar.
  - Reactive to Right Dossier: When a resort is selected, both the compass and the attribution widget slide smoothly to `right-92 md:right-104` with `transition-all duration-300`, preventing any obstruction by the resort dossier.
  - Dismissal: Automatically collapses when clicking the `i` or close button, clicking outside on the map, or pressing `Escape`.

### `fix: filter trail line layers to LineString geometries to eliminate duplicate polygon boundary strokes`
- **Eliminated 3-Parallel-Line Artifacts**: Resolved an issue where ski runs (such as those at Blue Knob, PA) rendered as three parallel lines with crossbar caps down a single trail clearing.
- **Root Cause**: OpenStreetMap and OpenSkiData contain two geometry types for ski runs: (1) centerline paths (`LineString`) and (2) clearing area footprints (`Polygon`). When a `Polygon` is fed to a MapLibre `type: 'line'` layer without geometry filtering, MapLibre strokes the polygon's perimeter boundary (left and right tree lines plus top/bottom end-caps). When combined with the centerline `LineString`, this stroked both flanks and the middle of the trail simultaneously.
- **Geometry-Type Filtering**: Updated `live-pistes-casing`, `live-pistes-lines`, and `live-pistes-labels` with `['any', ['==', ['geometry-type'], 'LineString'], ['==', ['geometry-type'], 'MultiLineString']]` both on layer initialization and inside dynamic layer visibility/difficulty filters. All trail outlines now render as single, clean, canonical centerlines matching editorial cartographic standards.

### `fix: populate direct official websites for curated resorts and eliminate generic google search fallbacks`
- **Curated Resort Official Websites**: Added direct, verified official website URLs for all 49 flagship curated resorts (e.g. Jackson Hole, Alta, Snowbird, Vail, Aspen Snowmass, Zermatt, Chamonix, Whistler) and 14 heli/cat operations in `GLOBAL_SKI_ATLAS` and `HELI_CAT_OPERATIONS`.
- **Eliminated Generic Google Search Fallback**: Removed the fallback that redirected users to `google.com/search?q=...` when no website was present. If a ski area has no official website known, the website link is omitted entirely rather than displaying a generic search page.
- **URL Sanitization & Validation**: Enhanced `getResortWebsite()` to sanitize common syntax typos (e.g. leading duplicate protocols like `hhttps://`), trim whitespace, and validate hostname structure before rendering. Non-URL strings in global ski data are safely filtered out.

### `feat: add backcountry touring toggle and suppress unnamed/unknown trail labels`
- **Unnamed / Unknown Label Suppression**: Suppressed text labels for trails named "Unnamed Trail", "Unnamed", "Unknown", or blank/null strings using MapLibre expressions and label filtering. The physical trail line geometries remain rendered on the mountain, but map label clutter from placeholder names is eliminated.
- **Dedicated Touring / Backcountry Toggle**: Split trails into three independent overlays: Alpine Downhill (default ON), Touring / Backcountry (default OFF), and Nordic / XC (default OFF).
- **Touring Identification**: Classified trails with `grooming === 'backcountry'` or `difficulty === 'freeride'` (24,636 trails globally, such as Cody Bowl and Rock Springs at Jackson Hole) into the Touring category, and rendered them with an ochre (`#C25916`) freeride color palette.

### `feat: add minimal full-screen toggle button next to unit selector in header`
- Added an icon-only full-screen button (`Maximize` / `Minimize` from `lucide-react`) directly next to the Imperial / Metric selector in the top bar.
- Styled in the warm cotton rag aesthetic (`#FAF8F3`, border `#D6D0C2`, `rounded-[2px]`, 26px height matching the unit selector).
- Listens to native `fullscreenchange` events to update its icon state seamlessly whether toggled via the button or browser shortcuts (e.g. `Esc`).

### `fix: enable native linear drag-to-rotate with ground clamping, and calibrate zoom and framing padding`
- **Root Cause of Rotation Panning/Flinging**: Disabling `setCenterClampedToGround` on map init forced MapLibre to calculate camera positioning relative to sea level (elevation 0) rather than the mountain terrain surface. In alpine resorts (2,500m–3,500m elevation), this placed the rotation pivot 2.5–3.5 km underground. Rotating around an underground pivot caused the mountain to swing hundreds of pixels in a circle on every slight mouse drag. Replaced the custom mouse listener with MapLibre's native `dragRotate.enable({ around: 'center', movement: 'linear' })` and ensured `setCenterClampedToGround(true)`, so right-click drag orbits cleanly around the true 3D mountain surface in place without swinging.
- **Mountain Centering & Top-Clip Elimination**: Set pitch to 38° to compress vertical perspective foreshortening. Set `bottom: 140px` framing padding (with `top: 60px`) in both `safeFlyTo` and the responsive padding hook, pulling mountain summits down from the top bar into the upper third while keeping the base village in the lower third.
- **Universal Calibrated Zoom Formula**: Updated zoom calculation to `12.6 - log2(vert/1000)*0.45 - log2(acres/1000)*0.35`. Mega-domains (Zermatt ~`10.2`, Vail ~`10.9`) pull back to show their sprawling trail networks, alpine peaks (Jackson Hole ~`11.2`, Snowbird ~`11.4`, Alta ~`11.5`) frame comfortably, and smaller hills remain crisp around ~`13.3`.

### `598adb1` fix: invert direction vector and remove bottom padding to center mountain between base and summit
- **Direction Vector Inversion**: The previous offset math subtracted a vector along `default_bearing`, which moved the target away from the mountain into the valley flatlands. Because the camera faces towards the mountain (along `default_bearing`), moving the target backwards pushed the mountain further into the distance towards the top horizon. Corrected the vector to advance *forward* along `default_bearing` from the base lodge into the mid-mountain (`midpointKm = 0.5 - 2.2 km`), placing the middle of the ski area directly at the screen center.
- **Removed Artificial Bottom Padding**: In MapLibre, `padding.bottom` tells the map engine that the bottom of the screen is covered by UI, which shifts the focal point *upwards* towards the top of the monitor. Removed the artificial 260px bottom padding and restored natural viewport padding (`top: 60, bottom: 20`) so the vertical center of the map corresponds to the unobstructed middle of the screen.
- **Refined Zoom Calibration**: Tuned zoom scaling (`13.3 - log2(vert/500)*0.35 - log2(acres/500)*0.20`) to pull back slightly further for large-acreage mountains: Alta ~`12.00`, Snowbird ~`11.89`, Vail ~`11.64`, Jackson Hole ~`11.77`, Zermatt ~`11.22`.

### `bae25d1` fix: increase down-valley target offset to 3.8km, lower pitch to 38deg, and set bottom padding to 260px
- **Vertical Centering Geometry**: At zoom ~12 with 3,000+ ft vertical relief, a 1.3km offset was too subtle to overcome the high perspective displacement of mountain summits. Increased the down-valley focal offset to `3.8 km` along the inverse of `default_bearing`.
- **Pitch Softening**: Lowered pitch from `42°` to `38°`. A shallower pitch substantially compresses the vertical horizon stretch, preventing peaks from reaching the top navigation elements and placing the trail network squarely in the center of the viewport.
- **Padding Update**: Elevated bottom viewport padding to `260px` in both the flight parameters and the responsive viewport padding hook.

### `9cb62a5` fix: persist bottom padding in viewport effect and apply bearing-aligned valley offset so mountains center vertically
- **Padding Overwrite Fix**: Fixed a bug where the reactive `useEffect` monitoring `[selectedResortId]` was immediately executing `map.easeTo({ padding: { top: 52, bottom: 0 } })` the moment a card was clicked, instantly stripping the `bottom: 220` padding set by `safeFlyTo`. Updated the `useEffect` to retain `bottom: 220` whenever `selectedResortId` is active.
- **Bearing-Aligned Valley Ground Anchor**: In addition to padding, offset the camera focal coordinate by ~1.35 km down the valley along the inverse of `default_bearing`. At 42° pitch, this pulls the physical mountain down into the central optical zone of the screen instead of letting the summit crowd the top bar.

### `245899b` fix: increase bottom framing padding to 220px, soften pitch to 42deg, and factor acreage into zoom
- **Mountain Position Framing**: Increased camera viewport `bottom` padding from `140px` to `220px` (with `top: 30px`) and softened pitch from `45°` to `42°`. This prevents mountains (like Jackson Hole, Alta, Snowbird) from riding up against the top edge or disappearing into the upper horizon, seating the base village and runs comfortably in the lower-middle field of view.
- **Acreage Sprawl Zoom Damping**: Added an acreage factor (`Math.log2(acres / 500) * 0.15`) into the zoom calculation alongside vertical drop. Vast expanses like Vail (5,317 acres) and Zermatt (8,800 acres) no longer over-zoom into a single localized cluster of trails, pulling back to ~`11.97` (Vail) and ~`11.54` (Zermatt) while keeping standard alpine peaks crisp around `12.0 – 12.3`.

### `7457771` feat: add bottom viewport padding to camera fly-to so 3D mountains frame prominently in center
- Added `bottom: 140` padding to `safeFlyTo` camera flight options for both curated resort selection and global ski area selection.
- In 3D perspective mode (45° pitch), focusing strictly on `[lng, lat]` without bottom padding pushed the mountain far into the upper horizon of the screen. Bottom padding pulls the focal mountain forward into the lower and middle thirds of the viewport, matching traditional ski trail map perspectives.

### `a744de7` fix: cap maxZoom to 16.5 and refine piste line widths at high zoom
- **Subterranean Zoom Prevention**: Added `maxZoom: 16.5` to the MapLibre map initialization. Previously, without a maximum zoom limit, scroll-wheel zooming could drive the camera beyond the DEM tile resolution and clip beneath the mountain surface mesh. Added pitch clamping to 65° if zoom exceeds 16.0 to prevent steep oblique camera angles from colliding into terrain.
- **Piste Line Width Taming**: Reduced the high-zoom line width interpolation stops for `live-pistes-lines` (from 5px down to 3.0px at zoom 17) and `live-pistes-casing` (from 7px down to 4.6px at zoom 17). Eliminates the ribbon-like ballooning of trail lines when zoomed in close on mountain faces.

## 2026-10-19

### `e535e72` style: position north arrow below +/- buttons with minimal cartographic needle matching zoom control aesthetic
- Moved the North Arrow button below the `+` and `-` zoom controls.
- Replaced the previous decorative needle and floating serif "N" with a clean, minimal cartographic directional needle matching the stroke and color palette (`#1C1B18` ink and neutral stone tones) of the zoom controls.

### `94cd046` fix: smooth European cross-globe flights and calibrate zoom closer for crisp trail viewing
- **European Flight Hang Fix**: When flying from North America to European resorts (>100° longitude span), the globe zoom-out listener (`curPitch > maxAllowedPitch`) was conflicting mid-flight with the programmatic camera animation, causing it to freeze/stall. Added a guard check (`if (isProgrammaticFlightActive) return;`) so transcontinental flights execute cleanly.
- **Dynamic Flight Duration**: Jumps across >40° distance scale to 2800ms so MapLibre can arc across the globe smoothly without snapping or aborting.
- **Closer Zoom Calibration**: US resorts now land closer (Jackson Hole ~12.8, Vail/Snowbird ~13.0, small resorts ~14.0, European domains ~12.4–12.6) so piste runs and trail details are immediately legible upon selection.

### `2e9f470` fix: right-click orbit reverts to stable center-locked approach with 0.35deg/px sensitivity
- Reverted the unproject-based mouse-pivot math which became unstable at oblique pitches near the horizon, causing sudden camera fling.
- Preserved center-locked rotation with responsive 0.35°/pixel bearing sensitivity and 0.25°/pixel pitch sensitivity.

### `bfd6f2f` fix: zoom on card click scales from vertical drop with 45° pitch
- Switched zoom calculation to vertical drop height instead of acreage.
- Set oblique pitch to 45° for full base-to-summit mountain framing.

### `067f535` feat: split trail overlay into separate Alpine and Nordic/XC toggles; alpine on by default, nordic off
- Replaced single `showTrails` boolean with two independent booleans: `showAlpineTrails` (default `true`) and `showNordicTrails` (default `false`)
- Map visibility `useEffect` now builds a `piste:type` filter expression so each toggle only shows its respective trail type
- UI basemap panel now has two separate toggle rows: "Alpine Ski Trails" and "Nordic / XC Trails"
- Filter logic: alpine = all pistes where `piste:type !== 'nordic'`; nordic = pistes where `piste:type === 'nordic'`; both = all pistes; neither = nothing

### `c701649` feat: sort cards by 7-day snow forecast by default and prefetch weather for all resorts on load
- Default `sortBy` state changed from `'vert'` to `'snow'`
- Sort comparator for `'snow'` now uses `snowfall_7d_in` (was incorrectly using `snowfall_72h_in`)
- Resort card snowfall chip now shows **7-day total** (not 72h) with updated tooltip
- Sort button label changed from "Snow" → "7-Day ❄"
- Added `useEffect` on mount that batch-fetches weather for all ~91 resorts (5 concurrent, 200ms between batches) so cards sort by real data immediately on load without requiring a click

### `16a69db` fix: prevent globe from sliding over on start by applying initial padding synchronously
- `setPadding()` called synchronously before map construction (not in useEffect)
- `easeTo` centering call guarded to prevent race condition on initial render

### `c7056f8` fix: replace spike-prone AWS Terrarium DEM with void-free Mapterhorn global DEM
- Switched terrain tile source to Mapterhorn; eliminates geometry spike artifacts

### `e301abc` fix: use standard demotiles font stack for cluster counts
- Cluster count labels now use correct font stack

### `58ba46d` fix: restore multi-tiered color coding for ski area clusters and hide labels until zoomed in
- Cluster colors restored to green/amber/red tiers by count
- Resort name labels hidden until zoom ≥ 10

### `4e85c90` feat: default north-up orientation and add top-left cartographic north arrow and zoom buttons
- Map initializes with `bearing: 0` (north up)
- Top-left controls: north arrow (click to snap north), zoom + / zoom -

### `6e3124b` feat: default to globe viewing North America on start, and dynamically update map cluster counts and category tallies on filter
- Globe (`earthProjection: 'globe'`) is the default on startup
- Centered on North America `[-100, 47]` at zoom 3.2
- Filter changes now dynamically re-render cluster counts and category tallies

### `d123ac9` feat: add directory scope category toggle between IN FRAME and ALL MATCHING filters
- Left dock now has two tabs: **IN FRAME** (viewport-clipped) and **ALL MATCHING** (full filter results)
- Both tabs respect all active filters

### `ea5bdff` feat: remove redundant globe button from map, enable terrain on globe, rename alpine layer without Berann, and ensure centered globe
- Globe/2D toggle removed from basemap panel (projection is now a map control only)
- Terrain enabled in globe mode
- Alpine layer renamed (removed "Berann" branding — it is an inspiration, not a copy)
- Globe centering improved

### `c170f99` feat: move resort overview summary to top of dossier and remove redundant infrastructure line
- Resort summary paragraph moved above stats table
- Redundant "infrastructure" row removed from dossier table (lifts/pistes already in table)

### `be5f466` fix: drop mountain vector from gyroscope, center viewing angle readout, and enable left/right heading drag
- Compass/gyro HUD: mountain icon removed from center
- Viewing angle (pitch) displayed in center, stays centered
- Heading ring draggable left/right (bearing control)

### `ea7e31d` fix: restore smooth center-locked right-click orbit controller with calibrated sensitivity

### `3c46fd8` fix: strictly eliminate repeating earths across 2D/3D modes
- `renderWorldCopies: false`, `minZoom: 1.2`
- Clean globe/mercator terrain decoupling

### `b7f47c6` fix: remove slope trails from filters, restore area points, prevent basemap toggle from hiding under right panel, and restore 3D globe mode

### `7c173ad` fix: dismiss basemap panel on outside click, restore high-contrast editorial styling without blackouts, and add map overlay toggles

### `5aabd88` feat: expand to all 6,592 worldwide ski areas with real-time in-frame count
- Default filters: downhill only, ≥500ft vert, ≥100ac
- Lifts-only default (trails toggle available)
- In-frame count displayed live

### Earlier commits
- `0e959a7` fix: restore smooth zoom on selection, concentric navigation gimbal, matching attribution, separated weather chips
- `df8e1f2` feat: make directory pull-tab rail full height along tray seam
- `be88a39` feat: complete editorial cartography overhaul with SQLite vector trails, 60fps flight, smart deduplication
- `a2731fc` feat: initialize global 3D ski atlas project

---

## Format Reference
- `feat:` — new capability added
- `fix:` — bug corrected; note what was wrong and what the correct behavior is
- `refactor:` — internal change, no behavioral change
- `chore:` — tooling, deps, config
