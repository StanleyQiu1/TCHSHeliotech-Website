# 04f1 Fix: apply critic findings to the Technical page

Date: 2026-12-06. Branch `pages/technical`, worktree `/home/claude/work/wt/technical`, served on port 8844. Inputs: `04c1-critic.md` (critic), `04-technical.md` (builder), `brief-fix.md`, `brief-common.md`.

## Task

Merge the shared fix branch, then fix every P0, P1 and page-local P2 from the critic review of `Technical.html`, verify, and commit. Only page files plus new resized copies of the schematic image.

Steps: `git merge --no-edit claude/project-thread-2myqci` merged cleanly (merge commit 445d57b, brings b7fb2a0). Skills loaded: impeccable (launcher `Permission denied`, so I read `reference/polish.md` and `reference/craft-floor.md` directly), design-taste-frontend, emil-design-eng, apple-design.

## Findings fixed

- **P0 #1, date.** Before changing anything, I cropped and zoomed the title block of `images/HeliotechV3.0 RevB SCH.jpg` myself (`/tmp/tc-titleblock.png`, `/tmp/tc-date.png`). It reads `Date: 10/9/2026`. `Dated` is now `10/9/2026`.
- **P1 #2, placeholders.** The `.tc-pending li` items are now plain 15px dim text with no box, separated by CSS commas, so each list reads as one sentence. The label changed from "Not yet published" to "Coming next" in all five places. In Documentation, the live "Electrical schematics" row is now full width with a larger name. The three unposted rows sit below it in a 3-column row with dim names. I used 3 columns instead of the critic's 2 so the last row has no empty cell. The layout drops to 1 column below 900px.
- **P1 #3, 6 MB inline image.** I added `images/technical-schematic-1400w.jpg` (228 KB, 1400x990) and `images/technical-schematic-2400w.jpg` (581 KB, 2400x1697) with Pillow at q82, progressive, 4:4:4 chroma. The 4:4:4 setting keeps the thin red and blue lines crisp; 4:2:0 visibly softened them. The original is untouched. The inline `img` uses `srcset` and `sizes="(hover: none) 1100px, (pointer: coarse) 1100px, (max-width: 760px) 1100px, (min-width: 1566px) 1440px, 92vw"`. This adds the touch-pointer conditions (tablets also render 1100px wide) and a cap for wide screens. The loupe reads the original from `data-full` on the img, not from a hard-coded string in JS. "Open full size" still links to the original. Measured picks: phone at DPR3 gets 2400w, desktop at DPR1 gets 1400w, desktop at DPR2 gets 2400w, and the loupe gets the original.
- **P1 #4, section labels.** Deleted the `.tc-line` in `#summary` and the one in `#documents`. Kept the `#systems` line and the power-path label.
- **P1 #5, unlit path text contrast.** Opacity went from .5 to .82, which gives about 6:1 on #071A53 (computed). The phone threshold went from `vh * .72` to `vh * .85`. Phone lit counts are now 0/1/2/4/5/5, up from 0/0/1/3/4/5.
- **P2 #6.** Keyboard tab changes call `select(next, true, false)`. Verified: after ArrowDown, `is-entering` is false and the animation is `none`. Clicks still animate.
- **P2 #7.** Units are no longer uppercased (`m²`, `kWh`, `kW cont.`, `kg`), set at 12px with .04em tracking. The Classified grid's word labels stay uppercase through `.tc-figs.is-text dd small`.
- **P2 #8.** `@media (max-width: 1180px) { .tc-figs { 2 columns } }`. There are no awkward wraps at 1024 (`/tmp/technical-fix/w1024-tc-summary.png`).
- **P2 #9.** The electronics link now reads "The Classified car's 12 V sheet". The critic's "See the Classified car's 12 V schematic" wrapped to two lines at 390px with a stray bracket, so I shortened it. The doc type is now `KiCad`, rendered uppercase like the other tags. I relabelled `Sheet` as `Design`, not `Board`. The title block only shows "GILBERT V3.0" as the drawing's name and "TCHS Heliotech 12V Subsystem (Classified Car)" as the title. Nothing on it says it is a board, so "Design" avoids adding a claim.
- **P2 #10, tab wipe.** I used the critic's better version. Each tab has an `aria-hidden` duplicate label (`.tc-tab-ink`) with the tint background and ink text, clipped by `clip-path: inset(0 100% 0 0)` and opened to `inset(0)` at 260ms `steps(6)`. Colour and fill are now one layer, so they cannot drift (`/tmp/technical-fix/f-tab-mid.png` shows a clean split through the letters). This replaces `.tc-tab::before` and the selected colour rules. The focus ring is now a `::after` border drawn above the ink layer. The old `outline-offset: -2px` was hidden under the ink (`/tmp/technical-fix/f-tab-key.png`).
- **P2 #11.** `.tc-doc-type` has `min-width: 6.2em; text-align: center`. The critic's 4.6em was too narrow for "KICAD" with .14em tracking.
- **P2 #12.** Panel `sizes` is `(max-width: 899px) 100vw, 60vw` on all five. I kept `cockpit-wiring` because no other gallery photo with a 1280w variant shows electronics (checked steering-wheel-sign and cockpit-solar-canopy). Its 896w original is the cap.
- **P2 #13.** The sheet now watches the `fine` media query (`addEventListener` with an `addListener` fallback). It swaps the hint and the region role and tabindex, and turns the loupe on or off. Verified: resizing to 700px gives the pan hint with role=region and tabindex=0, and back at 1440 the magnify hint returns with one loupe.
- **P2 #15, optional.** On phones and tablets (untabbed), each `.tc-panel-media` image reveals once with a 280ms `steps(5)` clip as it enters, through IntersectionObserver. The `is-staged` class is added only by JS and only without reduced motion, so the no-JS and reduced-motion views are static.

