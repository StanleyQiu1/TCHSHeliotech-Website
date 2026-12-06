# ADR 06: Second independent critique of the garage

Status: proposed
Reviewer: critic 2 (Opus). I had no part in the build. I formed my own view before reading ADR 04 and 05.
Scope: `git log 24cfadc..HEAD` on `claude/garage` (4 commits, up to 21d3e41).

## Verdict: ship

Everything the owner asked for works. Clicking a car drives it out, nose first, and the scroll tour starts once the car has visibly left. The tour stops at each `#vehicle` step for about 5.4 s and ends at `#systems`. Scrolling past without clicking does nothing. Hovering a car or its label pulls the car forward on a near-critically damped spring. On touch devices, hover only happens on keyboard focus. Taking control back (wheel, touch, key, scrollbar, or the Skip button) stops the tour. If the garage is on screen when that happens, the car reverses into its bay. With reduced motion, a click jumps straight to `#vehicle`.

Rendering only happens on demand. On phones the reflection pass is off. Desktop DPR is capped at 1.5. The bundle in `js/garage-scene.js` matches a fresh esbuild of `js/src/garage-scene.js` byte for byte. I found no code comments and no pure white. The Ethnocentric title is outlined paths (`images/type/the-garage.svg`, no `<text>`). The label copy matches the results data on the page.

None of the findings below blocks shipping. Before merging, run the suite in WebKit on the owner's Mac and try the page once on a real iPhone. WebKit is still completely untested.

Evidence is in `/tmp/critic/out/`: Chromium with SwiftShader at 1440x900, 1024x768, 768x1024 and 390x844, made with `/tmp/critic/shots.mjs` and `/tmp/critic/mid.mjs`.

## Test run

`node tools/garage/tests/run.mjs --browser chromium` gave **25 passed, 0 failed, 1 skipped** (phone hover, as designed). The full tour reached `#systems` in 25 s, and each step was held for 5.3 to 5.5 s.

## Round-1 findings (ADR 04): status

| # | Finding | Status | Evidence / note |
|---|---|---|---|
| B1 | Classified parked and driving out sideways | fixed | `1440x900-1rest.png`: the Classified faces the camera nose first. `aim: 0` (garage-scene.js:57) |
| B2 | Drive-out barely seen | fixed | `390x844-mid-cruiser-1..3.png`: the car leaves the bay before the scroll starts. `onClear` fires at 70% (garage-scene.js:595), with a 2.5 s ceiling (garage.js:254) |
| B3 | Showcase shows the wrong car | deferred | Director's call |
| H1 | Tour too fast to read | fixed | Holds of 4.5 s plus drift, measured at 5.3 to 5.5 s. The holds are not scaled by word count, but Skip makes that acceptable |
| H2 | Cancelling with the garage in view gets stuck | fixed | `1440x900-8returning.png`, `-9returned.png`: the car reverses, the labels come back, and focus returns to the label |
| H3 | Tour fights scrollbar or other scrolling | fixed | Takeover check at garage.js:191 (test 11) |
| H4 | Hidden labels focusable; no stop control | fixed | `inert` plus the Skip pill. See N1 for a gap in how focus is handled |
| H5 | Labels below the fold at 1440x900 | fixed | Labels end at 700 and 714 of 900 (test 13) |
| H6 | Hard seam above "The vehicle" | fixed | `768x1024-1rest.png`: the fade into the heading band is smooth |
| M1 | Labels moved with left/top under a backdrop blur | fixed | Labels use `translate3d`, with a solid chip instead of the blur |
| M2 | Rendering cost per scroll frame | fixed | DPR 1.5, and the mirror pass is gated by `reflectDirty`. I checked whether a stale reflection shows after a scroll. The difference is limited to edge pixels (`refl-diff.png`) and is not visible |
| M3 | three.js shipped three times | deferred | Director's call |
| M4 | Focus stranded after the tour | fixed | Focus goes to `#systems` on completion, and to `#vehicle` or the label on cancel |
| M5 | `touch-action` blocked pinch-zoom | fixed | garage.css:41 |
| M6 | WebGL probe leaked a context | fixed | garage.js:316 |
| M7 | Label repeated itself; amber dot | fixed | Factual meta line, amber rule on hover and focus, 6 px radius |
| M8 | Classified looks like a plastic boat | partly | The physical materials help, but at every size it still reads as a small, open grey tub with green panels (`1024x768-1rest.png`, `390x844-1rest.png`). ADR 05 explains this as the open-cockpit CAD |
| M9 | Phone stage wasted | partly | The cars are bigger, but about 150 px of empty floor still sits under the labels at 390x844 (`390x844-1rest.png`). This is acceptable |
| L1 | Reduced motion read once | not fixed | garage-scene.js:328 still uses the boot-time value |
| L2 | Context restore never shows the canvas | not fixed | garage-scene.js:739-742. See N2, where this matters more now |
| L3 | Lenis branch | deferred | Director's call |
| L4 | Hover timid (no wheel spin) | not fixed | Optional polish |
| L5 | Uneven reflection across devices | not fixed | Optional polish |
| L6 | Little that says HelioTech | not fixed | Optional polish |
| Safari table | `svh` fallback | fixed | garage.css:37-38, 244-245 |
| Safari table | WebKit suite never run | not fixed | Still blocked here. Needs the owner's Mac |

