# 03 Our cars page rebuild

Date: 2026-12-06. Branch `pages/cars`, worktree `/home/claude/work/wt/cars`. Commit `b7c8f03`.

## Task
Rebuild `our cars.html` on the shared page system: the shared head, nav and footer, a `pg-head` with an Ethnocentric glyph title, a `pg-cover`, both scroll-driven model-viewer tours restyled to match home's `#vehicle`, and the rest of the original content laid out Huxley-style, ending with the "see the people behind it" link.

## Steps
1. Read brief-common.md, docs/architecture/site.md, ADR 0001, script.js (the vehicle tour), and home's `#vehicle` markup and the site.css / site.js `pg-*` and `hx-*` code.
2. Loaded the skills impeccable, design-taste-frontend, emil-design-eng and apple-design. The impeccable context launcher failed (permission denied), so I read the project context directly. There is no PRODUCT.md or DESIGN.md; home is the visual authority.
3. Generated the title (`svgglyphs.py`, "OUR [CARS]") and 10 static SVGs (`images/type/cars-*.svg`): 8 two-line tour titles, "THE FLEET", and "SEE THE PEOPLE|BEHIND IT."
4. Wrote `/tmp/cars-main.html`, then ran `newpage.py` and `syncshell.py`. Added home's model-viewer stack (es-module-shims, three importmap, model-viewer-module 4.4.0, model-viewer-effects 1.5.0) right after the page CSS link, and `js/pages/cars.js` with defer.
5. Wrote `css/pages/cars.css`. Ran check.js and shots.js, did one fix pass and one confirm pass.

## Decisions
- Title "OUR [CARS]" with CARS in amber, because home's garage thread owns "The garage". The original eyebrow and topline went into `pg-head-meta`.
- Added a jump nav ("Classified in 3D", "Cruiser chassis in 3D", "Specifications") to `pg-head-foot`. The two tours together take 2200vh of scroll, so a way to skip them is needed.
- Tours: the markup matches what script.js reads (`.vehicle-story`, a `model-viewer` with the ids `car-model` and `chassis-model`, `.model-placeholder` with strong/p/code, `[data-model-step]` with data-start and data-end, `.vehicle-topbar span:last-child`, `.vehicle-bottom span:first-child`). I used `data-model-src` as home does, so the GLB is not loaded twice. The chassis path is written with spaces, so it matches the first VEHICLE_CONFIGS candidate exactly. I copied home's model-viewer attributes and its outline effect-composer. The GLBs and material order are untouched. Each tour has a centred `hx-head` lead-in ("Classified" / "Cruiser chassis") with the anchor ids `#classified` and `#cruiser`.
- Fleet: Huxley-style rows. Each row has a thin Lexend car name on a hairline with the year and status, a photo (7 cols) and a six-cell spec grid (5 cols); the second row is mirrored. The sixth cell ("3D model" / "3D chassis", labelled "Tour in 3D") is a stepped tint-wipe link back to that car's tour, written as dt/dd so the dl stays valid. Photos get a two-layer stepped block wipe (cobalt, then amber, 280 ms steps(6)) and a scale settle from an IntersectionObserver in cars.js. Without JS or under reduced motion they show plainly.
- Closing: the shared `hx-prefooter` with team-around-cruiser.jpg, the Ethnocentric title, the "Next" label, "Each subsystem has a student team." and an amber "The team" button. I set the copy box width so the short paragraph does not shrink the title.
- Cover: gallery cruiser-front-quarter, with the caption "Cruizer / Cruiser Division, first place 2025 and 2026" (from the spec table).

## Evidence
- `node tools/pages/check.js "http://localhost:8823/our%20cars.html"`:
  - desktop PASS {"errors":[],"overflow":0,"broken":[],"lexendBody":[],"emdash":[],"missingAlt":[],"headerMismatch":0}
  - phone PASS {"errors":[],"overflow":0,"broken":[],"lexendBody":[],"emdash":[],"missingAlt":[],"headerMismatch":0}
- Screenshots: `/tmp/cars/s-d-*.png`, `/tmp/cars/s-m-*.png`, contact sheets `/tmp/cars/d-a.png`, `d-b.png`, `d-c.png`, `m-a.png`, `m-b.png`, `m-c.png`.
- The model-viewer CDN is blocked in the sandbox, so the screenshots show the loading placeholder and no 3D model. The markup was checked against script.js by reading the code.

## Open
- In the original, both car photos were labelled "CAR 2". It looks like a copy-paste error, so I dropped the overlay label. Ask Jayden whether the Classified car is car 3 (or another number).
- Classified "Result: N/A" is kept as written.
- "First place (2025 and 2026)" wraps to three lines in its spec cell. That is acceptable, but a shorter value would read better.
- The Crusier garrage img.jpg photo has no 1280w variant, so its srcset is 800w plus the 2000w original.
- I added the model-viewer-effects module and the three importmap so the outline matches home. The original page loaded only model-viewer from unpkg. This needs checking in Safari on a Mac (WebKit is not available here).
- Under reduced motion the tours behave exactly as on home (scroll still orbits the camera). Nothing page-specific was added.
