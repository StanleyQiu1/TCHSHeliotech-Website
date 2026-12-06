# ADR: Lenis + GSAP ScrollTrigger as the site's scroll engine

Date: 2026-12-06. Status: accepted (requested by Jayden).

## Context
Scroll-linked effects (hero collapse, feature grow, Featured reel, vehicle story, header) each listened to window `scroll` and updated in their own `requestAnimationFrame`, reading `getBoundingClientRect` every frame. In Safari this ran a frame behind the painted scroll position and forced layout per handler, which showed up as jitter. The reel also smoothed its camera a second time, so reversing direction made cards over- and under-shoot and then jump.

## Decision
- Vendor Lenis 1.3.30 and GSAP 3.15.1 + ScrollTrigger in `js/vendor/` (no CDN, versioned file names), loaded deferred before `script.js` and `site.js`.
- `js/motion.js` creates one Lenis instance driven by `gsap.ticker` (`lerp .085`, wheel smoothing on, native touch scrolling), calls `ScrollTrigger.update()` on every Lenis scroll, and exposes `window.HX = { lenis, gsap, ScrollTrigger, reduced, onScroll, scrollTo, stop, start }`.
- Every scroll-linked effect runs from ScrollTrigger or `HX.onScroll`, in the same frame Lenis moves the page, with cached geometry refreshed on resize, load and fonts ready.
- Under `prefers-reduced-motion`, Lenis is not created and effects fall back to static layouts.

## Alternatives
- Native scroll + CSS scroll-driven animations only: compositor-smooth, but not available for the reel's 3D math and missing on older Safari. Used only for the about-image parallax, with a static fallback.
- GSAP ScrollSmoother: needs a wrapper around the whole page, which conflicts with sticky sections and the other threads' markup.

## Consequences
- About 140 KB of vendored JS (gsap 73 KB, ScrollTrigger 45 KB, Lenis 22 KB, unzipped).
- Any new scroll effect must use ScrollTrigger or `HX.onScroll`, not a window scroll listener.
- GSAP's standard license has been free for all use since 2025.
- On iOS, touch scrolling stays native (Lenis `syncTouch` off), so JS-driven transforms can still trail the finger slightly. Real-device testing is still needed.

## Verification
A frame-timing bench (Playwright Chromium + WebKitGTK, desktop 1440x900 and phone 390x844) plus a fresh-context critic and a verifier. Featured reel direction reversals went from 5 to 0, and its largest per-frame jump fell from 262 px to 51 px in Chromium.
