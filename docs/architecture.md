# Garage architecture

Compiled from ADRs 01 to 05 in `docs/garage/adr/`. Branch `claude/garage`.

## Overview

An interactive 3D garage sits on the home page above the vehicle showcase. Two cars, the Cruiser and the Classified, are parked in bays. Hovering a car pulls it forward a little. Clicking one (or pressing Enter on its button) drives it out, then the page scrolls itself through `#vehicle` (rotations and text) and on to `#systems`, then the car rolls back into its bay. Scrolling past without clicking does nothing. Any scroll, touch, key press or the "Skip tour" button stops the tour.

## Components

```mermaid
flowchart LR
  subgraph Page
    HTML["index.html section#garage"]
    CSS["css/garage.css"]
    Boot["js/garage.js (boot, tour, labels)"]
    Vehicle["#vehicle showcase (model-viewer, steps)"]
    Scroll["page scroll (Lenis or window)"]
  end
  subgraph Scene
    Bundle["js/garage-scene.js (esbuild, three 0.187)"]
    Src["js/src/garage-scene.js"]
  end
  subgraph Assets
    GLB["models/garage-bay, -cruiser, -classified .glb"]
    Poster["images/garage/*.webp"]
  end
  subgraph Build["tools/garage"]
    Blender["build_garage.py"]
    Opt["optimize.mjs"]
    PosterJS["poster.mjs"]
    Tests["tests/run.mjs"]
  end
  HTML --> Boot
  CSS --> HTML
  Boot -- "import when near viewport" --> Bundle
  Src -- esbuild --> Bundle
  Bundle --> GLB
  HTML --> Poster
  Boot -- "scrollToY" --> Scroll
  Scroll --> Vehicle
  Blender --> Opt --> GLB
  Bundle --> PosterJS --> Poster
  Tests -. drives .-> HTML
```

## Interaction states

```mermaid
stateDiagram-v2
  [*] --> Static: no WebGL or context lost
  [*] --> Idle: scene ready
  Idle --> Hover: pointer over car or button focus
  Hover --> Idle: pointer leaves
  Hover --> DrivingOut: click or Enter
  Idle --> DrivingOut: click or Enter
  DrivingOut --> Touring: car 70% clear (2.5 s ceiling)
  DrivingOut --> Returning: user scrolls or leaves view
  Touring --> Returning: tour ends, Skip, wheel, touch, key, scrollbar
  Returning --> Idle: car back in bay
  Idle --> Idle: garage leaves viewport (instant reset)
  Static --> Touring: click label (poster, no drive-out)
  Touring --> Static: tour ends
  Idle --> Reduced: prefers-reduced-motion
  Reduced --> [*]: jump to #vehicle, no tour, focus moves there
```

Reduced motion: no sway, no hover pull, the drive finishes in one frame, and a pick jumps straight to `#vehicle` and focuses it.

## Asset pipeline

1. `build_garage.py` (Blender bpy 5.3) writes the bay and Cruiser GLBs to a temp folder.
2. `optimize.mjs` (gltf-transform, meshoptimizer) compresses them into `models/garage-bay.glb` and `models/garage-cruiser.glb`. For the Classified it reads `models/heliotech-car.glb`, decodes Draco, rotates z-up to y-up, simplifies to 15% of triangles (error 0.02) and writes `models/garage-classified.glb`, keeping material order.
3. esbuild bundles `js/src/garage-scene.js` into `js/garage-scene.js`.
4. `poster.mjs` boots the real bundle in headless Chromium and writes `images/garage/garage-poster-wide.webp` (1600x680) and `garage-poster-narrow.webp` (780x880). It prints the label anchors that `css/garage.css` uses as defaults.

## Performance budget (measured 2026-12-06)

