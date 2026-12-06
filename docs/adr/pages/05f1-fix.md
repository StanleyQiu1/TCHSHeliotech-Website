# 05f1 Fix: apply critic findings to the Media page

Date: 2026-12-06. Branch `pages/media`, worktree `/home/claude/work/wt/media`, served on port 8845 (server stopped). Inputs: `05c1-critic.md` (critic), `05-media.md` (builder), `brief-fix.md`, `brief-common.md`.

## Task

Merge the shared fix branch, then fix every P0, P1 and page-local P2 from the critic review of `media.html`, plus the known cross-page 1280w portrait bug. Verify and commit. Decisions already made by the coordinator: placeholder news and press rows become non-link rows, any new label is listed here as builder wording, the In the news section stays (Jayden decides later whether to hide it), and the alt text gets fixed.

Steps: `git merge --no-edit claude/project-thread-2myqci` merged cleanly (merge commit ce7052c, which brings b7fb2a0). Skills loaded: impeccable (the launcher gave `Permission denied`, and there is no PRODUCT.md or DESIGN.md, so I read `reference/polish.md` and `reference/craft-floor.md` directly), design-taste-frontend, emil-design-eng, apple-design. Fix commit: 71c2bbd.

## Findings fixed

- **P1 #1, empty archive from below.** I used the critic's guard: the grid piles only if `grid.getBoundingClientRect().top > innerHeight * .5`. I went further, because the guard alone misses two cases:
  - A reload with scroll restoration or a late fragment jump can move the page after the script has already piled the cards.
  - A jump that goes from above the grid to past it fires no IntersectionObserver change.

  The observer now uses `rootMargin: "100000px 0px -50% 0px"`, so any position above the middle line counts. When it fires with the grid top already above the viewport, the cards are placed at once without animation (`place()`). The deal animation runs only when you scroll down into the grid, which is the case it was designed for. Resize does the same: it re-piles if the grid is still below the fold, and places the cards otherwise.
- **P1 #2, phone stage crop.** Inside `max-width: 760px`, the stage images use `object-fit: contain; object-position: 50% 38%` and the gradient starts at 45%. I applied this to `.is-manual` (reduced motion) too, because its 70vh frame cropped the same way.
- **P1 #3, dead links.** All six rows are `<div class="result-row md-row">` with no href, and `div.md-row { pointer-events: none; }`. "Read" and "Download" now read **"Coming soon"**. This is builder wording (mine), not Jayden's.
- **P1 #4, loud placeholders.** `#news .md-big { font-size: clamp(18px, 1.6vw, 24px); }`. At 390px, "OUTLET NAME" then wrapped to two lines next to the wider "Coming soon", so on phones the news meta stacks the date under the outlet (`#news .md-meta { grid-auto-flow: row; gap: 6px; }`). The outlet name now fits on one line (measured 17px tall).
- **P1 #5, label contrast.** `.md-row .result-view .hl { color: rgba(234, 240, 252, .78); }` is page-scoped.
- **P2 #6.** The same rule adds `width: auto; white-space: nowrap`. The gap from the label to the row edge is now 0 at 1024, 1100, 1180 and 1280 (the critic's `viewGap`).
- **P2 #7.** `finishClose()` focuses the trigger only if it is a button or link. Otherwise it focuses `.md-stage-open`. Verified: after clicking the stage frame and pressing Esc, focus is on `BUTTON.md-open`.
- **P2 #8.** Under reduced motion, the stage frame gets `aria-live="polite"`. Verified.
- **P2 #9, white text on tint mid-wipe.** I did not use the minimum fix (`color 0s 240ms`), because on hover-out it leaves ink text on night for 240ms. I used Emil's duplicate-layer technique instead. The critic's `attr(data-label)` version cannot carry the filter count `<sup>` or the expand icon, so each jump link, filter button and "View full size" button has an `aria-hidden` `.md-ink` copy of its own children in the markup. That copy has a tint background and ink text, inherits padding and gap, and is clipped from `inset(0 100% 0 0)` to `inset(0)` over 240ms `steps(5)`. Fill and colour are one layer, so they cannot drift (`/tmp/media-fix/inksheet.png`). Exit reverses along the same path (apple-design spatial consistency). The old `::before` scaleX wipe and colour flip are removed. Accessible names are unchanged: the buttons are named "All 21", "Build 8" and so on, and the link "In the news" and the button "View full size" each resolve exactly once (Playwright `getByRole` and `ariaSnapshot`). The filter announcement still reads the first `span`.
- **P2 #10.** When `live`, `nowEl` is written in the wipe's `done` callback. Verified: mid-wipe the counter still reads 02, and it reads 04 afterwards. An interrupted wipe calls `done` through `finish()`, so the counter never skips.
- **P2 #11.** The alt text is now "Two trophies standing on the front of the Cruiser against a blue sky".
- **P2 #12.** `.md-gallery-note { text-wrap: pretty; }`.
- **P2 #13.** Phone filter buttons use `padding: 0 10px; letter-spacing: .1em`. All four fit on one row at 390 (`s-m-05.png`).
- **P2 #14.** `.md-stage.is-live` height is `100vh + (n - 1) * 55vh`. The stage is now 3,375px on desktop, down from 4,050, and 3,165px on a phone, down from 3,798. The scroll-to-slide mapping is unchanged.
- **Cross-page bug.** `trophies-cruiser-sky` (904w) and `cockpit-wiring` (896w) named `images/gallery/1280w/` files that do not exist. Their srcsets are now `800w/<name>.jpg 800w, <name>.jpg <true width>w`, with `src` still the 800w file. The viewer reads the card's srcset, so it is fixed too. A grep of every `src`, `srcset`, `href` and `url()` in `media.html` (percent-decoded, query strings ignored) finds no other missing file. The page does not use carbon-fiber-bin, garage-whiteboard or shop-shelving.

