# 01f1 About page fix pass

Date: 2026-12-06. Branch `pages/about`, worktree `/home/claude/work/wt/about`, served on port 8841. Merge `c2fdd21` (brings in b7fb2a0, clean, no conflicts), fix commit `eae61d9`. Not pushed.

## Task

Apply the findings in `01c1-critic.md` to the About page, following `/home/claude/work/brief-fix.md`. Only page files were edited: `about.html`, `css/pages/about.css`, `js/pages/about.js`, `images/type/about-meet-the-team.svg`.

Skills: impeccable (its launcher is not executable here and has no linux binary, so I read `polish.md` and `craft-floor.md` directly), design-taste-frontend, emil-design-eng, apple-design.

## Findings fixed

1. **P1 value hover image covers the word.** Applied the critic's page-scoped override: `.page-about .pg-index-float { width: clamp(200px, 18vw, 280px); margin: calc(clamp(200px, 18vw, 280px) * -.375) 0 0 32px; }`. The image now starts 32px to the right of the cursor (`/tmp/about-fix/i-hover-index.png`). I did **not** add `.ab-values .pg-index { overflow-x: clip; }`. `main` already has `overflow-x: clip`, so the float cannot cause page scroll (check.js overflow 0). Clipping the list would also cut off the row tint, which bleeds `gutter / 2` past the list on each side.
2. **P1 timeline: five links to one page.** Our cars (both the base version and the `pages/cars` rebuild) covers only two cars: the Classified car car (marked work in progress) and the Cruiser, listed as "first place 2025 and 2026". It does not cover Bob (2023, 2024) or the 2027 car.
   - 2023, 2024 and 2027 are now `<div class="result-row">` with no "View" cell and no hover chevron. Added `.ab-timeline div.result-row { pointer-events: none; }` so they do not wipe on hover.
   - 2025 and 2026 stay `<a>` to `our%20cars.html`, because both are Cruiser Division titles and the cars page shows the Cruiser with those results. They keep their "View" cell, now at `rgba(234, 240, 252, .6)`, about 5.9:1. I kept the label on the two linked rows (the critic suggested deleting it on all rows) because touch users get no hover. Without the label, two linked rows among three plain ones would look the same. With it, the label marks exactly the rows that go somewhere.
   - Timeline tab stops went from 5 to 2. Removed the now-dead `.is-next:hover` stroke rule.
3. **P2 roster names run together.** `flex-direction: column` moved into the base `.ab-roster ul`, and `.ab-roster li` font size is now `clamp(22px, 2.6vw, 40px)`. Removed the redundant 760px `ul` rule and the redundant `flex-wrap`. The phone keeps 24px.
4. **P2 prefooter title left-ragged.** Regenerated it centred with `svga.py ... about-meet-the-team "MEET THE|TEAM." c`. The viewBox is unchanged (6816x1661), so `--ar` stays.
5. **P2 value note column shifts 3px.** I did not use the critic's `3ch` third column. `ch` there resolves in the link's 17px body font, about 27px, but the number is up to 30px Lexend, about 49px wide, so it would overflow. Instead I set `.ab-values .pg-index-num { min-width: 2.4ch; text-align: right; }`, which uses the number's own font. Notes now start at the same x on every row: 750 at 1440, 573 at 1100, 415 at 800.
6. **P2 story h2 small.** `.ab-story { grid-template-columns: minmax(0, 1.3fr) minmax(0, 3fr); }` at 1081px and up. The heading is now 384px wide at 1440 (was 318).
7. **P2 hole under Technical.** `.ab-team + .ab-team` margin-top is now `clamp(0px, 6vw, 96px)`. The column ends now differ by 84px at 1440.
8. **P2 gap after team photo.** `.ab-wipe` padding-bottom is now `clamp(32px, 4vw, 64px)`.
9. **P2 wipe grid fixed at load.** `fill()` builds the grid for the current width at init and again in the observer callback. It only rebuilds if the cell count changed, then forces a reflow before adding `is-in`. Tested by loading at 1024x700 and resizing to 700x1024 before scrolling: 50 blocks became 24, all cleared.

## Findings skipped and why

- None of 1 to 9 was skipped. The site-wide part of finding 1 and the shell touch-target note are shared-file changes (below).

## Shared changes needed

- `site.css`, `.pg-index-float`: apply the same size and position site-wide so every page using `pg-index` gets it:
  ```css
  .pg-index-float {
      width: clamp(200px, 18vw, 280px);
      margin: calc(clamp(200px, 18vw, 280px) * -.375) 0 0 32px;
  }
  ```
  Once that lands, delete `.page-about .pg-index-float` from `css/pages/about.css`. Do not add `overflow-x: clip` to `.pg-index`: `main` already clips, and clipping the list would cut the tint bleed.
- `tools/pages/shell/` (from the critic, not this page's to fix): footer and nav links measure 15 to 36px tall on phone, below the 44px target.

## Evidence

- `node tools/pages/check.js http://localhost:8841/about.html`, after the fix:
  - `desktop PASS {"errors":[],"overflow":0,"broken":[],"lexendBody":[],"emdash":[],"missingAlt":[],"headerMismatch":0}`
  - `phone PASS {"errors":[],"overflow":0,"broken":[],"lexendBody":[],"emdash":[],"missingAlt":[],"headerMismatch":0}`
- Screenshots (looked at): `/tmp/about-fix/s-d-00..13.png`, `/tmp/about-fix/s-m-00..12.png`, sheets `/tmp/about-fix/sheet-d.jpg` and `sheet-m.jpg`.
- The critic's scripts were re-run against 8841 (copies in `/tmp/about-fix/scripts/`):
  - `interact.js`: in my copy, the 2027 hover uses `mouse.move`, because Playwright's `hover()` refuses a `pointer-events: none` target. Results: the float is on with the correct image, 2027 shows no wipe (`i-hover-2027.png`), the 2025 row wipes (`i-hover-timeline.png`), and keyboard focus has 2 timeline stops, all with the 2px amber outline. Reduced motion: 0 blocks, cover `inset(0%)`, glyph opacity 1, 0 animations running. 1024 to 1280: overflow 0.
  - `extra.js`: wipe frames are in `/tmp/about-fix/wipesheet.jpg`, the same stepped sweep as the critic's. On touch phone, overflow is 0 and the value images display inline.
  - `probe.js`: the wipe is `is-in` and the page transition is revealed.
- My own probes: `measure.js` (note x positions, heading size, team column ends, roster, overflow at 1440, 1100, 800 and 390) and `rotate.js` (wipe grid after a resize).

## Open

- The two pages disagree. About says 2026 was won by "our new four-seat Cruiser", which implies a different car from 2025's "Lightning McQueen". Our cars shows one "Cruizer" (2025, current) with "first place 2025 and 2026". I kept both rows linked because the cars page credits its Cruiser with both titles. If the team confirms these are two different cars, one of the two rows should become plain. Our cars also spells it "Cruizer".
- 2025 also mentions "The Roach", which Our cars does not cover. The row stays linked for the Cruiser title.
- The links go to the page, not an anchor. Once `pages/cars` is merged, its fleet or spec section could get an id, and these two rows could deep-link to it.
- The value image follows the cursor, so pointing at the start of a long name still covers the end of that name, and it can run off-screen when the cursor is over the right-hand note column (clipped by `main`). A fixed image beside the type (the Bark reference) would need a shared-component change.
- `pointer-events: none` on the plain rows also blocks mouse text selection inside those rows. Keyboard and screen-reader access is unaffected.
