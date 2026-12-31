# GPZ Watch 3D

Interactive 3D view of the Geostationary Protected Zone, driven by the final GPZ Watch spreadsheet: 362 satellites that retired in 2003-2025.

**Live:** https://bhavicodey.github.io/gpz-watch/ (add `#present` for the self-playing presentation)

The earlier CesiumJS version is kept at https://bhavicodey.github.io/gpz-watch/classic/. It still shows the older data set.

## Run it locally
- `python3 -m http.server 8000`, then open http://localhost:8000
- For one file that opens with a double-click and needs no internet: `npm install`, then `node tools/bundle.mjs`, which writes `dist/GPZ-Watch-3D.html`

In the presentation, arrow keys change scene, space pauses and Esc exits.

## Update the data
1. In the app: **Load data** accepts the satellite workbook (.xlsx/.csv) or orbital elements (TLE, CelesTrak CSV/JSON).
2. Permanently: `npm install`, then
   `node tools/build_data.mjs "final spreadsheet.xlsx"` and `node tools/bundle.mjs` (writes `dist/GPZ-Watch-3D.html`).

## Use your own spacecraft models
Open a satellite → Look at the spacecraft → choose a design → **Choose a .glb file**. In Onshape: right-click the part or assembly tab → Export → glTF, binary. The file replaces the model for every satellite of that design and stays in that browser.

## Using it
Drag to rotate, scroll to zoom, click a marker to open its card, click empty space to close it. `/` opens search, Esc steps back. Click the GEO, Protected Zone or Graveyard labels to see what each region is. Click a status at the bottom to hide or show it. More holds the cross-section chart, How it works, Load data, satellite names and true scale.

## Where things are
| File | Job |
|---|---|
| `data/satellites.json` | Satellite records, built from the final spreadsheet and `tools/extras.json`. `raw` keeps every filled cell under its own column name |
| `models/` | Spacecraft models, reduced by `tools/shrink_models.mjs` |
| `src/data.js` | Reads the spreadsheet, counts the results, holds constants (GEO, ±200 km, ±15°, 235 km) |
| `src/fleet.js` | Positions (SGP4 elements, recorded longitude or placeholder), markers, trails |
| `src/scene.js` | Earth, Sun, stars, zone and disposal-line geometry, display scale |
| `src/camera.js` | Camera moves |
| `src/explorer.js` | Search, filters, legend |
| `src/ui.js` | The satellite card and all explanatory text |
| `src/pathways.js` | Why a satellite has its label; mission-extension or monitoring pathway |
| `src/purposes.js` | What each satellite is for, from public information, not the spreadsheets |
| `src/profile.js` | Cross-section chart |
| `src/models.js`, `inspector.js` | Which model each design uses; spacecraft view and .glb import |
| `src/tour.js` | Presentation scenes and wording |
| `src/main.js` | Start-up, selection, views, frame loop |

## Know before you present
- A satellite is Compliant only if both the average height and the lowest point of its final orbit are at least 235 km above GEO.
- The final spreadsheet has no longitudes. Heights are from the data; places along the ring are illustrative until elements are loaded.
- Earth is drawn 1.7 times too large and heights are stretched 12 times about GEO. "True scale", under More, removes both. The cross-section is always true to scale.
- Spacecraft models are illustrative, not engineering CAD. Which model each design uses is set in `MODELS` in `src/models.js`; designs 3, 6 and 7 are simplified shapes built in code.
- Country, goal and spacecraft design are not in the final spreadsheet. Goals are in `src/purposes.js`, the rest in `tools/extras.json`. Highest inclination is known for the 107 satellites that were also in the earlier set.

Orbital data: Space-Track.org gp_history, 2000-2025. Catalogue: J. McDowell, GCAT, updated 29 December 2026.

Third-party: Three.js (MIT), satellite.js (MIT), SheetJS (Apache-2.0), Barlow (OFL), NASA Blue Marble and Black Marble imagery, d3-celestial star catalogue (BSD), spacecraft models made with Meshy.
