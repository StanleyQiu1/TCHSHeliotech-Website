# ADR 02: Garage visual pass

Status: accepted

## Context

The first garage pass worked (hover pulls a car forward, click drives it out) but read as a low-poly toy: a flat grey ceiling band across the top, walls and shutters as flat boxes, an evenly lit lavender floor, bright yellow lane paint, and labels floating over the shutters above each car. The Cruiser stand-in was a plain box, and the Classified CAD was parked tail-first.

Constraints that shaped the decision: owner palette (ink, deep cobalt, cobalt, tint, solar amber, night, no pure white), no new fonts, no code comments, phones must stay cheap (DPR cap 1.5, no shadow maps, no postprocessing passes), reduced motion means no movement, the `createGarage` API stays exactly as it was, GLB total under about 600 KB, scene bundle under about 700 KB.

## Decision

Treat the garage as a night studio shot, the way people photograph cars: dark set, light only where the cars are, and a polished floor that grounds them.

- **Light you can see.** Linear ceiling fixtures run across each bay, and the shutter hoods carry their own strips. All lamp surfaces are unlit tint (`#EAF0FC`, tone mapping off), so no pixel can clip to pure white. One spot per car makes the pool of light, and soft cobalt washers graze the shutters. A cool rim light from behind separates the silhouettes from the back wall. The environment map is applied only to car paint, glass and steel, so the walls fall off into night instead of being lit evenly.
- **Floor as the premium cue.** The floor is one custom shader: mottled dark cobalt concrete, saw-cut slab joints, worn amber bay tape, analytic light pools under each car, falloff toward the walls and the camera, distance fog and dithering against banding. On wide screens it is a `Reflector` at 0.4x resolution with a 14-tap blur weighted along the streak direction and Fresnel falloff. On phones there is no second render: the shader paints a short, soft reflection of each car's color ahead of it. It follows the car and disappears when the car drives out.
- **Grounding without shadow maps.** Each car gets two rounded-rect contact shadows, one tight and dark, one wide and soft, drawn on canvas with `shadowBlur` so they work in Safari too.
- **Geometry.** The bay was rebuilt with corrugated, beveled roll-up shutters, steel jambs, hoods, a center pillar with one amber light slit, kick panels with a steel rail, a dark ceiling, a dim tool wall (pegboard silhouettes, bench, drawers) on the left and dim shelving with bins and a tire stack on the right. The Cruiser was rebuilt from the photos: separate side panels with cut wheel arches, a sloped nose with tint headlights and amber markers, tint and amber livery bands, a slanted clear windscreen with struts, a thin-post frame carrying a dark gridded solar canopy, three rows of seats, a dash and steering wheel, and six-spoke wheels. Bevels plus smoothing by angle give the edges highlights.
- **Composition.** The cars are yawed slightly outward (about 14 degrees on wide screens, 6 on phones) for a three-quarter view. Hover and drive-out move along each car's heading, and the exit arcs outward past the camera. The Classified now faces nose-first with its tapered tail back and is shown at its real 5 m length. Phones use their own camera (wider fov, cars spread 1.7 m instead of 2.7 m) so both cars and their labels fit.
- **Labels on the floor, not on the wall.** The anchor is a point on the floor ahead of each nose, and labels hang below it (`translate(-50%, 0)`, `nowrap`). They sit in the empty floor and never overlap a car body. Defaults in `css/garage.css` match the posters.
- **Edges dissolve into the page.** Night gradients at the top and bottom of the stage remove the hard rectangle.
- **Posters from the real renderer.** `tools/garage/poster.mjs` starts its own static server, boots `createGarage` in a bare page with Playwright, renders 1600x900 (wide) and 390x460 at 2x (780x920, narrow), writes WebP (q 78) and prints the label anchors.

## Alternatives considered

- **Postprocessing (SSR, bloom, SSAO).** Rejected. It costs extra passes on every frame, is banned on phones, and would put desktop and phone visibly out of step. Unlit tint lamps plus fog give enough glow.
- **Reflector everywhere.** Rejected for phones because it adds one more full scene render. The painted reflection gets most of the effect for nothing.
- **Mirrored clone meshes for the phone reflection.** Rejected. It doubles the 54k-triangle Classified, and its lighting comes out wrong because mirrored normals face the floor.
- **Baked lightmaps in Blender.** Rejected for now. It needs UVs and textures, which would blow the GLB budget, and the cars move, so baked contact shadows would stay behind.
- **Labels above the cars (the old approach).** Rejected. They covered the shutters and fought the cars for the same space.
- **Canvas-text livery ("Temple City") on the Cruiser.** Deferred. Painting it needs the page fonts ready inside the canvas, which the poster harness cannot rely on.

## Consequences

- Desktop renders the scene twice per frame (main view plus the reflection at 0.4x). Rendering is still on demand, so a still garage costs nothing.
- The floor is a ShaderMaterial and does not receive scene lights. Light pools are painted analytically at the parked positions, so changing the spot lights means changing the pool uniforms as well.
- The bay GLB grew from 68 KB to 97 KB and the Cruiser from 47 KB to 72 KB. Total GLB is 515 KB (294 KB gzip). The bundle is 670 KB minified (171 KB gzip).
- `tools/garage/package.json` does not list `sharp`, which `poster.mjs` needs. It is already in `node_modules`. `build.sh` does not run the poster step.

## Done when

| Check | How it was verified |
| --- | --- |
| Desktop 1440x900 looks premium, both cars clear | `node look.mjs /tmp/f 1440 900`, reviewed `/tmp/f-stage.png` |
| Phone 390x844 looks premium, both cars clear | `node look.mjs /tmp/fp 390 844`, reviewed `/tmp/fp-stage.png` |
| Labels never cover a car | Same screenshots, plus the hover screenshot (pulled-forward car with its label below) |
| Hover pulls the car forward | Playwright: mouse over the Cruiser gave `is-hover` on its pick and moved the car. Harness: `setHover("classified")` captured the Classified pulled forward |
| Click drives out | Playwright: click set `data-picked="cruiser"`. Harness: `drive("cruiser")` captured mid-exit, the promise resolved, `anchors()` reported `gone: true`, and `reset()` restored the parked anchors |
| API unchanged | `createGarage` still returns anchors, drive, pick, reset, resize, setHover, setScroll, setSway, setVisible, renderer, and honors onFrame, onLost, reducedMotion |
| Reduced motion | Pull spring and sway are skipped, scroll is ignored, drive finishes in one frame (code path unchanged) |
| Mobile limits | DPR cap 1.5 when narrow, no shadow maps, no Reflector or other extra pass when narrow |
| No pure white | Pixel scan of both posters and both live screenshots: zero `#FFFFFF` pixels |
| No console errors | `look.mjs` and the harness reported no errors |
| Budgets | bay 97,124 B, Cruiser 71,896 B, Classified 346,656 B (515 KB total), bundle 669,887 B (170,661 B gzip) |
| Posters exist and match | `node tools/garage/poster.mjs` wrote `images/garage/garage-poster-wide.webp` (1600x900) and `garage-poster-narrow.webp` (780x920) from the shipped bundle and models. Label defaults copied from its anchor output |
