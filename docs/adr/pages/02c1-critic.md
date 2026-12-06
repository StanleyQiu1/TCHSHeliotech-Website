# 02c1 Critic: Team page (`The team.html`, branch `pages/team`, commit f260682)

Date: 2026-12-06. Reviewer: an independent critic who did not build the page. Review only. No page files were edited.

Lenses used: design-review, impeccable (critique and audit, read by hand), design-taste-frontend, emil-design-eng, apple-design.
Impeccable: the context loader and detector did not run (`no engine binary for linux-x64`), so there was no deterministic scan. I ran the review in one context with no Task tool, so this is a degraded run under impeccable's rules.

## Verdict

**7.5 / 10 against home's standard. Ship after a short fix pass. No P0s.**

The page uses the house system correctly: the per-glyph `THE [TEAM]` title, the Ethnocentric masks, the tracked Lexend labels, Exo body, the stepped wipes and the amber CTA. It keeps every original link and fact, and it passes check.js and the 1024 to 1280 collision scan. It falls short of home in two areas. The roster's two-column row wraps names at desktop widths and leaves the first row's hover tint with no top padding. The page also says "who leads what" three times in a row (deal, index, roster), so the subteam index adds little new information.

## Evidence

- `node tools/pages/check.js "http://localhost:8832/The%20team.html"`:
  - `desktop PASS {"errors":[],"overflow":0,"broken":[],"lexendBody":[],"emdash":[],"missingAlt":[],"headerMismatch":0}`
  - `phone PASS {"errors":[],"overflow":0,"broken":[],"lexendBody":[],"emdash":[],"missingAlt":[],"headerMismatch":0}`
- shots.js: `d {"ovf":0,"broken":[]} []`, `m {"ovf":0,"broken":[]} []`. Screenshots are `/tmp/team-critic/s-d-00..11.png` and `s-m-00..11.png`, with phone contact sheets at `/tmp/team-critic/m-sheet0.png` and `m-sheet1.png`.
- My interaction scripts are `/tmp/team-critic/scripts/ix.js`, `w.js` and `n.js`:
  - Card deal at 0.15, 0.45, 0.7 and 1.0 of the pinned travel: `st-*.png`. Cards start dealing after 0.7. At 1.0 all five cards are `is-dealt` with captions at opacity 1, and no caption is clipped (scrollHeight equals clientHeight, 56/56).
  - Index hover: `ix-hover.png`. The float image is on and shows the right row's photo, and the tint wipe works.
  - Roster hover: `ro-hover-first.png` and `ro-hover-second.png`.
  - Keyboard: 45 tabs go skip link, nav, 4 index rows, 19 roster contacts, CTA, footer. Each stop has a visible outline (amber, or ink on the tint row). See `focus-14.png`.
  - Reduced motion: `rm-d.png` and `rm-m.png`. The stack is not pinned, the cards are static, all captions show, and there is no index float. This is a good static layout.
  - Text collisions and truncation at 1024, 1152 and 1280, outside the pile: none. Horizontal overflow: 0.
  - Touch targets under 44px on a phone with touch: none.
  - Narrow mouse window at 700px: `w700-index-hover.png`. The page's `max-width: 760px` workaround for `pg-index` stacks cleanly. This is correct.
- Contrast, measured: `.tm-role` (72% tint) is at least 4.7:1 on the brightest cobalt at the bottom of the roster. The amber `.pg-index-num` is 6.2:1. The card roles are at least 4.9:1. All pass.
- Content diff against `748db4d`: the set of `href`s in main is identical (19 contacts plus contact.html). All five mugshots are kept with their file names unchanged. There are no em or en dashes and no comments. Mechanical and Operations bodies reuse the focus lines from home, which I verified in `index.html`. The new copy (index intro, roster intro, deal note, join line) is marked as builder wording in 02-team.md.

## Findings

### P0
None.

### P1

1. **Roster names wrap at desktop while half the row is empty.**
   - What I saw: at 1440, "Johnathan Kong" and "Addison Garner" break onto two lines (`s-d-08.png`, `s-d-09.png`). At 1024 to 1280, "Charles Jett Li" also wraps (script output: name heights of 59 to 73px, which is 2 lines). At 1024 the contacts also wrap unevenly, leaving one "[ EMAIL ]" alone on a second line (`w1024-roster.png`). The cause is that `.tm-person` splits name and links 1fr/1fr, so a single "[ EMAIL ]" still reserves half the row.
   - Why it matters: impeccable type check ("run the real copy at every breakpoint"), Huxley list rhythm, and Apple Craft: "nothing is random".
   - Fix in `css/pages/team.css`:
     - Set `.tm-person { grid-template-columns: minmax(0, 1fr) auto; }`.
     - Set `.tm-links { max-width: 26em; }` so Stanley's six links still wrap into a tidy block.
     - Move the stacked breakpoint from `@media (max-width: 1000px)` to `@media (max-width: 1100px)`.

