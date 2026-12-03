# Snow Globe — Roadmap & To-Do List

## Pre-Share Beta (Web)
- [ ] **Edition Feature Flag (`VITE_EDITION=full | public`)**: Support a full private testing build and a leaner public web beta from the same repo (e.g., hide GPS Locate button on public web; optionally gate backcountry/avalanche overlays for the paid app).
- [ ] **1-Tap "Report Data Issue" Link**: Add a lightweight feedback link on resort profiles and trail cards so local skiers can flag bad trail names, missing lifts, or wrong stats.
- [ ] **Move Repo Private + Cloudflare Pages Hosting**: Switch GitHub repo to private and deploy the public web beta on Cloudflare Pages (\$0/mo) so source code and data-cleaning scripts stay private.

## Data Quality & Normalization
- [ ] **Name Casing Normalization**: Clean up all-lowercase and ALL-CAPS resort, trail, and lift names globally while preserving acronyms, Roman numerals, and local particles (`de`, `la`, `des`, `am`, `von`).
- [ ] **Non-Latin Trail & Lift Names**: Prefer OSM `name:en` / `int_name` where available, and add romanization fallback (e.g., Japanese romaji) so international ski areas are readable.
- [ ] **Regional Verification Pass**: Prioritize verifying top ski regions first (Western North America, Alps, Japan) rather than blocking launch on minor global hills.

## Map & Camera Polish
- [ ] **Hybrid Satellite Auto-Blend (Optional)**: Evaluate blending seamless EOX Sentinel-2 Cloudless at regional/valley zoom (z0–z13) into high-res Esri World Imagery at close zoom (z14+) to avoid acquisition seams.
- [ ] **Desktop Camera Snap Verification**: Confirm whether any remaining end-of-motion snap occurs on specific desktop inputs (mouse drag, trackpad pinch, or keyboard flight).

## Future Native App (Paid Tier)
- [ ] **Offline 3D Maps & Trails**
- [ ] **Live GPS Tracking & On-Mountain Tools** (slope/aspect avalanche overlays, touring routes)
- [ ] **Saved Resorts & Snow Alerts**
- [ ] **Authenticated API for Cleaned Resort/Trail Data** (replace public static JSON)
