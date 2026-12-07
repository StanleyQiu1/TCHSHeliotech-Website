# Inner-page redesign, 2026-12-06: ADR index

Orchestrator: Opus 5.5 main session, team skill pattern (build, critic, fix). All builders, critics and fixers ran on Opus.

Goal: rebuild the 8 inner pages of the TCHS HelioTech site on the home page's Huxley-style system, with one palette, one type hierarchy (Ethnocentric SVG headers, Lexend Exa subheaders, Exo 2 body) and one nav and footer.

| # | Page | Build | Critic (score) | Fix | Branch head |
|---|------|-------|----------------|-----|-------------|
| 01 | About | 01-about | 01c1 (8.0) | 01f1 | eae61d9 |
| 02 | The team | 02-team | 02c1 (7.5) | 02f1 | 72da3d0 |
| 03 | Our cars | 03-cars | 03c1 (7.5) | 03f1 | 03a85e2 |
| 04 | Technical | 04-technical | 04c1 (7.5) | 04f1 | 3093e63 |
| 05 | Media | 05-media | 05c1 (7.5) | 05f1 | 71c2bbd |
| 06 | Sponsors | 06-sponsors | 06c1 (7.0) | 06f1 | 54704f2 |
| 07 | Support us | 07-support | 07c1 (7.0) | 07f1 | 636d6c3 |
| 08 | Contact | 08-contact | 08c1 (7.5) | 08f1 | e49fb31 |
| 09 | Shared pg-* fixes | 09-shared-fix | from 02 builder | | b7fb2a0 |

All page branches merged into claude/project-thread-2myqci; old root stylesheets removed in 19abad1. check.js passes on all 9 pages, desktop and phone, after the merge.

Cross-page lessons:
- Five portrait gallery photos have no 1280w variant; srcsets must list 800w plus the original at its true width. check.js runs at 1x and misses this.
- A reveal clip must sit on a child, not on the element an IntersectionObserver watches, or Chromium never reports it visible.
- The impeccable launcher has no linux-x64 binary; agents applied its reference docs by hand.
- WebKit cannot be downloaded in the cloud container; Safari runs on Jayden's Mac.

Shared changes queued until the smooth-scroll branch lands (they touch site.css, site.js, script.js): pg-index-float size, pg-stack is-live grid reset, --lift-max, reduced-motion static tours, story-label font, 44px nav and footer targets.