## New findings, most severe first

### N1. Medium (a11y): clicking or tapping Skip loses focus and never runs the button's handler
Evidence: `/tmp/critic/shots.mjs` log. After a real click on `.garage-skip`, `document.activeElement` is `body.page-home` at every size. The `pointerdown` capture listener (garage.js:67-69) runs `stopTour` first. It focuses `#vehicle`, then sets `skip.inert = true` (garage.js:75). The mousedown that follows lands on an inert element, so focus falls back to `body`, and the Skip `click` listener never fires. The tour does stop. Pressing Enter or Esc on the keyboard still works (test 6). The cases that break are a screen-reader user on touch, and a mouse user who then presses Tab: the next Tab starts again at the top of the document.

| Before | After | Why |
| --- | --- | --- |
| The `pointerdown` capture handler cancels for every target, including Skip | Have `stopTour` return early when `event.target.closest('.garage-skip')`, so the Skip `click` handles it | One activation path for the control, and focus is set after the native focus step |
| `skip.inert = true` inside the same event | Or defer it: `requestAnimationFrame(() => { skip.inert = true; })`, then focus `#vehicle` | Focus does not fall back to `body` |

Add the check to test 10: `document.activeElement` must be `#vehicle` (or the label when the garage is in view) after a real click.

### N2. Low (robustness, iOS): a lost WebGL context during a return leaves the picks hidden
Evidence: garage-scene.js:579 (`step` returns when `lost`) and garage.js:112. `home()` only resolves from `step`, so if the context is lost while a car is driving back (iOS drops contexts when the tab goes to the background), `restore` never runs. `data-picked` stays set, the labels stay at opacity 0 and `inert`, and `busy` blocks clicks until the garage scrolls out of view. L2 makes it worse: after `webglcontextrestored` the section stays `is-static`.
Fix: in `home()` and `drive()`, when `lost` is set, place the cars at home and resolve at once. Add an `onRestored` option that swaps `is-static` back to `is-live`.

### N3. Low (Safari/macOS): `powerPreference: "high-performance"` switches dual-GPU Macs to the discrete GPU
Evidence: garage-scene.js:334. WebKit honors this hint, so on a dual-GPU MacBook opening the home page wakes the discrete GPU. That costs battery, and the switch can cause a brief stall. The scene is small and renders on demand, so it does not need the discrete GPU.
Fix: `powerPreference: "default"`, or leave the option out.

### N4. Low (Safari hardening): the tour uses `behavior: "instant"`
Evidence: garage.js:133. Current Safari supports it. A browser that does not know the enum value throws a `TypeError` inside the rAF frame, and the tour then hangs with Skip still showing. Fix: `window.scrollTo(0, top)`. `site.css` sets no `scroll-behavior`, so the two-argument form is already instant.

### N5. Low (copy/layout): the phone heading label leaves an orphan
Evidence: `390x844-1rest.png`, where it breaks as "PICK A CAR TO TAKE IT OUT, OR KEEP / SCROLLING".

| Before | After | Why |
| --- | --- | --- |
| `.garage-head .hx-label` wraps freely | `text-wrap: balance;` on the label, or shorter copy on phones ("Pick a car, or keep scrolling") | No one-word last line under the display title |

### N6. Low (layout): on phones the Skip pill sits over the showcase's bottom rail
Evidence: `390x844-4tour-skip.png`. The pill covers the middle of "FULL VEHICLE ... SCROLL TO EXPLORE". That rail also says "Scroll to explore" while the page is scrolling itself.

| Before | After | Why |
| --- | --- | --- |
| `bottom: max(20px, env(safe-area-inset-bottom))` | On phones (at most 720 px wide), `bottom: max(64px, calc(env(safe-area-inset-bottom) + 44px))`. Or fade the rail while `#garage.is-touring` is set | The control needs a clear field of its own, and the rail's instruction contradicts the tour |

### N7. Low (a11y): any key cancels the drive-out and the tour
Evidence: garage.js:67. Modifier and screen-reader chords (VoiceOver uses Ctrl+Option) stop the tour on the first keystroke, so a VoiceOver user cannot hear the step text while the page moves. The status line says "Press Escape or scroll to stop", which promises something narrower.
Fix: cancel on `keydown` only for Escape, Space, PageUp/PageDown, Home/End, the arrow keys and Tab. Ignore events where `event.ctrlKey || event.altKey || event.metaKey` is set.

## Notes (no action)
- I did not see the mid drive-out on desktop because SwiftShader takes 2 s per screenshot at 1440. The code path is the same one the phone captures show, and ADR 05 filmed it with a slowed clock.
- In the handoff captures, `#vehicle` shows "Loading vehicle" because this sandbox blocks the model-viewer CDN. That is not caused by the garage.
