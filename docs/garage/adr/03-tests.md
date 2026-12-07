# ADR 03: Automated garage behaviour tests

Status: accepted

## Context

The garage (`js/garage.js` plus `createGarage` in `js/src/garage-scene.js`) has behaviour that is easy to break and slow to check by hand: lazy boot, raycast hover, a drive-out followed by a scripted 19 s scroll tour, tour cancellation by wheel, touch, key or pointer, a reset when the garage leaves the viewport, keyboard access, reduced motion, and a static poster fallback without WebGL. It has to work in Chromium and in Safari, on phones and on desktops.

Constraints:

- The site is static. There is no `package.json` at the root, no build step for tests and no CI yet. Playwright 1.63 is preinstalled as a library at `/opt/node-tools/node_modules/playwright`.
- This sandbox has no GPU. Chromium renders WebGL through SwiftShader, at about 350 ms per frame for the 1440x774 desktop canvas and about 67 ms per frame on the phone canvas.
- WebKit cannot be installed here because the download is blocked. The suite will be run on the owner's Mac, where it can be installed.
- Another agent edits the scene, models and posters while the tests are written, so the tests must not depend on where the cars or labels are drawn.
- Production timing must not change for the tests.

## Decision

A plain Node ES module runner, `node tools/garage/tests/run.mjs [--browser chromium|webkit|all] [--case 1,3] [--size desktop|phone]`, with no `@playwright/test`.

