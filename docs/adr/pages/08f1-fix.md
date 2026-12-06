# 08f1 Fix pass: Contact page

Date: 2026-12-06. Branch `pages/contact`, worktree `/home/claude/work/wt/contact`. The merge of `claude/project-thread-2myqci` is 6d5b59a, a clean merge that brings in b7fb2a0. The fix is commit `e49fb31`. Served on port 8848, and the server is stopped.

## Task

Apply the critic findings in `08c1-critic.md` to `contact.html`, `css/pages/contact.css` and `js/pages/contact.js`, following `brief-fix.md`, including the cross-page image check. Every Formspree request in every test is intercepted with `page.route` and answered locally. Nothing was sent to the real endpoint.

Skills: impeccable (the launcher returned `Permission denied`, so I read `craft-floor.md` directly; there is no PRODUCT.md or DESIGN.md), design-taste-frontend, emil-design-eng and apple-design.

## Findings fixed

- **P1 #1, submit fallback.**
  - The response handler only treats a non-ok reply as validation when `data.errors` holds at least one entry with a `field`.
  - Every other non-ok reply falls back to `form.removeAttribute("novalidate"); HTMLFormElement.prototype.submit.call(form)`. That covers 5xx, HTML bodies, `{"error": ...}` (a captcha or an inactive form) and errors that have no field.
  - The task asked for network errors to fall back as well, so they do. This also matters because a Formspree challenge reached by `fetch` can surface as a CORS failure.
  - Two cases keep the mailto retry text instead, because a native POST would not help:
    - `navigator.onLine === false`: an offline POST lands on the browser's error page and loses the typed message.
    - The 15 s timeout: the request may already have arrived, so a second POST risks a duplicate.
  - The fallback stays in the busy state while the page navigates. A `pageshow` handler (bfcache) resets the busy state and puts `novalidate` back.
  - The fetch is wired as `.then(onResponse, onNetworkError)` rather than `.catch`, so a bug in the success path can never trigger a second POST.
