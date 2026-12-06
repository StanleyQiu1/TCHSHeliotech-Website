# 06c1 Critic review: Sponsors page

Date: 2026-12-06. Reviewer: independent critic (did not build the page). Branch `pages/sponsors` at 1708906, worktree `/home/claude/work/wt/sponsors`, served on port 8836 (stopped after review).

Method: single context. The impeccable context launcher is not executable here (`Permission denied`), and there is no PRODUCT.md or DESIGN.md, so I read `brief-common.md`, `docs/architecture/site.md`, the builder ADR and the code directly. Lenses: design-review, impeccable critique and audit, design-taste-frontend, emil-design-eng, apple-design. Measured against `index.html` and the rules in `brief-common.md`. Placeholders are judged on how they read, not on whether they exist. Bugs fixed by the shared commit b7fb2a0 are not reported.

## Verdict

**7 / 10 against home. Fix, then ship.** The structure is the strongest of the inner pages so far. It has a real hierarchy (Leading, then a ranked tier list whose type steps down, then a benefits staircase), the type tiers are exact, and the amber call to action is a proper ending. One P0 holds it back: the Leading support photo is a broken image on every retina screen. Three P1s keep it from looking exemplary. The 24 placeholder slots read as an unfinished template and act as dead links. The matrix column headers collide at 1024 px.

Checks run:
- `node tools/pages/check.js http://localhost:8836/sponsors.html`: desktop PASS and phone PASS, `{"errors":[],"overflow":0,"broken":[],"lexendBody":[],"emdash":[],"missingAlt":[],"headerMismatch":0}` for both. check.js runs at DPR 1, so it cannot see the P0.
- `node tools/pages/shots.js ... /tmp/sponsors-critic/s`: 12 desktop (`s-d-00..11.png`) and 14 phone (`s-m-00..13.png`, contact sheets `msheet0.png`, `msheet1.png`). No errors, no overflow.
- My interaction script `/tmp/sponsors-critic/t.js` (output in `out.json`) and `/tmp/sponsors-critic/dpr.js`:
  - DPR test: at 1440 DPR 2 and at 390 DPR 3, `.sp-lead-media img` requests `images/gallery/1280w/trophies-cruiser-sky.jpg`, gets a 404 and shows alt text on an empty block (`dpr2-1440.png`, `dpr3-390.png`). At DPR 1 it loads the 800w file.
  - Hover (desktop): jump links wipe tint upward in 4 steps (`h-jump.png`). Logo slots wipe tint and the name turns amber (`h-slot.png`, `h-lead.png`). The matrix column highlights with an amber underline under its header (`h-matrix.png`, `data-col="5"`). The CTA button darkens (`h-cta.png`). Mid-wipe, the jump-link text has already turned ink on the dark ground, so it disappears for a moment (`h-jump-mid.png`).
  - Placeholder click: clicking a Silver slot sends the page to `scrollY 0` (it is an `href="#"`).
  - Focus order: skip link, nav, 4 jump links, **26 placeholder links** (2 lead and 24 tier slots, all `href="#"`), Sponsorship information, email, then the footer. Every stop has a 2 px solid outline (`f-slot.png`, `f-cta.png`).
  - Jump links: `#gold`, `#silver` and `#community` land 88 px below the viewport top, clear of the header. `#leading` lands at 0, but its section padding keeps the title clear.
  - Reduced motion: title glyph opacity is 1, the cover clip is `inset(0%)`, and slot transitions are `0.001s` (`rm-top.png`, `rm-cover.png`).
  - Scroll positions (cover `--g`, clip): 0 gives .0085 and `inset(9.9% 15.9%)`. 300 gives .498. 600 gives .991. 1200 and 2400 give 1.0 and `inset(0%)`. The effect is scroll-linked and reverses.
  - 1024/1100/1180/1280: no horizontal overflow and no clipped labels, except the matrix header at 1024 (finding 4). Crops are `w1024-*.png` to `w1280-*.png`.
- Content diff against `git show 748db4d:sponsors.html`: details under "Content diff" below.

## Findings

### P0

1. **The Leading support photo is broken on retina screens.** `sponsors.html`, `.sp-lead-media img` has `src="images/gallery/1280w/trophies-cruiser-sky.jpg"` and a `1280w` srcset entry, but that file does not exist. The original is only 904x1342, so no 1280w variant was ever made. Any DPR 2 or higher screen (every iPhone and every Mac) shows alt text in an empty blue block where the trophy photo should be (`/tmp/sponsors-critic/dpr2-1440.png`, `dpr3-390.png`). This breaks rule 6, working images, and rule 9, the page must look intentional at 390 and 1440. check.js misses it because it runs at DPR 1.
   Fix in `sponsors.html`: `src="images/gallery/800w/trophies-cruiser-sky.jpg" srcset="images/gallery/800w/trophies-cruiser-sky.jpg 800w, images/gallery/trophies-cruiser-sky.jpg 904w"`. Keep `sizes` as it is. The `2026w` descriptor is also wrong for this file, because it is 904 px wide.

