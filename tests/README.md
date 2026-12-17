# Site tests

Run these after every change to the site. They check that everything still works and still looks the same.

## Run everything

```bash
cd tests && npm test
```

The first time on a new machine, run `npm install` in this folder first.

This one command runs three suites:

1. **Unit tests** (`unit/`): the reel physics and the Cruizer podium choreography.
2. **Browser tests** (`e2e/`): every page in Chromium and WebKit (Safari's engine), each at three sizes: desktop (1440x900), narrow window (700x900, mouse) and phone (390x844, touch).
3. **Garage tests** (`tools/garage/tests/`): the garage pick, hover, tour and hand-over cases.

The run takes about 15 minutes. For a quicker check that uses only Chromium at desktop size (about 3 minutes), run:

```bash
cd tests && npm run quick
```

The tests start their own server on port 3100, so the preview server on port 3000 can keep running.

## What the browser tests check

| File | Checks |
| --- | --- |
| `e2e/pages.spec.mjs` | Every page loads with no script errors, failed requests or 404s. After a full scroll there is no sideways overflow, no broken image, no image without alt text, no em dash and no body copy set in Lexend. The menu opens, lists the pages and closes on Escape (desktop checks the inline links instead). The reveal footer stays still and ends at the bottom of the window. Every local link, image, script and model the pages point to exists. |
| `e2e/features.spec.mjs` | The loader plays on the first visit and gets out of the way, and is skipped later in the same tab. The home featured reel steps with arrow keys and with a sideways wheel, and a sideways wheel never scrolls the page or goes back. The Cruizer podium goes live. The 3D model viewers load (home, and both cars from the garage). The garage boots live. The team subteam rows fold out on desktop. Page links cover, navigate and reveal the next page. |
| `e2e/visual.spec.mjs` | Screenshots of every page at the top of each section, compared with saved baselines. Canvases, videos and 3D viewers are masked because they move by design; the feature tests cover them instead. |

## Screenshot baselines

The baselines live in `e2e/__screenshots__/` on this Mac only (they are too large for git). The first run writes them. After a change that is meant to change how a page looks:

1. Run `npm test` and confirm that only the pages you meant to change fail.
2. Open the report with `npm run report` and check the expected, actual and diff images.
3. Accept the new look with `npm run update-shots`.

## Speed

```bash
cd tests && npm run perf -- <label>
```

This measures every page cold, with a 20 Mbps, 40 ms connection (the phone run also slows the CPU 4x), and scrolls every page in Chromium and WebKit while it records frame times. The results go to `perf/results/<label>.json`. `perf/results/before.json` is the baseline from before the speed pass.

Set `RUNS=5` for steadier numbers, or `PAGES=index,cars` to measure only some pages.

## Notes

- WebKit logs "ResizeObserver loop completed with undelivered notifications" on some pages. The tests ignore that message, because browsers report it as a warning and it does not break the page.
- The tests open each page with the intro already seen and with the full (not lite) network mode, so the results do not depend on the speed of the test machine. The loader test turns the intro back on.
