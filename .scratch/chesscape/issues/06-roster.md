# 06 Browse Agents and discover availability

Status: ready-for-agent

Outcome: Complete · release accepted in run-261221-03

Blocked by: [01 Open Board local game](01-open-board.md)

## What to build

Browse every bundled profile regardless of connectivity. Detect when the same page can support games.

**Ownership** — Agents roster mode, public profile asset declaration, probe transport and tests. Expose availability to 07 without inert play controls. Use controlled GET responses independent of 02.

See [stories 11–12, 15](../spec.md#user-stories), [characters](../../../docs/design/agents.html), [mockups](../../../docs/design/mockups.html), [contract](../../../CONTRACT.md), [recovery](../../../docs/architecture.md#static-delivery-and-recovery) and the [verification strategy](../../../docs/architecture.md#verification-strategy).

## Acceptance and validation

- [x] At desktop and phone sizes inspect all twelve expandable profiles, Pip through Axiom, target Elo 800–2400, style, pixelated portraits and full figures from the single bundled source. Network data never replaces them.
- [x] Test uncached relative roster GET on entry, focus, online and every 30 seconds while visible. Require timely HTTP 200 JSON with all public fields matching. For offline, timeout, redirect, HTML, mismatch and stale response cases verify the correct current state and no paid requests.
- [x] In Playwright load a static subpath with a saved game. Verify roster and availability notice only, no board or play controls including Clear. Restore compatible GET and verify selection becomes available without rebuilding, losing the save or automatically opening a game.

## Comments

- 2026-12-21 19:48:42 UTC · Started at 19:48 UTC after 01. build06 owns the roster, public probe and assets. Overlaps build04 and the end of 02.

- 2026-12-21 19:51:26 UTC · Integrated after independent inspect06 pass. Four Playwright tests with BUILD_DIR=dist06 TEST_PORT=4366, typecheck and build passed. Reviewer verified all artwork byte for byte. Primary inspected the static preview at 1440, 390 and 320 px. Update the test save to final schema during 07.

- 2026-12-21 20:24:42 UTC · Stage 15. Both deployments passed roster and asset checks down to 320 px. Static and unavailable API states retained the twelve profiles without game controls. [Release evidence](../../../docs/release-acceptance.md)
