# ADR 08: Move the garage to the cars page

Status: accepted
Scope: branch `claude/garage-cars`, based on b95ca18.

## Context

The owner asked on 2026-12-06 for the garage to live on the vehicles page (`our cars.html`), not the home page. The cars page already has two scroll-driven showcases: `#vehicle` (the CAD car, `models/heliotech-car.glb`, which the garage calls the Classified) and `#chassis-story` (the Cruiser chassis frame). Until now both garage cars toured the single home `#vehicle` and ended at `#systems`. This also resolves open question 2 in the architecture note.

## Decision

- `section#garage` moves unchanged into `our cars.html`, between `section.pg-head` and `section#vehicle`. Home loses the section, the `css/garage.css` link and the `js/garage.js` script, and nothing else.
- `css/garage.css` and the module script load in the cars page head. Cache numbers are bumped: `garage.css?v=5`, `garage.js?v=5`, and the `garage-scene.js?v=5` import.
- No page-specific ids in the script. Each car button carries `data-tour` and `data-tour-end`, and `js/garage.js` resolves them when a car is picked.

| Car | `data-tour` | `data-tour-end` |
| --- | --- | --- |
| Classified | `#vehicle` | `#fleet` |
| Cruiser | `#chassis-story` | `#fleet` |

- Fallbacks: a missing or invalid `data-tour` falls back to the first `.vehicle-story`; a missing `data-tour-end` falls back to the element after that showcase.
- The tour logic is generic: it reads `[data-model-step]` start and end values and the showcase height. `script.js` creates one vehicle per `.vehicle-story`, so `#chassis-story` has the same steps (four, 0.03 to 0.96) and the same height as `#vehicle`; Lenis and ScrollTrigger treat both alike. No change was needed there.
- The garage title keeps `the-garage.svg`. Next to the page's own large "Our Cars" title it reads as a smaller secondary heading (screenshots checked at 1440x900 and 390x844), so no CSS change was needed.

## Consequences

- Home is lighter: no garage CSS, JS, scene bundle, GLBs or posters are requested there (checked).
- Cars page loads those assets lazily, when the garage is within 900 px of the viewport. Nothing 404s.
- The Cruiser now tours the Cruiser chassis, so open question 2 is closed.
- A race found while testing here is fixed in `js/garage.js`: if Skip is pressed while the garage is leaving the viewport, the pending focus move is kept and applied when the garage resets, instead of focus falling to the body.
- The tests had a flaky check that counted the Skip button as hidden but focusable while it faded in; it is now exempt during a tour.

## Tests changed

`tools/garage/tests`: default URL `http://localhost:3000/our%20cars.html` (`GARAGE_URL` still overrides); `layout()` reads the showcase and end target from the picked car's `data-tour` attributes; new case 15 (Classified lands in `#vehicle`, Cruiser in `#chassis-story`, both end at `#fleet`, Skip stops each) and case 16 (`index.html` has no `#garage`, `garage.css` or `garage.js`). Case 4 (full tour) now ends at `#fleet`; case 5 scrolls past without clicking to `#fleet`.

## Done when

- `node tools/garage/tests/run.mjs --browser chromium`: 31 passed, 0 failed, 1 skipped (hover has no touch case) at 1440x900 and 390x844.
- Home has no `#garage` and makes no garage requests; the cars page has no failed responses.
- Screenshots: `/root/work/shots/cars-garage-desktop.png`, `/root/work/shots/cars-garage-phone.png`, `/root/work/shots/cars-seam-desktop.png`.
- WebKit was not run here.
