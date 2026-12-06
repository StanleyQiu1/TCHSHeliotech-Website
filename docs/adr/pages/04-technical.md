# 04 Technical page rebuild

Date: 2026-12-06. Branch: `pages/technical` (worktree `/home/claude/work/wt/technical`). Commits: 9239548, 1b67917.

## Task

Rebuild `Technical.html` on the shared page system: shared head, nav and footer, an Ethnocentric glyph title (BUILT ON|[ENGINEERING]), a cover, the power path as a stepped sequence, the five subsystems with full detail, the schematic large and inspectable, and the closing link to the cars. Keep every fact from the old page.

## Steps

1. Read brief-common.md, docs/architecture/site.md, ADR 0001, index.html, site.css and site.js. Loaded skills impeccable, design-taste-frontend, emil-design-eng and apple-design. The impeccable context script could not run (no linux-x64 engine binary), so I read the repo context directly.
2. Audited the old page: hero, vehicle summary (two cars), power path (5 stages), 5 subsystem spec tables (many "—" values), 4 document rows linking to `#`, next link. The schematic image (`images/HeliotechV3.0 RevB SCH.jpg`, 7016x4961, 6 MB) was only an old CSS background.
3. Generated the title with svgglyphs.py and 11 static titles with svga.py (`images/type/technical-*.svg`).
4. Wrote `/tmp/technical-main.html`, ran newpage.py and syncshell.py, added `js/pages/technical.js` after the page CSS link.
5. Wrote `css/pages/technical.css` and `js/pages/technical.js`. One fix pass (text spec overflow, `[hidden]` overridden by `display:grid`, phone pan trapping vertical scroll), one confirm pass.

## Decisions

- Design read: engineering spec page for sponsors, judges and students, Huxley-style thin uppercase labels on the navy gradient, stepped motion. Dials 7 / 6 / 5.
- Sections: pg-head, pg-cover (electrical-enclosure-demo), vehicle summary (two columns of big thin Lexend figures), power path, subsystems, schematic, documentation, hx-prefooter closing (cruiser-front-quarter).
- Power path: five nodes on a rail (horizontal on desktop, vertical on phone). Nodes light one at a time, 150 ms apart, toward a scroll-derived target, so fast scrolling still reads as current flowing in sequence. Fill uses `steps(6)`. Reversible on scroll up. Reduced motion: all lit, no transitions.
- Subsystems: Huxley character tabs at 900 px and up (vertical tablist, selected tab gets a stepped tint wipe, panel image swaps with a stepped clip wipe). Below 900 px and without JS all five panels stack, so nothing is hidden on phones. ARIA roles are added only when tabs are active. Anchors `#energy` to `#telemetry` are kept and select the right tab.
- Unknown specs ("—" on the old page) are grouped per subsystem as "Not yet published" tags instead of dashes. Top speed reads "Not yet published". "≈10 kWh" kept; in prose I wrote "about 10 kWh".
- Schematic: shown on a tint sheet with `mix-blend-mode: multiply` so the white paper becomes the palette tint. Desktop (fine pointer, over 760 px): a 3x loupe that follows the cursor with transforms only. Touch or narrow: the sheet renders 1100 px wide in a horizontal pan region. Both get an "Open full size" link to the original JPG for native zoom.
- Documents: the electrical schematics row links to `#schematic`; the other three had `href="#"`, so they are plain rows marked "Not yet posted" instead of dead links.

## Evidence

- `node tools/pages/check.js http://localhost:8824/Technical.html`:
  - desktop PASS {"errors":[],"overflow":0,"broken":[],"lexendBody":[],"emdash":[],"missingAlt":[],"headerMismatch":0}
  - phone PASS {"errors":[],"overflow":0,"broken":[],"lexendBody":[],"emdash":[],"missingAlt":[],"headerMismatch":0}
- Screenshots: `/tmp/technical/s-d-*.png`, `/tmp/technical/s-m-*.png`, contact sheets `/tmp/technical/sheet2-d.jpg`, `/tmp/technical/sheet2-m.jpg`.
- Interaction test `/tmp/tc-test/t.js`: tab click and arrow keys switch panels, `#telemetry` deep link selects that tab, loupe renders (`/tmp/technical/t-loupe.png`), phone shows 5 stacked panels and a pannable sheet, reduced motion leaves the path unarmed (all lit), no-JS shows all panels and no tablist. No page errors.
- Not tested in WebKit (not available in the container). Safari-relevant choices: no `:has()`, `-webkit-mask` comes from the shared `.et`, `mix-blend-mode` and `clip-path: inset()` are supported in Safari 15+.

## Open

- The schematic JPG is 6 MB with no 800w/1280w/2400w variants, and I was not allowed to add files outside `images/type/`. It is lazy loaded, but a 2400w variant for the inline view (keep the original for the loupe and full-size link) would help phones a lot.
- The schematic caption and paragraph take their facts from the drawing's own title block and block labels (Gilbert V3.0, Rev B, Stanley Qiu, 10/8/2026, KiCad, 12 V subsystem for the Classified car, block names). They were not in the old page text. Confirm the team is happy to show the author name.
- "Not yet published" and "Not yet posted" are my wording for the old dashes and `#` links.
- Subsystem photo choices are guesses from file names (shop-race-strategy for telemetry, cockpit-wiring for electronics). cockpit-wiring has no 1280w variant.
- The power path label "From sunlight to motion" and the subsystem "Subsystem 0N" labels are kept from the old page even though the taste skill discourages eyebrows.