2. **The first roster row's hover tint has no top padding.**
   - What I saw: `.tm-person:first-child { padding-top: 0 }` puts the "ELECTRICAL CAPTAIN" label flush against the top edge of the tint wipe (`ro-hover-first.png`). The second row has 26px of padding and looks right (`ro-hover-second.png`). This happens on all four groups and on keyboard focus-within too.
   - Why it matters: emil-design-eng ("unseen details compound"). This is the signature hover of the section, and it looks broken on the first row it reaches.
   - Fix in `css/pages/team.css`: delete the `.tm-person:first-child { padding-top: 0; }` rule. To keep the name aligned with the Ethnocentric title, add `.tm-group-head { padding-top: clamp(18px, 2vw, 26px); }`.

3. **The subteam index repeats the deal and the roster.**
   - What I saw: the same 7 names appear three times in about two screens: the card captions, the `.pg-index-note` text ("Captain Haley Han and lead Stanley Qiu") and the roster. The index's only new information is "2 positions", which the roster shows anyway. It reads as a table of contents for the section directly below it (`s-d-06.png`).
   - Why it matters: design-taste-frontend (content density, "motion must be motivated" for the image reveal) and impeccable cognitive load. The index should tell the reader what each subteam does, not who is in it again.
   - Fix in `The team.html`, `.pg-index-note`: replace the four notes with what each subteam works on, using existing copy only:
     - Electrical: "High and low voltage: solar, powertrain and custom PCBs"
     - Mechanical: "Structure, steering, suspension, and braking"
     - Composites: "Carbon chassis, shell and structural parts"
     - Operations: "Logistics, sponsors, documentation, and race execution"

     Then shorten the roster group bodies, or keep them. They are the full versions. Optionally drop `.pg-index-num` and give the row a fixed width instead (see P2.1).

4. **The mugshots are visibly soft at the peak of the deal.**
   - What I saw: the originals are 175 to 258px wide (Stanley is 175x189). The pile scales them to about 450px tall (`lift` up to 2.2 in `site.js`), and the dealt row shows them at about 217px CSS width, which is 434 device pixels on 2x screens. Haley and Charles look smeared in `s-d-02.png`, `s-d-03.png` and `st-0.45.png`. This is the moment the page is meant to show off the team.
   - Why it matters: impeccable craft floor and the "exemplary" bar. The page has no CSS-only fix because the scale is written inline by `site.js`.
   - Fix:
     - Ask Jayden for larger originals under the same `NameMUG.png` names. This is the best fix.
     - Meanwhile, the central `pg-stack` fix should read a cap from CSS, for example `--lift-max` (`Math.min(parseFloat(getComputedStyle(stack).getPropertyValue('--lift-max')) || 2.2, ...)`), and `team.css` should set `.tm-stack { --lift-max: 1.4; }`.
     - Add `.tm-stack .pg-stack-track { max-width: 1040px; }` (now 1180px) so the dealt cards are a little smaller and closer to the natural size of the originals.

### P2

1. **Index notes do not line up.**
   - What I saw: the Composites note starts at x=721 and the others at x=714 (script output `notesX: [714,714,721,714]`, visible in `s-d-06.png`). This is because the `auto` third column is narrower for "1 POSITION".
   - Fix: add `.tm-subteams .pg-index-link { grid-template-columns: minmax(0, 6fr) minmax(0, 5fr) 11em; }` and `.tm-subteams .pg-index-num { text-align: right; }`, inside `@media (min-width: 761px)`.

2. **Stanley's role label leaves an orphan word.**
   - What I saw: "ELECTRICAL LEAD, AND DEVELOPER OF THIS / WEBSITE" leaves "WEBSITE" alone on the second line of an 11px tracked label (`s-d-07.png`). It wraps again on phone.
   - Fix in `The team.html`: make the label "Electrical lead". Add the website credit as Exo text under the name, for example `<p class="tm-note hx-p">Also built this website.</p>`. Alternatively, use `text-wrap: balance` on `.tm-role`.

