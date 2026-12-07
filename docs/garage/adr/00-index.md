# Garage ADRs

- [01 Garage architecture](01-garage-architecture.md): accepted. Lazy three.js scene, Blender models, HTML buttons, posters, scroll-driven tour.
- [02 Visual pass](02-visual-pass.md): accepted. Night-studio lighting, shader floor with reflections, rebuilt bay and Cruiser, floor labels, real-renderer posters.
- [03 Tests](03-tests.md): accepted. Node and Playwright runner with Chromium and WebKit; found and fixed the stop-during-drive-out bug.
- [04 Critic](04-critic.md): proposed. Independent review: needs work, with 3 blockers, 6 high and several medium findings.
- [05 Fix pass 1](05-fix-1.md): accepted. 12 of the critic's findings fixed; showcase car choice left to the owner.
- [06 Critic round 2](06-critic-2.md): ship, with 7 small follow-ups.
- [07 Fix pass 2](07-fix-2.md): accepted. Lenis integration, WebKit-robust hover and tests, critic follow-ups N1 to N7.
- [08 Move to the cars page](08-move-to-cars-page.md): accepted. Garage moves from home to our cars.html; each car tours its own showcase.
- [10 Repo models only](10-repo-models-only.md): accepted. The Cruiser is now the repo's Cruiser chassis model; the photo-based Blender Cruiser is removed.
- [11 Names and walkthrough gate](11-names-and-gate.md): accepted. "Classified" and "Cruizer" names; walkthroughs only after a pick.
- [12 Scroll-driven and readable](12-scroll-driven-and-readable.md): accepted. Pick glides to the walkthrough then hands scrolling back; original framing; caption panels; calmer Classified colors.

Summary: [../architecture.md](../architecture.md)