## Findings skipped

- **P2 #15, Safari.** Not testable here (no WebKit). On the Mac, check `dialog::backdrop` with the WAAPI `clipPath` open and close, `clip-path` steps on `.md-ink` (the `-webkit-clip-path` fallback is set), and `100svh`.

## Shared changes needed

None.

## Evidence

- `node tools/pages/check.js http://localhost:8845/media.html` (confirm pass):
  - desktop PASS {"errors":[],"overflow":0,"broken":[],"lexendBody":[],"emdash":[],"missingAlt":[],"headerMismatch":0}
  - phone PASS {"errors":[],"overflow":0,"broken":[],"lexendBody":[],"emdash":[],"missingAlt":[],"headerMismatch":0}
- Screenshots: `/tmp/media-fix/s-d-*.png`, `s-m-*.png`, contact sheets `dsheet0-1.png` and `msheet0-1.png`. All were looked at.
- The critic's scripts were re-run on 8845 as copies in `/tmp/media-fix/critic/` (`t.js`, `t2.js`, `t3.js`). In `t.js`, the dead-row click is replaced by an assertion: the row is a `DIV` with no href, `pointer-events: none` and the label "Coming soon".
  - Unchanged: stage scroll mapping, reversal, viewer open and focus, arrows, Esc focus return, filter live region, scoped 01/07, reduced motion (manual stage, no pile), no overflow at 1024 to 1280, no page errors.
  - Changed as intended: `viewGap` is 0, focus after the stage-frame close goes to `.md-stage-open`, and the deep links leave the grid unpiled.
  - Expected noise: the "overlaps" list now pairs each label with its own aria-hidden ink duplicate, and `textContent` in the tab log doubles the labels.
- Extra checks are in `/tmp/media-fix/v.js` and `v2.js`. The page-transition cover hides the first ~1s, so the frames in `v2.js` wait 1.6s.
  - Deep links `#news` and `#press-kit` on desktop and phone: not piled at 100ms. Scrolling up shows the cards in place (`deep2-*.png`).
  - Loading at the top piles the cards. Jumping to the footer places them with `transform: none`. Reloading with scroll restored at y ≈ 7,100 leaves them not piled.
  - Scrolling down from the top still piles and then deals (`pile2-*`, `deal2-mid-*`, `deal2-end-*`).
  - DPR 2 and 3, desktop and phone: no broken images, no HTTP errors. The portraits load `800w/` or the original. The viewer opens the trophies portrait at full size with the new alt text (`viewer-*.png`).

## Open

- **For Jayden:** real URLs and files for the three news items and the press kit (logo pack, photo pack, fact sheet). When they exist, switch the rows back to `<a>`, drop the `div.md-row` rule, and replace "Coming soon". Real headlines will also need `svga.py` SVGs, or a decision to set row titles in Exo 2.
- **For Jayden:** whether to hide `#news` and its jump link until there is real coverage. It is kept for now, as instructed.
- "Coming soon" is builder wording.
- Phone stage: the whole photo now sits on night with the caption under it. If Jayden prefers full bleed, the critic's alternative is to apply `contain` only to `[data-photo="0"]`.
- Safari checks (P2 #15).
