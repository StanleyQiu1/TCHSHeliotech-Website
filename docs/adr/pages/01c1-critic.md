# 01c1 About page critique

Date: 2026-12-06. Critic for branch `pages/about` (worktree `/home/claude/work/wt/about`, commit `5230a8d`), served on port 8831. Review only. No page files were edited.

Method: `check.js`, `shots.js` (desktop 1440x900 and phone 390x844, every frame looked at), my own Playwright script (`/tmp/about-critic/scripts/interact.js`, `extra.js`, `probe.js`), content diff against `git show 748db4d:about.html`, and lenses from design-review, impeccable (critique and audit), design-taste-frontend, emil-design-eng and apple-design. Impeccable could not run as intended: its engine binary is missing for linux-x64, so there was no `impeccable detect` scan, and no sub-agent tool was available for its two-assessment split. This is a single-context review. PRODUCT.md and DESIGN.md do not exist, so brief-common, site.md and home were the reference.

## Verdict

**8/10 against home. Fix, then ship.** There are no P0s. The page follows the system: shell, `pg-*` and `hx-*` components, the three type tiers, the palette, no comments, no dashes, one h1, and every original fact, name, number, link and image kept. The roster and the stepped block wipe on the team photo are strong moments. Two interactions undercut it. The value-row hover image hides the word you are pointing at. The story timeline turns five story beats into five identical "View" links to Our cars, one of them for a car that does not exist yet. Fixing both is about 30 minutes of page CSS and markup.

## Evidence

- `node tools/pages/check.js http://localhost:8831/about.html`:
  - `desktop PASS {"errors":[],"overflow":0,"broken":[],"lexendBody":[],"emdash":[],"missingAlt":[],"headerMismatch":0}`
  - `phone PASS {"errors":[],"overflow":0,"broken":[],"lexendBody":[],"emdash":[],"missingAlt":[],"headerMismatch":0}`
- Screenshots: `/tmp/about-critic/s-d-00..13.png` and `s-m-00..12.png`. Interaction shots are in `/tmp/about-critic/i-*.png`: hover, focus, reduced motion (`i-rm-*`), scroll (`i-scroll-*`), and 1024, 1100, 1180 and 1280 sections (`i-w*`). The wipe mid-sweep is in `wipesheet.png` and touch-phone views are in `touchsheet.png`. Raw results are in `/tmp/about-critic/interact.json`.
- Hover: the value float turns on (`is-on`, correct image per row). The timeline stepped tint wipe and the 2027 outline-to-ink swap both work. The CTA hover works.
- Keyboard: 29 tab stops in a logical order (skip link, nav, 3 values, 5 timeline rows, CTA, footer). Every one shows a 2px amber outline and stays in view, including under the sticky story head.
- Reduced motion: no wipe blocks are added, the cover clip is `inset(0%)`, title glyphs are at opacity 1, and 0 animations run. The static layout is complete.
- Scroll at 8 positions: the cover `--g` goes from 0.06 to 1 by y=762, the wipe fires once at 35% (stepped sweep, about 720ms, night blocks), and the story head sticks at header + 32px on desktop. No scroll listeners in page JS (IntersectionObserver only).
- 1024 to 1280: zero overlaps or truncation across `.ab-head`, `.pg-index-link`, `.result-row`, `.pg-head-*`, `.ab-roster`, `.ab-quotes`, `.hx-spec`, `.ab-disc`, `.hx-prefooter-copy`, and 0px horizontal overflow. (The only "clipped" items are `.visually-hidden` spans, which is expected.)
- Contrast measured against sampled backgrounds: body text is 5.4:1 to 12:1 everywhere. The only text below 4.5:1 is `.result-view` "View", at 2.3 to 2.8:1.
- Content diff: nothing lost. The only original strings dropped are the duplicate eyebrows "VOICES", "STRUCTURE" and "TWO TEAMS", which were repeats of the visible titles. New wording: alt texts, the hidden h2 "HelioTech at a glance", the "View" labels, and the value-row link targets (already listed under Open in the builder ADR).
- `site.css`, `site.js` and `index.html` are unchanged against `748db4d`.

## Findings

### P0
None.

### P1

1. **The value hover image covers the word being hovered.** See `/tmp/about-critic/i-hover-index.png`: hovering "Innovation" hides "INN..." and also covers "Awareness" and "Outreach". `.pg-index-float` is centred on the cursor (`margin: -.375w 0 0 -.5w`, 340x255). It spans three 128px rows, and people point at the name. The image should reveal the row, not hide it (emil-design-eng: motion must not block the content it is about; Bark services reference: the image sits beside the type). Fix in `css/pages/about.css`, so the image starts beside the cursor and the list cannot overflow:
   ```css
   .page-about .pg-index-float { width: clamp(200px, 18vw, 280px); margin: calc(clamp(200px, 18vw, 280px) * -.375) 0 0 32px; }
   .ab-values .pg-index { overflow-x: clip; }
   ```
   Raise the same change for the shared component in `site.css` with the integrator. Other pages that use `pg-index` will have the same problem.

