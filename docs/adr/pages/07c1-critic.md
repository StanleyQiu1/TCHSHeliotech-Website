# 07c1 Critic review: Support us page

Date: 2026-12-06. Reviewer: independent critic (did not build the page). Branch `pages/support` at a6159a9, worktree `/home/claude/work/wt/support`, served on port 8837 (stopped after review).

Method: single context. The impeccable launcher and its detector are not executable here (`Permission denied`), so I read the repo context directly and did the detector's job by hand. Lenses applied: design-review, impeccable critique and audit, design-taste-frontend, emil-design-eng, apple-design. Measured against `index.html` and the rules in `brief-common.md`. Bugs fixed by the shared commit b7fb2a0 (pg-index overlap under 760 px, title glyph pop-in) are not reported.

## Verdict

**7 / 10 against home. Fix, then ship.** The type tiers, palette, content preservation and accessibility are solid. The price ladder for the sponsorship levels is the best part of the page and reads like a Huxley event list. Two P0s hold it back. All four "Where support goes" photos break on large retina screens. The FAQ accordion animates a layout property. Three P1s keep it below home: the FAQ only repeats text the page already shows, a templated three-card row repeats the hero links, and the tier names drift away from their amounts at 1024 to 1080 px. Every fix is small.

Checks run:
- `node tools/pages/check.js "http://localhost:8837/Support%20us.html"`: desktop PASS, phone PASS, `{"errors":[],"overflow":0,"broken":[],"lexendBody":[],"emdash":[],"missingAlt":[],"headerMismatch":0}` for both. Note: check.js runs at DPR 1, so it cannot catch P0 #1.
- `node tools/pages/shots.js ... /tmp/support-critic/s`: 13 desktop and 15 phone shots (`s-d-*.png`, `s-m-*.png`, phone contact sheets `msheet0-2.png`). No errors, no overflow at DPR 1.
- My scripts are `/tmp/support-critic/scripts/t.js`, `w.js` and `dpr.js`. Results:
  - Hover on desktop. The ways cards and the tier rows wipe tint in steps, and the arrow nudges (`i-way-mid/end.png`, `i-tier-mid/end.png`, `i-tier-top-end.png`). The pg-index image follows the cursor (`i-index-hover.png`). A FAQ question turns amber-soft on hover (`i-faq-open.png`).
  - Focus order is logical: skip link, nav, Contact the team, See the levels, the 3 ways, the 8 tier Contacts (label-in-name holds), the 4 why rows, the 5 FAQ buttons, the CTA pair, then the footer. Every stop has a 2 px solid outline. Tier links switch to an ink outline on the tint wipe (`i-tier-focus.png`). The link inside a closed FAQ panel is `visibility:hidden`, so it is skipped.
  - Accordion: the panel grows 0, 21, 62, 72, 77, 79 px. Enter opens it, Space closes it. Without JS all five answers are open and the CTA is visible.
  - Reduced motion: nothing is armed and the cover clip is `inset(0%)`. No glyph is hidden, the CTA opacity is 1 and transitions are 0.001 s.
  - Scroll positions: cover `--g` is .25, then .87, then 1.0 at scroll 0, 300 and 600. The goes strip reveals at 1900, the in-kind photo at 6000 and the CTA at the bottom (`i-goes-mid.png`, `i-cta-mid.png`, `i-cta-end.png`).
  - From 1024 to 1280 px (1024, 1100, 1180, 1280): no overflow, no clipped text, no overlapping text boxes, no `.et` overflow. The section shots are `w1024-*.png` and `w1280-*.png`. The one layout problem is P1 #5.
  - `#levels` lands with the title 162 px below the viewport top. `#in-kind` lands with the section at 32 px.
  - Contrast, sampled from screenshots: kind `.hx-p` 5.6:1, FAQ answer 5.3:1, index note 6.6:1, tier perks 8.1:1, CTA ink on amber 8.7:1. All pass.
