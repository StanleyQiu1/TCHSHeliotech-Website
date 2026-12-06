# 04c1 Critic review: Technical page

Date: 2026-12-06. Reviewer: independent critic (did not build the page). Branch `pages/technical` at 1b67917, worktree `/home/claude/work/wt/technical`, served on port 8834.

Method: single context (the impeccable context launcher is not executable here, `Permission denied`; I read the repo context directly). Lenses applied: design-review, impeccable critique and audit, design-taste-frontend, emil-design-eng, apple-design. Measured against `index.html` and the rules in `brief-common.md`.

## Verdict

**7.5 / 10 against home. Fix, then ship.** It is close. The type tiers, palette, shared shell and accessibility are all solid, and the page reads as one system with home. One wrong fact (P0) must be fixed. Four P1s keep it from looking exemplary: placeholder-heavy panels, a 6 MB schematic on phones, extra section labels, and dim power-path text. Each fix is small.

Checks run:
- `node tools/pages/check.js http://localhost:8834/Technical.html`: desktop PASS, phone PASS, `{"errors":[],"overflow":0,"broken":[],"lexendBody":[],"emdash":[],"missingAlt":[],"headerMismatch":0}` for both.
- `node tools/pages/shots.js ... /tmp/technical-critic/s`: 12 desktop, 17 phone (`s-d-*.png`, `s-m-*.png`, phone contact sheets `msheet0-2.png`). No errors, no overflow, no broken images.
- My interaction script `/tmp/technical-critic/t.js` (plus `gap.js` and `anc.js`):
  - Hover on desktop: jump-link underline wipes in. An unselected tab turns white on hover. The loupe turns on over the sheet (`i-loupe.png`).
  - Tabs: a click switches the panel. Five quick clicks in a row end on the right panel. `#telemetry` as a deep link selects that tab with the title clear of the header (`i-deeplink.png`).
  - Focus order is logical: skip link, nav, jump links, the selected tab, then its panel, Open full size, View the 12 V sheet, Our cars, footer. Every stop has a 2px solid outline.
  - Reduced motion: the path is not armed, so all five nodes are lit. The cover clip is `inset(0%)`, the panel animation is `none` and the glyph opacity is 1.
  - Scroll positions, desktop: lit nodes at offsets -900/-720/-540/-360/0 are 0/1/3/5/5. Scrolling back up returns to 0, so the effect reverses. Phone: 0/0/1/3/4/5.
  - Cover `--g` is .30, then .91, then 1.0 at scroll 0, 300 and 600.
  - From 1024 to 1280 px (1024, 1100, 1180, 1280): no horizontal overflow, no clipped text, no overlapping text boxes, no `.et` overflow. Section shots are `w1024-*.png` and `w1280-*.png`.
  - Jump links land each section's first line about 130 px below the viewport top.
- Content diff against `git show 748db4d:Technical.html`. Every fact, name and number is kept. Additions are listed in findings 1 and 9.

## Findings

### P0

1. **Wrong date on the schematic.** `Technical.html`, `.tc-sch-meta`, the `Dated` row says `10/8/2026`. The drawing's own title block says **10/9/2026** (crop: `/tmp/technical-critic/titleblock.png`). This breaks rule 5 (no invented facts) on the one section built from new facts.
   Fix: `<div><dt>Dated</dt><dd>10/9/2026</dd></div>`. Also see P2 #9 for the `Sheet` label.

### P1

