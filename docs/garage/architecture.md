# Garage architecture

Compiled from ADRs 01 to 08 in `docs/garage/adr/`. Branch `claude/garage`.

## Overview

An interactive 3D garage sits on the vehicles page (`our cars.html`), between the page head and the first showcase. Two cars, the Cruiser and the Classified, are parked in bays. Hovering a car pulls it forward a little. Clicking one (or pressing Enter on its button) drives it out, then the page scrolls itself through that car's own showcase (rotations and text) and on to `#fleet`, then the car rolls back into its bay. Scrolling past without clicking does nothing. Any scroll, touch, key press or the "Skip tour" button stops the tour.

## Page and tour targets

The garage lives only on `our cars.html`; `index.html` has no garage markup, css or script. Each car button carries its targets as data attributes that `js/garage.js` reads when the car is picked:

| Car | `data-tour` (showcase) | `data-tour-end` (tour ends at) |
| --- | --- | --- |
| Classified | `#vehicle` (CAD car, `models/heliotech-car.glb`) | `#fleet` |
| Cruiser | `#chassis-story` (Cruiser chassis frame) | `#fleet` |

Fallbacks when an attribute is missing or does not match: the first `.vehicle-story`, and the element after that showcase. The tour logic is generic over `[data-model-step]` articles, and `script.js` builds one vehicle per `.vehicle-story`, so both showcases scroll and hold identically.

## Components

```mermaid
flowchart LR
  subgraph Page
    HTML["our cars.html section#garage"]
    CSS["css/garage.css"]
    Boot["js/garage.js (boot, tour, labels)"]
    Vehicle["#vehicle or #chassis-story showcase (model-viewer, steps)"]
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
  Reduced --> [*]: jump to the car's showcase, no tour, focus moves there
```

Reduced motion: no sway, no hover pull, the drive finishes in one frame, and a pick jumps straight to that car's showcase and focuses it.

## Asset pipeline

1. `build_garage.py` (Blender bpy 5.3) writes the bay GLB to a temp folder. Both cars come from the repo's own models (ADR 10).
2. `optimize.mjs` (gltf-transform, meshoptimizer) compresses them into `models/garage-bay.glb` and `models/garage-cruiser.glb`. For the Classified it reads `models/heliotech-car.glb`, decodes Draco, rotates z-up to y-up, simplifies to 15% of triangles (error 0.02) and writes `models/garage-classified.glb`, keeping material order.
3. esbuild bundles `js/src/garage-scene.js` into `js/garage-scene.js`.
4. `poster.mjs` boots the real bundle in headless Chromium and writes `images/garage/garage-poster-wide.webp` (1600x680) and `garage-poster-narrow.webp` (780x880). It prints the label anchors that `css/garage.css` uses as defaults.

## Performance budget (measured 2026-12-06)

| File | Bytes | Gzip |
| --- | --- | --- |
| `js/garage.js` (loads at once) | 15,581 | 4,018 |
| `css/garage.css` | 6,018 | 1,616 |
| `js/garage-scene.js` (lazy) | 671,148 | 171,083 |
| `models/garage-bay.glb` | 97,124 | 16,515 |
| `models/garage-cruiser.glb` | 71,896 | 22,591 |
| `models/garage-classified.glb` | 346,656 | 255,033 |
| poster wide / narrow (WebP) | 36,456 / 18,704 | not compressible |

Lazy payload on a wide screen: about 171 KB + 294 KB gzip, plus one poster. Targets set in ADR 02: GLBs under about 600 KB (515,676 B now), scene bundle under about 700 KB. Runtime: render on demand, desktop DPR cap 1.5, phone DPR cap 1.5 with no reflection pass and no shadow maps, no postprocessing, reflection at 0.35x and re-rendered only when something moved, labels moved with `transform` only.

## Accessibility

- Each car is a real button with a name and tagline; picks go `inert` while a car is out.
- A live status region announces the driving-out and tour state, including how to stop.
- "Skip tour" button appears during the tour, above the showcase bottom rail. Its own click stops the tour and moves focus to the showcase (or back to the car button when the garage is in view). Wheel, touch, scrollbar drags and the keys Escape, Space, PageUp, PageDown, Home, End and the arrows also stop it; other keys and any chord with Ctrl, Alt or Cmd do not, so screen-reader commands leave the tour running.
- After the tour or in reduced motion, focus moves to the showcase or `#fleet`.
- Reduced motion removes all movement. The palette has no pure white. Pinch-zoom stays allowed (`touch-action: pan-y pinch-zoom`).

## Scrolling and Lenis