- Content diff against `git show 748db4d:"Support us.html"`: every fact, number, tier, benefit, why-partner text, in-kind item and link is kept verbatim. The original had no photos, only the logo. Lost: decorative labels only ("Support the program", "Sponsorship levels / What you get", "Other support / In-kind", "Next"). "Not all support is financial" became the first sentence of the in-kind lead. Builder wording, flagged in the ADR's Open list: "Three ways to help" with its three notes, "See the levels", the five FAQ questions, all alt text, and the new why-partner row links (P2 #10).
- FAQ answers checked against the original. All five are supported:
  1. Tax-deductible: the CTA copy says "Contributions are tax-deductible through the Temple City Unified School District."
  2. Materials instead of money: the CTA says "both money and material donations are welcome." The in-kind list gives the rest.
  3. One year: the levels intro gives this word for word.
  4. Levels stack: the levels intro gives this word for word.
  5. Getting started: the CTA copy gives this word for word, with the contact.html link.
  Nothing is invented. Each answer also repeats text that is already visible on the page (P1 #3).

## Findings

### P0

1. **All four "Where support goes" photos 404 on large retina screens.** `Support us.html`, `.sp-go-frame img`. `src` and the `1280w` srcset candidate point at `images/gallery/1280w/{cockpit-wiring,carbon-fiber-bin,trophies-cruiser-sky,shop-shelving}.jpg`. Those files do not exist: these portrait photos only have `800w/` variants, and their originals are 896 to 906 px wide. At 1920x1080 @2x, 2560 @2x and 1440 @3x, the browser picks the 1280w candidate and gets four broken images with alt text showing (`/tmp/support-critic/i-goes-1920dpr2-small.png`, `dpr.js`). Any no-srcset fallback breaks too. This breaks rule 8 and the "always use srcset with the variants" instruction. Jayden's Mac on an external 4K or 5K display hits it.
   Fix, for each of the four images: `src="images/gallery/800w/<name>.jpg" srcset="images/gallery/800w/<name>.jpg 800w, images/gallery/<name>.jpg <W>w"`, with W = 896 (cockpit-wiring), 900 (carbon-fiber-bin), 904 (trophies-cruiser-sky) and 906 (shop-shelving). The originals are listed today, but after the missing 1280w entry. The orchestrator may want to grep the other pages for `1280w/` paths to these four photos.

2. **The FAQ accordion animates `grid-template-rows` (layout).** `css/pages/support.css`, `.sp-faq-list.is-ready .sp-q-panel { transition: grid-template-rows 260ms var(--ease-out); }`. Rule 7 allows only transform, opacity, clip-path and custom properties. Animating layout also shifts everything below it on every frame (emil-design-eng: performance rules).
   Fix: if the FAQ stays (see P1 #3), delete that `transition` line so the panel opens at its full height at once. Keep the opacity fade on `.sp-q-inner`, and add a stepped reveal that is allowed: `.sp-faq-list.is-ready .sp-q-inner { clip-path: inset(0 0 100% 0); transition: opacity 180ms ease, clip-path 220ms steps(5), visibility 0s linear 220ms; } .sp-faq-list.is-ready .sp-q.is-open .sp-q-inner { clip-path: inset(0); transition: opacity 220ms ease, clip-path 220ms steps(5), visibility 0s; }`. If the FAQ is removed, this finding goes with it.

### P1

3. **The FAQ adds no information and pushes the CTA down.** Every answer repeats copy already on screen nearby. Q3 and Q4 are the levels intro word for word (`s-d-04.png`). Q1 and Q5 are the CTA paragraph word for word, and that paragraph sits about 600 px below (`s-d-10.png`, `s-d-11.png`). Q2 is the in-kind section. A sponsor reads the same three sentences two or three times. Apple's Simplicity principle says every element earns its place. taste 4.9 calls for a copy self-audit and content density. The builder also left this open.
   Fix: delete `section.sp-faq` from `Support us.html`, the `.sp-faq-list` block in `js/pages/support.js`, and the `.sp-q*` and `.sp-faq*` rules in `css/pages/support.css` (`images/type/support-questions.svg` can go too). This also clears P0 #2. If Jayden wants an FAQ, keep only questions the page does not already answer, which needs new facts from him.

4. **"Three ways to help" is a templated three-equal-card row that repeats the hero.** `.sp-ways` (`s-d-02.png`) is three identical bordered boxes. taste 9.C bans three equal feature cards. It sits right above the boxed `.sp-spec` grid, so two boxed grids stack back to back (taste: section-layout repetition). Two of its three links (`#levels`, contact.html) repeat the two hero actions one screen above it. Only "Give in kind" adds new wayfinding.
   Fix: delete `section.sp-ways` and its CSS. Add the one new link to the hero: in `.sp-head-actions`, after "See the levels", add `<a class="bracket-link" href="#in-kind">Give in kind</a>`. Keep "Talk with the team" as the CTA button label if Jayden wants the original wording back, and use that one label for every contact intent on the page (taste 4.5, no duplicate CTA intent). If the row stays, break the symmetry instead: make "Sponsor a season" span two rows (`.sp-ways-list { grid-template-columns: 2fr 1fr; } .sp-ways-list li:first-child { grid-row: span 2; }`) and put a photo in that cell.

5. **Tier names drift away from their amounts at 1024 to 1080 px.** Under the `@media (max-width: 1080px)` rule, `.sp-tier-name` moves to grid row 2 while `.sp-tier-perks` spans rows 1 to 2. In tall rows, row 2 takes the extra height, so "SILVER" sits 83 px and "BRONZE" 115 px below their amounts, floating mid-row (`w1024-tiers.png`). On a price ladder the amount and tier name are one unit, so this hurts scanning in the exact range the brief asks about.
   Fix in that media query: `.sp-tier { grid-template-rows: auto 1fr; } .sp-tier-name { align-self: start; }`.

### P2

6. **Text and wipe colours are out of sync mid-hover.** Text colour uses `200ms steps(4)` and the tint uses `260ms steps(6)`. For a frame or two, ink text sits on navy (unreadable perks, a brown amount) and dim text sits on tint (`i-tier-mid.png`, `i-way-mid.png`). Fix: change every `transition: color 200ms steps(4)` in `.sp-way`, `.sp-way-note`, `.sp-way-go`, `.sp-tier-amt`, `.sp-tier-name` and `.sp-tier-perks li` to `color 260ms steps(6)`. The better version (Emil, clip-path tabs) is a clipped ink duplicate that shares the wipe.
7. **The tier row wipe promises a click target the row does not have.** The whole row wipes like a Huxley event row, but only the small `[ CONTACT ]` is a link. Fix: in `js/pages/support.js`, make the row forward clicks to its link: `document.querySelectorAll('.sp-tier').forEach(r => r.addEventListener('click', e => { if (!e.target.closest('a') && !getSelection().toString()) r.querySelector('.sp-tier-link').click(); }));`. Add `@media (hover:hover) and (pointer:fine) { .sp-tier { cursor: pointer; } }`.
8. **The section labels "Impact" and "Partnership" add nothing.** They restate "Where support goes" and "Why partner?" (taste 4.7, eyebrow restraint; the same note as the technical critique). Fix: delete `p.hx-label` from both `.sp-head` blocks. The per-photo labels (Electrical, Fabrication and so on) carry real meaning, so keep them.
9. **The closing amber block is half empty on desktop.** All CTA content sits in the left 55%, and the right side is a flat amber field (`s-d-11.png`). Home's prefooter carries a photo. Fix: `.sp-cta-inner { grid-template-columns: minmax(0,7fr) minmax(0,5fr); align-items: end; }`. Put an existing gallery photo in column 2, for example `images/gallery/*/team-briefing-outdoors.jpg`, revealed with the same stepped clip. Hide it below 760 px.
10. **The why-partner rows link to pages the original never linked.** Awareness goes to Our cars, Innovation to Technical, Outreach to About, Publicity to Media. The builder chose these pairings, and a sponsor who clicks "Publicity" may expect press details rather than the media gallery. It is acceptable because it follows the about page pattern. Jayden should confirm, or change `.pg-index-link` to a non-link row with `href` removed and keep the hover image.
11. **`--amber-soft` (#FFC56B) on the FAQ hover is outside the six-colour palette.** It is a shared home token, so it is low risk. If the strict palette rule should hold on this page, set `.sp-q-btn:hover { color: var(--amber); }`.
12. **Safari (not testable here).** `grid-template-rows` transitions need Safari 16 or later, which is moot if P0 #2 is fixed. Everything else is Safari-safe: there is no `:has()`, the IntersectionObserver has a guard, and `clip-path: inset()` and `aspect-ratio` work in Safari 15 and later.

## What works

- The sponsorship price ladder: large thin Lexend amounts with tabular numbers, the top three in amber, a stepped row wipe, and a per-tier Contact link with an accessible name. It collapses well on phones.
- Rule compliance: Ethnocentric `.et` titles whose `--ar` and `--k` match each viewBox, Lexend only on labels, Exo 2 body text, no comments, no em dashes, no hex colours in the page CSS, one h1 and a clean heading order.
- Content preservation is exact. The five FAQ answers are all supported by the original page's sentences.
- Motion stays motivated and reversible where it should be. The stepped staggered photo reveal and the amber CTA wipe arm only below the fold, everything is static under reduced motion, and the accordion degrades to open without JS.
- Good real team photography is placed where a sponsor wants proof: the cover briefing, the shop and the trophies.
