# 05c1 Critic review: Media page

Date: 2026-12-06. Reviewer: independent critic (did not build the page). Branch `pages/media` at 7cf25df, worktree `/home/claude/work/wt/media`, served on port 8835 (server stopped after the review).

Method: DEGRADED, single context. The impeccable launcher is not executable here (`Permission denied`), so neither `impeccable context` nor `impeccable detect` ran. No PRODUCT.md or DESIGN.md exists, so I read the repo context directly. No sub-agent tool is available. Lenses applied: design-review, impeccable critique and audit, design-taste-frontend, emil-design-eng and apple-design. Measured against `index.html` and the rules in `brief-common.md`. Bugs already fixed by b7fb2a0 (pg-stack captions, grid-column cards, pg-index below 760px, title flicker) are not reported.

## Verdict

**7.5 / 10 against home. Fix, then ship.** The gallery is the best motion work on the inner pages so far. The staircase block wipe on the pinned stage (`wipesheet.png`), the tilted pile that deals into a CSS-driven grid (`pilesheet.png`) and the `<dialog>` viewer are all on-brand, stepped and accessible. Below the gallery the page drops off. Two thirds of the lower half are placeholder rows set at display size, and they are dead links that throw you to the top of an 8,900 px page. There are two real bugs: the archive is an empty blue screen when you reach it from below, and the phone stage crops the team photo to a third of the team. No P0s. Five P1s, all small fixes.

Checks run:
- `node tools/pages/check.js http://localhost:8835/media.html`: desktop PASS and phone PASS, both `{"errors":[],"overflow":0,"broken":[],"lexendBody":[],"emdash":[],"missingAlt":[],"headerMismatch":0}`.
- `node tools/pages/shots.js ... /tmp/media-critic/s`: 13 desktop and 14 phone shots (`s-d-*.png`, `s-m-*.png`, phone contact sheets `msheet0.png` and `msheet1.png`). No errors, no overflow, no broken images.
- My scripts `/tmp/media-critic/t.js`, `t2.js` and `t3.js`:
  - Stage scroll positions (desktop, travel fraction to slide): -0.3 → 01, 0 → 01, 0.1 → 01, 0.25 → 02, 0.5 → 03, 0.75 → 05, 0.95 → 06, 1.05 → 06. It reverses when you scroll back up. Next from 03 scrolls to 04.
  - Wipe frames at 40, 120, 240 and 400 ms (`wipe-*.png`, `wipesheet.png`): the staircase grows from the top-right corner, and there is no blank frame.
  - Hover (desktop): stage buttons turn tint (`h-stagebtn.png`), View full size wipes (`h-open.png`), a card gets the stepped tint border and scale (`h-card.png`), filter buttons wipe (`h-filter.png`), and news and kit rows get the home tint wipe (`h-row.png`, `h-kitrow.png`).
  - Focus order is logical: skip link, nav, jump links, stage prev, next and View full size, the four filters, then the cards in DOM order, the six press rows, contact the team, footer. Every stop has an outline.
  - Viewer: Enter on a card opens it with focus on Close and the page scroll locked. ArrowRight wipes to photo 2 of 21 (`v-wipe.png`). Esc closes and focus returns to the card. After the Team filter the viewer reads 01/07. Clicking the stage frame and then pressing Esc leaves focus on BODY (finding 7).
  - Filter: Team gives "Showing 7 photos: Team 7" in the live region, with the gather and deal shown in `filter-mid.png` and `filter-end.png`.
  - Reduced motion: the stage is `is-manual` (792 px, no pin), the card transform is `none`, the grid is not piled and the glyph opacity is 1 (`rm-stage.png`, `rm-archive.png`). Next swaps instantly.
  - From 1024 to 1280 px (1024, 1100, 1180, 1280): no horizontal overflow, no clipped text and no overlapping text boxes (`w1024-*.png` to `w1280-*.png`). The only measurable defect in that range is the Read/Download gap (finding 6).
  - Phone touch targets: every control is at least 44 px except the inline "contact the team" text link, which is exempt.
  - Deep link and scrolling up into the archive: `deep-d.png`, `deep-m.png`, `deep-up.png` (finding 1).
