# 03: Restore standard play after free moves

Status: ready-for-agent

Outcome: integrated

**What to build:** Explore freely and return to the complete standard game.

**Blocked by:** [01 Play and resume a standard game](01-standard-game.md)

**Ownership** · Open Board worker owns mode state, panel and tests. Consume the shared evaluation hook.

[Stories 2, 5–7](../spec.md#user-stories) · [Architecture](../../../docs/architecture.md#board-and-activity) · [Discovery](../../../docs/brainstorming.md) · [Mockups](../../../docs/design/mockups.html)

## Acceptance and validation

- [x] Default to validation on. While off, move either color onto any empty square, reject occupied targets, track last free move and suspend analysis. Preserve legal history separately.
- [x] Re-enable immediately if untouched. After a free move offer Restore position or Cancel even after reload. Cancel keeps free play. Restore recovers turn, rights, en passant, counters, repetition and SAN history.
- [x] Verify both decisions, invalid drops, no evaluation requests and preserved rights in Vitest. Play through free movement, navigation, reload, reset and scoped clear on desktop and mobile.

## Comments

2026-12-20 22:21:36 UTC · 03 · Started build03 with concurrent 05 revisions and 09 verification.

2026-12-20 22:23:44 UTC · 03 · Expanded build03 ownership to guard shared board castling animation when a free move leaves the rook stationary.

2026-12-20 22:24:00 UTC · 03 · build03 delivered. Independent audit03 started.

2026-12-20 22:25:01 UTC · 03 · Primary repeated build, 31 unit and 46 browser tests successfully. audit03 reproduced stationary piece reanimation when restoring or toggling, non-string piece metadata coercion and minor Restore treatment mismatch.

2026-12-20 22:26:19 UTC · 03 · Integrated after independent audit03 and primary verification. build03 required string metadata, preserved last legal highlights, suppressed uncommitted slides and matched approved Restore styling. Primary repeated build, npm test -- standard free-play evaluation (33) and matching e2e (48) and inspected restored controls at desktop and phone widths.

2026-12-20 22:58:24 UTC · Stage 15 verification · Free play, restoration, cancellation, hover contrast and suspended evaluation passed. [Evidence](../../runs/run261220-01/verification/07-final/run.log)
