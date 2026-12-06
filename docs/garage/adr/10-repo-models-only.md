# 10. Only car models from the site repo

Status: accepted, 2026-12-06.

## Context
Jayden saw the garage and liked the scene, but did not recognise the Cruiser. That Cruiser was a stylized Blender model built from photos. His rule: use only car models that come from the site repo; replace anything else, keep what is from the repo.

## Decision
- The garage Cruiser is now the repo's own `models/Cruizer Chassis Frame-compressed.compressed.glb`, decoded from Draco, simplified (ratio 0.015, error 0.01) and meshopt-compressed into `models/garage-cruiser.glb` by `tools/garage/optimize.mjs`, with material order kept and the showcase palette applied by index, like the Classified.
- The Classified stays `models/heliotech-car.glb` from the repo.
- The Blender script now builds only the garage room; the photo-based Cruiser code is gone.
- The garage scene, lighting, labels and interactions are unchanged.

## Consequences
- garage-cruiser.glb is about 537 KB (about 363 KB gzip), up from about 72 KB, so the lazy-loaded garage weighs about 1 MB in models. It loads only near the garage.
- The Cruiser in the garage now matches the Cruiser chassis showcase that the Cruiser button tours.

## Done when
- Both garage cars come from repo GLBs: checked in build.sh and the scene config.
- Chromium suite: 31 passed, 0 failed, 1 skipped (phone hover).
- Posters regenerated from the new scene.
