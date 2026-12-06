# 02 Team page rebuild

Date: 2026-12-06. Status: done, waiting on review. Branch `pages/team` in `/home/claude/work/wt/team`. Commit `f260682`.

## Task

Rebuild `The team.html` on the shared page system: shared head, nav and footer; a `pg-head` with an Ethnocentric glyph title; a `pg-cover` from `images/gallery/`; a Bark-style `pg-stack` card deal of the people with their real mugshots; the subteams as a `pg-index` with cursor image reveal; any other original content laid out Huxley-style. Page CSS in `css/pages/team.css`. Keep every original fact, name and link. Never rename the mugshots.

## Steps

1. Read `brief-common.md`, `docs/architecture/site.md`, ADR 0001, `site.css` and `site.js` (pg-* parts), the old page, and the Bark contact sheets ("meet the mutts" deal and the services list with image reveal).
2. Loaded the skills: `impeccable` (its context script could not run: the launcher has no execute bit, and through `sh` it reports no engine binary for linux-x64, so I read the craft floor by hand; there is no PRODUCT.md or DESIGN.md in the repo), `design-taste-frontend`, `emil-design-eng`, `apple-design`.
3. Pulled out the real content: 7 positions in 4 subteams. Electrical: Haley Han (captain), Stanley Qiu (lead, and developer of this website). Mechanical: Anson Wen (captain), Charles Jett Li (lead). Composites: Jillian Si (lead). Operations: Johnathan Kong and Addison Garner (leads, no photo). Every email, phone, LinkedIn, Instagram, website and GitHub link, the hero intro, the "4 subteams / 7 positions" facts, the "Different disciplines. One machine." line and the "Join the build" contact link.
4. Generated type with `tools/type`: inline glyph title "THE [TEAM]" and `images/type/team-meet-the-crew.svg`, `team-subteams.svg`, `team-roster.svg` ("CAPTAINS AND LEADS"), `team-join-the-build.svg`. Subteam titles reuse home's `electrical/mechanical/composites/operations.svg`.
5. Wrote the main through a small generator (`/tmp/teamgen/gen.py`) so the seven contact rows come from one data table, then ran `newpage.py` and `syncshell.py`.
6. Wrote `css/pages/team.css`, ran check.js and shots.js, inspected desktop and phone, did one fix pass (phone card placement, narrow pg-index layout, link column width), then a confirm pass, plus reduced-motion screenshots.

## Decisions

- Page order: head, cover, crew deal, subteam index, roster, join CTA. The deal shows the faces first, the index explains the structure, and the roster is where you act (contact someone).
- Deal: the five people with mugshots are dealt (`--n:5`, 5 columns on desktop; on phone a 6-column grid with 3 + 2 centred cards). Johnathan Kong and Addison Garner have no photo on the original page, so they are listed in the roster with their contacts, not dealt with made-up placeholders. The deal note says it covers electrical, mechanical and composites.
- Card captions: Lexend name plus Exo role, in a fixed-height caption (`--tm-cap`: 56px desktop, 64px phone) so the live image height matches the static layout.
- Subteam index: each row links to that subteam's roster anchor (`#electrical` and so on). Note shows who leads it; the amber number shows its number of positions (2, 2, 1, 2, which adds up to the original 7). Photos: electrical-enclosure-demo, chassis-build, carbon-fiber-bin, shop-race-strategy.
- Roster (Huxley event list): 4/8 grid per subteam, Ethnocentric subteam title plus body, then one row per person (role label, large thin Lexend name, bracket-link contacts at least 44px tall). Rows get the stepped tint wipe on hover or focus-within, on fine pointers only. Contacts are text bracket links ("Email", "Call", "LinkedIn"...) with aria-labels naming the person, replacing the old hand-drawn icon set.
- Subteam bodies: Electrical and Composites use the original descriptions (Composites lightly tightened, "ex:" list turned into a sentence). Mechanical and Operations were `[PLACEHOLDER]` on the old page, so they use the original section labels ("Vehicle systems", "Team operations") plus the focus lines that already ship on home ("Structure, steering, suspension, and braking", "Logistics, sponsors, documentation, and race execution").
- Cover: team-around-cruiser, caption "Different disciplines / One machine" from the old hero h1. Join CTA: hx-prefooter on team-briefing-pointing, one "Contact us" button (same label as the nav CTA).
- No page JS was needed.

## Evidence

- `node tools/pages/check.js "http://localhost:8822/The%20team.html"`:
  - `desktop PASS {"errors":[],"overflow":0,"broken":[],"lexendBody":[],"emdash":[],"missingAlt":[],"headerMismatch":0}`
  - `phone PASS {"errors":[],"overflow":0,"broken":[],"lexendBody":[],"emdash":[],"missingAlt":[],"headerMismatch":0}`
- shots.js: `d {"ovf":0,"broken":[]} []`, `m {"ovf":0,"broken":[]} []`. Screenshots: `/tmp/team/s-d-00..11.png`, `/tmp/team/s-m-00..11.png`.
- Interaction states: `/tmp/team/st-d-0.3.png` (pile), `/tmp/team/st-d-0.92.png` (dealing), `/tmp/team/ix-d.png` (index hover with image reveal), `/tmp/team/ro-d.png` (roster row wipe), phone equivalents `*-m*.png`, `/tmp/team/dbg-m.png` (phone fully dealt), `/tmp/team/rm-d.png` and `rm-m.png` (reduced motion static layout).
- All 19 original contact links and the contact.html link are present once in the new page (grep check).

## Open

- Shared component bugs, worked around in team.css, not fixed in site.css:
  1. `pg-stack` caption reveal: site.css shows captions with `.pg-stack.is-live .pg-stack-card.is-dealt figcaption`, but the documented markup is `li.pg-stack-card > .pg-stack-cap` (a `figcaption` cannot sit in an `li`). Captions never come back after the deal unless the page adds `.is-dealt .pg-stack-cap { opacity: 1 }`. The fix belongs in site.css: target `.pg-stack-cap`.
  2. `pg-stack` live mode hard-codes the caption height as 34px (`height: calc(100% - 34px)`). Two-line captions overflow. A `--cap-h` custom property would fix it for every page.
  3. `pg-stack` live cards are `position: absolute` inside the sticky grid. Any `grid-column` a page puts on a card (for example to centre a short last row) makes the absolute card use that grid area as its containing block and pushes it off its slot. Pages must reset `grid-column: auto` under `.is-live`, or site.css should do it.
  4. `pg-index` only switches to the stacked narrow layout under `(hover: none), (pointer: coarse)`. A narrow window with a mouse (and the 390px Playwright run) gets the three-column desktop row, where the note overlaps the name. team.css adds a `max-width: 760px` layout; site.css should have one too.
- The mugshots are small (175 to 258 px wide), so they look soft on 2x screens, especially while the pile is scaled up. Larger originals would help.
- Johnathan Kong and Addison Garner have no photo, so the deal only shows five of seven. If photos arrive (please keep the `NameMUG.png` naming), add them to the deal and change `--n`/`--cols` to 7.
- Guesses: "Seven positions across four subteams. Reach any of them directly.", the subteam index intro, the deal note and the join line ("Want to join HelioTech or ask the team a question? Start on the contact page.") are my functional copy, not original facts. The old Mechanical, Operations and Join paragraphs were placeholders and were dropped.
- Safari was not tested (no WebKit here). Masks use `-webkit-mask` through the shared `.et` class. No `:has()` and no scroll-driven CSS.
- Personal phone numbers and emails of students stay public, as they were on the old page. Worth checking that the team wants that.
