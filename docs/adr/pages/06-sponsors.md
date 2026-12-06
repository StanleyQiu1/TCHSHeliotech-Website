# 06 Sponsors page rebuild

Date: 2026-12-06. Status: done, awaiting review. Worktree `/home/claude/work/wt/sponsors`, branch `pages/sponsors`, commit `1708906`.

## Task

Rebuild `sponsors.html` in the redesign: shared shell, pg-head with the glyph title "BUILT WITH|[PARTNERS]", a pg-cover of `temple-city-wrap`, the leading sponsors featured, the tiers as a ranked list with a clear hierarchy, "What you get" and "Why partner" as clear comparisons, and a strong amber call to action that keeps the original links. No flicker.

## Steps

1. Read brief-common.md, docs/architecture/site.md, ADR 0001, the old sponsors.html and the About page from the sibling worktree for conventions.
2. Loaded skills: impeccable (its context binary is missing for linux-x64, so no PRODUCT.md or DESIGN.md context was loaded; its craft floor was read), design-taste-frontend, emil-design-eng. apple-design was not loaded because the page has no gestures, only hover feedback.
3. Generated the title with svgglyphs.py and five section titles with svga.py (`images/type/sponsors-{leading,partners,what-you-get,why-partner,become}.svg`).
4. Wrote the main content with a small generator in /tmp (not in the repo), ran newpage.py and syncshell.py, added `js/pages/sponsors.js`.
5. check.js, shots.js, one fix pass (phone head-foot columns, community slot size on phones, centered matrix headers), one confirm pass, plus a hover and reduced-motion check.

## Decisions

- Page order: head, cover, stats (hx-spec), Leading support, Our partners (tiers), What you get, Why partner, amber call to action.
- Head: the old topline becomes pg-head-meta, the old eyebrow becomes the hx-lead motto, and the old tier summary strip becomes a jump nav to the tiers.
- Leading support: portrait photo `trophies-cruiser-sky` beside the title, Diamond as the larger amber-edged slot, Platinum below it, smaller.
- Tiers: one ranked list. Tier names in thin Lexend step down in size (Gold 92px to Community 42px at desktop), and logo slots step down too (Gold 4 large, Silver 6, Bronze 6 shorter, Community 6 shortest). Amounts in amber. Hover is a stepped tint wipe inside the logo slot.
- What you get: the eight cumulative levels became one matrix. Rows are the unique benefits grouped by the level that unlocks them, columns are the levels. Included cells are filled, so the matrix reads as a staircase, and the unlock cell carries an amber mark. Benefits listed twice in the original (tax deduction, logo on website, logo on race uniforms) now appear once at their first level, which is what "each level includes every benefit below it" already says. Under 900px the same table becomes a ladder: each level heading, then what it adds. Hovering a column highlights it (small page JS, fine pointers only).
- Why partner: each original paragraph split into its two halves, "What HelioTech does" and "What your support does", in a three-column comparison. No words added.
- Call to action: an amber slab with ink text, `Support%20us.html` kept as the primary ink button ("Sponsorship information"), plus the team email `mailto:tchsheliotech@tcusd.net` from the shared footer.
- No flicker: nothing is hidden by JS before it runs. The only page motion is hover feedback and the shared title and cover effects. Everything static under reduced motion.
- Dropped: the hidden "Adding sponsor logos" maintainer note. To add a logo, put `<img src="images/sponsor-name.png" alt="Sponsor Name">` inside the slot's `.sp-slot-logo` in place of its `<span>Logo</span>` (CSS already sizes the image to fit), replace "Sponsor Name" and set the real `href`.

## Evidence

check.js:
```
desktop PASS {"errors":[],"overflow":0,"broken":[],"lexendBody":[],"emdash":[],"missingAlt":[],"headerMismatch":0}
phone PASS {"errors":[],"overflow":0,"broken":[],"lexendBody":[],"emdash":[],"missingAlt":[],"headerMismatch":0}
```
Screenshots: `/tmp/sponsors/s-d-*.png` (1440x900), `/tmp/sponsors/s-m-*.png` (390x844), hover `/tmp/sponsors/h1.png` (matrix column) and `/tmp/sponsors/h2.png` (logo slot), reduced motion `/tmp/sponsors/rm.png`. WebKit was not available, so Safari was not tested.

## Open

- The original page has no real sponsors. Every slot is a placeholder ("Sponsor Name", "LOGO", `href="#"`, and the Diamond and Platinum line "Add one short sentence explaining how this partner supports HelioTech."). I kept all of them exactly as they were (2 leading, 4 Gold, 6 Silver, 6 Bronze, 6 Community) instead of inventing names. They show on the live page as placeholders until Jayden fills them in. The cover shows real sponsor graphics on the wrap, but the alt text does not name a sponsor that the original page did not name.
- Added the team email as a second call to action link. The original only linked Support us.
- The Community tier amount "$100+" comes from the original text "give from $100", and its levels are labelled Supporter, Innovator, Visionary as in the original bar.
- The matrix merges the duplicated benefit lines (see Decisions). If Jayden wants the original per-level lists word for word, the phone ladder layout could be used at all widths.