- Content diff against `git show 748db4d:media.html`:
  - Kept: all 7 real photos (media build 1, 2 and 4, welding, car cleaning, build cutting, team photo) with their original captions and alt text, every press row's text, and the contact link.
  - Dropped: the four "PHOTO n / Caption" placeholder tiles, the Featured video block (all placeholders: "Video title", dashes, `href="#"`) and the "Race day" filter (no race-day photos). The builder flagged all three in the ADR, and I agree.
  - Invented: captions, alt text and categories for the 14 added gallery photos. All are the builder's own descriptive wording and are flagged as such in the builder's ADR. One of them is factually wrong (finding 11).

## Findings

### P0

None. No code comments, palette only (every colour in `media.css` is a token or an rgba of night or tint), correct type tiers, zero em dashes, one h1, a logical heading order, and all original real content kept.

### P1

1. **The archive is an empty blue screen when you reach it from below.** `js/pages/media.js` calls `firstPile()` on load, whatever the scroll position. It stacks all 21 cards at grid top + 24vh and only deals once the grid crosses the top half of the viewport. Anyone who comes from below sees an empty viewport, then cards fly down from off-screen: the `#news` and `#press-kit` deep links, the jump nav plus scrolling back up, a reload with scroll restoration, or scrolling up from the footer. On desktop it is empty at 100 ms and half-dealt at 400 ms (`deep-d.png`, `deep-up.png`). On a phone it is still empty at 400 ms (`deep-m.png`). This breaks the "no flicker" brief, and per apple-design, motion should start from where the content actually is.
   Fix in `js/pages/media.js`: only pile when the grid is still below the fold. Change `if (!dealt && "IntersectionObserver" in window) {` to `if (!dealt && "IntersectionObserver" in window && grid.getBoundingClientRect().top > window.innerHeight * .5) {`. The existing `else { dealt = true; }` then covers every other case. In the resize handler, also check `grid.getBoundingClientRect().top > innerHeight * .5` before calling `firstPile()`.

2. **The phone stage crops the team photo to 7 of about 20 members.** On a 390x844 phone, `.md-stage.is-live .md-slide img` uses `object-fit: cover` on a full-height frame. That shows about 31% of the width of each 3:2 photo (`s-m-01.png`), so the first slide of the showpiece cuts most of the team out of the team photo, and the Cruiser shots show fragments (`msheet0.png`). That works against "show the team as exemplary" (design-review: responsive should reorganise, not just crop).
   Fix in `css/pages/media.css`, inside `@media (max-width: 760px)`: add `.md-stage.is-live .md-slide img { object-fit: contain; object-position: 50% 38%; }` and `.md-stage.is-live .md-slide::after { inset: 45% 0 0; }`. The photo then sits whole in the upper middle on night, and the caption and bar sit under it. If Jayden prefers full bleed, use the `contain` rule only for `[data-photo="0"]`.

3. **Six dead `href="#"` rows look like live links.** Every In the news and Press kit row is `<a class="result-row md-row" href="#">` with the full hover wipe, a chevron and "Read" or "Download". Clicking one jumps to the top of an 8,900 px page (verified: `scrollY` 0 after the click). The original also had `#`, but the rebuild adds stronger affordances to links that do nothing (impeccable heuristics: error prevention and match with the real world; Nielsen 5).
   Fix in `media.html`: change the six `<a class="result-row md-row" href="#">` ... `</a>` to `<div class="result-row md-row">` ... `</div>`. Change "Read" and "Download" to "Coming soon" (builder wording; say so in the ADR). In `css/pages/media.css`, add `div.md-row { pointer-events: none; }` so the wipe does not promise a click. When Jayden supplies real URLs and files, switch the rows back to `<a>`. Keep this as an open question for him.

4. **Placeholders are the loudest text in the lower half.** "OUTLET NAME" is set in `.md-big` at up to 50 px Lexend, three identical times, and "ARTICLE HEADLINE" is an Ethnocentric title (`s-d-09.png`, `jump-news.png`). The last thing a visitor sees before the footer reads as an unfinished template (impeccable emotional journey, peak-end rule; taste copy self-audit). Rule 5 keeps the rows, so lower their weight instead.
   Fix in `css/pages/media.css`: `#news .md-big { font-size: clamp(18px, 1.6vw, 24px); }`. Ask Jayden either for real coverage or whether to hide `#news` (and its jump link) until there is some. Real headlines will also need new `svga.py` SVGs, or a decision to set row titles as Exo 2 text.

