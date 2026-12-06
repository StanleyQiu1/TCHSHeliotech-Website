# Inner pages architecture

This document covers the 8 inner pages of the HelioTech site after the redesign of 2026-12-06. Read [site.md](site.md) first for the palette, the three type tiers, the shell and the shared `pg-*` components. Read [ADR 0001](../adr/0001-shared-page-system.md) for why the pages share one system. The decision record for each page is in [docs/adr/pages/](../adr/pages/00-index.md).

## Goal

Rebuild the inner pages on the home page's Huxley-style system: one palette, one type hierarchy (Ethnocentric SVG headers, Lexend Exa subheaders, Exo 2 body), one nav and one footer. Every page keeps all of its original facts, names and links.

Each page went through three passes: a builder, an independent critic and a fixer. The critic scores ranged from 7.0 to 8.0 out of 10, with no P0 left open after the fix passes. All page branches are merged, and the old root stylesheets were removed in `19abad1`.

| Page | File | Slug | Build | Critic | Fix |
| --- | --- | --- | --- | --- | --- |
| About | [about.html](../../about.html) | `about` | [01](../adr/pages/01-about.md) | [01c1](../adr/pages/01c1-critic.md) (8.0) | [01f1](../adr/pages/01f1-fix.md) |
| The team | [The team.html](../../The%20team.html) | `team` | [02](../adr/pages/02-team.md) | [02c1](../adr/pages/02c1-critic.md) (7.5) | [02f1](../adr/pages/02f1-fix.md) |
| Our cars | [our cars.html](../../our%20cars.html) | `cars` | [03](../adr/pages/03-cars.md) | [03c1](../adr/pages/03c1-critic.md) (7.5) | [03f1](../adr/pages/03f1-fix.md) |
| Technical | [Technical.html](../../Technical.html) | `technical` | [04](../adr/pages/04-technical.md) | [04c1](../adr/pages/04c1-critic.md) (7.5) | [04f1](../adr/pages/04f1-fix.md) |
| Media | [media.html](../../media.html) | `media` | [05](../adr/pages/05-media.md) | [05c1](../adr/pages/05c1-critic.md) (7.5) | [05f1](../adr/pages/05f1-fix.md) |
| Sponsors | [sponsors.html](../../sponsors.html) | `sponsors` | [06](../adr/pages/06-sponsors.md) | [06c1](../adr/pages/06c1-critic.md) (7.0) | [06f1](../adr/pages/06f1-fix.md) |
| Support us | [Support us.html](../../Support%20us.html) | `support` | [07](../adr/pages/07-support.md) | [07c1](../adr/pages/07c1-critic.md) (7.0) | [07f1](../adr/pages/07f1-fix.md) |
| Contact | [contact.html](../../contact.html) | `contact` | [08](../adr/pages/08-contact.md) | [08c1](../adr/pages/08c1-critic.md) (7.5) | [08f1](../adr/pages/08f1-fix.md) |

The shared `pg-*` fixes that came out of the team build are in [09-shared-fix](../adr/pages/09-shared-fix.md) (commit `b7fb2a0`).

## How a page is built

1. **Make the type.** Headers are Ethnocentric, drawn as outlined SVG by the Python scripts in [tools/type/](../../tools/type/svga.py). They need the font file, which lives outside the repo (the builders used `/home/claude/work/tools/.ethnocentric.otf`). Never copy the font into the repo.
   - [svgglyphs.py](../../tools/type/svgglyphs.py) `<font> <out-file> "<text>" [align] [class]` writes an inline SVG with one `<path>` per glyph, for the animated page title. `|` starts a new line, and text in `[brackets]` gets `class="is-accent"` (amber). Example titles: `ABOUT|[HELIOTECH]`, `THE [TEAM]`, `OUR [CARS]`.
   - [svga.py](../../tools/type/svga.py) `<font> <out-dir> <slug> "<text>" [align]` writes `images/type/<slug>.svg`, one `currentColor` path with `role="img"` and an `aria-label`. Use it for section and row titles shown through the `.et` mask. Pass `c` to centre the lines.
   - [svgcolor.py](../../tools/type/svgcolor.py) `<font> <out-dir> <slug> "<text>" <base> <accent>` writes a static two-colour SVG, with bracketed text in the accent colour.