3. **Card names on phone are 10px Lexend.**
   - What I saw: `.tm-card-name` is 10px at `max-width: 760px`, below a comfortable label size. "CHARLES JETT / LI" also wraps to 2 lines (`m-sheet0.png`, frame 5).
   - Fix: set `.tm-card-name { font-size: 11px; letter-spacing: .06em; }` on phone. On phone you can also show only the first name plus the last initial, or drop the tracking to `.04em`.

4. **The old headline is demoted to a small caption.**
   - What I saw: "Different disciplines. One machine." was the original h1 and is now an 11px caption under the cover (`s-d-01.png`). It is kept, so nothing is lost, but it reads as a caption, not a statement.
   - Fix: use it as `.pg-intro`'s lead sentence, or set the cover caption at `--cap-sm` Ethnocentric (`team-one-machine.svg`). Alternatively, accept it as it is: the meaning is kept.

5. **The cover crop shows mostly fence.**
   - What I saw: the first viewport shows the chain-link fence and a washed-out sky above the team (`s-d-00.png`).
   - Fix: add `.page-team .pg-cover img { object-position: 50% 72%; }`.

6. **The wipe on non-clickable rows suggests a click target.**
   - What I saw: `.tm-person` rows get the full-row tint on hover, but the row is not a link. Only the bracket links are. On Huxley, a wiped row is a link.
   - Why it matters: Apple Familiarity, "things that look the same behave the same". The index rows that wipe are links.
   - Fix: keep the wipe only for `:focus-within`, and on `:hover` change only the name colour. Alternatively, make `.tm-name` a mailto link with the person's first email.

7. **Heading scale is inconsistent.**
   - What I saw: the h2 "Meet the crew" renders with about a 70px cap height. The h2s "Four subteams" and "Captains and leads" are about 30px (`--cap-md`). The h3 group titles (about 26px) are smaller than the h4 names (40px Lexend).
   - Fix: give `.tm-crew-title` `class="et is-sized"` with `--cap: var(--cap-lg)`. Alternatively, keep it big as the pinned feature and raise `.tm-group-title` to `width: min(100%, 380px)` so each h3 at least matches the h4 names.

8. **Dead space after the deal.**
   - What I saw: about 300px of empty navy between the dealt row and "Four subteams" (`s-d-05.png`), plus about 230px under the cover caption (`s-d-01.png`). This is mostly shared `pg-stack` behaviour.
   - Fix: add `.tm-subteams { padding-top: clamp(24px, 3vw, 48px); }`. Note the gap for the central stack pass: align the track to `start` after the deal.

9. **Crew note is tight under the giant title.**
   - What I saw: there is a 14px gap under a title with about a 70px cap height (`s-d-02.png`).
   - Fix: set `.tm-stack .pg-stack-head { gap: 22px; }`.

10. **Cards are a dead end.**
    - What I saw: the dealt cards are not links.
    - Fix (opportunity): wrap each card in `<a href="#electrical">` and so on, so a face leads to that person's contacts. Add a focus style on the card border (`outline: 2px solid var(--amber)`).

### Shared-component workarounds (judged, not re-reported)

All three are correct and not ugly:
- `.tm-stack.is-live .pg-stack-card.is-dealt .pg-stack-cap { opacity: 1 }` restores the captions.
- `--tm-cap` with `img { height: calc(100% - var(--tm-cap)) }` handles the caption height. Captions measure 56/56 and are not clipped.
- `.tm-stack.is-live .pg-stack-card { grid-column: auto }` fixes the grid-column placement. Slots are measured before `is-live`, so the phone layout of 3 cards plus 2 centred is right.

The 760px `pg-index` layout also works (`w700-index-hover.png`). All four should be deleted from team.css once site.css ships the central fixes.

### Not tested
- Safari/WebKit is not available in the container. Nothing on the page relies on `:has()` or scroll-driven CSS. Masks go through the shared `.et` class, which includes `-webkit-mask`. The deal's inline transforms and `position: sticky` inside `overflow: hidden` are the parts most likely to differ in Safari. Check them on Jayden's Mac.

## What works

- The per-glyph `THE [TEAM]` title, the three-label meta row and the facts strip match home's head almost exactly (`s-d-00.png`).
- The deal is the right use of the Bark reference: it shows faces first, uses a tilted pile, and lands in a responsive grid with captions. The reduced-motion layout is a clean 5-up grid (`rm-d.png`).
- The roster as a Huxley event list works: subteam titles in Ethnocentric, large thin names, bracket contacts that are all at least 44px tall, and aria-labels that name the person. Keyboard focus is visible everywhere, including ink outlines on the tint row.
- The content is complete and honest. Operations is not padded with made-up portraits, and the placeholder paragraphs were removed, not invented.
