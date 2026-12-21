# 10: Install the static application offline

Status: ready-for-agent

Outcome: integrated

**What to build:** Install all four modes from a Pages-style subpath and keep practice available offline.

**Blocked by:** [03 Restore standard play after free moves](03-free-play.md), [04 Practice Vision](04-vision.md), [05 Solve rated puzzles](05-puzzles.md), [06 Classify moves locally](06-evaluation.md), [09 Play and recover a current Agent game](09-agent-game.md)

**Ownership** · Integrator owns static output, service worker, distribution notices and static Playwright suite. Coordinate the established output contract with 11.

[Stories 1–10, 15–16](../spec.md#user-stories) · [Architecture](../../../docs/architecture.md#distribution-and-local-operation) · [Identity](../../../docs/design/identity.html) · [Mockups](../../../docs/design/mockups.html) · [Characters](../../../docs/design/agents.html) · [ADR 0001](../../../docs/adr/0001-agent-availability.md)

## Acceptance and validation

- [x] Verify all modes registered, real evaluation wired into eligible modes and absent from Vision and free play. Include relative assets, puzzles, book, profiles, art, worker pair and dependency and provenance notices.
- [x] Install scope- and content-versioned cache completely before promising offline use. Serve only listed static GETs including directory entry. Bypass all API paths. Test failed cache upgrade retains prior installation and activation removes obsolete caches for this scope alone.
- [x] Run production Playwright under online Pages subpath with 404 and 200 HTML readiness separately and after offline reload. Require 12 illustrated profiles, no game controls and intact saved history in each state. Play all local modes offline including real WASM. Verify navigation, scoped clear and reload, desktop and mobile layouts, artwork, controls, all pieces and badges against designs.

## Comments

2026-12-20 22:27:12 UTC · 10 · Starting build10 in parallel with build11. Owns common frontend build, dev proxy and offline tests.

2026-12-20 22:30:31 UTC · 10 · Primary spotted hidden Vite license and requested move into notices to avoid being dropped during publishing. build10 corrected it and fixed hash navigation offline. Primary reran build, 77 unit tests and 8 offline and distribution Playwright cases. Both readiness fallbacks, bad upgrade and scope isolation passed.

2026-12-20 22:30:58 UTC · 10 · Independent audit10 started on delivered code.

2026-12-20 22:32:18 UTC · 10 · audit10 reproduced a new release taking over an open tab before its lazy imports had loaded. Current tab lost offline access to the old Vision chunk. Hold activation until the prior clients close and test a real chunk rename.

2026-12-20 22:34:14 UTC · 10 · Integrated after independent audit10 and primary verification. build10 removed immediate takeover and added a revision with changed entry and Vision bundles. Primary inspected the new test and repeated npm run build, npm test and npm run e2e -- --workers=3. All 77 unit tests and 98 browser checks passed, including opening an unvisited lazy mode offline before the update activates and using the new version after closing old tabs.

2026-12-20 22:58:24 UTC · Stage 15 verification · All 64 served files matched. Subpath installation, update failure, old and new tabs, real WASM and local practice offline passed. [Evidence](../../runs/run261220-01/verification/07-final/run.log)
