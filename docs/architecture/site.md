# HelioTech site architecture

Static HTML, CSS and vanilla JS served by Cloudflare Pages at tchsheliotech.pages.dev. Paths are case-sensitive in production and case-insensitive on macOS, so file names must never differ only by case.

## Files

| File | Role |
| --- | --- |
| `site.css` | Design tokens, shared shell (nav, footer, page transition), every shared component (`hx-*` from home, `pg-*` for inner pages). |
| `site.js` | One IIFE. Each feature looks for its root element and does nothing when it is missing, so every page can load it. |
| `script.js` | Original script: load-in transition and the model-viewer vehicle tour. Kept on every page for the load-in. |
| `css/pages/<slug>.css` | Styles that only one page needs. Loaded after `site.css`. |
| `js/pages/<slug>.js` | Optional page-only behaviour, loaded with `defer`. |
| `js/src/*.js` to `js/*.js` | Sources bundled with esbuild (three.js podium, garage). |
| `images/type/*.svg` | Ethnocentric titles as outlined SVG. The font file itself is never committed or shipped (desktop licence only). |
| `images/gallery/` | Team photos from Jayden, with `800w/` and `1280w/` variants. |
| `tools/type/` | Python generators for Ethnocentric SVGs (need the font file, which lives outside the repo). |
| `tools/pages/` | `newpage.py` builds a page from the shell, `syncshell.py` rewrites the header and footer of every page from `tools/pages/shell/`. |

## Design tokens

Palette: ink `#06143F`, night `#020817`, deep `#0A2472`, cobalt `#0F3FB5`, tint `#EAF0FC`, amber `#FF9F1C` (dark text on amber). No pure white pages: every page sits on the night to cobalt gradient of `main`.

Type has three tiers and nothing else:

1. Headers that have body text under them: Ethnocentric, as outlined SVG. Static titles use a CSS mask (`.et`, `--et`, `--ar`, sized with `--cap` tokens). Animated titles are inline SVG with one `<path>` per glyph (`tools/type/svgglyphs.py`).
2. Subheaders and labels: Lexend Exa, uppercase, tracked (`.hx-label`, `.hx-h`, list names).
3. Everything else: Exo 2, sentence case (`.hx-p`, `.pg-intro`, notes, captions).

## Page shell

Every page has the same `<head>` order, the Osmo-style nav (`.site-header`, `.nav-toggle`, `#navigation`), `<main id="main">`, the footer that is revealed from under `main` (`.has-footer-reveal`, only when it fits the viewport) and `#page-transition`. Edit `tools/pages/shell/*.html` and run `python3 tools/pages/syncshell.py . <pages...>` instead of hand editing a header or footer.

## Inner page components (`pg-*`)

| Component | Markup | Motion |
| --- | --- | --- |
| Page head | `section.pg-head` > `.pg-head-meta` (labels), `h1.pg-title` holding `svg.pg-type` (per glyph) plus a visually hidden name, `.pg-head-foot` with `p.pg-intro` | Glyphs fade up in a staggered order on load: opacity 0 to 1 and `translateY(.12em)` to 0 over 520 ms, `cubic-bezier(.23, 1, .32, 1)`, each with a seeded random delay (`--gd`, 0 to 420 ms). The SVG sets `font-size: 692px` so `em` is one cap height in glyph units. No animation under reduced motion. |
| Cover | `figure.pg-cover` > `.pg-cover-frame` > `img`, optional `figcaption` | Clip grows from an inset to full bleed as it enters (`--g`). |
| Section | `section.pg-section` with optional `.pg-section-head` (4/8 grid) | None. |
| Index list | `ol.pg-index` > `li.pg-index-row` > `a.pg-index-link` (`.pg-index-name`, `.pg-index-note`, `.pg-index-num`) + `img.pg-index-img` | Fine pointers: tint row wipe in steps and an image that follows the cursor with a stepped clip reveal. Touch: the image shows inline. Touch, and any pointer below 760 px wide: the note stacks under the name. |
| Card stack | `section.pg-stack` (`--n`, `--cols`) > `.pg-stack-stick` > `.pg-stack-head` + `ul.pg-stack-track` > `li.pg-stack-card` (`img`, `.pg-stack-cap`) | Pinned. Cards drop onto a tilted pile, then deal out into their grid slots. `measure()` reads each card's natural rect from the real grid (any `grid-column` or other placement is kept, because it only clears the properties it sets) and its caption height into `--cap-h`, so the live card matches its static rect exactly and multi-line captions fit. Captions fade in once a card is dealt. The track uses `align-items: start`. |

Home components (`hx-*`) can be reused on inner pages: `.hx-small`, `.hx-feature`, `.hx-spec`, `.result-list`, `.hx-parallax`, `.hx-crew`, `.hx-testimonial`, `.hx-prefooter`.

## Motion rules

Scroll-linked effects use rAF-throttled scroll listeners that only write transforms, opacity, clip-path or custom properties. All of them switch off under `prefers-reduced-motion`, where the static layout is the fallback. UI transitions stay under 300 ms; stepped easing (`steps()`) is the house signature for wipes and reveals.

## Testing

`node tools/pages/shots.js <url> <out-prefix>` scrolls a page at 1440x900 and 390x844 in Chromium, saves screenshots and reports page errors, 4xx responses, broken images and horizontal overflow. WebKit cannot be downloaded in the cloud container, so Safari checks run on Jayden's Mac.

## Inner pages

The 8 inner pages (About, The team, Our cars, Technical, Media, Sponsors, Support us, Contact) are documented in [pages.md](pages.md): how a page is built, the files and shared components each one uses, page-only behaviour, testing, known limits, queued shared changes and open questions. The per-page decision records are in [docs/adr/pages/](../adr/pages/00-index.md).
