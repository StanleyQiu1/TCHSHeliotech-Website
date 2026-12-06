# 08 Contact page rebuild

Date: 2026-12-06. Status: done, awaiting critic. Branch `pages/contact`, worktree `/home/claude/work/wt/contact`, commit `7a5766f`.

## Task

Rebuild `contact.html` in the redesign: shared head, nav and footer, an Ethnocentric glyph title, a Huxley-style contact list with copy-to-clipboard, the Formspree form rebuilt with the same action, method and field names, inline validation, and a gallery photo beside the form on desktop. Tests must never send a real submission.

## Steps

1. Read brief-common.md, `docs/architecture/site.md`, ADR 0001, `index.html`, `site.css` and the about page built in its own worktree (for the `pg-head` pattern).
2. Loaded skills: impeccable (its context launcher has no linux-x64 engine binary, so PRODUCT.md and DESIGN.md were looked for directly; neither exists), design-taste-frontend, emil-design-eng. apple-design was not loaded; there are no gestures or springs on this page.
3. Generated `CONTACT|[THE TEAM]` with `svgglyphs.py` (viewBox 7113x1561) and two static titles with `svga.py`: `images/type/contact-reach-us.svg` (6933x691, --k 1) and `images/type/contact-send-a-message.svg` (6735x1661, --k 2.40).
4. Wrote `/tmp/contact-main.html`, ran `newpage.py` and `syncshell.py`, then added `js/pages/contact.js` with defer after `site.js`.
5. Wrote `css/pages/contact.css` and `js/pages/contact.js`, ran check.js, shots.js and a Playwright test, made one fix pass and one confirm pass.

## Decisions

