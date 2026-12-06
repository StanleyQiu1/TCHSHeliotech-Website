# 03f1 Fix: apply critic 03c1 to the Our cars page

Date: 2026-12-06. Worktree `/home/claude/work/wt/cars`, branch `pages/cars`, port 8843. Files changed: `our cars.html`, `css/pages/cars.css`, `js/pages/cars.js`. No shared files were touched.

## Task
Apply the findings from `03c1-critic.md`: fix every P0 and P1, and every P2 that can be done in the page's own files. Before that, merge `claude/project-thread-2myqci` (b7fb2a0, the shared site.css and site.js fixes). The merge was clean (merge commit 3ec5fd7).

Skills loaded: impeccable (its context launcher failed with permission denied; there is no PRODUCT.md or DESIGN.md, so home is the visual authority), design-taste-frontend, emil-design-eng. apple-design was not loaded because the only motion change is a 200 ms opacity fade.

## Findings fixed
1. **Story labels in uppercase (P1).** `.cars-tour .story-label`, `.placeholder-copy span` and `.placeholder-copy strong` now use `text-transform: uppercase` and `font-family: var(--font-head)`. The HTML keeps sentence case, so screen readers do not spell out capitals. I set the Lexend family because rule 3 requires it. Home's labels compute as Exo 2 (see Shared changes needed).
2. **Year tag contrast (P1).** `.cars-car-tag span:first-child` is now tint (well above 4.5:1 on the fleet cobalt) with a 1px amber mark: `box-shadow: inset 0 -1px 0 var(--amber); padding-bottom: 3px`. This is the critic's fix.
3. **First-place cell (P1). I did not use the critic's fix, because it overflows.**
   - `.cars-spec > div` is now `justify-content: flex-start; gap: 22px`, as the critic asked. "Cruiser" and "First place" now share a top line at every width (measured dd offsets are equal, 53 to 60px).
   - The suggested `nowrap` on "(2025 and 2026)" overflowed the cell at 390, 1024, 1100, 1180, 1280 and 1440px. The parenthetical measures 181 to 260px against a 142 to 217px cell, because Lexend Exa is very wide.
   - Instead, the dd is now `First place <span class="cars-dd-note">2025 and 2026</span>`. The years sit on a small Lexend label line (11px, tracked, tint) under the value, with the same 1px amber mark as the year tags. The result is always 2 lines, never overflows, and the win reads as value plus qualifier. I dropped the parentheses because they look wrong in a label line; the facts are unchanged.
   - I skipped the optional amber dd colour. The value is 19px weight 300 below about 1260px wide, so it is not large text, and amber on the fleet background is 4.14:1, which fails.
5. **Duplicate "Fleet" label (P2).** Removed. "Specifications" stays above the title.
6. **Distinct "Tour in 3D" names (P2). I deviated from the critic.** I did not use `aria-label`, because "Tour the Classified in 3D" does not contain the visible text "Tour in 3D" as one string (WCAG 2.5.3, label in name). Each link instead ends with a visually hidden suffix (`: the Classified car` and `: the Cruiser chassis`). The accessible names are "Tour in 3D: the Classified car" and "Tour in 3D: the Cruiser chassis".
7. **Heading outline (P2).** The 8 story titles are now `h3` under their `h2` lead-ins, and `.cars-tour .model-story h3` restores the 14px / 18px margins. The outline is now H1, H2, 4 x H3, H2, 4 x H3, H2, 2 x H3, H2.
8. **Cover alt and photo (P2).**
   - I removed the claim "parked on the school lot".
   - I also swapped the cover to `images/gallery/cruiser-solar-roof.jpg` (srcset 800w, 1280w and 2026w). It is a head-on shot with the HelioTech logo across the nose and the solar array overhead. That removes the blurred dark object at the right edge of the front-quarter shot. It also stops the cover repeating the photo that home's reel already uses.
   - New alt: "The HelioTech Cruizer seen head-on, wrapped in blue with the HelioTech logo across its nose and its solar array overhead." Each part is visible in the photo or confirmed by the file name.
9. **Loading copy overlapping the stories (P2). The critic's fix was not enough, so I extended it.**
   - The critic's CSS (copy absolutely centred under the ring) is in, with the width narrowed to `min(260px, 80vw)`.
   - On its own, that fix still overlapped the active left story at 768, 1024, 1180 and 1280px. I measured this against the text line boxes. The two story columns leave no free central band at those widths.
   - Fix: `js/pages/cars.js` uses a MutationObserver (no scroll listener) to add `is-left` to a `.cars-tour` while one of its left stories is active. Above 760px, that fades the copy to 0 opacity over 200 ms. The ring stays visible as the loading signal.
   - On phone, where every story card sits at the bottom, the copy moves above the ring instead (`bottom: calc(50% + 56px)`) and is never hidden.
   - Overlap test at 390, 768, 1024, 1180, 1280 and 1440px across both tours: zero visible overlaps.
