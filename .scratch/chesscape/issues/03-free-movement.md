# 03: Explore and restore free positions

Status: ready-for-agent

**What to build:** Experiment with a separate placement and return to the saved standard game.

**Blocked by:** [01 Play and restore standard Open Board](01-standard-board.md). Requires [stop 2](../../../RUNBOOK.md#stop-2-before-implementation) approval.

**Ownership:** Open Board mode and its tests.

See [stories 4–6](../spec.md#user-stories), [architecture](../../../docs/architecture.md#activity-records) and [mockups](../../../docs/design/mockups.html).

## Acceptance and validation

- [x] Allow either color to move only to empty squares with validation off. Preserve the standard history, record the last free move, suppress quality, captures, promotion and turn changes.
- [x] Restore immediately when untouched. After edits offer discard and resume or cancel and retain free placement. Persist both across reload and clear both on reset.
- [x] Run Vitest and browser paths for occupied targets, back-rank pawns, reload, both confirmation choices and restoration of turn, repetition, castling and en passant rights.

## Execution record

- Resolved by build03. Preserves the complete standard game, controls a separate free placement and suppresses the castling animation for arbitrary king moves.
- Audit03 cleared the code and restore coverage. Integrated badge suppression is checked under 06.
- Primary combined run passed 23 unit and 20 browser cases, including occupied targets, back-rank pawns, cancel, resume, reset, repetition, en passant and castling.

## Comments

- 2026-12-21 14:58 UTC · Assigned build03 with 03–05 running in parallel.