2. **Write the page body.** Put the content of `<main>` in a temporary file. Several builders generated it with a small script outside the repo, for example to turn a data table into the team's seven contact rows.
3. **Stamp the page.** [newpage.py](../../tools/pages/newpage.py) `<site> <page> <slug> <title> <desc> <main-file> [site-css-v] [site-js-v]` joins [head.html](../../tools/pages/shell/head.html), [header.html](../../tools/pages/shell/header.html), the main file and [footer.html](../../tools/pages/shell/footer.html). The head loads `site.css`, `css/pages/<slug>.css`, `script.js` and `site.js` (both deferred) and sets `<body class="page-inner page-<slug>">`.
4. **Sync the shell.** [syncshell.py](../../tools/pages/syncshell.py) `<site> <pages...>` replaces the `<header class="site-header">` block and everything from `<footer class="site-footer">` to `</body>`, and sets `aria-current="page"` on the page's own nav link. It does not touch `<head>`.
5. **Add page-only assets by hand.** Add the `js/pages/<slug>.js` script tag with `defer`. The cars page also adds home's model-viewer stack (es-module-shims, the three importmap, model-viewer-module 4.4.0 and model-viewer-effects 1.5.0) after the page CSS link. Bump the `?v=` cache key on the page CSS and JS when they change (cars, sponsors and contact are on `?v=2`).
6. **Write the page CSS and JS**, then test (see Testing).

Because `syncshell.py` leaves the head alone, the hand-added script tags survive a shell sync. If it is ever changed to rewrite the head, check each page's extra tags afterwards.

## File layout per page

| Page | Page CSS | Page JS | Type SVGs in `images/type/` | CSS prefix |
| --- | --- | --- | --- | --- |
| About | `css/pages/about.css` | `js/pages/about.js` | `about-*.svg` | `ab-` |
| The team | `css/pages/team.css` | none | `team-*.svg`, plus home's `electrical`, `mechanical`, `composites`, `operations` | `tm-` |
| Our cars | `css/pages/cars.css` | `js/pages/cars.js` | `cars-*.svg` | `cars-` |
| Technical | `css/pages/technical.css` | `js/pages/technical.js` | `technical-*.svg` | `tc-` |
| Media | `css/pages/media.css` | `js/pages/media.js` | `media-*.svg` | `md-` |
| Sponsors | `css/pages/sponsors.css` | `js/pages/sponsors.js` | `sponsors-*.svg` | `sp-` |
| Support us | `css/pages/support.css` | `js/pages/support.js` | `support-*.svg` | `sp-` |
| Contact | `css/pages/contact.css` | `js/pages/contact.js` | `contact-*.svg` | `ct-` |

Sponsors and Support us both use the `sp-` prefix, and both have `.sp-levels`, `.sp-why` and `.sp-cta`. This is safe only because each page loads its own CSS file. Do not move either set into `site.css` without renaming.

The page title glyphs are inlined in the HTML, not stored in `images/type/`. Photos come from `images/gallery/` with `800w/` and `1280w/` variants. Technical also uses `images/technical-schematic-1400w.jpg` and `-2400w.jpg`, resized from the 6 MB original schematic.

## Shared components per page

| Page | `pg-*` used | `hx-*` and other shared parts |
| --- | --- | --- |
| About | `pg-head`, `pg-cover`, `pg-section`, `pg-index` | `hx-spec`, `hx-press`, `.result-list`, `hx-prefooter` |
| The team | `pg-head`, `pg-cover`, `pg-stack`, `pg-section`, `pg-index` | `hx-prefooter` |
| Our cars | `pg-head`, `pg-cover`, `pg-section` | home's `.vehicle-story` tours (driven by `script.js`), `hx-head`, `hx-prefooter` |
| Technical | `pg-head`, `pg-cover`, `pg-section` | `hx-prefooter` |
| Media | `pg-head`, `pg-section` | `.result-list` |
| Sponsors | `pg-head`, `pg-cover`, `pg-section` | `hx-spec`, `hx-lead` |
| Support us | `pg-head`, `pg-cover`, `pg-section`, `pg-index` | `hx-spec` |
| Contact | `pg-head`, `pg-section` | none beyond labels |

