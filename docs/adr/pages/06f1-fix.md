# 06f1 Fix: Sponsors page, critic findings applied

Date: 2026-12-06. Worktree `/home/claude/work/wt/sponsors`, branch `pages/sponsors`. Merge of `claude/project-thread-2myqci` (b7fb2a0) is `a8b101f` and merged cleanly. Fix commit `54704f2`. Not pushed.

## Task

Apply the findings in `06c1-critic.md` to `sponsors.html`, following `brief-fix.md`. That includes the cross-page image bug, which is this page's P0. Decisions already made: placeholder slots lose `href="#"` and get the quieter `is-open` treatment, and every slot and every word stays. Only page files were edited: `sponsors.html`, `css/pages/sponsors.css`, `js/pages/sponsors.js`.

Skills: `impeccable` (the launcher gave `Permission denied`, so I read `reference/polish.md` and `reference/craft-floor.md` directly), `design-taste-frontend`, `emil-design-eng` and `apple-design` (the page gained enter motion).

## Findings fixed

1. **P0, retina photo.** `.sp-lead-media img` now has `src="images/gallery/800w/trophies-cruiser-sky.jpg"` and `srcset="...800w/trophies-cruiser-sky.jpg 800w, images/gallery/trophies-cruiser-sky.jpg 904w"`. `sizes` is unchanged. I grepped every `src`, `srcset`, `href` and `--et` url on the page (with %20 decoded) against the disk. The trophy 1280w path was the only missing file. I also corrected one wrong descriptor: `team-around-cruiser.jpg` is 2022 px wide, not 2026w.
2. **P1, dead links.** All 24 placeholders (2 lead slots plus 22 tier slots: Gold 4, Silver 6, Bronze 6, Community 6) lost `href="#"`. The critic counted 26; the page has 24. The hover wipe, the amber name, the ink logo text and `:active` scale are now gated to `.sp-slot[href]` and `.sp-lead-slot[href]`. Measured: 0 `href="#"` in main, slots are not focusable, and tab order goes from the 4 jump links straight to "Sponsorship information". Clicking a slot no longer scrolls.
3. **P1, loud placeholders.** `is-open` is on every unfilled slot. CSS as the critic specified: a transparent logo box with a 1 px dashed `rgba(234,240,252,.22)` border, a transparent lead slot, a dashed amber `.45` edge on the open Diamond slot, the open lead name at `clamp(18px,1.7vw,26px)`, and open logo boxes at 3/2 (Gold) and 5/2 (the rest). Text colours are unchanged.
4. **P1, matrix headers.** `.sp-lv-name` is now `clamp(10px,.8vw,11px)`. Added `@media (max-width:1180px) { .sp-matrix-corner{width:30%} .sp-lv-name{letter-spacing:.05em} .sp-matrix thead th{padding:0 3px 14px} }`. The critic's width test found nothing clipped or colliding at 1024, 1100, 1180 or 1280, and the font is 10 px at 1024.
5. **P2, jump-link text vanishing mid-wipe.** Added `.sp-jump a { transition: color 0s linear 110ms }`, and added `.sp-jump a` to the reduced-motion `transition: none` list.
6. **P2, faint staircase.** `td.is-on` is now `rgba(234,240,252,.08)` and the `td` column rule is `rgba(234,240,252,.08)`.
7. **P2, ARIA table.** Removed every `role` and the `aria-labelledby` on `.sp-why-table`. The four h3s are back in the heading outline. I also set `aria-hidden="true"` on the visual column-header row and dropped its hidden "Reason" text. Without the table roles, that row would otherwise be read as a stray line. Each paragraph keeps its `.sp-why-k` label.
8. **P2, column label.** This is a deviation from the critic's fix. "What partners get" fits Awareness and Publicity, but not Innovation ("Your support invests in the engineers...") or Outreach ("Your support carries that spark..."). I used **"Where partners come in"**, which reads true for all four rows, in the header and in all four `.sp-why-k` spans.
9. **P2, corner tick.** The `.sp-slot-logo` background is now just `rgba(2,8,23,.35)`.
10. **P2, CTA black line.** `.sp-cta-media img { top:-4px; height:calc(100% + 4px) }`. Checked at DPR 2 (`/tmp/sponsors-fix/ctaedge.png`): no dark rule.
11. **P2, page motion (optional, done).** `js/pages/sponsors.js` arms `.sp-lead-media`, `.sp-cta-media` and, above 900 px, `.sp-matrix`, but only when they sit below the fold at load. Without JS, with reduced motion, or with no IntersectionObserver, nothing is ever hidden. When an armed element enters, it gets `is-in`. The photo's `img` wipes up with `clip-path: inset(100% 0 0 0)` to `inset(0)` over `450ms steps(5)`. That is the same upward direction as the slot tint wipe. The amber `.is-new` marks step in by column (`--d = (cellIndex-1) * 90ms`, `180ms steps(3)` from `scale(.4)` and opacity 0), so the staircase builds left to right. All armed rules sit inside `@media (prefers-reduced-motion: no-preference)`. The observer also reveals anything that is already above the viewport, which covers restored scroll and jump links. I put the clip on the `img`, not the figure, because Chrome's IntersectionObserver counts the target's own clip-path. A clipped figure never intersected (first DPR run showed an empty block), so the critic's "reuse `--g`" scroll-linked version was replaced with a one-shot IO reveal that needs no scroll listener.
12. **P2, amber stat.** I dropped `.sp-facts div:first-child dd { color: amber }`. All four stats now match home's `hx-spec`. On this page amber already means money amounts, unlocks and the call to action, so a single amber stat diluted that.

