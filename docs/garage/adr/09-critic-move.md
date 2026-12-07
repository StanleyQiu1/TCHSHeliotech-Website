# ADR 09: Critic review of the move (7fb426e)

Verdict: ship

## Checked

- Test run: `node tools/garage/tests/run.mjs --browser chromium` gives 31 passed, 0 failed, 1 skipped (desktop and phone).
- Tours: clicking Classified lands in `#vehicle` and Cruiser in `#chassis-story` (section top about -1425 px at 1440x900, -1349 px at 390x844). Story text was readable in the screenshots on both sizes ("The foundation of the car", "Motion is designed").
- Scroll-past without clicking reaches `#fleet` through both showcases (cases 5 and 15).
- Home: no `garage` string in index.html, home-polish.*, site.css or site.js. The "The vehicle" head now follows the stats block with a large but even gap, and nothing is broken.
- Errors: no HTTP 4xx/5xx on cars or home. The only console errors are `ERR_TUNNEL_CONNECTION_FAILED`, which is the sandbox blocking external hosts (CDN and analytics), not garage files.
- js/garage.js diff: no comments added. `aim()` and `target()` fall back sensibly (invalid selector is caught, then `.vehicle-story`, then the next sibling). The `wantFocus` handling keeps focus when the garage leaves the view during a return. Lenis use is unchanged.

## Findings, ranked

1. Low: the head ("Our Cars" display type, intro and three anchor links) leaves about 150 px of empty space, then "The garage" has its own title. It reads as a clear secondary heading, with no seam, but the gap above it is generous on desktop. Fix if wanted: trim the garage's top padding by about 40 px at min-width 1024. Not blocking.
2. Low: `catch {}` in `target()` swallows an invalid selector silently. That is intended as a fallback, so leave it.
3. Info: the 3D scene on the phone showed "Loading vehicle" in SwiftShader during the tour. This is the software renderer's slowness and is not specific to this change. WebKit was not run.
