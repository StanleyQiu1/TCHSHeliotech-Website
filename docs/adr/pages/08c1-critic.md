# 08c1 Critic review: Contact page

Date: 2026-12-06. Reviewer: independent critic (did not build the page). Branch `pages/contact` at 7a5766f, worktree `/home/claude/work/wt/contact`, served on port 8838 (server stopped after review).

Method: single context. The impeccable context launcher is not executable here (`Permission denied`) and there is no PRODUCT.md or DESIGN.md, so I read the repo context directly. The impeccable detector could not run for the same reason. Lenses applied: design-review, impeccable critique and audit, design-taste-frontend, emil-design-eng, apple-design. Measured against `index.html` and the rules in `brief-common.md`. The title glyph pop-in, which shared commit b7fb2a0 fixes, is out of scope and not reported.

## Verdict

**7.5 / 10 against home. Fix, then ship.** It is a clean, well-built contact page. The type tiers are right, the Huxley-style contact list is the best part, and the form is carefully engineered: labels above fields, errors that clear as you type, a busy state, a sent state and network failure handling. There are no P0s. Two P1s matter. First, the AJAX submit has never been run against the live Formspree endpoint and has no fallback to the native POST, so a server-side reject loses the message where the old page would have worked. Second, the field outlines are too faint to read as inputs. Beyond those, the page is quieter than home. Its one visual moment, the topic photo swap, uses a single wipe rather than the house block wipe, and the empty sent state and the photo placed above the form on phones are rough edges.