2. **Placeholders carry too much weight for a sponsor-facing page.** Electronics and Telemetry are 2 of the 5 tabs, and their panels show nothing but dashed "Not yet published" chips (`s-m` sheet 1, frames 1 and 5; `.tc-pending li`). Documentation shows three of its four rows as "Not yet posted" (`s-d-09.png`, `w1280-tc-docs.png`). The dashed boxes read as empty-state UI. That works against "show the team as exemplary" (taste 4.5 empty states; impeccable, emotional journey). Rule 5 still holds: keep every topic name, just give it less visual weight.
   Fix:
   - `css/pages/technical.css` `.tc-pending li`: drop the box and set it as plain text: `padding:0; border:0; font-size:15px;`. Add `.tc-pending li:not(:last-child)::after { content: ","; }`, so the topics read as one quiet sentence.
   - Rename the label from "Not yet published" to "Coming next". This is the builder's own wording either way.
   - In `#documents`, move the live "Electrical schematics" row to full width: `.tc-doc:first-child { grid-column: 1 / -1; }`. Leave the three unposted rows below it as they are, at `.tc-doc-name { color: var(--tc-dim) }`, so the one real resource leads.

3. **The 6 MB schematic JPG is the inline image on every device.** `.tc-sheet-img` uses `src="images/HeliotechV3.0%20RevB%20SCH.jpg"` (6,008,902 bytes, 7016x4961). It renders 1100 px wide on phones and 1328 px on desktop. It is lazy loaded, but any phone that scrolls to it pays 6 MB (taste 6.D LCP and INP; impeccable audit, performance). The builder flagged this but did not fix it.
   Fix: add new files (no rename) `images/technical-schematic-1400w.jpg` and `images/technical-schematic-2400w.jpg`, using `python3 -c` with PIL, quality 82. Point the inline image at them with `srcset="images/technical-schematic-1400w.jpg 1400w, images/technical-schematic-2400w.jpg 2400w" sizes="(max-width:760px) 1100px, 92vw"`. Keep the original only for the loupe `big.src` (set `big.src = "images/HeliotechV3.0%20RevB%20SCH.jpg"` in `js/pages/technical.js` instead of `image.currentSrc`) and for the "Open full size" link. The orchestrator has to allow files outside `images/type/` for this.

4. **Too many section labels, and one repeats its title.** `#summary .tc-line` says "Vehicle summary", and the Ethnocentric title right below it also says "Vehicle summary" (`s-d-02.png`). Section-level labels sit above `#summary`, `#architecture`, `#systems` and `#documents`, plus three in the head. Home uses 5 `hx-label`s on a page four times as long (taste 4.7 eyebrow restraint: at most 1 per 3 sections).
   Fix in `Technical.html`:
   - Delete `<div class="tc-line">` in `#summary` and move "Current car + next build" into nothing. It is redundant with the two car headers.
   - Delete the `.tc-line` in `#documents`. "Engineering resources" adds nothing to "Documentation".
   - Keep the `#systems` line ("2026 Cruiser" is real context) and the power-path label.

5. **The unlit power-path text measures 3.0:1.** `.tc-path.is-armed .tc-node p` sets `opacity:.5` on top of `--tc-dim` (.74 alpha), which gives about 3.0:1 on `#071A53`. The unlit number (.42 alpha) gives 3.5:1 (`i-path-mid-390.png`). On a phone the last one or two nodes stay in this state while they are being read, in the bottom 28% of the viewport. That falls below rule 8's 4.5:1 in a state the reader actually reaches.
   Fix: in `.tc-path.is-armed .tc-node-name, .tc-path.is-armed .tc-node p`, change `opacity: .5` to `opacity: .82`. The dim/lit step stays visible through the number and mark colour, and the text clears 4.5:1. Optionally change the phone threshold in `js/pages/technical.js` from `vh * .72` to `vh * .85`.

### P2

