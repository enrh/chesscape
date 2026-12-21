# 05: Solve rated puzzles

Status: ready-for-agent

**What to build:** Solve a local line at the nearest rating and return to the exact saved decision or finish.

**Blocked by:** [01 Play and restore standard Open Board](01-standard-board.md). Requires [stop 2](../../../RUNBOOK.md#stop-2-before-implementation) approval.

**Ownership:** Puzzles mode, dataset build validation and its tests.

See [stories 2–3, 6, 9–10](../spec.md#user-stories), [architecture](../../../docs/architecture.md#activity-records) and [mockups](../../../docs/design/mockups.html).

## Acceptance and validation

- [x] Bundle the unchanged [dataset](../../../puzzles.json). Validate all 5,000 unique IDs, FENs and complete legal lines at build. Break nearest-rating ties randomly.
- [x] Apply only the supplied opening move before display and initially face the player side. Leave wrong attempts unapplied with feedback. Commit each correct move with its supplied reply if any and animate in order. Enable analysis only after setup.
- [x] Restore rating, ID, played prefix and display settings. Keep the final position until New puzzle or Clear.
- [x] Run Vitest with fixed ties, wrong attempts, two-ply and longer lines. Verify browser loading, promotion where applicable, ordered replies, mid-line and solved reload, replacement and clear.

## Execution record

- Resolved by build05. Puzzle selection, progress, promotion, setup and reply handling persist at decision points.
- Audit05 found cross-puzzle animation, incomplete FEN acceptance, an early promotion click and timing-sensitive assertions. The worker isolated replacement boards, tightened validation and added deterministic checks.
- Four Vitest tests, production validation of all 5,000 lines, byte comparison of dist/puzzles.json and four desktop/mobile browser cases passed after corrections.

## Comments

- 2026-12-21 14:58 UTC · Assigned build05 with 03–05 running in parallel.
