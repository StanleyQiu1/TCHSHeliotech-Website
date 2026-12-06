# 09 Shared pg-* component fixes

## Task
Fix five bugs in the shared inner-page components (`.pg-*` in site.css, pg-* block in site.js): stack captions never returning, fixed 34px caption assumption, grid-column cards leaving their slot, pg-index overlap for mouse users under 760px, and the flickery pg-title glyph pop-in. Update docs/architecture/site.md. Commit b7fb2a0 on claude/project-thread-2myqci.

## Steps
1. Read docs/architecture/site.md and the brief Rules.
2. Added test cases to kit.html (git-excluded): `id="crew"`, a `grid-column:-2` card, a two-line caption.
3. Probed with Playwright (/tmp/kitfix/probe.js): compared each live card's rect at the end of the deal with its natural grid rect, caption opacity, image bottom vs caption top, and index name/note overlap at 1440, 700 and 390.
4. Fixed CSS and JS, re-probed, traced the title transition frame by frame (/tmp/kitfix/t2.js), checked reduced motion.
5. Ran tools/pages/check.js (kit and index: PASS desktop and phone) and shots.js; reviewed contact sheets plus 700px index and stack shots.

## Decisions
- Root cause of the grid-column bug: `measure()` set `card.style.cssText = ""`, wiping authored inline placement on every re-measure (fonts.ready, load, resize). Now it removes only transform, width, height, z-index and --cap-h. Base offset uses the stick's padding box (clientLeft/clientTop) to match the absolute containing block.
- Caption height is measured per card into `--cap-h`; the image uses `calc(100% - var(--cap-h))`. The track gets `align-items: start` so a card's natural rect is its content and not a stretched row height, which keeps live and static images identical.
- Index: link/note stacking moved into `(hover: none), (pointer: coarse), (max-width: 760px)`; the inline image stays touch-only so mouse users at narrow widths keep the cursor-follow image.
- Title: `font-size: 692px` on `.pg-type` makes `.12em` equal 0.12 of the 692-unit glyph height (83 SVG user units); `.12em` at the inherited 16px would have been invisible. The transition sits only on `.is-armed.is-in`, otherwise arming itself transitioned 1 to 0 and then reversed (the old code had the same hidden flaw). Delays are `key * 420` ms. A reduced-motion media rule backs up the JS guard.
- The 520 ms entrance exceeds the 300 ms UI rule by explicit request (entrance, not UI feedback).

## Evidence
- Live vs natural rects match to within 1px (spread just under 1 at travel-2) at 1440, 700, 390; the grid-column:-2 card sits in the last column; caption opacity 1 after deal; caption bottom equals card bottom for one and two-line captions.
- Index at 700px: name/note vertical overlap -13px (no overlap), was +26px.
- Title glyph samples: opacity 0 to 1 and translate 83 to 0 smoothly over about 500 ms after its delay; max delay 409 ms. Reduced motion: no is-armed, 0 hidden glyphs.
- check.js PASS for kit.html and index.html on desktop and phone; shots.js no errors, no overflow.

## Open
- The pinned stack has a fixed 100vh with overflow hidden; a layout whose cards need more height than the viewport (many rows, holes from explicit placement, spanning cards with a 4:5 image) is cut off. Pages should keep stacks to one or two rows.
- Safari not verified here (WebKit unavailable in the container). CSS transforms on SVG paths with em units are supported in Safari, but worth a check on Jayden's Mac.
- kit.html keeps the new test cases (git-excluded); the original is at /tmp/kit.orig.html.