5. **"Read" and "Download" fail contrast, and touch never brightens them.** The shared `.result-view .hl` is `rgba(234,240,252,.34)`, which measures 2.1:1 on the kit rows and 2.2:1 on the news rows. On phones there is no hover, so it stays at that contrast (`s-m-10.png`, `s-m-11.png`). This breaks rule 8 for 12 px text.
   Fix in `css/pages/media.css` (page-scoped, `site.css` untouched): `.md-row .result-view .hl { color: rgba(234, 240, 252, .78); }`.

### P2

6. **Read/Download floats and its hover block is a slab.** `.md-row .hl { width: 100% }` also hits the third cell. The label sits 74 to 200 px left of the row's right edge from 1024 to 1440 (measured), and on hover the tint block is about 286 px wide (`h-row.png`). Home right-aligns its "View" (gap 0, `home-results.png`). Fix: `.md-row .result-view .hl { width: auto; }`.
7. **Focus is lost after you close a viewer opened from the stage frame.** `frame.addEventListener("click", () => openActive(frame))` makes the non-focusable div the trigger, so `activeElement` is BODY after Esc. Fix in `finishClose()`: `const back = trigger && trigger.matches("button, a") ? trigger : document.querySelector(".md-stage-open"); if (back) back.focus({ preventScroll: true });`.
8. **Manual stage changes are silent to screen readers.** Under reduced motion, Prev and Next swap slides, but the counter is `aria-hidden` and nothing is live. Fix: in the stage block, `if (!live) frame.setAttribute("aria-live", "polite");`.
9. **Filter and jump-button wipes show white text on tint mid-wipe.** "AL" and "TE" in `filter-mid.png`: the colour flips at 120 ms while `scaleX` steps for 240 ms. Emil's tab technique fixes it: add `data-label` to each button and a `::after { content: attr(data-label); color: var(--ink); }` that shares the `::before` clip. The minimum fix is `transition: color 0s linear 240ms`, so ink appears exactly when the tint completes.
10. **The stage counter runs ahead of the picture.** `show()` writes `nowEl` at once, while the old caption stays visible for the 480 ms wipe (`pilesheet.png` top left: "The Temple City wrap" next to 06/06). Fix: move `nowEl.textContent = pad(index + 1)` into the wipe's `done` callback when `live`.
11. **One alt text is wrong.** `trophies-cruiser-sky.jpg` says "on the back of the Cruiser". The HELIOTECH lettering under the trophies is on the front panel (compare `cruiser-solar-roof` and `cruiser-front-quarter`). Fix: "Two trophies standing on the front of the Cruiser against a blue sky".
12. **The gallery note leaves an orphan.** "...see it full / size." at 1440 and 1024 (`s-d-00.png`, `w1024-md-head.png`). Fix: `.md-gallery-note { text-wrap: pretty; }`.
13. **The phone filter wraps.** "THE CAR" drops to its own row (`msheet0.png` last frame). Fix inside `@media (max-width: 760px)`: `.md-filter button { padding: 0 10px; letter-spacing: .1em; }` keeps all four on one line at 390.
14. **The stage dwell is long for content that repeats.** The stage takes 4,050 px on desktop and 3,798 px on a phone (43% of the phone page) for six photos, and the archive repeats all six right after it. Consider `height: calc(100vh + (var(--n, 6) - 1) * 55vh)` on `.md-stage.is-live`. That is a judgement call; the current pacing is not broken.
15. **Safari (untested here).** The builder's list is right. On the Mac, also check that `dialog::backdrop` combined with WAAPI `clipPath` on the dialog animates in Safari 16 or later. Where it does not, it degrades to an instant open, which is fine.

## What works

- The stage is real Bark: a pinned full-bleed frame, an 8x5 staircase polygon in 8 steps with the image settling from 1.06, direction-aware, and every image warmed one viewport ahead so no frame is empty.
- The pile-and-deal reads slots from the live grid, so the layout stays CSS-driven, with a 28 ms stagger and tint-bordered cards. Refiltering gathers the visible cards, swaps the set and deals again, with a live-region count.
- The viewer is solid: native `showModal`, focus to Close, a trap, Esc via `cancel`, focus return, scroll lock, arrows, Home and End, swipe with a 10 px direction lock, 1:1 drag, a velocity commit, and wipes that enter from the swipe side.
- Reduced motion gets a deliberate static layout, not a broken one. Without JS the stage is a captioned list.
- Content honesty: every real photo and caption is kept, placeholders were not dressed up as facts, and the builder flagged every guess.
