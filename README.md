# GPZ Watch

Interactive 3D globe (CesiumJS 1.120 from jsDelivr CDN) showing which satellites in the
Geostationary Protected Zone were never moved to a graveyard orbit.

## Run locally
    python3 -m http.server 8000
    # open http://localhost:8000

## Deploy
Static files only (4 files) — works on GitHub Pages, Netlify, Vercel. No Cesium ion token needed.

## Data
- Drop `geo-satellites-csv.csv` and `undisposed_only.csv` into "Load your data".
- Or click "Fetch live GEO from CelesTrak" (needs internet).
- Loads data.json on start: classifier v5.2, 362 satellites, TLEs to 2025-12-30.

## Credits
- Orbital data: Space-Track.org gp_history (USSF 18th SDS); CelesTrak.
- Globe: CesiumJS (Apache 2.0), Natural Earth II imagery.
- Satellite model: Arabsat 6A, generated with Meshy AI.