- **P1 #2, field contrast.**
  - Underline `.42` raised to `.62`, the hover rule `.7` to `.85`, and `--ct-field` `.045` to `.07`.
  - Measured on new screenshots: the underline against the fill is 3.5 to 6.0:1 (3.54 at the brightest cobalt, #0f3fb5) and 3.9 to 6.5:1 against the page. Hover is 5.3:1 or better.
- **P2 #3, block wipe.**
  - `.ct-photo` now holds `.ct-bands` with six `<i style="--i:n">` bands in `var(--deep)`. The figure was already `aria-hidden`.
  - The bands run on WAAPI: they cover bottom-up, the image layer swaps while every band covers, then they clear bottom-up, all with `steps(3)`.
  - Deviation from the critic: the critic's numbers (280 ms per band plus a 30 ms stagger) add up to about 430 ms, which contradicts its own "under 300 ms". A single image swap at "the midpoint" also cannot happen while bands are staggered, because they never all cover at once on a shared keyframe.
  - So the timeline is: 48 ms legs, a 24 ms stagger in, a 16 ms hold and a 12 ms stagger out, about 290 ms in total. A rAF watch on the animation's `currentTime` swaps the layers in the first frame after full cover. The test confirms all six bands read `scaleY(1)` at the swap frame and that only the stepped values 0, .33, .67 and 1 occur.
  - Under reduced motion `.ct-bands` is `display: none` and the swap is instant.
- **P2 #4, sent state.**
  - `.ct-write.is-sent` is added on success, and `.ct-form` uses `align-self: center` at 960 px and up.
  - On success the photo swaps to `team-around-cruiser` through a synthetic input. "Send another message" swaps back to the checked topic.
  - On desktop the scroll now targets the whole `.ct-write` section (with `scroll-margin-top: var(--header)`) instead of the panel. Without that, the centred panel landed with the photo cut off and the footer in view. On phones it still scrolls to the panel.
- **P2 #5, phone order.** The grid areas are now `"head" "form" "photo"`, so the photo closes the section. The 5/4 aspect ratio stays, because a 16:9 crop would cut the portrait photos to a sliver.
- **P2 #6, chips.**
  - From 960 to 1320 px the chips sit in a 2x2 grid of `max-content` columns, and each chip fills its column.
  - At 640 px and below they use `nowrap`, `.06em` tracking and `0 10px` padding. "Joining the team" now fits on one line at 390 px.
- **P2 #7, focus ring.** I added the critic's `outline-color: var(--ink)` rule inside the fine-pointer block. Copy's focus outline now measures `rgb(6, 20, 63)`.
- **P2 #8, "Other" photo.**
  - Deviation: I chose `team-briefing-outdoors` (2026x1342, with 800w and 1280w variants) instead of `heliotech-sign`. The panel is portrait (5 of 12 columns, about 500x760), so `object-fit: cover` on a 1.51:1 photo shows only the middle 44% of its width. That would cut the sign's "TCHS" and "TECH" lettering. The briefing photo is a real team shot, and the team stays in frame under the crop.
  - Widths now come from `data-w` on each radio: 904, 896, 2022 and 2026. `shop-shelving` is no longer used.
- **P2 #9, 422 errors.** A field error shows under its field as "Check your email: should be an email.", with `is-invalid` and `aria-invalid` set, and focus moves to that field. Errors with no field go to the status line, which always ends with "If it still will not send, email tchsheliotech@tcusd.net." as a link.
- **P2 #10, new wording.** I appended the list to the Open section of `08-contact.md`, including the two strings this pass added.
- **P2 #11, scroll moment.**
  - Rows that sit below the fold at load get `.is-armed` (`clip-path: inset(0 100% 0 0)`). As each one passes 35% into view it reveals with `steps(6)` over 240 ms and a 40 ms stagger within its batch. The class is removed afterwards, so the hover tint bleed works again.
  - Rows already in view are never hidden, so there is no flash. At 390x844 all four rows are in the first viewport, so phones see no entrance. That is intended.
  - Chrome's IntersectionObserver counts a target's own `clip-path`, so a fully clipped row never intersects. The observer therefore watches the unclipped `.ct-list` with 21 thresholds and measures each row itself.
  - The entrance is off under reduced motion. The form has no motion added.
- **Cross-page image bug.** The page never referenced a portrait `1280w` path. The initial `trophies-cruiser-sky` srcset was already `800w, 904w`. I fixed the hard-coded `904w`/`2022w` labels through `data-w`. A path scan of `contact.html` (decoded) found no missing files. A test at deviceScaleFactor 2 and 3, at 1440 and 390, cycled through every topic and found no broken image and no 4xx.

## Findings skipped

None. The critic's request for one real test submission before merge needs Jayden (see Open).

## Shared changes needed

None.

## Evidence

- `node tools/pages/check.js http://localhost:8848/contact.html`: desktop PASS and phone PASS, both `{"errors":[],"overflow":0,"broken":[],"lexendBody":[],"emdash":[],"missingAlt":[],"headerMismatch":0}`. This was run on both the fix pass and the confirm pass.
- Screenshots:
  - fix pass: `/tmp/contact-fix/s-{d,m}-00..04.png`
  - confirm pass: `/tmp/contact-fix/c-{d,m}-00..04.png`
  - states: `st-d-sent.png`, `st-d-sent2.png`, `st-m-sent.png`, `st-d-422.png` and `st-d-offline.png`
  - motion: `swap-mid.png` (bands mid-wipe) and `list-90/160/700.png` (row entrance)
- My test is `/tmp/contact-fix/ctest/fix.js`, and it printed ALL PASS on 29 checks:
  - fallback with the payload intact for a 500, `{"error"}` 403, field-less errors 400 and a network abort. In each case the first request is the JSON fetch and the second is a native navigation POST, `application/x-www-form-urlencoded`, carrying topic, name, email, message and `_gotcha`. The route answers it with a local page.
  - offline keeps the page and the message and shows the mailto
  - the 422 inline mapping
  - the sent state and return on desktop and phone
  - wipe timing, cover and steps
  - reduced motion
  - the list entrance on desktop and phone
  - retina images
- The critic's scripts were copied to `/tmp/contact-fix/ctest/` with the port changed to 8848:
  - `t.js` (ALL=1): form contract, empty submit, blur, busy, payload, sent, 422, tab order, arrow keys, reduced motion, scroll and the 1024 to 1280 widths all pass. The abort case was removed from its failure loop on purpose, because an abort now leads to the native POST instead of the old mailto text. `fix.js` covers that path.
  - `w.js`, `p.js`, `cp.js` and `d.js` run clean. Copy still reports "Copied" and "Email address copied.".

## Open

- One real Formspree submission from Jayden before merge, to confirm that the JSON path delivers and to see what the live form returns. If it shows a captcha, the fallback will hand off to Formspree's own page.
- I chose to show the mailto text instead of a native POST when offline or after the 15 s timeout. Say so if a timeout should also fall back.
- The "Other" photo (`team-briefing-outdoors`) and the thank-you photo (`team-around-cruiser`, which is also the Press photo) are my picks.
- The wipe timings differ from the critic's numbers, for the reasons given under P2 #3.
- WebKit is still untested here. The new code uses WAAPI `element.animate` with `transformOrigin` keyframes (supported since Safari 13.1) and `HTMLFormElement.prototype.submit`.