`js/motion.js` (site-wide) exposes `window.HX`. When `HX.lenis` exists the tour drives it with `lenis.scrollTo(y, { immediate: true, force: true })` once per frame, so Lenis, ScrollTrigger and the `#vehicle` steps all see every position. Without Lenis (reduced motion, or no GSAP) the tour calls `window.scrollTo(0, y)`. A user takeover is any position the tour did not set: `scrollY` or the Lenis target differs from the last frame by more than 4 px, or Lenis has started its own smooth scroll. The input listeners (capture phase) stop the tour before Lenis handles the same wheel, so the user's scroll continues smoothly from where the tour was. On stop, Lenis is re-synced to the real position (`lenis.reset()` unless it is mid smooth scroll). The garage never calls `lenis.stop()`. Lenis only cancels wheel events (smooth wheel) and leaves touch alone (`syncTouch: false`), so taps on the canvas and labels are not blocked. The scroll parallax listens through `HX.onScroll`, falling back to a rAF-throttled window scroll listener.

## Hover hit-testing

Each rendered frame projects the 8 corners of a box around each parked car into normalized screen space. `pick()` is a point-in-rectangle test against those boxes (nearest centre wins), with no raycast. The stage listens to `pointermove` (ignoring `pointerType: "touch"`) and to `mousemove` as a fallback when no pointer event arrived in the last 100 ms and `(hover: hover) and (pointer: fine)` matches.

## Context loss

On `webglcontextlost` the scene stops rendering, parks every car (resolving drive and return promises, firing a pending `onClear`) and the section turns `is-static`, so the poster and labels are usable at once. On `webglcontextrestored` the section returns to `is-live` before the renderer resizes.

## Browser support and Safari

Needs WebGL or WebGL2; otherwise the poster stays. The probe releases its context. Contact shadows use canvas `shadowBlur`, which works in Safari. The labels have no `backdrop-filter` because it flickers over a live canvas in WebKit. The renderer asks for `powerPreference: "default"` so dual-GPU Macs stay on the integrated GPU. Springs integrate in 1/120 s sub-steps up to 250 ms per frame, so slow frames (WebKit, software GL) keep real-time motion instead of slow motion. WebKit has not been run in the build sandbox (download blocked); run the suite on a Mac and check a real iPhone by hand, since Playwright's mobile mode is not real iOS Safari. ADR 07 lists what the Mac run must confirm.

## Rebuild

From `tools/garage` (needs Node, Blender with `bpy`; `BLENDER_PYTHON` points at the Python that has it, default `python3`):

```
npm install
./build.sh
```

`build.sh` runs, in order: `build_garage.py` into a temp dir; `optimize.mjs` for the bay (ratio 1); `optimize.mjs "models/Cruizer Chassis Frame-compressed.compressed.glb" models/garage-cruiser.glb 0.015 y-up 0.01`; `optimize.mjs models/heliotech-car.glb models/garage-classified.glb 0.15 z-up 0.02`; esbuild (`--bundle --format=esm --minify --target=es2020`) into `js/garage-scene.js`; `node poster.mjs`. Then bump the `?v=` values in `our cars.html` and the scene import in `js/garage.js`.

## Test

```
node tools/garage/tests/run.mjs [--browser chromium|webkit|all] [--case 1,3] [--size desktop|phone]
```

Environment: `GARAGE_URL` is the site to test (default `http://localhost:3000/our%20cars.html`, so serve the site first); `PLAYWRIGHT_MODULE` is the path to Playwright's `index.mjs` (default `/opt/node-tools/node_modules/playwright/index.mjs`, then a bare `playwright` import). Exit 0 all pass, 1 any failure, 2 site unreachable or bad arguments. There are 14 cases: boot, hover, click tour and stop, full tour, scroll past and reset, keyboard, reduced motion, no WebGL, stop during drive-out, skip control, scrollbar takeover, return to bay and inert, fold, context loss. Stops are judged on the tour, not on zero movement: `is-touring` must clear, the page must settle within about 2.5 s, and any drift after the stop must fit the user's own input (160 px for a wheel, 12 px otherwise). "Render settled" means no draw call on the garage canvas for 300 ms (the init script wraps WebGL draw calls), since GSAP's ticker keeps `requestAnimationFrame` busy on every page. Last run (Chromium, SwiftShader, Lenis active): 27 passed, 0 failed, 1 skipped (phone hover). WebKit rows skip cleanly when it is not installed (`npx playwright install webkit`).

## Open questions for the owner

1. `heliotech-car.glb` is called "Classified" on the cars page, and its showcase copy (1700 W, carbon bulkheads) matches the Classified car. The garage labels it "Classified", following the owner's message. Which is right?
2. Resolved in ADR 08: Classified tours `#vehicle`, Cruiser tours `#chassis-story` (the Cruiser chassis frame).
3. The Cruiser in the garage is a stylized Blender model built from photos, not CAD.
4. Which end of the Classified CAD is the nose? We assumed the blunt end.
5. The auto-tour after a click (about 25 s, skippable) is our reading of "it'll come out and do the rotations and the text, then go down".
6. Follow-up: share one three.js chunk between the podium and the garage (three ships 0.183 in the import map and 0.187 in the garage bundle).
