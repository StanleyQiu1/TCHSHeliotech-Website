# 07f1 Fix: apply critic findings to the Support us page

Date: 2026-12-06. Branch `pages/support`, worktree `/home/claude/work/wt/support`, served on port 8847 (stopped after the work). Inputs: `07c1-critic.md` and `07-support.md`. Brief: `/home/claude/work/brief-fix.md`.

## Task
Merge the shared fix branch, then fix every P0 and P1 and every P2 that the page files allow. Includes the cross-page 1280w portrait bug. Decisions already made: remove the FAQ (HTML, JS, CSS), and remove the "Three ways to help" card row in favour of a "Give in kind" hero link.

Skills: impeccable (the launcher returns `Permission denied`, so I read `craft-floor.md` and `polish.md` directly), design-taste-frontend, emil-design-eng. apple-design was not needed, because no new motion was added beyond one stepped clip reveal in the house style.

Step 1: `git merge --no-edit claude/project-thread-2myqci` merged cleanly (site.css, site.js, docs/architecture/site.md). No conflicts.

## Findings fixed
- **P0 #1, 1280w portrait images.** The four "Where support goes" photos now use `src="images/gallery/800w/<name>.jpg"` and `srcset="800w/<name>.jpg 800w, <name>.jpg <W>w"`, where W is 896 for cockpit-wiring, 900 for carbon-fiber-bin, 904 for trophies-cruiser-sky and 906 for shop-shelving. A scan of every src, srcset, href and url() in the page (decoded) finds 56 paths and 0 missing.
- **P0 #2 and P1 #3, the FAQ.** Removed `section.sp-faq`, the accordion JS, all `.sp-q*`, `.sp-faq*` and `.sp-inline` CSS with their reduced-motion entries, and `images/type/support-questions.svg` (git rm). This also removes the `grid-template-rows` transition.
- **P1 #4, Three ways to help.** Removed `section.sp-ways` and all `.sp-way*` CSS. Added `<a class="bracket-link" href="#in-kind">Give in kind</a>` after "See the levels" in `.sp-head-actions`. Every original link is still on the page: contact.html 14 times and sponsors.html 5 times, counting the shell. The only new wayfinding the row had was #in-kind, and the hero now carries it. I kept "Contact the team" as the single contact label (taste 4.5). The original hero said "Talk with the team"; see Open.
- **P1 #5, tier names drifting at 1024 to 1080 px.** In the 1080 px query: `.sp-tier { grid-template-rows: auto 1fr }` and `.sp-tier-name { align-self: start }`. The 1024 shot shows each name directly under its amount.
- **P2 #6, colour out of sync with the wipe.** Every tier colour transition is now `color 260ms steps(6)`, matching the wipe. `.sp-tier-link` gets the same timing, because the shared bracket-link uses `.25s` linear. The reduced-motion block now covers these elements. The text colour still changes uniformly while the wipe sweeps left to right, so the right-hand perks show a mid tone for about 2 frames (`i-tier-mid.png`). The clipped ink duplicate would fix that fully, but it duplicates the tier content in the DOM, so I left it out (see Open).
- **P2 #7, rows not clickable.** In `js/pages/support.js`, a click anywhere on a `.sp-tier` row, outside a link and with no text selected, forwards to its `.sp-tier-link`. On fine pointers the row shows `cursor: pointer`. Verified: clicking row 4 at mid-width navigates to contact.html.
- **P2 #8, section labels.** Deleted `p.hx-label` "Impact" and "Partnership". The per-photo labels stay.
- **P2 #9, half-empty CTA.** `.sp-cta-inner` is now a `7fr / 5fr` grid aligned to the end. The copy moved into `.sp-cta-body`, and column 2 holds `.sp-cta-media` with a 5/4 frame. It reveals with the house stepped clip (`inset(100% 0 0 0)` to `inset(0)`, 280 ms steps(7), 200 ms after the amber wipe), only when armed below the fold. It is hidden below 760 px and is lazy, so phones never fetch it. I used team-around-cruiser instead of the critic's team-briefing-outdoors, because that photo is already the Outreach hover image on this page. The team gathered around the car also suits "Let's talk."
- **P2 #11, amber-soft.** Gone with the FAQ.
- **P2 #12, Safari.** Moot now: the page has no `grid-template-rows` transition.

