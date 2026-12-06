# 07 Support page rebuild

Date: 2026-12-06. Status: done. Branch `pages/support`, worktree `/home/claude/work/wt/support`. Commit a6159a9.

## Task
Rebuild `Support us.html` in the redesign: shared shell, pg-head with an Ethnocentric glyph title, moving pg-cover team photo, ways to support as scannable options with real links, numbers in hx-spec style, FAQ as an accessible accordion, closing amber CTA. Keep every fact and link. Page CSS in `css/pages/support.css`.

## Steps
1. Read brief-common.md, site.md, ADR 0001, index.html, site.css/site.js, and the finished about page for conventions.
2. Loaded skills: impeccable (launcher binary missing for linux-x64, so project context was read by hand), design-taste-frontend, emil-design-eng, apple-design.
3. Inventoried the old page: hero copy, 4 stats, 4 "where support goes" items, 8 sponsorship levels with benefits, 4 "why partner" items, in-kind list, closing copy, links to contact.html and sponsors.html.
4. Generated the title (`svgglyphs.py`, "THERE IS MORE|LEFT TO [BUILD.]") and six section titles (`svga.py`, `images/type/support-*.svg`).
5. Wrote main to /tmp/support-main.html, ran newpage.py and syncshell.py, added `js/pages/support.js` after the page CSS link.
6. Wrote support.css and support.js, ran check.js and shots.js, fixed one issue (reveal), confirmed.

## Decisions
- Page order: pg-head, pg-cover (team-briefing-pointing), "Three ways to help" link row (levels, in-kind, contact), hx-spec, where support goes (4 portrait photos), sponsorship levels, why partner (pg-index), in-kind, questions, amber CTA.
- Sponsorship levels are a price ladder: amount (Lexend 200, tabular), tier name, benefits, one `[ Contact ]` link per level with an aria-label naming the tier. Top three amounts in amber. Row hover/focus-within gives the house stepped tint wipe (fine pointers only).
- FAQ: the old page had none. Built five questions only from its own sentences (tax deduction through TCUSD, money and material donations, one-year term, levels stack, how to start). Accordion: button in h3 with aria-expanded/aria-controls, panel role=region, height via grid-template-rows 0fr to 1fr (260 ms), inner visibility hidden when closed so collapsed links are not focusable. Without JS every answer is open.
- Reveals (photo strip, in-kind photo, CTA amber block) use stepped clip-path, armed only below the fold and only without reduced motion. Clip goes on a child or pseudo element, because Chromium's IntersectionObserver never fires for a target that is itself clipped to nothing.
- One contact label on the page: "Contact the team". Original "Talk with the team" kept as the name of the third way.
- Arrows are CSS-drawn, not unicode glyphs.
- Why-partner rows link to related pages (our cars, technical, about, media), following the about page pattern.

## Evidence
- `node tools/pages/check.js "http://localhost:8827/Support%20us.html"`:
  - desktop PASS {"errors":[],"overflow":0,"broken":[],"lexendBody":[],"emdash":[],"missingAlt":[],"headerMismatch":0}
  - phone PASS (same)
- Screenshots: /tmp/support/s-d-*.png, /tmp/support/s-m-*.png, contact sheets /tmp/support/sheet-*.png.
- Accordion probe (Playwright, Chromium): closed height 0 and hidden; open grows 0, 39, 62, 75, 77, 79 px with no jump; Enter toggles closed; Tab moves to the next question.
- Links in main: contact.html, sponsors.html, #levels, #in-kind, our%20cars.html, Technical.html, about.html, media.html.

## Open
- The FAQ is restructured content, not original Q&A. Jayden may prefer to drop it or add real questions.
- "Three ways to help" and "Eight sponsorship levels" are counts of existing content, not new claims.
- The page title reads "There is more left to build." Home's prefooter uses the same line; if that feels repetitive, "Support HelioTech" is the alternative.
- pg-index at the narrow mouse width in the phone screenshot shows the known shared bug; not worked around, per brief.
- Safari not tested (no WebKit in the container). grid-template-rows transitions need Safari 16+.