## Findings skipped

None.

## Shared changes needed

None.

## How Jayden turns a placeholder into a real sponsor

Tier slot (Gold, Silver, Bronze, Community), before:
```html
<li><a class="sp-slot is-open"><span class="sp-slot-logo"><span>Logo</span></span><span class="sp-slot-name">Sponsor Name</span></a></li>
```
After:
```html
<li><a class="sp-slot" href="https://sponsor-site.example" target="_blank" rel="noopener"><span class="sp-slot-logo"><img src="images/sponsors/acme.png" alt="Acme Engineering"></span><span class="sp-slot-name">Acme Engineering</span></a></li>
```
Four edits: remove `is-open` from the class, add `href` (plus `target="_blank" rel="noopener"` for an outside site), replace `<span>Logo</span>` with the logo `<img>` (CSS fits it to 78% of the box), and replace "Sponsor Name". The slot then gets the solid border, its full tier height and the hover wipe automatically. A sponsor with no website can keep the `<a>` without `href`, as long as `is-open` is removed. It then looks filled but is not a link.

Leading slot (Diamond or Platinum): the same four edits on `<a class="sp-lead-slot is-diamond is-open">` (or `is-platinum`). Also replace the `sp-lead-note` sentence "Add one short sentence explaining how this partner supports HelioTech." with the real sentence. When `is-open` is removed, the sponsor name goes back to its full size and the Diamond edge goes solid.

Unused slots can stay as they are. They are meant to read as open places.

## Evidence

- check.js, after the final change:
```
desktop PASS {"errors":[],"overflow":0,"broken":[],"lexendBody":[],"emdash":[],"missingAlt":[],"headerMismatch":0}
phone PASS {"errors":[],"overflow":0,"broken":[],"lexendBody":[],"emdash":[],"missingAlt":[],"headerMismatch":0}
```
- Critic's `dpr.js`, rerun as `/tmp/sponsors-fix/dpr.js` on port 8846: no 4xx responses at 1440/DPR 2 (loads the 904w original), 390/DPR 3 (904w) or 1440/DPR 1 (800w). Screenshots `/tmp/sponsors-fix/dpr2-1440.png` and `dpr3-390.png` show the photo.
- Critic's `t.js`, rerun as `/tmp/sponsors-fix/t.js` (output `/tmp/sponsors-fix/out.json`). The only edit replaces the slot-focus screenshot with a focusability check, because the slot can no longer take focus. Results: 15 headings including the four Why partner h3s, `deadLinks 0`, `slotFocusable false`, placeholder click leaves `scrollY 3000`, jump links at 0/88/88/88, reduced motion clean (glyph opacity 1, cover `inset(0%)`, slot transition 0.001s), and nothing clipped at 1024 to 1280. Crops: `w1024-spmatrixthead.png`, `h-jump-mid.png`, `h-matrix.png`.
- Filled-slot check `/tmp/sponsors-fix/fill.js`. An open slot on hover keeps its wipe at scaleY 0, a dashed border and an untinted name. The same slot with `is-open` removed and an `href` added wipes fully, its name turns amber, and its border is solid at 4/3 (`filled-hover.png`).
- Full shots: `/tmp/sponsors-fix/shots/s-d-00..11.png` and `s-m-00..13.png`, contact sheets `dsheet.png` and `msheet.png`. The tier list is visibly shorter and quieter on desktop and phone.
- No code comments: grep for `/*`, `//` and `<!--` in the three page files is empty.

## Open

- Jayden should confirm the label "Where partners come in", which replaces "What your support does". It is the builder's own wording, not original content.
- The enter reveal only runs on elements below the fold at load. If a visitor jumps past the Leading photo with a jump link, the photo reveals when they scroll back up to it, which is intended.
- WebKit was not available, so Safari was not tested. Nothing used depends on `:has()` or scroll-driven CSS.
- The matrix merge of duplicate benefit lines is still the builder's open question for Jayden.