### P1

2. **Placeholder slots are 26 dead links.** Every `.sp-slot` and `.sp-lead-slot` is `<a href="#">`. Keyboard users tab through 26 stops that go nowhere before they reach "Sponsorship information". A click jumps to the top of the page. Hover turns "Sponsor Name" amber, which invites a click that does nothing useful. This hurts the design-review checklist (keyboard navigation, feedback for every action) and Apple's familiarity principle: things that look clickable must act clickable.
   Fix: in `sponsors.html`, remove `href="#"` from every placeholder `<a>` and keep the element. An `<a>` without href is not focusable or clickable, and Jayden only has to add `href` when he fills a slot, as the builder ADR already says. In `css/pages/sponsors.css`, gate the feedback to real links. Change the selectors in the `@media (hover: hover) and (pointer: fine)` block and the `:active` rule from `.sp-slot` / `.sp-lead-slot` to `.sp-slot[href]` / `.sp-lead-slot[href]`. For example: `.sp-slot[href]:hover .sp-slot-logo::before`, `.sp-slot[href]:active { transform: scale(.98); }`.

3. **The placeholders read as an unfinished template, and they are the loudest thing in the middle of the page.** The amber-edged Diamond card, with "SPONSOR NAME" at 36 px and the editor note "Add one short sentence...", is the second visual peak after the title (`s-d-03.png`). The tier list then adds four rows of identical filled "LOGO" boxes, about 1,400 px on desktop and about 2.5 screens on a phone (`s-d-04.png`, `s-d-05.png`, `msheet0.png` frames 3 to 6). To a prospective sponsor, "show the team as exemplary" turns into "nobody sponsors us yet" (taste 4.5 empty states; impeccable, emotional journey). The earlier Technical critique flagged the same pattern. Keep every slot and every word, and give the open state a deliberate look.
   Fix in `css/pages/sponsors.css`, with `class="is-open"` added to each unfilled `.sp-slot` and `.sp-lead-slot` in `sponsors.html` (Jayden removes the class when he fills a slot):
   - `.is-open .sp-slot-logo { background: transparent; border: 1px dashed rgba(234, 240, 252, .22); }`
   - `.sp-lead-slot.is-open { background: transparent; }` and `.sp-lead-slot.is-open.is-diamond { border-style: dashed; border-color: rgba(255, 159, 28, .45); }`
   - `.sp-lead-slot.is-open .sp-lead-name { font-size: clamp(18px, 1.7vw, 26px); }`, so an empty Diamond slot does not shout. Filled slots keep the 36 px name.
   - `.sp-slots.is-gold .is-open .sp-slot-logo { aspect-ratio: 3 / 2; }` and `.sp-slots:not(.is-gold) .is-open .sp-slot-logo { aspect-ratio: 5 / 2; }`, so the open rows take about 35% less height.
   - Text colours stay as they are. They already measure 6:1 or better.

4. **The matrix column headers collide at 1024 px, and they are 9 to 10 px everywhere on desktop.** At 1024, "SUPPORTERINNOVATORVISIONARY" runs together as one string. Each name needs 71 to 73 px in a 73 px cell (`/tmp/sponsors-critic/w1024-spmatrixthead.png`). The brief requires no colliding text from 1024 to 1280. `.sp-lv-name` is `clamp(9px, .78vw, 11px)`, so it measures 9 px at 1024 to 1100 and 9.98 px at 1280. That is below a readable floor for the labels of the key comparison (design-review, typography).
   Fix in `css/pages/sponsors.css`: set `.sp-lv-name { font-size: clamp(10px, .8vw, 11px); }` and add `@media (max-width: 1180px) { .sp-matrix-corner { width: 30%; } .sp-lv-name { letter-spacing: .05em; } .sp-matrix thead th { padding: 0 3px 14px; } }`. That gives each level column about 82 px at 1024, against about 70 px of text.

### P2