6. **Keyboard tab changes animate.** In `js/pages/technical.js`, the keydown handler calls `select(next, true, true)`. Emil: never animate keyboard-initiated actions. Fix: `select(next, true, false)`.
7. **Units are uppercased.** `.tc-figs dd small` uses `text-transform: uppercase`, so it renders "KWH", "KW CONT." and "KG" (`s-d-02.png`). Those are wrong SI symbols on an engineering page. Fix: `.tc-figs dd small { text-transform: none; letter-spacing: .04em; }`, or scope the uppercase to the word labels in the Classified grid (`.tc-figs.is-text dd small`).
8. **Awkward wraps at 1024.** "STUDENT- / DESIGNED", "IN / DEVELOPMENT" and "FIBER / MONOCOQUE" wrap in the 3-column Classified grid (`w1024-tc-summary.png`). Fix: `@media (max-width: 1180px) { .tc-figs { grid-template-columns: repeat(2, minmax(0,1fr)); } }`.
9. **Schematic meta label and context.** The drawing's `Sheet:` field is `/`. "Gilbert V3.0" is the board's title, so relabel `Sheet` as `Board`. The Electronics panel sits under "2026 Cruiser" but links to the Classified car's 12 V sheet. Relabel `.tc-panel-data .bracket-link` to "See the Classified car's 12 V schematic". The "Electrical schematics" document row is tagged `PDF` but opens a JPG section. Change its `.tc-doc-type` to `KiCad`. The builder already flagged the author name (Stanley Qiu) for Jayden to confirm. Keep that open.
10. **Tab wipe colour mismatch.** In mid-switch, text that has turned white sits on the tint wipe ("ME|CHANICAL", `i-tab-mid.png`). The cause: colour is `200ms steps(3)` and the background is `260ms steps(6)`. Fix: give `.tc-tab` `transition: color 260ms steps(6)` so the two finish together. The better version, per Emil, is a clipped duplicate label (`.tc-tab::after` with `content: attr(data-name)`, ink colour, sharing the `::before` clip).
11. **Doc type tags are different widths.** "CAD" is wider than "PDF", so the titles in the right column do not line up (`w1280-tc-docs.png`). Fix: `.tc-doc-type { min-width: 4.6em; text-align: center; }`.
12. **Panel `sizes` is too small.** Tabbed panels render at about 59vw (846 px at 1440), but `sizes` says `46vw`, so DPR1 screens pick the 800w file. Fix: `sizes="(max-width: 899px) 100vw, 60vw"` on all five `.tc-panel-media img`. `cockpit-wiring` tops out at 896w, so it will look soft on retina screens. Swap it for a photo that has a 1280w variant if one fits.
13. **`fine` is read once.** `js/pages/technical.js` checks `fine` only at load. Resizing a desktop window below 761 px keeps the loupe and the "Move over the sheet" hint while the CSS switches to pan mode. Fix: watch the media query with `matchMedia(...).addEventListener('change', ...)`, and turn the loupe on or off there.
14. **Safari risk (not testable here).** In iOS Safari, `mix-blend-mode: multiply` inside the `overflow-x:auto` pan frame can drop the blend and show white paper. That still degrades fine, but check it on the Mac. Everything else is Safari-safe: there is no `:has()`, the `matchMedia` listener has an `addListener` fallback, and `aspect-ratio` and `clip-path: inset()` work in Safari 15+.
15. **Motion stays below home's level.** Apart from the shared title, cover and prefooter, the only signature moments are the path stepping and the tabs. A stepped clip reveal on each phone `.tc-panel-media` as it enters (the `pg-cover` `--g` pattern, `steps(5)`) would give phones some of the Bark feel that desktop gets from the tabs. This is optional.

## What works

- Type tiers are exact. Every section header is an Ethnocentric `.et` mask, and the `--ar` and `--k` values match each SVG viewBox. Labels are Lexend, and all body text is Exo 2. There are zero em dashes and zero code comments.
- The power path is a good stepped "current flowing" device. It is driven by a target and reversible, and under reduced motion it is fully lit and still.
- Huxley character tabs on desktop become stacked panels on phones and without JS. ARIA roles are added only when tabs are live, and roving tabindex, arrow, Home and End all work. Old `#energy` to `#telemetry` anchors still select the right tab.
- The schematic is a real asset, not decoration. The multiply blend onto the tint sheet is a smart way to keep it in palette. The loupe uses transforms only, and the full-size link covers keyboard and touch users.
- Dead `href="#"` document links are gone. Every fact from the old page is kept.