Every page also uses `hx-label` and `hx-ruler`, and the shared shell.

## Pages

### About

Sections: head (`ABOUT / HELIOTECH`), cover, facts strip (`hx-spec`), values (`pg-index` with hover photos, linking to Our cars, Technical and Media), story timeline (`hx-press` with `.result-list`, sticky title on desktop), team photo, two teams, leadership roster, quotes over a darkened photo, prefooter to The team.

Page-only behaviour:
- Stepped block wipe on the team photo. `about.js` lays night blocks over the photo and clears them in a random left-to-right sweep when 35% of it is in view. The grid is rebuilt for the current width before it runs. Not added under reduced motion.
- Timeline: only 2025 and 2026 are links (both to Our cars, which credits its Cruiser with both titles). 2023, 2024 and 2027 are plain rows with `pointer-events: none`.
- A page-scoped `.page-about .pg-index-float` override moves the hover image beside the cursor (see Shared changes still queued).

### The team

Sections: head (`THE [TEAM]`), cover, crew deal (`pg-stack`), subteam index (`pg-index`), roster of captains and leads, join prefooter.

Page-only behaviour (no page JS):
- The deal shows the five people with mugshots. Johnathan Kong and Addison Garner have no photo, so they are only in the roster.
- Each dealt card links to its subteam's roster anchor (`#electrical`, `#mechanical`, `#composites`). Index rows link to `#electrical` through `#operations`.
- Index notes are the "Focus" lines from `index.html`, word for word.
- Roster rows: role label, large thin Lexend name, bracket-link contacts at least 44 px tall. Hover turns the name amber; the tint wipe runs on `:focus-within` only. Rows stack below 1320 px so long names never wrap.
- `team.css` keeps one workaround: `grid-column: auto` on live stack cards on phone.

### Our cars

Sections: head (`OUR [CARS]`, with a jump nav to the two tours and the specifications), cover (`cruiser-solar-roof`), Classified 3D tour (`#vehicle`, lead-in `#classified`), Cruiser chassis tour (`#chassis-story`, lead-in `#cruiser`), fleet with specs (`#fleet`), prefooter to The team.

