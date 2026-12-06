# 02f1 Fix: Team page, critic findings applied

Date: 2026-12-06. Branch `pages/team` in `/home/claude/work/wt/team`. Inputs: `02c1-critic.md`, `02-team.md`, `brief-fix.md`.

## Task

Merge `claude/project-thread-2myqci` (b7fb2a0, shared pg-stack and pg-index fixes), delete the builder's workarounds that the shared fix makes redundant, then fix the critic's P1s and every P2 that page files allow. Index notes may only use copy that already exists in the old page (`748db4d`) or `index.html`. Do not rename or replace the mugshots. Page files only; no comments; never push.

Skills: impeccable (launcher has no linux-x64 engine, so its polish and craft-floor references were read by hand), design-taste-frontend, emil-design-eng, apple-design.

## Merge and workarounds

- `git merge --no-edit claude/project-thread-2myqci`: clean, merge commit 9214462. No conflicts.
- Deleted from `css/pages/team.css`:
  - `.tm-stack.is-live .pg-stack-card.is-dealt .pg-stack-cap { opacity: 1 }` (site.css now targets `.pg-stack-cap`).
  - `--tm-cap`, the fixed caption height with `overflow: hidden`, and `.tm-stack.is-live .pg-stack-card img { height: calc(100% - var(--tm-cap)) }` (site.js now measures each caption into `--cap-h`). Captions measure 48/48 at 1440, none clipped.
  - The `max-width: 760px` `.tm-subteams .pg-index-link` / `.pg-index-note` stacked layout (site.css now does it below 760px for every pointer). `w700-index.png` stacks correctly.
- Kept: `.tm-stack.is-live .pg-stack-card { grid-column: auto }` on phone. I removed it first, and at 390px Charles's card landed at x=450, off screen (`deal-m.js`). b7fb2a0 stops measure() from wiping inline styles, but site.css still does not reset a stylesheet `grid-column` on live cards. With the reset back, the cards land at x=80 and x=200, a centred 3 + 2. See Shared changes needed.

## Findings fixed

- **P1.1 Roster names wrap.** `.tm-person` is now `minmax(0, 1fr) auto`, and `.tm-links` has a max-width. I measured the critic's exact values and they did not fix it: `26em` resolves against the 17px list font (442px), and at 1101 to 1280 "Charles Jett Li", "Johnathan Kong" and "Stanley Qiu" still wrapped. A row needs about 1280px or more to hold a 15-letter name beside three links. So I used `max-width: 22em` (Stanley's six links wrap 3 + 3) and moved the stacked breakpoint to `max-width: 1320px`. Result: every name is 1 line at 1000, 1024, 1100, 1180, 1200, 1280, 1321, 1360, 1440 and 1680, and no link is left alone on a row.
- **P1.2 First row has no tint padding.** Deleted `.tm-person:first-child { padding-top: 0 }` and added `padding-top: clamp(18px, 2vw, 26px)` to `.tm-group-head`. `rowPad` is now 26px/26px. `focus-first.png` shows the first row's label well inside the tint.
- **P1.3 Index repeats the roster.** The notes now say what each subteam works on. Each one is copied word for word from the "Focus" lines in `index.html`:
  - Electrical: "PCB design, solar, power, wiring, sensing, and control"
  - Mechanical: "Structure, steering, suspension, and braking"
  - Composites: "Molds, layups, bodywork, and structural fabrication"
  - Operations: "Logistics, sponsors, documentation, and race execution"

  I did not use the critic's wording for Electrical and Composites. Those lines recombine original phrases, and the task says to invent nothing.
  - Knock-on change: the Mechanical and Operations roster bodies had been built from those same focus lines, so they now repeated the index. I replaced them with the longer Mechanical and Operations paragraphs from `index.html`, copied verbatim. This also drops the "Vehicle systems:" and "Team operations:" prefixes, which were section labels on the old page.