5. **The jump-link text vanishes mid-wipe.** `.sp-jump a:hover` turns the text ink at once, while the tint wipe takes 220 ms `steps(4)`, so for 3 steps the ink text sits on the dark ground (`h-jump-mid.png`). The logo slots already solve this with a delayed colour. Fix: `.sp-jump a { transition: color 0s linear 110ms; }`, and add `.sp-jump a` to the reduced-motion `transition: none` list (emil, properties in sync).
6. **The benefits staircase is faint.** Included cells, `td.is-on` at `rgba(15, 63, 181, .42)`, sit on a page that has already shifted to cobalt, so the filled staircase barely separates from empty cells. Meanwhile the `rgba(2, 8, 23, .6)` column rules read as heavy dark lines (`s-d-06.png`, `s-d-07.png`). The amber diagonal carries the effect alone. Fix: `.sp-matrix td.is-on { background: rgba(234, 240, 252, .08); }` and `.sp-matrix td { border-left-color: rgba(234, 240, 252, .08); }`.
7. **The Why partner ARIA table removes four headings.** `role="rowheader"` on `h3.sp-why-name` overrides the heading role, so Awareness, Innovation, Outreach and Publicity drop out of the heading outline. The `role="table"` wrapper is not tabular data either. Fix in `sponsors.html`: remove every `role` attribute in `.sp-why-table` (table, row, columnheader, rowheader, cell). The `.sp-why-k` labels already give each paragraph its context for screen readers.
8. **One column label does not fit its content.** Under "What your support does", Publicity reads "We showcase partners on Instagram, YouTube, and this website", which describes what partners get. The label is the builder's own wording, so it can change freely. Fix: rename both copies (the `.sp-why-cols` header and the four `.sp-why-k` spans) to "What partners get".
9. **The logo slot corner tick looks like a rendering glitch.** The two 10 px `linear-gradient` strokes in `.sp-slot-logo`'s background draw a notch on the top-left corner of every slot (`/tmp/sponsors-critic/corner.png`). That is a decorative-crosshair tell (taste 9.F). Fix: reduce the `.sp-slot-logo` background to `rgba(2, 8, 23, .35)`.
10. **There is a black line on top of the CTA photo.** `images/gallery/1280w/team-around-cruiser.jpg` has about 3 near-black rows at the top, which show as a 2 px black rule against the amber slab (`s-d-09.png`, `ctaedge.png`). Fix without touching the file: `.sp-cta-media img { top: -4px; height: calc(100% + 4px); }`.
11. **The page has no motion of its own beyond hover.** Home tells its story through motion. Here, apart from the shared title and cover, only hover moves. Two motivated additions would fit: a stepped clip reveal on `.sp-lead-media` and `.sp-cta-media` as they enter (reuse the `pg-cover` `--g` pattern with `steps(5)`), and the amber `.is-new` marks stepping in column by column as the matrix enters, so the staircase builds itself. Both must be static under reduced motion. This is optional.
12. **One amber stat is arbitrary.** `.sp-facts div:first-child dd` makes only "2x" amber. Either keep it as the one hero fact on purpose, or drop the rule so all four match home's `hx-spec`. This is the builder's call.

## Content diff

- Nothing real was lost. All four stats, every tier amount and description, all 18 unique benefit lines (the original lists 21, with 3 duplicates), all four Why partner paragraphs (split at their sentence boundary, no words added), the CTA copy and the `Support%20us.html` link are kept. The Community levels "Supporter, Innovator, Visionary" are kept.
- The matrix merges three duplicate lines: Tax deduction, Logo on our website and the short "Logo on team race uniforms" at Bronze. Each now appears at its first level. That matches the page's own "each level includes every benefit below it", so it is not a loss. Jayden should still confirm it (builder Open item).
- Dropped on purpose: the hidden "Adding sponsor logos" maintainer note (its instructions now live in the builder ADR), the section kickers "SPONSORSHIP LEVELS" and "PARTNERSHIP", the "GOLD PARTNERS" bar labels and the arrow glyphs. All are decorative.
- Additions, all derived from existing content or labels: "$100+" for Community (from "give from $100"), the team email in the CTA (from the shared footer), the labels "Benefit", "adds", "What HelioTech does" and "What your support does", and alt text for three photos. No invented facts or names.

## What works

- The hierarchy is the content. Tier names step down from 92 px to 42 px in thin Lexend, and logo slots shrink with them, so rank reads before any number does. That is a good Huxley-style list.
- The benefits matrix is the right answer to eight overlapping lists. The amber unlock marks form a clean diagonal, and the phone ladder (`msheet1.png`) is clear and short.
- The type tiers are exact. There are 5 Ethnocentric `.et` titles and a per-glyph h1 with two-tone PARTNERS, with zero em dashes and zero code comments. Palette discipline holds, with ink text on amber in the CTA.
- No flicker: nothing is hidden before JS runs. Reduced motion is clean, the matrix column hover is gated to fine pointers, and the matrix carries visually hidden "Included / Not included" text for screen readers.
- The amber CTA slab with the team photo is a confident ending, and it matches home's prefooter energy.
