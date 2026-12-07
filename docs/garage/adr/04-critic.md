# ADR 04: Independent critique of the garage

Status: proposed
Reviewer: critic (Opus), fresh eyes, no part in the build
Scope: `git log 24cfadc..HEAD` on `claude/garage` (index.html `#garage`, css/garage.css, js/garage.js, js/src/garage-scene.js, tools/garage/*, models/garage-*.glb, images/garage/*)

## Verdict: needs_work

The engineering base is solid. Rendering is on demand, the phone path is cheap, there is a poster fallback, a lazy boot, a 9-case Playwright suite (all Chromium cases pass, phone hover skipped as expected), no code comments, and no pure white. Three things still go against the owner's brief. The Classified drives out sideways. The drive-out is barely on screen before the page scrolls away. Whichever car you pick, the showcase shows the same car. Behind those are a tour that is too fast to read, a garage that gets stuck when the user takes control back while still in it, and some composition problems.

Evidence screenshots are in `/tmp/crit/` (made with `/tmp/crit/shots.mjs` and `/tmp/crit/drive.mjs`, Chromium with SwiftShader). `drive.mjs` stubs `window.scrollTo` so the drive-out can be filmed in place.

## Findings, blockers first

### B1. Blocker: the Classified is parked sideways and drives out sideways
Evidence: `/tmp/crit/d-view.png`, `/tmp/crit/dd-classified-1.png`, `/tmp/crit/dd-classified-3.png`. The Cruiser shows its front three-quarter, but the Classified shows a full side view with its pointed nose toward the center. On drive-out it slides toward the camera at a right angle to its long axis, like a crab. `fitCar` (garage-scene.js:221-236) rotates by 90 degrees only when `size.x > size.z`. After `optimize.mjs ... z-up` the Classified's long axis already passes that test the wrong way, and `CARS[1].turn` is 0.
Fix: set `turn` on the Classified (try `-Math.PI / 2`, check it, and flip the sign if the nose ends up pointing back). Then add a heading assertion: the nose's projected position must move toward the camera during `drive()` (see the test proposals).

### B2. Blocker: the drive-out is hardly seen
Evidence: garage.js:154-158 starts the scroll 650 ms after the click. EXIT_SECONDS is 1.8 and the exit curve is `t*t*(1.6-0.6t)` (garage-scene.js:519). At 650 ms the car has covered about 18% of its path, and then the 1.4 s lead-in scrolls the garage out of view while the car is still at the shutter. `/tmp/crit/d-drive1.png` already shows the page past the garage. Some of that is SwiftShader latency, but the arithmetic holds on a real GPU too. The owner's "it'll come out" is the payoff of the whole section, and it is cut off.

| Before | After | Why |
| --- | --- | --- |
| Tour starts on a fixed 650 ms timer | Start the tour when `drive()` reaches about 70% (have `drive` resolve early, or add an `onClear` callback), with a 1.2 s ceiling | The payoff has to land before the camera leaves |
| Exit 1.8 s with ease-in from rest | 1.1 to 1.3 s, ease-in for the first 40%, then hold speed | A shorter, punchy exit reads as "driving out", and the scroll can start sooner |
| Lead-in `easeInOut` over 1.4 s, starting while the car is mid-frame | Lead-in begins as the car passes the camera plane, so the car "pulls" the page down | Continuity from car motion to scroll motion (spatial consistency) |

### B3. Blocker (owner decision): the car you pick is not the car you see
Evidence: `#vehicle` loads `models/heliotech-car.glb`, which is the same source as `garage-classified.glb` (build.sh line 9). Pick the Cruiser and the tour shows the Classified rotating. The brief says "If they click a car, it'll come out and do the little rotations and the text", which means the picked car.
Fix: pass the choice through. For example `document.querySelector('#car-model').dataset.modelSrc`, or a `garage:pick` CustomEvent that script.js listens for, so the viewer switches to a Cruiser showcase GLB (derive one from the Cruiser build, or from `Cruizer Chassis Frame-compressed.compressed.glb` once optimized below 1 MB) before the lead-in finishes. If the owner only wants one showcase car, the Cruiser label must not promise a tour. Ask him; do not guess.

### H1. High: the tour is too fast to read
Evidence: `.vehicle-story` is 1100vh with 4 story steps (index.html:387-456). A linear 16 s leg gives each step about 3.2 s on screen, and each panel has about 35 to 45 words, which takes about 10 s to read.

| Before | After | Why |
| --- | --- | --- |
| One linear 16 s leg through `#vehicle` | Per step: ease to the step's center (0.8 s), hold 4 to 5 s, move on. Derive the holds from `[data-start]`/`[data-end]` | "Do the text" means the text is readable; dwell gives the rotations a beat as well |
| Fixed durations | Scale each hold by the panel's word count (about 250 ms per word, min 3 s) | Matches reading time |

### H2. High: taking control back inside the garage leaves it stuck
Evidence: garage.js `stopTour` resets only `if (!inView)`. ADR 03 records this as known behavior. When a user clicks and then nudges the wheel or presses a key while the garage is still on screen (the most natural way to take control back), the car is gone, both labels are hidden (`.garage[data-picked] .garage-pick` gets opacity 0) and `busy` blocks hover. Nothing can be done until the user scrolls away and back.
Fix: when the tour is cancelled with the garage in view, call `garage.reset()` with a reverse spring (the car rolls back into its bay along the same path, which keeps the spatial story), clear `data-picked`, and set `busy = false`. Change case 5 to expect this.

### H3. High: the tour can fight the user's scrolling
Evidence: garage.js:46-51 cancels only on `wheel`, `touchstart`, `keydown` and `pointerdown`. Dragging the scrollbar (no pointerdown reaches the document in Chromium or WebKit), middle-click autoscroll, find-in-page and trackpad momentum that started before the click all go undetected, so `scrollToY` drags the page back every frame.
Fix: remember the last `top` the tour wrote. On each frame, if `Math.abs(window.scrollY - lastTop) > 4`, call `stopTour()`. This catches every input source and keeps the event listeners as a fast path.

### H4. High (a11y): hidden labels stay in the tab order, and there is no visible way to stop
Evidence: picks are hidden with `opacity: 0; pointer-events: none` (garage.css:171-175) but are still focusable. `is-touring` has no visual treatment in any CSS file. The status text ("Showing the vehicle tour") does not say how to stop. The tour moves content for about 20 s.
Fix: give the picks `inert` (or `disabled`) while `data-picked` is set. Add a "Stop tour" pill (Lexend Exa label, amber background with ink text, 44 px tall, fixed at the bottom center) that shows with `is-touring`, gets focus when the tour starts, and responds to Esc. Change the status text to "Cruiser is driving out. Touring the vehicle. Press Escape or scroll to stop."

### H5. High (design): at 1440x900 the labels are below the fold and the stage is top-heavy
Evidence: `/tmp/crit/d-view.png`. With the heading in view, the picks sit at y 855-911, cut by the fold. The top 25% of the stage is ceiling and fixture rails. On hover the label moves further down with the car (`/tmp/crit/d-hover-classified.png`).

| Before | After | Why |
| --- | --- | --- |
| `.garage-stage` height `clamp(420px, 56.25vw, 86svh)` plus about 260 px of head | `min(56.25vw, calc(100svh - var(--header-h) - 120px))`, and cut `padding-top` to `clamp(48px, 6vw, 96px)` | Heading, both cars and both labels fit in one 900 px viewport |
| Camera `lookY 1.0`, `height 1.6` | Raise lookY to about 1.25 and pull `frame.width` in about 8% | Less dead ceiling, bigger cars |
| Label anchor moves with the hover pull | Anchor the label to `home`, not the rig | The pick target should not run away from the pointer |

### H6. High (design): hard seam between the garage and "The vehicle"
Evidence: `/tmp/crit/p-view.png` (y about 645) and `/tmp/crit/dd-classified-1.png` (y about 773). The stage `::after` fades into night, and then the cobalt `hx-head` band starts on a hard horizontal edge. That edge is where the handoff happens, and it is the most visible line in the section.
Fix: end the garage with a gradient from `--night` into the color the next block starts with (deep cobalt `#0A2472`), across about 160 px below the stage. Or move the "The vehicle" header onto night and let `#vehicle` bring in the cobalt.

### M1. Medium (perf): labels move with `left`/`top` every frame, under a backdrop blur
Evidence: garage.js:36-44 writes `--gx`/`--gy`, which feed `left`/`top` (garage.css:97-98), on every rendered frame (hover, sway, drive, scroll). That forces style, layout and a `backdrop-filter: blur(8px)` re-blur over a WebGL canvas that is also changing. WebKit is known to be slow and to flicker with backdrop-filter over canvas.

| Before | After | Why |
| --- | --- | --- |
| `left: var(--gx); top: var(--gy)` | `left:0; top:0; transform: translate3d(calc(var(--gx-px) - 50%), var(--gy-px), 0)`, with px set from JS | Compositor only, no layout |
| `backdrop-filter: blur(8px)` over a live canvas | A solid `rgba(6,20,63,.86)` chip; keep blur only under `@supports` and not in Safari, or drop it | The canvas changes every frame, so the blur is recomputed every frame; the opaque chip reads the same on night |

### M2. Medium (perf): desktop renders twice at DPR 2 on every scroll frame
Evidence: garage-scene.js:455 caps desktop DPR at 2. The Reflector doubles the draw on every frame. `setScroll` (garage.js:199-207) asks for a frame on every scroll tick while the garage is in view. At 1440x810 and DPR 2 that is about 2880x1620 plus a reflection pass for every scroll frame, which will drop frames on integrated-GPU laptops. A `window` scroll listener is also the pattern the taste skill bans.
Fix: cap desktop DPR at 1.5, or adapt (drop to 1.25 if frame time is over 20 ms). Drive the scroll parallax with an IntersectionObserver threshold list, or drop it; its effect is tiny (`view.scroll * 0.4` units).

### M3. Medium (perf): three.js ships three times
Evidence: `js/garage-scene.js` bundles three 0.187 (669,888 B, 171 KB gzip). index.html also loads three 0.183 through the import map (for model-viewer-effects), and model-viewer carries its own copy.
Fix: mark `three` as external in esbuild (`--external:three`) and pin tools/garage to 0.183 so the bundle resolves through the existing import map. Expect the bundle to drop to about 20 KB gzip. Alternatively, load the garage only after `#vehicle` has booted.

### M4. Medium (a11y): focus after the tour is stranded
Evidence: garage.js:124-128 focuses `#vehicle` at the start. The tour ends at `#systems`, so the next Tab goes into the focusable `model-viewer` (camera-controls) and scrolls the page back up into the showcase.
Fix: when the tour completes, move focus to the `#systems` heading (`tabindex=-1`, `preventScroll`). When it is cancelled, leave focus where the user took control.

### M5. Medium (Safari/iOS): `touch-action: pan-y` on the stage blocks pinch-zoom
Evidence: garage.css:30. The stage is up to 86svh tall, so on a phone most of the screen refuses pinch-zoom (WCAG 1.4.4 and user expectation).
Fix: `touch-action: pan-y pinch-zoom;`.

### M6. Medium (Safari): the WebGL probe leaks a context
Evidence: garage.js:209-215 creates a throwaway WebGL2 context and never releases it. WebKit limits live contexts and logs "too many active WebGL contexts" once model-viewer, the probe and the garage add up.
Fix: after probing, `context.getExtension('WEBGL_lose_context')?.loseContext()`. Or skip the probe and let `createGarage` throw into the existing catch.

### M7. Medium (design, label): the label repeats itself and carries an amber dot
Evidence: the buttons read "Cruiser, Cruiser Division" (the accessible name says it twice). The amber `::before` dot is decoration, not state.

| Before | After | Why |
| --- | --- | --- |
| Name "Cruiser", meta "Cruiser Division" | Name "Cruiser", meta a real fact from the page: "2 division titles" (from `.hx-spec`), and for the Classified whatever the owner gives | Specific to this team, not filler |
| 6 px amber dot that scales on hover | Remove it; on hover and focus put a 2 px amber rule along the bottom edge, `transform: scaleX(0 to 1)` over 180 ms ease-out from the left | One motivated accent; the dot is a stock AI tell |
| Border radius 2 px | Match the site's button radius (the header pills are rounder) | Shape consistency lock |

### M8. Medium (design): the Classified looks like a plastic boat
Evidence: `/tmp/crit/d-view.png`, `/tmp/crit/m-view.png`. A pale grey body with green and cyan patches and glowing cyan wheels (the showcase palette has `#75c9ee` and `#a9def4` on the wheels), sitting at the edge of its light pool next to the shelving. At phone size it reads as a bathtub. Once B1 is fixed and it faces out, the silhouette will improve, but:
Fix: keep the palette (it matches the showcase, which is correct for the handoff), but darken the wheels and tires to ink `#06143F`, lower `envMapIntensity` on the pale body to about 0.35, and move its key light and pool to the model's real center so it sits in light like the Cruiser.

### M9. Medium (design): the phone composition wastes the stage
Evidence: `/tmp/crit/m-view.png`. The cars are about 110 px wide, and about 45% of the 690 px stage is empty ceiling or floor.
Fix: phone stage height about `100vw + 120px`, `FRAMES.narrow.width` from 8.0 down to about 6.8, and `lookY` about 0.9 so the cars fill the middle half. Keep the labels under the cars.

### L1. Low: reduced motion is read once
garage-scene.js:398 uses `options.reducedMotion` from boot. A change at runtime is honored by garage.js but not by the scene springs, sway or parallax. Fix: subscribe to the `change` event and pass a setter.

### L2. Low: context restore never shows the canvas again
`onLost` swaps `is-live` for `is-static` (`display:none`), and `webglcontextrestored` calls `resize()` on a canvas that is not displayed. Fix: add an `onRestored` callback that puts `is-live` back.

### L3. Low: dead Lenis branch
garage.js:64-66 checks `window.HX.lenis`, but nothing on the site defines it. Remove it, or guard it with a test that runs with a Lenis stub. The commit message says "Lenis-aware".

### L4. Low (polish): the hover is correct but timid
The pull is 0.6 m (about 20 px at 1440), with no wheel spin and no light change. Add wheel rotation proportional to the pull distance (the wheels are separate nodes on the Cruiser) and raise the headlight emissive from 0.85 to 1.0 on hover. Both are cheap, and they make it read as driving rather than sliding. Keep the spring near critical damping (`2*sqrt(170) = 26`; 24 is fine).

### L5. Low (design): the reflection is uneven across devices
Desktop: a legible mirror of the Cruiser, so the floor reads as wet (`/tmp/crit/dd-classified-1.png`). Phone: no reflection at all. Fix: desktop `reflectivity` from 0.4 to about 0.28, with a fade over about 1.5 m from the contact point (multiply by `exp(-distance * k)` in the shader using `vReflect` depth), so both devices land on "polished concrete".

### L6. Low (design): little that says HelioTech
The bay is a well-made generic night studio. The amber pillar slit is the one signature detail. Add cues that are specific to the team: the division name stenciled on each bay floor as part of the floor texture (Lexend Exa, amber at 35%), the deferred "Temple City" livery on the Cruiser, and the team mark on the back wall as a lit sign (solid shapes, not line art).

## Safari and WebKit risk summary

| Item | Risk | Note |
| --- | --- | --- |
| `scrollTo({behavior:"instant"})` | Low | Supported in Safari 15.4 and later; `site.css` sets no `scroll-behavior`, so no conflict |
| `focus({preventScroll:true})` | Low | Safari 15 and later |
| `backdrop-filter` over a live canvas | Medium | See M1 |
| WebGL context count | Medium | See M6 |
| `svh` units | Low | Safari 15.4 and later; older versions drop the clamp, so add a `vh` fallback line before it |
| `touch-action` | Medium | See M5 |
| Dynamic `import("./garage-scene.js?v=2")` | Low | Fine. Consider `<link rel="modulepreload">` when the observer fires at 900 px |
| WebKit suite | High | Never run (WebKit is not installed here). Run `--browser webkit` on the owner's Mac before merging, and check by hand on a real iPhone |

## Test run

`node tools/garage/tests/run.mjs --browser chromium`: 17 PASS, 1 SKIP (phone hover), 0 FAIL. Output in `/tmp/crit-tests.txt`.

Not covered by the suite:
- The direction a car travels relative to its heading (B1 would pass every test today).
- Whether the drive-out is visible before the scroll starts (B2).
- That the showcase shows the picked car (B3).
- Cancelling while the garage is in view restores the picks (H2; case 5 currently asserts the stuck state).
- Scrollbar drag or any scroll that did not come from a listened-for event (H3).
- Hidden picks are not focusable, and there is a stop control (H4).
- Labels are inside the stage and inside the first viewport when the heading is at the top (H5).
- Clicking or tapping the car on the canvas rather than the label, on touch.
- WebKit (all 9 cases skipped), orientation change and resize during a tour, context loss and restore, and reduced motion toggled at runtime.
- Budgets: bundle bytes, GLB bytes, draw calls, DPR.

## Lint rule and test proposals

1. **Heading test.** Call `drive(id)` and sample `anchors()` and the rig's world position over 3 frames. Assert that the movement vector is within 15 degrees of the rig's forward (+Z local). This catches B1 for any future model.
2. **Payoff test.** At the first frame where `scrollY` changes after a pick, assert that the picked car's projected anchor has moved at least 40% of the way to leaving the frame, using the drive progress the scene reports.
3. **Handoff identity test.** After a pick, assert that `#car-model` `src` (or the agreed event) matches the picked id.
4. **Takeover test.** Pick, wait 300 ms, call `window.scrollBy(0, 50)` (no input event), and assert that the tour stopped within 2 frames. Then assert that the picks are visible, focusable and not `inert` while the garage is in view.
5. **Focusability lint.** In every case, assert that no element with computed `opacity: 0` or `visibility: hidden` inside `#garage` is in the tab order. Make this a shared post-condition.
6. **Fold test.** At 1440x900, 1024x768, 768x1024 and 390x844, with `.garage-head` at the top under the header, assert that both `.garage-pick` rects are fully inside the viewport and inside `.garage-stage`.
7. **Budget check in build.sh.** Fail if `js/garage-scene.js` gzip is over 60 KB (after M3) or over 180 KB (before it), if any `models/garage-*.glb` is over 400 KB, or if `renderer.info.render.calls` after the first frame exceeds a stored baseline plus 10%.
8. **Layout-per-frame lint.** Grep `js/garage.js` for `style.setProperty` and `.style.(left|top|width|height)` inside `onFrame` or rAF paths. Allow transforms only.
9. **Palette lint.** Scan `css/garage.css`, the scene source and `build_garage.py` for hex colors, and fail on any color that is not in the owner palette, the documented showcase palette, or an explicit allowlist. Fail on `#fff`/`#ffffff`/`white` as a color value (the `white-space` property excluded).
10. **No-comments lint.** Fail on `//`, `/*` or `#` comments in the garage JS, CSS, Python and shell files, excluding GLSL preprocessor lines (`#ifdef`, `#include`, `#endif`, `#else`) and shebangs.
11. **Touch-action lint.** Fail on any `touch-action` value that is not `auto` and does not include `pinch-zoom` (M5).
12. **WebGL probe lint.** Any `getContext("webgl` outside the scene must be followed by a `loseContext()` call in the same function (M6).
13. **Seam check.** Screenshot 40 px either side of `.garage` bottom and of the next block's top, and assert that the mean colors differ by less than a small delta E (H6).
14. **Reading-time check.** For each `[data-start]` step, assert that the tour keeps it active for at least 250 ms per word (H1).
