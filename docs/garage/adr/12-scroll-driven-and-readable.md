# 12. Scroll-driven walkthrough, readable captions, calmer Classified colors

Status: accepted, 2026-12-07

## Context

The owner reported three problems on the Our Cars page. Picking a car took over the page with an automatic tour instead of letting scrolling drive the walkthrough. Captions such as "Every tube has a job" sat over the car and were hard to read, and the model framing no longer matched the original site. The bright green and white of the Classified car hurt to look at; the real car has a black carbon hull, as images/Classified_Car.jpg shows.

## Decision

- A pick drives the car out, then glides the page for 1.4 s to the first story step of that car's walkthrough and stops. From there the visitor's own scrolling drives the walkthrough. Any wheel, touch or key during the glide cancels it. Reduced motion jumps straight to the showcase.
- The explicit field-of-view attributes are removed from both model-viewers and interpolation-decay returns to 120, matching the original site's framing.
- Each story caption sits on a dark translucent panel (night at 78%, 10 px blur, hairline border).
- The Classified car gets its own palette: charcoal hull and muted, still distinct component colors, used by both the walkthrough (script.js) and the garage (garage-scene.js). The Cruizer keeps its palette. Garage posters are regenerated.

## Consequences

- The tour no longer ends at #fleet; case 4 checks the landing, that the page stays put, and that user scroll moves it. Cases 6 and 15 are adjusted.
- Colors are still assigned by material index, so any model change must keep the material order.
