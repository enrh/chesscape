# 06: Classify moves locally

Status: ready-for-agent

Outcome: integrated

**What to build:** Offer nonblocking move feedback on Open Board through the contract shared with Puzzles and Agents.

**Blocked by:** [01 Play and resume a standard game](01-standard-game.md)

**Ownership** · Integrator owns evaluator, worker assets, licensing, tests and shared hook wiring. Leave free-state handling to 03.

[Stories 3, 6–7, 15](../spec.md#user-stories) · [Architecture](../../../docs/architecture.md#browser-evaluation) · [Identity](../../../docs/design/identity.html) · [Mockups](../../../docs/design/mockups.html)

## Acceptance and validation

- [x] Default on for standard Open Board. Prefer Book only for exact authored standard-start histories including Ruy López through 4...Nf6. Otherwise run the unchanged locked Stockfish 19 lite single JS and WASM pair in one lazy worker with correct MIME types.
- [x] Follow the specified UCI handshake and two depth-10 searches from the same pre-move position. Include prior moves exactly once. Compare final exact mover scores with specified mate and best-move handling. Render all six accessible upper-right symbols and colors clear of silhouettes. Keep lines private.
- [x] Check score boundaries, mate signs, Book priority and puzzle histories with controlled worker messages. Cancel on supersession, disable, reset, clear and exit. Ignore stale results. Report unavailable on timeout or missing score without a badge or blocking play.
- [x] Run a real production browser search and visual badge checks. Supply GPLv3 terms, version, checksums, notices and verified matching source, build and weights access.

## Comments

2026-12-20 22:13:04 UTC · 06 · Started build06 in parallel with 07 and 08.

2026-12-20 22:16:04 UTC · 06 · build06 completed. Primary reran production build, npm test -- evaluation (16) and npm run e2e -- evaluation.spec.ts (22) successfully. audit06 started.

2026-12-20 22:18:06 UTC · 06 · audit06 approved with minor findings. build06 corrected the build-instructions fragment and added exact badge color and missing score tests. Worker ran 24 browser tests on previous build after incomplete 09 import blocked rebuild. Awaiting current build verification.

2026-12-20 22:18:20 UTC · 06 · Integrated after independent audit06 and primary verification. Fresh production rebuild now passed, all 16 unit tests and 24 desktop/mobile evaluation cases passed including real WASM, exact six design colors and missing-score recovery. Source and license checks passed.

2026-12-20 22:50:39 UTC · 06 · Assigned fresh fix15open the release review difference for the quality icon and highlight of the latest history row.

2026-12-20 22:52:16 UTC · 06 · fix15open shows quality symbol in header and latest move in history with correct color. 24 worker browser tests passed and independently repeated in 70-case combined check.

2026-12-20 22:58:24 UTC · Stage 15 verification · Stockfish WASM, Book and badge placement, latest history icons and cancellation passed. Grades are heuristic. [Evidence](../../runs/run261220-01/verification/07-final/run.log)