- **P1.4 Soft mugshots (partial).** Track narrowed to `max-width: 1040px`, so the dealt cards are 190px wide instead of about 217px. The `--lift-max` cap needs site.js, so it is listed under Shared changes needed. Larger originals stay open.
- **P2.1** Desktop index row is now `minmax(0, 6fr) minmax(0, 5fr) 11em` with the number right-aligned. It is scoped to `(min-width: 761px) and (hover: hover) and (pointer: fine)` so it does not fight site.css's touch layout. Measured notesX: 674, 674, 674, 674.
- **P2.2** `.tm-role` uses `text-wrap: balance`, the critic's alternative fix. "ELECTRICAL LEAD, AND / DEVELOPER OF THIS WEBSITE" no longer orphans a word. I chose this over splitting the label so the original fact keeps its wording.
- **P2.3** Phone `.tm-card-name` is 11px with .06em tracking, plus `text-wrap: balance`. "CHARLES / JETT LI" replaces "CHARLES JETT / LI".
- **P2.4** "Different disciplines. One machine." is now the lead sentence of `.pg-intro` (`.tm-lead`, Exo 2 at 22 to 32px, weight 500, white). I removed the cover figcaption so the line does not appear twice.
- **P2.5** `.page-team .pg-cover-frame img { object-position: 50% 72% }`. The photo still has a lot of fence above the team, so the crop can only improve it a little.
- **P2.6** On hover, a roster row now only turns the name amber. The tint wipe is kept for `:focus-within` only, still under fine pointers.
- **P2.7** `.tm-group-title` raised to `min(100%, 380px)`, so the h3 subteam titles roughly match the h4 names. "Meet the crew" stays large because it is the pinned feature.
- **P2.8** `.tm-subteams { padding-top: clamp(24px, 3vw, 48px) }`.
- **P2.9** `.tm-stack .pg-stack-head { gap: 22px }`.
- **P2.10** Each card is wrapped in `a.tm-card-link` pointing to its subteam (`#electrical`, `#mechanical`, `#composites`). Each link has an aria-label of the form "Name, role: contact details", an amber 2px focus outline, and an amber name on hover or focus. Keyboard order is now skip, nav, 5 cards, 4 index rows, roster, CTA, footer.

## Findings skipped

- P1.4: new photos and the `--lift-max` JS cap. The task forbids replacing images, and the cap needs shared files.
- P2.8 second half: aligning the track to start after the deal is a central stack pass. b7fb2a0 already added `align-items: start`.

## Shared changes needed

1. `site.css`: add `.pg-stack.is-live .pg-stack-card { grid-column: auto; grid-row: auto; }`. A page that centres a short last row with `grid-column` (team does this on phone) otherwise pushes that card out of its slot in live mode. Once this ships, team.css can drop its own reset.
2. `site.js` and `site.css`: cap the deal's lift scale from CSS, for example `Math.min(parseFloat(getComputedStyle(stack).getPropertyValue('--lift-max')) || 2.2, ...)`. team.css would then set `.tm-stack { --lift-max: 1.4; }` so the small mugshots are not blown up at the peak of the pile.

## Evidence

- `node tools/pages/check.js "http://localhost:8842/The%20team.html"`:
  - `desktop PASS {"errors":[],"overflow":0,"broken":[],"lexendBody":[],"emdash":[],"missingAlt":[],"headerMismatch":0}`
  - `phone PASS` (same, all empty, `overflow: 0`)
- shots.js: `d {"ovf":0,"broken":[]} []`, `m {"ovf":0,"broken":[]} []`. Screenshots in `/tmp/team-fix/s-d-*.png` and `s-m-*.png`; contact sheets in `/tmp/team-fix/s-d-sheet.png` and `s-m-sheet.png`.
- The critic's scripts were re-run against port 8842, copied to `/tmp/team-fix/scripts/` (`ix.js`, `w.js`, `n.js`), with output in `/tmp/team-fix/c/`:
  - All 5 cards dealt with captions at opacity 1 and 48/48 (`st-1.png`, `deal-d.png`).
  - Index float works (`ix-hover.png`).
  - `rowPad` 26px/26px; all 7 names 1 line at 1440 and at 1024 to 1280.
  - Collision scan at 1024, 1152 and 1280: `[]`.
  - Touch targets under 44px: none.
  - Phone card names 11px.
  - Reduced motion: static, all captions shown, no float (`rm-d.png`, `rm-m.png`).
  - Every focus stop has a visible outline.
- My own scripts:
  - `deal-m.js`: phone fully dealt (`deal-m.png`, `deal-m2.png`), cards at x 20/140/260 and 80/200.
  - `probe2.js`: name lines and link rows at 1000 to 1680.
  - `focus.js`: `focus-first.png` and `index-hover.png`.

## Open

- Mugshots (175 to 258px wide) are still soft on 2x screens. Ask Jayden for larger originals with the same `NameMUG.png` names. The `--lift-max` cap (shared change 2) would help in the meantime.
- Shared change 1 is needed before team.css can drop its last stack workaround.
- The stacked roster breakpoint is now 1320px, not the critic's 1100px. Between 1100 and 1320 the row is stacked (role, name, links below) because the side-by-side row cannot hold the longest names next to three links.
- Mechanical and Operations roster bodies now use home's paragraphs. If Jayden prefers the shorter labels, revert that part only.
- Safari still not tested. `text-wrap: balance` needs Safari 17.5 or later; older versions fall back to normal wrapping.
