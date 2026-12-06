# 03c1 Critic review: Our cars page

Date: 2026-12-06. Reviewed worktree `/home/claude/work/wt/cars`, branch `pages/cars`, commit `b7c8f03`, served on port 8833. Review only. No page files were edited.

Lenses: design-review, impeccable (critique and audit; its context launcher failed with permission denied, so the project context was read directly), design-taste-frontend, emil-design-eng, apple-design.

## Verdict

**7.5 / 10 against home. Fix, then ship.** No P0s. The page uses the shared shell, its tours match home exactly, and the Huxley-style fleet rows are the strongest new work on any inner page so far. Three P1s hold it back: the story labels drift from home's casing, one amber label fails contrast, and the team's best fact sits in a cramped spec cell. A fourth P1 (the tours under reduced motion) comes from home and needs a shared fix in script.js.

## Evidence

- `node tools/pages/check.js "http://localhost:8833/our%20cars.html"`:
  - desktop PASS `{"errors":[],"overflow":0,"broken":[],"lexendBody":[],"emdash":[],"missingAlt":[],"headerMismatch":0}`
  - phone PASS (same result)
- Screenshots from `shots.js`: `/tmp/cars-critic/s-d-00..34.png` and `s-m-00..33.png`. Contact sheets: `/tmp/cars-critic/d-*.png` and `m-*.png`.
- My own script is `/tmp/cars-critic/scripts/interact.js` (plus `jump.js`). Its outputs are `/tmp/cars-critic/i-*.png`. It covered:
  - Hover: the spec "Tour in 3D" cell does its stepped tint wipe and switches its text to ink. The jump links and the amber button hover correctly (`i-hover-sheet.png`).
  - Focus order: skip link, nav, 3 jump links, 2 "Tour in 3D" links, "The team", then the footer. Every stop has a 2px solid outline.
  - Reduced motion: `cars-js` is not added, the wipe pseudo-elements are `display:none`, the cover clip is `inset(0%)` and the title glyphs show at full opacity (`i-rm-top.png`, `i-rm-fleet.png`). Each tour is still 9900px of scroll (finding 4).
  - Scroll: the cover `--g` goes 0.29, 0.90, 1.00 at scrollY 0, 300 and 700. The fleet reveal reads `inset(0)`, then not yet in view at top=700, then wiped to `inset(0 0 0 100%)` with the image at scale 1.002 (`i-scroll-sheet.png`). The tour steps go 1000, 0100, 0010, 0001 at progress .1, .35, .6 and .85.
  - 1024, 1100, 1180 and 1280px: no overflow, no truncation and no overlapping text boxes. The jump links stay one line at 44px. The Result value wraps to 3 lines at every width (`i-widths.png`).
  - Phone: no tap target in main is under 44px.
- Tour markup was compared with script.js and home's `#vehicle`. The ids `car-model` and `chassis-model`, `data-model-src`, `.model-placeholder` (strong, p, code), `[data-model-step]` with start and end, `.vehicle-topbar span:last-child` and `.vehicle-bottom span:first-child` all match. The chassis `data-model-src` equals `VEHICLE_CONFIGS["chassis-model"].candidates[0]`, so the file is not loaded twice. The head script stack (es-module-shims, importmap, model-viewer-module 4.4.0, effects 1.5.0) and the effect-composer match index.html. Home's `orientation` attribute is missing here, but script.js sets the orientation from its config, so nothing breaks. The 3D models could not be rendered because the CDN is blocked in this sandbox.
- Rules: no comments in the HTML, CSS or JS, no hex colour outside the palette (the one exception is `#8fb8f0`, the outline colour copied from home), no font files committed, no em dashes, no `:has()`, and `.et` uses the shared mask.

## Findings

### P0
None.

### P1

1. **Story labels are sentence case, but home's are uppercase.**
   - Seen: "Structure" and "Steering + suspension" in `s-d-03.png` and `s-d-06.png`, against "SOLAR + ENERGY" on home. `.story-label` has `text-transform:none`. Home writes its labels in uppercase in the HTML, so the shared CSS never transforms them. The placeholder span "3D vehicle model" has the same problem.
   - Why: rule 3 says labels are uppercase and tracked. Cross-page consistency is part of the design-review and impeccable checks.
   - Fix: in `css/pages/cars.css`, add `.cars-tour .story-label, .cars-tour .placeholder-copy span { text-transform: uppercase; }`. Or write the 8 labels in uppercase in `our cars.html`, as home does.

2. **The amber year tag fails contrast.**
   - Seen: `.cars-car-tag span:first-child` ("2026", "2025") is amber 11px on the fleet background, sampled at rgb(17,65,184). That is **4.14:1** (`s-d-31.png`).
   - Why: rule 8 requires 4.5:1, and this is 11px text.
   - Fix: in `css/pages/cars.css`, set `.cars-car-tag span:first-child { color: var(--tint); }` and keep the amber as a 1px mark, for example `box-shadow: inset 0 -1px 0 var(--amber); padding-bottom: 3px;`. Amber on the darker tour backgrounds measures 5.5:1 and is fine.