## Findings skipped

- **P2 #14, Safari blend in the pan frame.** It can't be tested here (no WebKit). Check on the Mac in iOS Safari: `mix-blend-mode: multiply` inside the `overflow-x: auto` frame. If the paper shows white, it still degrades fine.

## Shared changes needed

None.

## Evidence

- `node tools/pages/check.js http://localhost:8844/Technical.html` (confirm pass):
  - desktop PASS {"errors":[],"overflow":0,"broken":[],"lexendBody":[],"emdash":[],"missingAlt":[],"headerMismatch":0}
  - phone PASS {"errors":[],"overflow":0,"broken":[],"lexendBody":[],"emdash":[],"missingAlt":[],"headerMismatch":0}
- Screenshots: `/tmp/technical-fix/s-d-*.png`, `s-m-*.png`, contact sheets `dsheet0-1.jpg`, `msheet0-1.jpg`. All were looked at.
- The critic's scripts were re-run against 8844 (`/tmp/technical-fix/t.js`, `gap.js`, `anc.js`). Tabs, rapid clicks, the deep link, the loupe, reduced motion (path unarmed, panel animation none) and jump-link anchors all behave as before, with no page errors. Two results look different but are expected:
  - The "overlaps" list at 1024 to 1280 now flags each tab label against its own `aria-hidden` ink duplicate. That overlap is the technique itself.
  - The focus scan reports `outline=none` on tabs because their ring is now the `::after` border. It is visible in `f-tab-key.png`.
- Extra checks are in `/tmp/technical-fix/mid.js` and `key.js`: the mid-wipe frame, keyboard without animation, srcset picks per DPR, the loupe source, and the `fine` switch on resize.

## Open

- Author name (Stanley Qiu) on the schematic: this is still the builder's open item for Jayden to confirm.
- "Design" as the label for "Gilbert V3.0" and "KiCad" as the doc tag are my wording.
- iOS Safari blend check (P2 #14).