| File | Bytes | Gzip |
| --- | --- | --- |
| `js/garage.js` (loads at once) | 13,431 | 3,543 |
| `css/garage.css` | 5,953 | 1,591 |
| `js/garage-scene.js` (lazy) | 671,529 | 171,278 |
| `models/garage-bay.glb` | 97,124 | 16,515 |
| `models/garage-cruiser.glb` | 71,896 | 22,591 |
| `models/garage-classified.glb` | 346,656 | 255,033 |
| poster wide / narrow (WebP) | 36,456 / 18,704 | not compressible |

Lazy payload on a wide screen: about 171 KB + 294 KB gzip, plus one poster. Targets set in ADR 02: GLBs under about 600 KB (515,676 B now), scene bundle under about 700 KB. Runtime: render on demand, desktop DPR cap 1.5, phone DPR cap 1.5 with no reflection pass and no shadow maps, no postprocessing, reflection at 0.35x and re-rendered only when something moved, labels moved with `transform` only.

## Accessibility

- Each car is a real button with a name and tagline; picks go `inert` while a car is out.
- A live status region announces the driving-out and tour state, including how to stop.
- "Skip tour" button appears during the tour; Escape, wheel, touch, key press and scrollbar drags also stop it.
- After the tour or in reduced motion, focus moves to `#vehicle` or `#systems`.
- Reduced motion removes all movement. The palette has no pure white. Pinch-zoom stays allowed (`touch-action: pan-y pinch-zoom`).

## Browser support and Safari

Needs WebGL or WebGL2; otherwise the poster stays. The probe releases its context. Contact shadows use canvas `shadowBlur`, which works in Safari. The labels have no `backdrop-filter` because it flickers over a live canvas in WebKit. WebKit has not been run in the build sandbox (download blocked); run the suite on a Mac and check a real iPhone by hand, since Playwright's mobile mode is not real iOS Safari.

## Rebuild

From `tools/garage` (needs Node, Blender with `bpy`; `BLENDER_PYTHON` points at the Python that has it, default `python3`):

```
npm install
./build.sh
```

`build.sh` runs, in order: `build_garage.py` into a temp dir; `optimize.mjs` for the bay (ratio 1) and Cruiser (ratio 1); `optimize.mjs models/heliotech-car.glb models/garage-classified.glb 0.15 z-up 0.02`; esbuild (`--bundle --format=esm --minify --target=es2020`) into `js/garage-scene.js`; `node poster.mjs`. Then bump the `?v=` values in `index.html`.

## Test

```
node tools/garage/tests/run.mjs [--browser chromium|webkit|all] [--case 1,3] [--size desktop|phone]
```

Environment: `GARAGE_URL` is the site to test (default `http://localhost:3000/`, so serve the site first); `PLAYWRIGHT_MODULE` is the path to Playwright's `index.mjs` (default `/opt/node-tools/node_modules/playwright/index.mjs`, then a bare `playwright` import). Exit 0 all pass, 1 any failure, 2 site unreachable or bad arguments. There are 13 cases: boot, hover, click tour and stop, full tour, scroll past and reset, keyboard, reduced motion, no WebGL, stop during drive-out, skip control, scrollbar takeover, return to bay and inert, fold. Last run (Chromium, SwiftShader): 25 passed, 0 failed, 1 skipped (phone hover). WebKit rows skip cleanly when it is not installed (`npx playwright install webkit`).

## Open questions for the owner

1. `heliotech-car.glb` is called "Classified" on the cars page, and its showcase copy (1700 W, carbon bulkheads) matches the Classified car. The garage labels it "Classified", following the owner's message. Which is right?
2. The `#vehicle` showcase always shows that same car, even when the Cruiser is picked. Should picking the Cruiser show a Cruiser showcase? That needs a real Cruiser model and copy.
3. The Cruiser in the garage is a stylized Blender model built from photos, not CAD.
4. Which end of the Classified CAD is the nose? We assumed the blunt end.
5. The auto-tour after a click (about 25 s, skippable) is our reading of "it'll come out and do the rotations and the text, then go down".
6. Follow-up: share one three.js chunk between the podium and the garage (three ships 0.183 in the import map and 0.187 in the garage bundle).
