# 05 Local move quality

Status: ready-for-agent

Outcome: Complete · release accepted in run-261221-03

Blocked by: [01 Open Board local game](01-open-board.md)

## What to build

Review a committed Open Board move with an optional book or engine classification.

**Ownership** — Evaluation worker, local engine inputs, shared badge and Open Board hookup, tests. Use 01 slots and copy conventions. Provide hashes and source inputs for 09.

See [stories 2, 6](../spec.md#user-stories), [badge designs](../../../docs/design/mockups.html), [scoring](../../../docs/architecture.md#local-move-quality), [distribution](../../../docs/architecture.md#distribution-and-notices) and the [verification strategy](../../../docs/architecture.md#verification-strategy).

## Acceptance and validation

- [x] Load the pinned unmodified lite single JS/WASM pair locally with correct MIME types in one worker. Play a non-book move in a production browser and verify a label without API or external engine access.
- [x] Script UCI readiness and serialized unrestricted and played-move searches at depth 10 on the same pre-move root. Check both colors, signed mate scores, negative loss clamp and both sides of thresholds 15, 50, 100 and 200. Ignore bounds and incomplete scores.
- [x] Test exact prefixes of only the two authored openings from standard start, overriding engine scores. Exclude puzzle FENs. Check all six named labels, symbol and color, accessible text and unobstructed upper-right placement on both orientations.
- [x] Disable or enter free play to remove feedback. Reject stale revisions on reset or navigation. Terminate busy searches on cancellation or timeout, simulate load failure and verify play continues with evaluation unavailable and no lines displayed.

## Comments

- 2026-12-21 19:54:00 UTC · Started after 01. build05 owns local move evaluation and Open Board integration. Actual overlap with build07 and build08.

- 2026-12-21 19:56:43 UTC · build05 completed initial check, 7 unit cases, production build and 5 browser cases. inspect05 reviewing. Primary verified both hashes in dist05 and ran Open Board plus evaluation Playwright together, 20 passed including actual Stockfish in Chromium without external access.

- 2026-12-21 19:57:39 UTC · inspect05 found new worker creation and badge flicker on Flip or Coordinates. build05 fixing. Verify across Puzzles and Agents in 10.

- 2026-12-21 19:58:27 UTC · Review also found the latest label clipped by the history scroll area in long games. build05 adding long-game coverage. inspect05 confirmed real UCI depth 10 and signed mate searches on both sides.

- 2026-12-21 19:58:52 UTC · Integrated after fixes. Type check, build, 7 evaluation unit and all 23 combined browser tests passed. Primary independently reran 8 evaluation cases, including one worker through presentation changes and visible current quality at both 320 and 1440 px after 20 plies.

- 2026-12-21 20:24:42 UTC · Stage 15. The local worker and quality displays passed keyless production and offline checks. Both production deployments provided matching source downloads. [Release evidence](../../../docs/release-acceptance.md)
