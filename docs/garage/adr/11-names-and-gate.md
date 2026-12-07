# 11. Car names and the walkthrough gate

Status: accepted, 2026-12-06

## Context

The owner asked for three changes. First, the boat-like car (`models/heliotech-car.glb`) is called "Classified" everywhere, and its real name must not appear anywhere a visitor can reach, page source included. Second, the other car is spelled "Cruizer". Third, a visitor who has not picked a car in the garage does not get the scroll walkthrough.

## Decision

- Every visible name, alt text, meta description, anchor, file name and the docs say "Classified": `#classified`, `data-car="classified"`, `models/garage-classified.glb`, `images/**/Classified_Car.jpg`.
- "Cruizer" in all visible text. Competition division names ("Cruiser Division", Division: Cruiser) stay as the event spells them. Historical "Classic Division" results stay because they describe past results, not this car.
- `js/garage.js` adds `garage-gate` to `<html>`, which hides every `[data-garage-walk]` block (each car's lead-in heading and its `.vehicle-story`) until that car is picked. Picking a car, a jump link to its heading, or a URL hash for it opens only that car's walkthrough, then refreshes Lenis, ScrollTrigger and the resize listeners so script.js measures it again. Without JavaScript the walkthroughs stay visible.

## Consequences

- Scrolling past the garage goes straight to the fleet specifications.
- Old names remain in git history. Only a history rewrite would remove them, and that needs the owner's approval.
- Test case 17 covers the gate. Case 7 now measures the layout after the pick.