- **Page structure.** The page has a `pg-head` (meta labels from the old topline, the title and the original lead line), then "Reach us", a full-width list (`.ct-list`), then "Send a message", with the form in 7 columns and a sticky photo in 5. The details come before the form so people who only want the address get it without scrolling past the form.
- **Contact list.** Rows have a Lexend label, an Exo 2 value and an action. Linked rows use a stretched link and the house stepped tint wipe (`steps(6)`, 240 ms) on fine pointers. The email row has a separate Copy button above the stretched link, because a button cannot be nested in an anchor. Copy uses `navigator.clipboard`, falls back to `execCommand`, and as a last resort selects the address. It shows "Copied" in amber for 1.8 s and announces through a polite live region. Location and reply-time rows are plain text. The original had no map link, so none was added.
- **Topic field.** It is a radio chip group instead of a select. It has the same `name="topic"` and the same four values, so Formspree gets identical data. Each chip is 44px tall and does a stepped tint fill when selected. Keyboard arrow keys work natively.
- **Fields.** They are tint-on-dark (`rgba(234,240,252,.045)`) with a 1px underline. Focus brightens the background and draws a 2px tint underline with `steps(6)`. Labels sit above the fields. Placeholders are never used as labels.
- **Validation.** JS sets `novalidate`, so native validation stays when JS is off. On blur, a field is checked once it has been typed in or holds a value, so tabbing past an empty field is not punished. On submit, every field is checked. Errors appear below the field, are linked with `aria-describedby`, set `aria-invalid`, and clear live as the user types. Focus moves to the first invalid field and the status line announces the count.
- **Submission.** The form sends a `fetch` POST to the same Formspree action with `Accept: application/json`. Formspree supports this and returns JSON. The states are: busy (`aria-disabled`, "Sending", repeat submits ignored), sent (the panel replaces the fields, takes focus and offers "Send another message"), Formspree error messages shown inline, and network failure (retry text plus a mailto link). There is a 15 s abort timeout.
- **Error colour.** Errors, the status line and the "Message sent" label use `--amber-soft` (#ffc56b, an amber variant from the site tokens) instead of #FF9F1C. The form sits near the bright cobalt end of the `main` gradient, where amber at 15px measured 3.8 to 4.3:1 and amber-soft 5.0 to 5.6:1. The underline and label of an invalid field also turn amber-soft. The submit button stays full amber.
- **Photo panel.** The default photo is `trophies-cruiser-sky` (Sponsorship). Picking a topic swaps it: Joining the team shows `garage-whiteboard`, Press and media shows `team-around-cruiser`, Other shows `shop-shelving`. The panel has two stacked layers. The incoming layer is decoded before a `clip-path` wipe from the bottom (`steps(6)`, 280 ms), and an `.is-top` layer stays visible the whole time, so nothing flickers. Rapid clicks are queued. The other photos are prefetched 600 ms after load. Images get `scale(1.03)` because the source photos have dark edge columns. The panel is `aria-hidden`, since it is decoration tied to the topic. Every image has a srcset: 800w plus the original for portrait photos, and 800w, 1280w and the original for landscape ones.
- **Reduced motion.** Wipes, the underline draw, the blinks and the press scale on chips and Copy are all off. The photo swaps instantly.

## Evidence

- `node tools/pages/check.js http://localhost:8828/contact.html`:
  - desktop PASS `{"errors":[],"overflow":0,"broken":[],"lexendBody":[],"emdash":[],"missingAlt":[],"headerMismatch":0}`
  - phone PASS, same values.
- Screenshots:
  - `/tmp/contact/s-d-00..04.png` and `/tmp/contact/s-m-00..05.png`
  - state shots `/tmp/contact/st-d-errors.png`, `st-d-hover.png`, `st-d-sent.png`, `st-m-errors.png` and `st-m-sent.png`
  - the confirm composite `/tmp/contact/confirm.png`
- Playwright test `/tmp/contact-test/form.js` prints ALL PASS. It ran 32 checks on each of Chromium 1440, 390 and 390 with reduced motion. Every Formspree request went through `page.route` and was fulfilled locally (200, 422 and aborted), so nothing real was sent. It checks:
  - the form keeps its action, method and field names
  - every target is at least 44px
  - an empty submit shows 3 errors, focuses the first one and sends no request
  - blur errors appear and clear
  - the focus underline draws
  - the photo swaps, with no frame that lacks a visible layer (90 rAF samples), and rapid changes settle on the last pick
  - the submit press reaches scale(.97)
  - the busy state holds and blocks a double submit
  - the payload carries topic, name, email, message and `_gotcha`
  - the sent panel takes focus and the form resets
  - the 422 and network failure paths work
  - Copy writes the email to the clipboard
- WebKit could not launch (`Executable doesn't exist at /opt/pw-browsers/webkit-2359`). The test script has a WebKit run built in. Run it on the Mac with `node /tmp/contact-test/form.js <url>` (copy it there first).

## Open

- I chose AJAX submission over a native POST so the page can show inline sent and failure states. Formspree documents JSON submissions, but this has not been tried against the live endpoint, because tests must not send anything. A single real test from Jayden would confirm it.
- The topic changed from a select to radio chips. The submitted values are identical, but if any Formspree rules or filters depend on the old select order, nothing changes there either. Flag it if a select was preferred.
- The topic-to-photo pairs are my own picks from the file names.
- The heading text "Reach us" and the lead line addition "or reach the team directly below" are new UI copy. They state no new facts.
- Safari was not tested (no WebKit here). Features used: `img.decode()`, `focus({preventScroll})`, `steps(2, jump-none)`, `inset`, `clip-path: inset()`. All have been supported since Safari 14 or 15.
- `css/pages/contact.css` is loaded with `?v=1`. The old `contact.css` at the repo root is now unused and is left for the planned cleanup commit.
- Added after the critic (08c1, P2 #10): more new UI wording, none of it stating a new fact. "All fields are required." in `.ct-fine`. "Message sent", "Thanks for writing." and "Send another message" in `.ct-sent`. "Copy", "Copied" and "Open". The three field errors, "N fields need attention." and the failure sentence. The fix pass (08f1) added "Check your <field>: <Formspree message>." and "If it still will not send, email tchsheliotech@tcusd.net."
