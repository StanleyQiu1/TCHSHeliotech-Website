# ADR 01: Garage architecture

Status: accepted

## Context

The owner's brief for the home page: a 3D garage with two cars. Hovering a car drives it up a little. Clicking a car drives it out and triggers the existing scroll showcase in `#vehicle` (the rotating model and its text), then the page carries on. A visitor who just scrolls past must get past the garage without being caught by it. The two cars are the Cruiser and the Classified.

Constraints: the site is plain HTML, CSS and vanilla JS on Cloudflare Pages with no build step for the site itself. The garage must load fast, be safe on phones, honor reduced motion, work in Safari, and stay out of the redesign thread's files (`js/site.js`, `css/site.css`, `js/script.js`).

## Decision

- **three.js 0.187, bundled and lazy-loaded.** `js/src/garage-scene.js` is bundled by esbuild (ESM, minified, es2020) into `js/garage-scene.js`. The small boot module `js/garage.js` imports it only when `#garage` is within 900 px of the viewport. Nothing from three.js is fetched before that.
- **Blender-authored models.** `tools/garage/build_garage.py` (Blender bpy 5.3) builds the bay and a stylized Cruiser from photos. The Classified is the team's CAD `models/heliotech-car.glb`: Draco decoded, uprighted (z-up), simplified, and meshopt-compressed to `models/garage-classified.glb`. Its material order is kept, because the showcase and the garage both colour materials by index.
- **Render on demand.** A still garage draws no frames. Hover, sway, drive, scroll parallax and resize ask for one.
- **HTML buttons over the canvas.** Each car has a real `<button>` label positioned from the projected anchor. Keyboard, screen readers and touch use these. The canvas also takes clicks and hover through a raycast.
- **Posters as fallback.** `images/garage/garage-poster-wide.webp` and `-narrow.webp`, rendered by the real scene, show while loading and stay when WebGL is missing or the context is lost. The buttons still work and the tour still runs.
- **Auto-tour by scrolling.** After a click the page scrolls itself through `#vehicle` and on to `#systems`. It uses `window.HX.lenis.scrollTo` when Lenis is present and `window.scrollTo` otherwise, and any user input cancels it.
- **File boundaries.** The garage owns `section#garage` in `index.html`, `css/garage.css`, `js/garage.js`, `js/src/garage-scene.js`, `js/garage-scene.js`, `models/garage-*.glb`, `images/garage/`, `tools/garage/` and `docs/garage/`. It reads the showcase markup (`[data-model-step]`, `#vehicle`, `#systems`) but edits none of the redesign files.

## Alternatives considered

- **model-viewer.** Already used by the showcase. Rejected: it shows one model, with no multi-object scene, no custom motion for two cars and a bay, and no raycast hover.
- **React Three Fiber.** Rejected: the site has no build system and no React, and adding both for one section is far out of proportion.
- **Draco for the garage models.** Rejected: the decoder is extra weight and a second fetch. Meshopt decodes in a few KB and the files are small enough.
- **A pinned scroll section instead of a click handoff.** Rejected: it would catch visitors who only want to scroll past, and the brief says a click starts the showcase.
- **CSS-only fallback (no 3D).** Rejected as the main design, kept in spirit as the poster fallback for devices without WebGL.

## Consequences

- three.js ships more than once: the garage bundle carries 0.187, while `index.html` already loads 0.183 through its import map for the showcase and the podium. Open follow-up: share one chunk.
- The garage needs a build step (`tools/garage/build.sh`) even though the site has none. Built outputs are committed.
- Cache busting is manual: bump the `?v=` on `garage.js`, `garage-scene.js` and `garage.css` when they change.
- The `#vehicle` showcase always shows the same CAD car, whichever garage car is picked.
- Open questions for the owner are listed in `../architecture.md`.