Page-only behaviour:
- The tours reuse home's markup contract, so `script.js` drives them. Each tour is 1100vh of scroll; the jump nav lets visitors skip them.
- Fleet photos get a two-layer stepped block wipe (cobalt, then amber) and a scale settle from an IntersectionObserver in `cars.js`.
- `cars.js` uses a MutationObserver to add `is-left` to a tour while a left-hand story is active. Above 760 px this fades the loading copy so it never overlaps the story.
- Story labels are set in uppercase Lexend Exa on this page only (home's still compute as Exo 2).

### Technical

Sections: head, cover, vehicle summary (`#summary`), power path (`#architecture`), subsystems (`#systems`), schematic (`#schematic`), documents (`#documents`), prefooter to the cars (`#next`).

Page-only behaviour:
- Power path: five nodes light one at a time, 150 ms apart, toward a target derived from scroll (rAF-throttled listener). Reversible. All lit under reduced motion.
- Subsystems: vertical tabs at 900 px and up, with a stepped clipped ink layer for the selected tab and a stepped clip wipe on the panel image. Keyboard changes do not animate. Below 900 px, and without JS, all five panels stack. Anchors `#energy` to `#telemetry` select the matching tab. ARIA tab roles are added only when tabs are active.
- Schematic: tint sheet with `mix-blend-mode: multiply`. Fine pointers above 760 px get a 3x loupe that reads the full image from `data-full`. Touch or narrow screens get a 1100 px wide pan region. Both link to the full-size original. The mode follows the `fine` media query live.
- Unknown subsystem specs are grouped under "Coming next", and the summary's top speed reads "Not yet published". Three document rows have no file yet and read "Not yet posted".

### Media

Sections: head (with an "On this page" jump nav), gallery (`#gallery`: featured stage plus archive), In the news (`#news`), Press kit (`#press-kit`).

Page-only behaviour:
- Featured stage: six photos in a pinned frame. Scroll position (rAF-throttled) picks the slide, which arrives with a staircase `clip-path` wipe in 8 steps over 480 ms.
- Archive: 21 photos dealt from a tilted pile with a filter (All, Build, Team, The car). The deal only plays when you scroll down into the grid. Arriving from below or by deep link places the cards at once.
- Viewer: native `<dialog>` with focus trap, Esc, arrow keys, Home and End, and swipe.
- News and press rows are placeholders, so they are `div` rows with `pointer-events: none` and the label "Coming soon".
- Hover wipes on jump links, filters and "View full size" use an `aria-hidden` `.md-ink` duplicate clipped in steps, so fill and text colour never drift.

### Sponsors

Sections: head (`#top`), cover, stats (`hx-spec`), Leading support (`#leading`), tiers (Gold to Community), What you get matrix (`#levels`), Why partner (`#why`), amber call to action (`#partner`).

Page-only behaviour:
- All 24 sponsor slots are placeholders with `is-open` and no `href`. They are not focusable and get no hover feedback. Hover feedback is gated to `.sp-slot[href]`. [06f1](../adr/pages/06f1-fix.md) has the four edits that turn a slot into a real sponsor.
- The benefits matrix highlights a column on hover (fine pointers) and becomes a per-level ladder below 900 px.
- `sponsors.js` reveals the leading photo, the CTA photo and (above 900 px) the matrix once, only when they start below the fold.

### Support us

Sections: head (with "See the levels" and "Give in kind" links), cover, stats (`hx-spec`), where support goes (four portrait photos), sponsorship levels (`#levels`), why partner (`pg-index`), in-kind (`#in-kind`), amber CTA with a photo.

Page-only behaviour:
- Level rows wipe on hover or focus; a click anywhere on a row follows its Contact link (`support.js`).
- Stepped clip reveals on the photo strip, the in-kind photo and the CTA, armed only below the fold.
- The FAQ and the "Three ways to help" row from the first build were removed in the fix pass.

### Contact

Sections: head, Reach us (contact list), Send a message (form with a sticky photo on desktop).

Page-only behaviour:
- Email row has a Copy button with a clipboard fallback chain and a polite live region.
- The Formspree form keeps its action, method and field names. Topic is a radio chip group with the same `name` and values as the old select.
- Inline validation on blur and submit, with `aria-invalid` and `aria-describedby`.
- Submission is a `fetch` POST. Non-field errors and network failures fall back to a native POST. Offline and the 15 s timeout show a mailto line instead.
- Picking a topic swaps the side photo behind six stepped bands (about 290 ms in total).
- Rows below the fold reveal once with a stepped clip.

## Motion and reduced motion

The site rules in [site.md](site.md#motion-rules) apply. The inner pages add these:

- Stepped easing (`steps()`) for every wipe and reveal. No opacity blinking or flicker.
- Scroll-linked effects use rAF-throttled listeners (Technical power path, Media stage). One-shot reveals use IntersectionObserver.
- A reveal clip must sit on a child or pseudo element, not on the element the IntersectionObserver watches. Chromium counts the target's own `clip-path`, so a fully clipped target never reports as visible. Contact watches the unclipped list and measures each row itself.
- Reveals only arm elements that start below the fold, so nothing visible at load is hidden. Without JS, nothing is hidden.
- Under `prefers-reduced-motion`, page wipes, piles, pins and reveals are off and the static layout is complete. The power path is fully lit, the Media stage becomes a manual frame, and the Contact photo swaps instantly.
- UI transitions stay under 300 ms. Exceptions are content transitions: the `pg-title` entrance (520 ms), the Media stage wipe (480 ms) and the Sponsors photo reveal (450 ms).
- Known exception: the Our cars tours still scroll-drive the camera under reduced motion, as on home (see Shared changes still queued).

## Testing

Serve the worktree on a local port and run:

- [check.js](../../tools/pages/check.js) `node tools/pages/check.js <url>` loads the page at 1440x900 and 390x844 in Chromium, scrolls it, and fails on page errors, 4xx responses (CDNs excluded), horizontal overflow, broken images, missing alt text, Lexend body text over nine words, em dashes, and a missing shared header or footer. Every page passed on desktop and phone after the merge.
- [shots.js](../../tools/pages/shots.js) `node tools/pages/shots.js <url> <out-prefix>` saves screenshots at both sizes and reports overflow, broken images and errors.

The critics added their own Playwright scripts for hover, keyboard, reduced motion, the 1024 to 1280 px band and device pixel ratio. Those lived in `/tmp` and are not in the repo.

**The retina srcset lesson.** Five portrait gallery photos have no `1280w` variant: `carbon-fiber-bin`, `cockpit-wiring`, `garage-whiteboard`, `shop-shelving` and `trophies-cruiser-sky`. Their originals are 896 to 906 px wide. A srcset that names a `1280w/` file for them breaks on 2x and 3x screens, but `check.js` runs at 1x and never requests it. For these photos use `800w/<name>.jpg 800w, <name>.jpg <true width>w`. Before shipping a page, test at `deviceScaleFactor` 2 and 3, or grep every `src` and `srcset` against the disk.

## Known limits

- Safari is untested. WebKit cannot be downloaded in the cloud container, so every Safari check has to run on Jayden's Mac.
- The impeccable skill's launcher has no linux-x64 binary in the container. Agents read its reference docs by hand.
- The pinned `pg-stack` has a fixed 100vh with hidden overflow. Keep stacks to one or two rows.
- The team mugshots are 175 to 258 px wide and look soft on 2x screens.
- The Technical schematic original is 6 MB. Only the loupe and the full-size link load it.
- Many gallery photos have 1 to 6 px near-black bands at their edges. Support us and Contact hide them with a static `scale(1.02)` or `scale(1.03)` on the image. Re-exporting the trimmed photos would fix it everywhere.
- On About, the hover image follows the cursor, so it can still cover the end of a long name.
- Rows with `pointer-events: none` (About timeline, Media news and press) cannot be text-selected with a mouse.
- The model-viewer CDN was blocked in the sandbox, so the Our cars tours were checked by reading the code, not by seeing the 3D model.
- Media's news and press rows, and all sponsor slots, are placeholders until real content exists.

## Shared changes still queued

These touch `site.css`, `site.js` or `script.js`, so they wait for the smooth-scroll branch to land. None of them is in the code yet.

| Change | Source | Then remove |
| --- | --- | --- |
| `.pg-index-float` at `clamp(200px, 18vw, 280px)`, offset 32 px right of the cursor. Do not add `overflow-x: clip` to `.pg-index`. | [01f1](../adr/pages/01f1-fix.md) | `.page-about .pg-index-float` in `about.css` |
| `.pg-stack.is-live .pg-stack-card { grid-column: auto; grid-row: auto; }` | [02f1](../adr/pages/02f1-fix.md) | the phone `grid-column: auto` reset in `team.css` |
| `--lift-max` read by `site.js` to cap the deal's lift scale; team would set 1.4 | [02f1](../adr/pages/02f1-fix.md) | |
| Static vehicle tours under reduced motion (`is-static` in `script.js`, layout rules in `site.css`). Today `#vehicle` is 9900 px tall under reduced motion. | [03f1](../adr/pages/03f1-fix.md) | |
| `font-family: var(--font-head)` on `.story-label` and `.placeholder-copy span` | [03f1](../adr/pages/03f1-fix.md) | the local font rule in `cars.css` |
| Nav and footer links at least 44 px tall on phone (they measure 15 to 36 px) | [01c1](../adr/pages/01c1-critic.md) | |

## Open questions for Jayden

Gathered from the Open section of every ADR, deduplicated.

### All pages
1. Run the Safari checks on the Mac. Items flagged: `-webkit-text-stroke` (About), `position: sticky` inside `overflow: hidden` and `text-wrap: balance`, which needs Safari 17.5 (The team), the model-viewer-effects module and importmap (Our cars), `mix-blend-mode` in the pan frame on iOS (Technical), `<dialog>`, stepped `clip-path: polygon()`, `100svh` and swipe (Media), WAAPI and the form flow (Contact), and the title glyph transforms (shared).

### About
2. The value rows link to Our cars, Technical and Media. The originals were not links. Keep these targets?
3. About says 2026 was won by "our new four-seat Cruiser", which sounds like a different car from 2025's "Lightning McQueen". Our cars shows one "Cruizer" with both titles. Same car or two? And is it "Cruiser" or "Cruizer"?
4. The 2025 row mentions "The Roach", which Our cars does not cover. Is that fine?
5. Photo picks (cover, value hovers, quotes background, prefooter) are the builder's. Keep them?

### The team
6. Can you send larger mugshots, with the same `NameMUG.png` names? The current ones are soft on retina screens.
7. Are there photos of Johnathan Kong and Addison Garner? They would join the deal.
8. Students' personal phone numbers and emails are public, as on the old page. Does the team want that?
9. Mechanical and Operations now use home's longer paragraphs. Keep, or revert to shorter text?
10. The intro, deal note and join line are functional copy written by the builder. Are they acceptable?

### Our cars
11. The original labelled both car photos "CAR 2". What number is the Classified car?
12. The cover is now `cruiser-solar-roof`, with a team member partly visible. Keep it, or go back to the front-quarter shot?
13. The result now reads "First place" with a "2025 and 2026" label line. Is that wording fine?

### Technical
14. The schematic caption shows the author name (Stanley Qiu) from the drawing's title block. OK to show it?
15. "Coming next", "Not yet published", "Not yet posted", the "Design" label and the "KiCad" tag are builder wording. Acceptable?
16. Subsystem photos were picked from file names (for example `shop-race-strategy` for telemetry). Are they right?

### Media
17. Can you supply real URLs and files for the three news items and the press kit (logo pack, photo pack, fact sheet)? Real headlines also need new SVGs, or a decision to set them in Exo 2.
18. Hide In the news and its jump link until there is real coverage?
19. The old Featured video block had no content and was dropped. Is there a real video to add?
20. Gallery categories, captions and alt text are the builder's. Are they right?
21. On phones the stage now shows the whole photo on night. Prefer full bleed?
22. "Coming soon" is builder wording. Acceptable?

### Sponsors
23. Every sponsor slot is a placeholder. Send real names, logos, links and the Diamond and Platinum sentences when ready.
24. The benefits matrix shows each repeated benefit once, at its first level. Keep, or show the original per-level lists?
25. Confirm the column label "Where partners come in".
26. The team email was added as a second call to action. Keep it?

### Support us
27. The hero button now reads "Contact the team", not the original "Talk with the team". Which do you prefer?
28. The why-partner rows link to Our cars, Technical, About and Media, which the original never did. Confirm, or make them plain rows?
29. The title "There is more left to build." repeats home's prefooter. Keep it, or use "Support HelioTech"?
30. The CTA photo (`team-around-cruiser`) is the fixer's pick. Keep it?
31. The FAQ was removed because it only restated the page. Do you want one with real questions?

### Contact
32. Please send one real test message through the form before relying on it. The JSON submission path was never tried against the live Formspree endpoint.
33. Offline and after the 15 s timeout, the form shows a mailto line instead of retrying with a native POST. Should the timeout also fall back to a native POST?
34. Topic is now a set of radio chips with the same values as the old select. Is that fine?
35. The topic photos, the thank-you photo and the new UI wording ("Reach us", form messages, "Copy", "Copied") are the builder's. Acceptable?
