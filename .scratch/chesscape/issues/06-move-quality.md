# 06: Classify committed moves

Status: ready-for-agent

**What to build:** Show a single optional move quality badge while keeping play responsive.

**Blocked by:** [01 Play and restore standard Open Board](01-standard-board.md). Requires [stop 2](../../../RUNBOOK.md#stop-2-before-implementation) approval.

**Ownership:** Analysis module behind 01’s hook, shared board badge rendering, engine and opening assets and analysis tests. Leave modes and lockfile to their owners.

See [stories 6](../spec.md#user-stories), [architecture](../../../docs/architecture.md#move-evaluation) and [mockups](../../../docs/design/mockups.html).

## Acceptance and validation

- [x] Load local adjacent lite single-thread Stockfish.js and WASM via classic worker with UCI handshake. Prefer Book for known complete standard prefixes including King's Pawn and Italian. Otherwise compare exact mover scores at depth 10 unrestricted and restricted to the played move.
- [x] Follow the documented mate conversion and thresholds. Render the named symbol and color at the moved piece’s upper right. Accept committed standard moves and post-setup puzzle moves only.
- [x] Serialize searches, stop and drain obsolete jobs, discard stale scores and clear on disable. Failure or timeout leaves play usable without fabricated feedback.
- [x] Run fixed-transcript Vitest cases for both colors, all boundaries, mate, Book, cancellation and failure. Verify real WASM and badge placement in production Open Board under a subpath.

## Execution record

- Resolved by build06. Stages the adjacent Stockfish.js 19.0.2 lite single worker and WASM and applies Book precedence for complete prefixes.
- Audit06 found shallow scores retained behind depth 10 bounds and badge sizing covering crown details. Worker enforced exact depth 10, reused approved badge styles and added accessible descriptions.
- After corrections, 20 analysis Vitest cases, production build and 10 desktop/mobile quality and free movement checks passed. Confirmed WASM response, Book positioning, toggle clearing and free suppression.

## Comments

- 15:00 UTC · Assigned build06 after 01 and 03.