3. **The team's best fact sits in the most awkward cell.**
   - Seen: "First place (2025 and 2026)" wraps to 3 lines at 1024 to 1440px. Because `.cars-spec > div` uses `justify-content: space-between`, "Cruiser" sits low in the same row while the result sits high, so the row looks broken (`s-d-32.png`, `i-widths.png`).
   - Why: design-review (hierarchy) and taste 4.9 (spec sheets). The double win is the strongest content on the page, and it reads as overflow.
   - Fix:
     - In `css/pages/cars.css`, set `.cars-spec > div { justify-content: flex-start; gap: 22px; }` so values share a top line.
     - In `our cars.html`, change the dd to `First place <span class="cars-nw">(2025 and 2026)</span>` and add `.cars-nw { white-space: nowrap; }`. The text then breaks into exactly 2 lines.
     - Optionally add `.cars-spec > div:nth-child(2) dd { color: var(--amber); }` to the Cruizer row only (e.g. `.is-flip .cars-spec > div:nth-child(2) dd`), so the win reads as the highlight. Amber at 28px is large text and only needs 3:1.

4. **Reduced motion still scroll-drives both tours (inherited from home).**
   - Seen: under `reducedMotion:'reduce'`, `#vehicle` is still 9900px tall and the steps and camera still follow scroll. This page has two tours, so the user faces 22 viewports of scroll.
   - Why: rule 7 says everything switches off and leaves a good static layout. The apple-design reduced-motion section agrees.
   - Fix: this belongs in shared `script.js`, so the orchestrator should own it rather than this page. In `createVehicle`, when `reducedMotion.matches`, set `story.style.height = "auto"`, add `is-static` to the story, and skip the camera updates. In `site.css`, `.vehicle-story.is-static .vehicle-sticky { position: relative; height: auto; }` and `.vehicle-story.is-static .model-story { position: static; opacity: 1; }` stack the four stories under a fixed-orbit model. Until then, the page's jump nav lets users skip the tours.

### P2

5. **"Fleet" label sits directly above "The fleet" title.** The label repeats the title (taste: eyebrow restraint). Fix: in `our cars.html`, delete `<span class="hx-label">Fleet</span>` from `.cars-fleet-meta` and keep "Specifications". The original header pair is still covered by the title.
6. **Two links read "Tour in 3D" but go to different places.** WCAG 2.4.4 (link purpose). Fix: add `aria-label="Tour the Classified in 3D"` on `a[href="#classified"]` and `aria-label="Tour the Cruiser chassis in 3D"` on `a[href="#cruiser"]` inside `.cars-spec-go`.
7. **Heading outline.** Each tour lead-in ("Classified", "Cruiser chassis") is an h2, and its four story titles are also h2s, so they read as siblings. Home has the same pattern. Fix, if the style is mirrored: make the story titles `h3` and add `.model-story h3` alongside `.model-story h2` in `css/pages/cars.css`. Otherwise leave it in step with home.
8. **The cover alt makes an unverifiable claim.** It says "parked on the school lot", and the photo only shows an asphalt lot and a chain-link fence (rule 5). Fix: change it to "...parked on an asphalt lot". Also, a blurred dark object at the right edge of the photo shows in the full-bleed cover (`s-d-01.png`). Consider another gallery shot if one is cleaner.
9. **Right-side stories overlap the loading text when the model is slow or fails** (`s-d-06.png`, `s-d-12.png`, inherited from home's placeholder layout). This matters most in Safari if model-viewer-effects misbehaves. Fix: in `css/pages/cars.css`, set `.cars-tour .model-placeholder .placeholder-copy { position: absolute; top: calc(50% + 72px); left: 50%; transform: translateX(-50%); text-align: center; }` so the copy sits under the ring and clear of both story columns. The same fix could also go into site.css for home.
10. **The tour anchors lack scroll-margin.** `#classified` and `#cruiser` have no `scroll-margin-top`; `#fleet` does. When the header is showing (after scrolling up), the label can land under the nav pill. Fix: `.cars-tour-head { scroll-margin-top: var(--header); }`.

## Content diff against 748db4d

- **Kept:** every spec value, year, status, division and result. All 8 story labels, titles and paragraphs, word for word. Both fleet photos with their original alt text, both GLBs, "Each subsystem has a student team.", the link to The team, "Temple City High School", "Vehicles", "TCHS HelioTech" and the lead sentence.
- **Lost:**
  - The h1 "THE GARAGE." became "Our cars", which was in the original topline. This was deliberate, so it doesn't clash with home's garage.
  - The "CAR 2" overlay labels were dropped. They were probably a copy-paste error, the builder flagged them, and labels on images are a taste ban anyway.
  - The "↗" link icon was dropped.
  - All three are acceptable.
- **Invented UI wording, all listed in the builder ADR:** jump nav labels, the "Classified" and "Cruiser chassis" lead-ins with "3D vehicle model" and "3D frame model", "Tour in 3D", the cover caption (taken from the spec table) and the placeholder copy. The one unlisted invention is the cover alt detail (finding 8).

## What works

- The shell, the type tiers and the pg-head and pg-cover match home. The jump nav is the right answer to 2200vh of tours.
- The tour markup is a faithful copy of home's #vehicle, so script.js drives both tours unchanged.
- The fleet rows (thin Lexend name on a hairline, a mirrored second row, a six-cell spec grid) feel Huxley and not templated.
- The cobalt-then-amber stepped wipe is gated by IntersectionObserver, has a static fallback without JS and under reduced motion, and only animates clip-path and transform.
- The spec cell's tint wipe is the house signature done right. Hover is gated to fine pointers, and the wipe also runs on :active and :focus-within.
- Phone targets are 44px or more and nothing overflows from 390px to 1440px.
