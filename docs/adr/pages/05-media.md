# 05 Media page rebuild

Date: 2026-12-06. Branch `pages/media`, worktree `/home/claude/work/wt/media`. Commits `1c86139` (section titles) and `7cf25df` (page).

## Task

Rebuild `media.html` on the shared page system with the gallery as the showpiece. Use the original photos plus the best of `images/gallery/`, take cues from Bark Studio's full-bleed photos that swap with stepped block wipes and its card pile that deals out, and add an accessible viewer (arrow keys, Esc, focus trap, swipe). Keep In the news and Press kit with every original item and link, laid out Huxley style. No flicker: stepped or smooth wipes only.

## Steps

1. Read brief-common, `docs/architecture/site.md`, ADR 0001, `site.css`/`site.js` (pg-* and result-list), home markup and the finished about page for conventions.
2. Loaded skills: impeccable (its launcher is not executable and has no linux-x64 engine, so I read the project docs directly; no PRODUCT.md or DESIGN.md exists), design-taste-frontend, emil-design-eng, apple-design.
3. Looked at Bark sheet `36d2d864` (staircase block wipe between full-bleed photos) and `b6a4c098`. Made a contact sheet of all candidate photos.
4. Title with `svgglyphs.py` ("MEDIA|[AND PRESS]", ar 8069/1562). Section and row titles with `svga.py`: `media-photo-gallery`, `media-in-the-news`, `media-press-kit`, `media-logo-pack`, `media-photo-pack`, `media-fact-sheet`, `media-article-headline`.
5. Generated the main markup from a small script in `/tmp/media-build/gen.py` (photo list, srcsets, cards), ran `newpage.py` and `syncshell.py`, then added the `js/pages/media.js` tag after `site.js`.
6. Wrote `css/pages/media.css` and `js/pages/media.js`. Served on 8825, ran check.js, shots.js, a Playwright viewer test, one fix pass and one confirm pass.

## Decisions

- Page order: pg-head (meta labels, glyph title, intro, an "On this page" jump nav), gallery (Ethnocentric heading, featured stage, archive), In the news, Press kit plus the contact line.
- Featured stage: six landscape photos in a pinned full-bleed frame (`.md-stage`, height 100vh plus 70vh per extra slide). Scroll position picks the slide. The incoming slide is revealed by a staircase `clip-path: polygon()` that grows from the top corner in 8 steps over 480 ms (8x5 blocks, 4x6 on phones), with the image settling from scale 1.06 to 1 on the same steps. Forward wipes come from the right, backward from the left. Prev and next buttons scroll to a slide, "View full size" (and clicking the frame) opens the viewer. All six stage images are switched to eager loading when the stage is a viewport away, so a wipe never reveals an empty frame.
- Archive: all 21 photos in a 4-column grid (2 on phones), portraits span two rows, `grid-auto-flow: dense`. Cards start on a tilted pile with tint borders (the Bark pile) and deal into their slots with a 28 ms stagger when the grid top reaches mid-viewport, or at once if a card gets keyboard focus. Slots are read with offsetLeft/offsetTop, so the layout stays CSS-driven. The original filter is kept: changing it gathers the visible cards into the pile (240 ms), swaps the set while matching cards stay on top, then deals the new set. A visually hidden live region announces the count.
- Filter labels are All, Build, Team, The car. The original "Race day" filter is gone because none of the real photos is from a race day; "The car" holds the Cruiser photos instead.
- Viewer: a native `<dialog>` opened with `showModal()`. Focus goes to Close, Tab and Shift+Tab cycle Close, Previous and Next, Esc (via the cancel event) closes, focus returns to the trigger, and page scroll is locked while open. Arrow keys, Home and End navigate and wrap. Swipe uses pointer events with a 10 px direction lock, 1:1 drag of the current image and a commit on 60 px or 0.4 px/ms; the next image then wipes in from the swipe side. The viewer opens and closes with a 5-step clip from the trigger's rectangle. It browses the current filter when opened from a card, all photos when opened from the stage. Caption, tag and "photo n of m" are in a polite live region.
- In the news and Press kit use `.result-list` rows with the home stepped tint wipe. Row titles are Ethnocentric (`--md-cap`), outlet and file type are big thin Lexend, labels are hx-label. Press kit sits in a 1fr/3fr layout so the two lists do not repeat the same composition. On desktop the summary cell is narrowed to give "Download" room.
- Reduced motion: no pin, no pile, no wipes. The stage becomes a manual frame with instant prev and next; the viewer swaps instantly. Without JS the stage is a plain list of six captioned photos.
- No opacity blinking anywhere: wipes are clip-path steps, hovers are scaleX steps and the viewer uses visibility, not fades.

## Evidence

- `node tools/pages/check.js http://localhost:8825/media.html`:
  - `desktop PASS {"errors":[],"overflow":0,"broken":[],"lexendBody":[],"emdash":[],"missingAlt":[],"headerMismatch":0}`
  - `phone PASS {"errors":[],"overflow":0,"broken":[],"lexendBody":[],"emdash":[],"missingAlt":[],"headerMismatch":0}`
- Screenshots: `/tmp/media/s-d-00.png` to `s-d-12.png` and `/tmp/media/s-m-00.png` to `s-m-13.png`. Pile and deal: `/tmp/media/pile-d-*.png`, `/tmp/media/pile-m-*.png`. Press sections: `/tmp/media/kit-d.png`, `/tmp/media/news-d.png`, `/tmp/media/kit-t.png`.
- Viewer test `/tmp/media-build/viewer-test.js` (Playwright, Chromium, desktop and touch phone, plus reduced motion): ALL PASS. It covers Enter on a card, focus into the dialog, scroll lock, ArrowRight, ArrowLeft, End, wrap, Tab and Shift+Tab trap, Esc and focus return, swipe left and right, the Close button, filter then deal, filter-scoped browsing, the stage button and no page errors. Screens: `/tmp/media/v-*-open.png`, `v-*-wipe.png`, `v-*-filter.png`, `v-*-stagewipe.png`, `v-reduced-stage.png`.

## Open

- In the news and Press kit were placeholders in the original ("Outlet name", "Date", "Article headline", "Short summary of the coverage.", `href="#"` on every row). Kept as is, as the brief asked. The row titles are Ethnocentric SVGs, so real headlines will need new SVGs from `svga.py` (or a decision to set them as text).
- The original Featured video block (video title placeholder, dashes for runtime, `href="#"`) had no real content and is not on the new page. The intro now reads "Photos and press coverage from race days and build nights." without the word video. Re-add a video section when there is a real video.
- The four "PHOTO n / Caption" placeholder tiles were dropped. `images/media build 3.jpg` exists but was not on the original page and has no 800w variant, so it is not used.
- Category assignments for gallery photos are my guesses from the file names and the images (for example heliotech-sign and electrical-enclosure-demo under Team, welding-station under Build). Alt text and captions for the gallery photos are descriptive, written by me, with no names or claims.
- The stage wipe is 480 ms, longer than the 300 ms UI limit, because it is a content transition driven by scroll rather than a control. The viewer wipe is 240 ms.
- `media build 2.jpg` and `gallery/chassis-build.jpg` look like the same shot. Only the original is used.
- Safari is untested here (no WebKit in the container). Things to check on a Mac: `<dialog>` with `showModal` (Safari 15.4+), `clip-path: polygon()` written per step (also set as `-webkit-clip-path`), WAAPI clip-path open and close, `100svh` on the sticky stage, `touch-action: pan-y pinch-zoom` with the swipe.
