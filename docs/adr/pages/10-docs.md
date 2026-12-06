# 10 Docs: architecture doc and ADRs for the inner pages

Date: 2026-12-06. Branch `pages/docs`, worktree `/home/claude/work/wt/docs`. Commit `8dda701`. Not pushed.

## Task

Compile the inner-page ADRs (00 to 09) into repo documentation: copy every ADR into `docs/adr/pages/`, write `docs/architecture/pages.md` for the 8 inner pages, and add an "Inner pages" pointer section to `docs/architecture/site.md`. Edit only files under `docs/`.

## Steps

1. Loaded the `engineering:documentation` and `engineering:architecture` skills.
2. Read 00-index, all 8 builder files, all 8 fix files, 09-shared-fix, and the critics' verdicts, findings and Jayden mentions. Critic files have no Open section, so their Jayden items were taken from the fix files that answered them.
3. Read the tools in the worktree: `tools/pages/newpage.py`, `syncshell.py`, `check.js`, `shots.js`, `shell/head.html`, and `tools/type/svga.py`, `svgglyphs.py`, `svgcolor.py`.
4. Checked claims against the code with grep: body classes, page CSS and JS paths and cache keys, `pg-*` and `hx-*` usage per page, section ids, scroll listeners, the 24 `is-open` sponsor slots, no `href="#"` left in sponsors or media, the FAQ gone from Support us, the Formspree action, the remaining "Not yet published" on Technical, and the five portrait photos missing from `images/gallery/1280w/`.
5. Confirmed that none of the queued shared changes is in `site.css`, `site.js` or `script.js` yet (`.pg-index-float` is still 220 to 340 px, no `--lift-max`, no `is-static`, no stack `grid-column` reset, `.story-label` has no font family).
6. Copied the 26 ADR files, wrote `pages.md`, appended the pointer to `site.md`, ran the validations and committed.

## Decisions

- `pages.md` links to the ADRs, tools and pages instead of repeating them. Page sections are short lists of sections and page-only behaviour.
- Documented `tools/pages/newpage.py` and the type scripts with their real argument order, read from the code.
- Noted that Sponsors and Support us share the `sp-` CSS prefix and overlapping class names. This is safe only while each page loads its own CSS file.
- Noted that `syncshell.py` never touches `<head>`, which answers the About builder's worry about losing the page script tag.
- Open questions: 35, grouped by page, plus one cross-page Safari item. Merged duplicates (Safari across all pages; the Technical author name raised by builder, critic and fixer; the Sponsors matrix merge raised by builder, critic and fixer; the Media news and press items raised by critic and fixer). Dropped items the fix passes already settled (for example the Support FAQ, which the coordinator removed, now asked as "do you want one with real questions").
- Placed technical follow-ups (edge bands on photos, about float covering long names, `pointer-events: none` blocking text selection) under Known limits, not under questions.

## Evidence

- `grep -c '—' docs/architecture/pages.md` prints `0`. No en dashes either.
- All 26 files in the ADR folder exist in `docs/adr/pages/` and are byte-identical (`cmp`).
- Link check (Python, percent-decoded, anchors stripped): `pages.md 55 links, 0 broken`, `site.md 2 links, 0 broken`.
- The commit holds only `.md` files under `docs/`. No font file.

## Open

- This ADR was written after `8dda701`, so it went into `docs/adr/pages/` in a second docs-only commit to keep the repo copy complete.
- When the smooth-scroll branch lands the queued shared changes, update the "Shared changes still queued" table in `pages.md` and delete the page workarounds it lists.
- When Jayden answers a question, remove it from `pages.md` and record the answer in the page's ADR or a new one.