Checks run:
- `node tools/pages/check.js http://localhost:8838/contact.html`: desktop PASS, phone PASS, `{"errors":[],"overflow":0,"broken":[],"lexendBody":[],"emdash":[],"missingAlt":[],"headerMismatch":0}` for both.
- `node tools/pages/shots.js ... /tmp/contact-critic/s`: `s-d-00..04.png`, `s-m-00..04.png`. No errors, no overflow, no broken images.
- My interaction script is `/tmp/contact-critic-test/t.js` (plus `cp.js`, `p.js`, `w.js`). Every Formspree request went through `page.route(/formspree\.io/)` and was answered locally (200, slow 200, 422, abort). Nothing real was sent.
  - **Form contract.** `action="https://formspree.io/f/xwloelvy"` and `method="POST"`, both identical to the original. The fields are `topic`, `name`, `email`, `message` and `_gotcha`, all identical. The topic values are `Sponsorship`, `Joining the team`, `Press and media` and `Other`, which match the original `<option>` text, and Sponsorship is still the default. The intercepted payload was multipart and carried all five fields, sent with `Accept: application/json`.
  - **Empty submit.** Three inline errors appear, focus moves to `#name`, the status reads "3 fields need attention." and no request goes out (`st-d-errors.png`, `st-m-errors.png`).
  - **Blur and busy.** Leaving a bad email shows "Enter a full email address, like name@example.com." While sending, the button shows `aria-disabled="true"` and "Sending", and a second click is ignored (one request only).
  - **Success.** The sent panel takes focus and scrolls into view (`st-d-sent.png`, `st-m-sent.png`).
  - **Failures.** An aborted request shows the retry text with a mailto link (`st-d-failfields-abort.png`). A 422 shows the raw Formspree text "should be an email." (see P2 #9).
  - **Copy.** The clipboard receives `tchsheliotech@tcusd.net`, the label reads "Copied", the live region says "Email address copied." and the button resets after 1.8 s (`st-d-copied.png`).
  - **Hover (desktop).** The email and Instagram rows get the stepped tint wipe. Copy inverts to an ink fill. Unpicked chips brighten their border. The submit button turns amber-soft. The Location and Replies rows correctly do nothing (`st-d-hover-*.png`).
  - **Focus order.** Email link, Copy, Instagram, the checked topic radio, name, email, message, Send, then the footer. That order is logical. Every stop has a visible indicator, and the stretched links draw it on `::after`. Arrow keys move through the topics and swap the photo.
  - **Reduced motion.** Under `emulateMedia({reducedMotion:'reduce'})` the photo swap is instant (the clip goes straight from `inset(0)` to the next layer), the row wipe is instant, and `document.getAnimations()` is empty after an error submit (`rm-d-00.png`, `rm-d-hover.png`).
  - **Scroll positions at 25, 45, 60 and 75 % (1440x900).** No scroll-linked effects. The sticky photo (760 px) is about as tall as the form (764 px), so it never actually sticks at this size (`sc-d-*.png`).
  - **1024 to 1280 px (1024, 1100, 1180, 1280).** No overflow and no clipped text. The 46 px email address stays on one line at every width. Key, value and action columns never touch: at 1024 the value ends at x 864 and Copy starts at 895. The only layout wart is the chip row (P2 #6). Shots are `w1024-*.png`, `w1180-*.png` and `w1280-*.png`.
- **Contrast**, measured on screenshot pixels with `/tmp/contact-critic-test/c.py`, against the cobalt at the form (`#0f3fb5` to `#1342bb`):
  - amber-soft error text: 5.3 to 5.6:1, passes
  - muted body text (84 %): 5.6 to 5.9:1, passes
  - field underline at 42 %: **2.3 to 2.6:1**
  - field fill against the page: 1.1:1
  - amber focus ring on tint: **1.8:1**
- **Content diff** against `git show 748db4d:contact.html`. Nothing is lost:
  - kept: the email, the address "9501 Lemon Ave.", the school, city and state, Instagram, the reply note, the lead, the form intro and the privacy line
  - Instagram's link text became `@tchs.helio.tech`, which comes from the URL, so it is not invented
  - "CONTACT" in the old topline is dropped as redundant with the h1
  - new wording is listed in P2 #10

## Findings

### P1

1. **The AJAX submit is untested against the live endpoint and cannot fall back to a native POST.** `js/pages/contact.js`, in the submit handler's `.then(response => …)` non-ok branch. The original page used a plain HTML POST, which Formspree always accepts and which runs its own captcha and redirect flow. The rebuild only ever sends `fetch` with `Accept: application/json`. If the live form has reCAPTCHA or another challenge turned on, or returns any non-422 error (Formspree replies `{"error": "..."}` for those, which the code ignores), the user sees "Your message did not send…" with no message delivered. Before, it would have gone through. This is rule 6 (keep working functionality) and impeccable harden (error paths). The builder flagged it as open, but there is no safety net.
   Fix in `js/pages/contact.js`:
   - In the non-ok branch, only treat it as a validation error if `data.errors` has entries with a `field`.
   - For every other non-ok status, and for a JSON `data.error`, fall back to the native POST:
     ```js
     setBusy(false); form.removeAttribute("novalidate"); HTMLFormElement.prototype.submit.call(form);
     ```
     `submit()` skips the submit event, so it will not loop.
   - Keep the network `.catch` path as it is, with the mailto retry text.
   - Ask Jayden for one real test submission before merge.

2. **The field outlines fail non-text contrast.** `css/pages/contact.css`, `.ct-control input, .ct-control textarea { border-bottom: 1px solid rgba(234,240,252,.42) }`. Measured 2.3 to 2.6:1 against the fill and the page. The fill itself is 1.1:1, so the underline is the only thing that marks the field. Rule 8 and WCAG 1.4.11 call for 3:1, and the design-taste form contrast check applies too. On the bright cobalt end of `main` the name and email fields nearly vanish (`s-d-02.png`, `w1024-form.png`, `s-m-02.png`).
   Fix:
   - Set that border to `rgba(234,240,252,.62)`, measured 3.3 to 3.6:1.
   - Raise the hover rule `.ct-control:hover input:not(:focus), .ct-control:hover textarea:not(:focus)` from `.7` to `.85`.
   - Optionally raise `--ct-field` from `.045` to `.07` so the field reads as a surface.

### P2

3. **The photo swap is a single bottom-up clip, not the house block wipe.** `.ct-photo-img.is-in { transition: clip-path 280ms steps(6) }`. The brief's Bark reference is "full-bleed photos that swap with stepped block wipes". One `inset()` in six steps reads as a choppy slide, not blocks (`swap-mid-3.png`). This is the page's only signature motion, so it should carry the house look (emil, purpose of motion; brief references).
   Fix: give `.ct-photo` 6 absolutely positioned `<i>` bands (`aria-hidden`, in the HTML), each 1/6 of the height and filled with `var(--deep)`. On swap, add `.is-wiping` to `.ct-photo`. Each band runs `transform: scaleY(0)` to `scaleY(1)` to `scaleY(0)` over 280 ms with `steps(3)` and `animation-delay: calc(var(--i) * 30ms)`, and the image layers change at the midpoint. Stagger is 30 to 40 ms per band, total under 300 ms. Keep the instant swap under reduced motion.

4. **The sent state leaves a dead block on desktop.** After success, `.ct-fields` collapses and the 230 px sent panel sits at the top of a 760 px column next to the full photo, with about 400 px of empty navy below (`st-d-sent.png`). This is the end of the peak-end journey (impeccable, emotional journey), and right now it looks unfinished.
   Fix: in `contact.js` on success, also add `is-sent` to `.ct-write`. In CSS, add `.ct-write.is-sent .ct-form { align-self: center; }` inside `@media (min-width: 960px)`. Also swap the photo to `team-around-cruiser`, a team shot, as a thank-you, by calling `swap()` with a synthetic `{dataset:{photo:'team-around-cruiser'}, value:'sent'}`.

5. **On phones the decorative photo sits between the heading and the form.** `@media (max-width: 959px)` sets `grid-template-areas: "head" "photo" "form"`. A 280 px `aria-hidden` image pushes the first field about 300 px further down on the page whose job is the form (`s-m-01.png`, measured photo top 1136 vs topics 1444). The topic swap then happens mostly off screen above the chips (taste 4.7 mobile collapse; apple, purpose).
   Fix: in that media query use `"head" "form" "photo"`. Or at `max-width: 640px` set `.ct-photo { aspect-ratio: 16 / 9; }` and move it below the form, so it reads as a closing image.

6. **Chip row orphans "Other" from 1100 to 1280 px and goes uneven on phones.** At 1100, 1180 and 1280 three chips sit on line one and "Other" sits alone on line two (`w1180-write.png`). At 390 px "Joining the team" wraps to two lines inside a 44 px pill while the other three stay on one (`s-m-02.png`).
   Fix in `css/pages/contact.css`:
   - Add `@media (min-width: 960px) and (max-width: 1320px) { .ct-topic-row { display: grid; grid-template-columns: repeat(2, max-content); } }` for a clean 2x2.
   - In the `max-width: 640px` block set `.ct-topic span { letter-spacing: .06em; padding: 0 10px; white-space: nowrap; }` so all four fit on one line, with 171 px of chip width available.

7. **The amber focus ring disappears on the tinted row.** On fine pointers, `.ct-row.is-link:focus-within::before` wipes the row to tint, and the ring on Copy (`:focus-visible`, amber) and on the stretched link (`.ct-stretch:focus-visible::after`) then sits on tint at 1.8:1. Only the strip between rows stays visible (`st-d-focus-email.png`, `st-d-focus-copy.png`). The wipe itself still signals focus, so this is P2 (rule 8, visible focus).
   Fix: inside the existing `@media (hover: hover) and (pointer: fine)` block add `.ct-row.is-link:focus-within .ct-copy:focus-visible, .ct-row.is-link:focus-within .ct-stretch:focus-visible::after { outline-color: var(--ink); }`.

8. **The "Other" photo undersells the team.** `data-photo="shop-shelving"` is a wire shelf with a water bottle as the focal point and a half-cropped face (`swap-4.png`). Jayden's bar is "show the team as exemplary".
   Fix: use `data-photo="heliotech-sign"` with no `data-portrait`. It is the TCHS HelioTech shop sign, 2026x1342, and has 800w and 1280w variants. Then correct the hard-coded landscape original width in `sourceFor()`, which reads `2022w`, to the real width: per photo, or move the widths to `data-w` on each radio.
   Related: portrait srcsets label every original `904w`, but `garage-whiteboard.jpg` is 896 and `shop-shelving.jpg` is 906. Use the real widths.

9. **Formspree validation errors appear raw and away from their field.** A 422 `{"errors":[{"field":"email","message":"should be an email"}]}` renders "should be an email. " in the status line under the button (`st-d-failfields-422.png`). It is lowercase, has no field name and gives no mailto fallback (impeccable clarify; apple, inline validation).
   Fix: in the non-ok branch, look up each `item.field` in `fields`. Set that field's `.ct-error` to `Check your ${label}: ${item.message}.`, add `is-invalid` and focus it. Use the status line only for errors with no field, and always append the mailto link there.

10. **New UI wording is not all listed in the ADR.** The ADR names "Reach us" and the extra lead clause. These are also new:
    - "All fields are required." (`.ct-fine`)
    - "Message sent", "Thanks for writing." and "Send another message" (`.ct-sent`)
    - "Copy", "Copied" and "Open"
    - the three field errors, "N fields need attention." and the failure sentence

    None of them states a new fact, so rule 5 holds. The brief asks for invented wording to be marked, though.
    Fix: add them to the Open section of `08-contact.md`. No page change.

11. **The page has no scroll moment where home has many.** The page has no reveals, no parallax and no pinned moment. Only the hover wipes and the photo swap move. For a task page that restraint is mostly right (impeccable Operate mode), but next to home it reads a notch flat.
    Fix: give `.ct-list` the same stepped entrance home uses for `.result-list`, with rows clip-revealed once on enter by IntersectionObserver, `clip-path: inset(0 100% 0 0)` to `inset(0)`, `steps(6)` over 240 ms, and a 40 ms stagger. Turn it off under reduced motion. Do not add motion to the form.

## What works

- **Contact list.** The 46 px Exo 2 values in a key/value/action grid, with the stepped tint wipe and ink text swap, is the strongest Huxley echo of the inner pages so far, and it holds without collision from 1024 to 1440.
- **Form.** Labels sit above fields, no placeholder stands in for a label, errors link through `aria-describedby`, `aria-invalid` is set, tabbing past an empty field is not punished, and errors clear live as you type. The busy, sent and failure states are all real. Without JS, the native POST still works, because `novalidate` is only added by JS.
- **Form contract.** The action, method, every field name, every topic value and the honeypot are preserved exactly. Radio chips are a fair replacement for the select.
- **Rules.**
  - type tiers and palette both correct
  - no comments and no hard-coded hex in the CSS
  - all transitions are 280 ms or less and use `steps()`
  - reduced motion is complete
  - every target is at least 44 px
  - Copy has a live region and a three-step fallback