- **Files.** `run.mjs` handles arguments, launches browsers, runs the matrix, prints a PASS/FAIL/SKIP table and sets the exit code (0 when all pass, 1 on any failure, 2 when the site is unreachable or the arguments are wrong). `cases.mjs` holds the nine cases. `lib.mjs` holds the helpers.
- **Matrix.** Every case runs in Chromium and WebKit at desktop (1440x900) and phone (390x844, `isMobile`, `hasTouch`, DPR 3). Each case gets a fresh browser context. Chromium is launched with `--use-gl=angle --use-angle=swiftshader --enable-unsafe-swiftshader`.
- **WebKit skip.** If `webkit.launch()` fails because the executable or its host dependencies are missing, every WebKit row is reported as SKIP with an install hint. Any other launch error is a FAIL. Skips do not fail the run.
- **Observing without hooks into production.** An init script records every `class` and `data-picked` change on `#garage` with `performance.now()` timestamps, and wraps `requestAnimationFrame` so a test can tell when rendering has stopped and how long frames take. Nothing in production code is exposed for tests.
- **Errors.** Every case fails on any console error, page error, failed request or HTTP 4xx/5xx whose URL, message or stack mentions `garage`. Errors from blocked CDNs (jsdelivr, jspm) are ignored because they do not match.
- **Hover (case 2).** The test finds the car by scanning the stage with synthetic `pointermove` events (mouse type) and keeps the hit points for the Cruiser, so it does not care where the scene places cars or labels. It then moves the real mouse there and measures, inside the page, the time from the `pointermove` to `.is-hover` being added (limit 150 ms; measured under 1 ms, because the raycast runs synchronously in the handler). The car region is screenshotted once rendering is idle, before and after. At least 1% of its pixels must change (measured about 40%), and they must settle back after the pointer leaves. Hover is skipped on phone because touch has no hover.
- **Tour timing (cases 3, 6, 8).** Timing is measured inside the page from the moment `data-picked` is set. With a normal frame rate (under 34 ms per frame) the test enforces the 3 s limit for reaching `#vehicle`. With software GL it instead checks the script's own schedule: the tour starts within 650 ms plus 3 frames, and the lead-in takes 1400 ms plus 3 frames. Under SwiftShader the 650 ms timer and the 1.4 s lead-in are delayed by 350 ms frames, so a flat 3 s limit would only measure the sandbox's lack of a GPU.
- **Full tour (case 4).** It runs for real, with no shortened timing. The page clock could be faked, but that would also fake the frames three.js renders, and a test hook for shorter durations would mean changing production. The test waits up to 26 s for the tour to land on `#systems` (top minus the header height) and checks that `is-touring` is cleared. From samples taken inside `#vehicle` it checks that the linear showcase leg moves at the expected rate (span / 16 s, within 15%), that the whole tour takes 17 to 23 s, and that the garage resets afterwards. This costs about 22 s per size.
- **Stop gestures.** In case 3 the desktop sends a real wheel and the phone a real touch tap on a non-interactive point. Cases 5 and 9 dispatch the event inside the page at an exact moment (when `is-touring` appears, or 200 ms after the pick), because real input under SwiftShader arrives a frame or more late and would miss the window being tested.
- **WebKit keyboard.** If Tab does not reach the car buttons (Safari's default keyboard setting), the test retries with Alt+Tab, Safari's "every element" Tab.

## Alternatives considered

- **`@playwright/test`.** It would bring fixtures, retries, a trace viewer and HTML reports. Rejected for now: it is not installed and cannot be added to a site with no `package.json` without new tooling and a lockfile, and the runner must work in this sandbox with only the preinstalled library. The cases are plain async functions that take a browser and a size, so moving them into `test()` blocks later is mechanical.
- **Exposing the `garage` handle on `window` for tests.** It would allow direct calls to `garage.pick` and `garage.anchors`. Rejected because it changes production for the sake of tests. Synthetic `pointermove` events go through the real handler instead.
- **Faked clock (`page.clock`) to shorten the tour.** Rejected for the reason above (it also controls rendering). A test-only timing override was rejected because it changes production.
- **Pixel-perfect screenshot baselines.** Rejected. The scene is still being art-directed, and SwiftShader output differs from a real GPU. The hover test compares a region of the same run before and after, instead of comparing against a stored image.

## Consequences

- One command runs everything. Desktop plus phone in Chromium takes about 2.5 minutes, most of it the two real 19 s tours. Use `--case` and `--size` to iterate faster.
- WebKit coverage depends on the Mac run. The runner loads Playwright from `PLAYWRIGHT_MODULE`, then from `/opt/node-tools/...`, then from a bare `playwright` import. On the Mac, run `npm i -D playwright` in `tools/garage` (or point `PLAYWRIGHT_MODULE` at an installed `index.mjs`), then `npx playwright install webkit`, then `node tools/garage/tests/run.mjs --browser webkit`. WebKit uses Playwright's `isMobile` emulation, which is not real iOS Safari, so a manual check on a phone is still needed.
- With software GL the 3 s limit is checked as a schedule, not as wall-clock time. On a machine with a GPU the strict 3 s limit applies automatically.
- The poster check is strict: when the poster WebPs were missing (they 404'd before the poster tool ran), cases 1 to 8 failed on the garage 404. That was a real gap.

## Bug found and fixed

- **Case 9 (stop during drive-out)** failed in both sizes. `choose()` awaited a 650 ms timer before `runTour()`, and the cancel listeners were only added inside `runTour()`. A wheel or touch during the drive-out was ignored, and the page was then scrolled away from the user anyway. Fix in `js/garage.js`: the cancel listeners are armed in `choose()`, the 650 ms delay is a cancellable `pending` timeout that `stopTour()` clears, and `resetGarage()` waits while a tour is pending. Case 9 fails without the fix and passes with it.

## Known behaviour, not changed

- If a tour is cancelled while the garage is still on screen, the picked car stays out and both buttons stay hidden until the garage leaves the viewport, which then resets it. This matches the brief ("leaving the garage viewport resets the cars"). Case 5 covers it.
- `index.html` loads `js/garage.js?v=1`. Bump the version on deploy so cached copies pick up the fix.

## Done when

- [x] `node tools/garage/tests/run.mjs --browser chromium` passes every case at both sizes (hover skipped on phone).
- [x] `--browser webkit` skips cleanly with an install message, exit code 0.
- [x] Any bug fixed in `js/garage.js` is listed with the case that found it.

Last run (`--browser all`, 2026-12-06, Chromium with SwiftShader, exit 0, 17 passed, 0 failed, 19 skipped):

| browser  | size    | case                     | result | detail                                                                               |
|----------|---------|--------------------------|--------|--------------------------------------------------------------------------------------|
| chromium | desktop | 1. boot                  | PASS   | is-loading before view, garage is-live, canvas 1440x774                              |
| chromium | desktop | 2. hover                 | PASS   | hover in 0.2 ms, 40.6% px changed, cleared                                           |
| chromium | desktop | 3. click tour + stop     | PASS   | in #vehicle after 2980 ms (333 ms/frame), wheel stopped it at 14082                  |
| chromium | desktop | 4. full tour             | PASS   | #systems at 19.9 s, showcase 563/563 px/s                                            |
| chromium | desktop | 5. scroll past + reset   | PASS   | scrolled to #systems in 16 steps, nothing picked; picked+stopped car reset on return |
| chromium | desktop | 6. keyboard              | PASS   | Tab -> cruiser, Enter -> tour (2845 ms, 350 ms/frame), focus #vehicle                |
| chromium | desktop | 7. reduced motion        | PASS   | jumped to 6386 (#vehicle top), no tour, focus #vehicle                               |
| chromium | desktop | 8. no WebGL              | PASS   | is-static, poster garage-poster-wide.webp, tour in 1313 ms (17 ms/frame)             |
| chromium | desktop | 9. stop during drive-out | PASS   | wheel 200 ms after the pick kept the page at 12431                                   |
| chromium | phone   | 1. boot                  | PASS   | is-loading before view, garage is-live, canvas 585x690                               |
| chromium | phone   | 2. hover                 | SKIP   | touch device has no hover                                                            |
| chromium | phone   | 3. click tour + stop     | PASS   | in #vehicle after 2048 ms (67 ms/frame), touch stopped it at 12439                   |
| chromium | phone   | 4. full tour             | PASS   | #systems at 19.5 s, showcase 528/528 px/s                                            |
| chromium | phone   | 5. scroll past + reset   | PASS   | scrolled to #systems in 15 steps, nothing picked; picked+stopped car reset on return |
| chromium | phone   | 6. keyboard              | PASS   | Tab -> cruiser, Enter -> tour (2014 ms, 67 ms/frame), focus #vehicle                 |
| chromium | phone   | 7. reduced motion        | PASS   | jumped to 5538 (#vehicle top), no tour, focus #vehicle                               |
| chromium | phone   | 8. no WebGL              | PASS   | is-static, poster garage-poster-narrow.webp, tour in 1312 ms (17 ms/frame)           |
| chromium | phone   | 9. stop during drive-out | PASS   | touchstart 200 ms after the pick kept the page at 11506                              |
| webkit   | both    | 1-9                      | SKIP   | webkit not installed (install with `npx playwright install webkit`)                   |