2. **The timeline is five links to the same page, with a "View" label at 2.8:1.** `.ab-timeline a.result-row` all point to `our%20cars.html`, including "2027 Next", a car that is not built yet. "View" is 12px Lexend at `rgba(234,240,252,.34)`, about 2.8:1 on `#0A1C51` (rule 8). This adds 5 tab stops with one destination, and it promises a page for a car that does not exist (taste: no duplicate CTA intent; impeccable: affordances must be truthful). Fix in `about.html`: delete the `<div class="result-cell result-view">` from all five rows, since the whole row is already the link. Then change the 2027 row from `<a class="result-row is-podium is-next" href="our%20cars.html">` to `<div class="result-row is-podium is-next">` and add `.ab-timeline div.result-row { pointer-events: none; }` to `about.css` so it does not wipe on hover. If you keep the "View" cells, set `.ab-timeline .result-view .hl { color: rgba(234, 240, 252, .6); }`, which is about 5.9:1.

### P2

3. **Roster names run together.** At 1440 (`/tmp/about-critic/s-d-09.png`), "HALEY HAN   ANSON WEN" and "CHARLES LI  JILLIAN SI / STANLEY QIU" sit in one tracked uppercase line, wrap 2+1, and have only a 48px gap between names, about 2.4 times a word space. A reader can lose track of where one name ends. Fix in `about.css`: use one name per line at every width. Move `flex-direction: column` from the 760px query into the base `.ab-roster ul` rule, and set `.ab-roster li { font-size: clamp(22px, 2.6vw, 40px); }`.
4. **Prefooter title is left-ragged in a centred block.** `/tmp/about-critic/s-d-11.png` and `s-m-10.png`: "MEET THE / TEAM." is left-aligned inside the centred bracket frame, under a centred "Next" and centred body text. Regenerate the SVG centred: `python3 tools/type/svga.py /home/claude/work/tools/.ethnocentric.otf images/type about-meet-the-team "MEET THE|TEAM." c`. `--ar` stays 6816/1661.
5. **Value note column shifts by 3px between rows.** In `s-d-03.png` the notes start at x=758 on row 01 and x=755 on rows 02 and 03, because the number column is `auto`. Fix: `.ab-values .pg-index-link { grid-template-columns: minmax(0, 6fr) minmax(0, 5fr) 3ch; }` above 760px.
6. **Story h2 reads smaller than the h3s.** At 1440, "From a first car to back-to-back titles" in the 318px sticky column has a cap height of about 17px (about 13px at 1100, `i-w1100-story.png`). That is smaller than the h3 "Technical team" and is dwarfed by the 96px years. It follows the home `hx-press` pattern, so it is not wrong. Still, the page's narrative title is its weakest heading. Option: `.ab-story { grid-template-columns: minmax(0, 1.3fr) minmax(0, 3fr); }` at 1081px and up, or shorten the visual to "OUR STORY" and keep the full sentence as the visually hidden name.
7. **Hole under the Technical column.** `s-d-08.png`: the Operations column is pushed down 160px (`.ab-team + .ab-team { margin-top: clamp(0px, 10vw, 160px) }`), which leaves about 300px of empty cobalt under the Technical list before Leadership. Cut the offset to `clamp(0px, 6vw, 96px)`, or end the section on the taller column with `padding-bottom` reduced by the same amount.
8. **Long empty run after the team photo.** `s-d-06.png`: about 260px of blank cobalt between the caption "The team / Solar Car Challenge" and "Two teams, one car" (`.ab-wipe` padding-bottom up to 140px plus the section top padding). The caption is tied to the photo, so this gap reads as a missing block. Fix: `.ab-wipe { padding-bottom: clamp(32px, 4vw, 64px); }`.
9. **Wipe grid is fixed at load.** `js/pages/about.js` picks 10x5 or 6x4 from `innerWidth` once, so a rotated phone keeps the wrong grid. This is low impact because the wipe runs once. Optional: compute `cols` and `rows` inside the observer callback just before adding `is-in`.

Not this page's to fix: footer and nav links in the shared shell measure 15 to 36px tall on phone, below the 44px target. That belongs to `tools/pages/shell/`.

## What works

- The system is followed faithfully. Page CSS is about 440 lines of real composition with no hacks. Zero comments, palette-only rgba values, no `:has()`, and `-webkit-text-stroke` only on the 2027 year, which degrades fine.
- The roster in thin Lexend at 46px reads like credits. It is the page's best moment, and it is easy to scan on phone.
- The stepped block wipe on the team photo is on-brand (Bark), runs once, uses night blocks with no layout cost, and is skipped entirely under reduced motion.
- The quotes over a desaturated, darkened photo, with staggered sizes, keep the original wording exactly.
- Phone layout reorganises rather than shrinks: inline value photos on touch, one roster name per line, single-column teams and quotes.

## Memory notes for main session

- No memory was consulted for this review.
- Impeccable's engine binary (linux-x64) is missing in this container, and the launcher script is not executable. Every critic will hit this.