Extra fix, found while verifying: many gallery photos carry 1 to 6 px near-black letterbox bands on one or more edges. For example, team-around-cruiser has 6 rows at the top and cockpit-wiring 6 rows at the top; carbon-fiber-bin, shop-shelving, trophies-cruiser-sky and others have 1 to 3 columns at the sides. On the amber CTA this showed as a dark line along the photo's top edge. Page fix: `transform: scale(1.02)` on `.sp-go-frame img`, `.sp-kind-media img` and `.sp-cta-media img`. Their frames already clip overflow. The transform is static, not animated.

## Findings skipped
- **P2 #10, why-partner rows linking to Our cars, Technical, About and Media.** This is Jayden's call. The links are unchanged (see Open).

## Shared changes needed
- None for this page's findings.
- Asset note for the orchestrator: these gallery originals and their variants have near-black edge bands: team-around-cruiser, cockpit-wiring, team-body-shell (top, 6 px), heliotech-sign, plus 1 to 3 px side columns on most others (luminance of about 16 at the edge). Other pages that frame these photos on light or amber surfaces will show a hairline. Re-exporting the images with the band trimmed would fix this everywhere. The files keep their names; only the pixels change.

## Evidence
- `node tools/pages/check.js "http://localhost:8847/Support%20us.html"`:
  - desktop PASS {"errors":[],"overflow":0,"broken":[],"lexendBody":[],"emdash":[],"missingAlt":[],"headerMismatch":0}
  - phone PASS (same)
  - Both runs were repeated after the final CSS change, with the same result.
- Screenshots: `/tmp/support-fix/s-d-*.png`, `s-m-*.png`, contact sheets `s-d-sheet.png` and `s-m-sheet.png`. Also `cta-1440dpr2.png`, `goes-1440dpr2.png`, `w1024-*.png`, `w1280-*.png` and `w768-*.png`.
- The critic's scripts, adapted to port 8847 with the removed-section steps dropped, are in `/tmp/support-fix/scripts/{dpr,t,w}.js`.
  - `dpr.js` at 1440@1, 1440@2, 1920@2, 2560@2, 1440@3 and 390@3: zero HTTP responses of 400 or above. All four strip photos load: the 800w file at DPR 1 and 1440@2, the originals at 1920@2, 2560@2 and 1440@3. The only images not loaded are display:none lazy ones (the shared pg-index hover images, and the CTA photo on phones).
  - `t.js`:
    - Focus order: skip link, nav, Contact the team, See the levels, Give in kind, 8 tier Contacts, 4 why rows, CTA pair, footer. Every stop has a 2 px solid outline, and outlines on the tint and amber surfaces are ink.
    - Row click goes to contact.html, and the cursor is a pointer.
    - The #levels title lands at 162 px and the #in-kind section at 32 px.
    - Scroll reveals: goes at 1900, kind at 6000, and the CTA plus its photo at the bottom.
    - Reduced motion: 0 armed, CTA opacity 1, tier transitions 0.001 s, CTA image clip none.
    - Without JS: CTA opacity 1, image clip none.
    - At 1024, 1100, 1180 and 1280 px: overflow 0, no clipped text, no overlapping text, no `.et` overflow.

## Open
- **Hero CTA label.** The original hero said "Talk with the team" and the original closing CTA said "Contact the team". Both now read "Contact the team" (one label per intent). Jayden may prefer the original hero wording.
- **P2 #10.** The why-partner rows link to Our cars, Technical, About and Media, pairings the original never had. Jayden should confirm them, or the rows become non-links that keep the hover image.
- **Tier hover.** The perk text on the right changes colour slightly before the wipe reaches it. Exact sync needs a clipped duplicate of each row's text. I judged that not worth the doubled DOM on an 8-row list.
- **CTA photo choice.** team-around-cruiser is my pick in place of the critic's suggestion, because the suggested photo is already used on this page.