10. **Scroll margin (P2).** `.cars-tour-head { scroll-margin-top: var(--header); }`. `#classified`, `#cruiser` and `#fleet` all land at 72px, clear of the header (whose bottom edge is at 66px when it is showing).

I also bumped the cache keys to `cars.css?v=2` and `cars.js?v=2`.

## Findings skipped and why
- **4. Reduced motion still scroll-drives both tours (P1).** This lives in shared `script.js` and `site.css`, which another thread is rewriting. The exact change is written below.
- **3, optional part:** amber on the Result value. It fails contrast below about 1260px wide (explained above).

## Shared changes needed
1. **Reduced-motion static tours (finding 4).**
   - In `script.js`, inside `createVehicle(story)`, replace `story.style.height = VEHICLE_SCROLL_HEIGHT;` with:
     ```js
     const isStatic = reducedMotion.matches;
     story.classList.toggle("is-static", isStatic);
     story.style.height = isStatic ? "auto" : VEHICLE_SCROLL_HEIGHT;
     ```
   - In the same function, make the first lines of `update()` read:
     ```js
     function update() {
         if (isStatic) return;
         const progress = progressOf();
     ```
   - Keep the initial camera set once the model loads (the `camera-orbit` attribute already gives a fixed orbit), so a static tour shows a still model.
   - In `site.css`, add this after the `.model-story` rules:
     ```css
     .vehicle-story.is-static .vehicle-sticky { position: relative; height: auto; }
     .vehicle-story.is-static .vehicle-model-layer { position: relative; height: 70vh; }
     .vehicle-story.is-static .vehicle-interface { position: static; display: grid; gap: 48px; padding: 48px var(--gutter); pointer-events: auto; }
     .vehicle-story.is-static .vehicle-topbar,
     .vehicle-story.is-static .vehicle-bottom { position: static; }
     .vehicle-story.is-static .model-story { position: static; width: auto; max-width: 640px; opacity: 1; transform: none; }
     ```
   - `reducedMotion` is already defined at script.js line 93. `VEHICLE_SCROLL_HEIGHT` is "1100vh" at line 9. Both home and this page (2 tours) benefit.
   - Under reduced motion today, `#vehicle` measures 9900px.
2. **Home story labels use the body font.** On home, `.story-label` and `.placeholder-copy span` compute as Exo 2, which breaks rule 3 (labels in Lexend Exa). Add `font-family: var(--font-head);` to `.story-label` and `.placeholder-copy span` in site.css. The cars page already sets it locally, so nothing here depends on that change.
3. **Optional, for home:** finding 9's overlap also exists on home. The same `placeholder-copy` positioning could move into site.css, but home would then need its own left-story flag (or the reduced band approach) to stay clear at 768 to 1280px.

## Evidence
- `node tools/pages/check.js "http://localhost:8843/our%20cars.html"`, run after the final edits:
  - desktop PASS `{"errors":[],"overflow":0,"broken":[],"lexendBody":[],"emdash":[],"missingAlt":[],"headerMismatch":0}`
  - phone PASS (same result)
- Screenshots:
  - `shots.js`: `/tmp/cars-fix/s/s-d-00..34.png` and `s-m-00..33.png`
  - Contact sheets: `/tmp/cars-fix/d-tour.png`, `m-tour.png`, `m-fleet.png`, `d-a.png`, `d-b.png`, `m-a.png`, `m-b.png`
  - Cover comparison: `/tmp/cars-fix/alts.png`, `cover-roof-d.png`, `cover-roof-m.png`
- The critic's scripts were re-run on port 8843: `/tmp/cars-fix/interact.js` and `jump.js`, with output in `/tmp/cars-fix/i/`.
  - Labels: uppercase in Lexend Exa.
  - Headings: as listed above.
  - Jump links: land at 72px with a 72px scroll margin.
  - Hover: the spec-cell wipe still works.
  - Reveal and cover: progress is unchanged.
  - Widths 1024 to 1280: no overflow, truncation or overlap.
  - Phone: no small tap targets.
  - Reduced motion: `tourH` is still 9900, as expected until Shared change 1 lands.
- My own measurement scripts:
  - `/tmp/cars-fix/measure.js` and `w.js`: cell widths, wrapping and row alignment.
  - `ph.js` and `ph2.js`: placeholder overlap per width and per story.

## Open
- The cover now uses `cruiser-solar-roof.jpg`. A team member is partly visible behind the car on the right. It reads as natural, but say if you want the original front-quarter shot back (its alt fix is ready: "...parked on an asphalt lot").
- "First place (2025 and 2026)" now shows as "First place" plus a "2025 AND 2026" label line. Confirm that this wording is acceptable.
- Home's story labels use Exo 2 and this page's use Lexend Exa, so the two pages now differ in font, with matching case and size. Shared change 2 would align them.
