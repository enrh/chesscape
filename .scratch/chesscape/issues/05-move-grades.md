# 05: Grade moves locally and distribute engine sources

Status: completed

**What to build:** See the latest move quality without sending positions to a server.

**Blocked by:** 01

**Ownership** — Integrator owns analysis, shared analysis hookup, engine staging and notices. Keep mode modules untouched. Include dedicated automated tests.

**References** — [Spec](../spec.md), [brief](../../../INITIAL.md), [architecture](../../../docs/architecture.md), [identity](../../../docs/design/identity.html), [mockups](../../../docs/design/mockups.html)

## Acceptance and validation

- [x] Stage unmodified adjacent Stockfish.js 19.0.2 Lite single-threaded JS and WASM, matching archive and network. Pin and verify all four architecture hashes before packaging and test mismatch failure.
- [x] Connect the shared grade service for Open Board, Puzzles and Agents through the tested 01 interface. Verify in Open Board plus fixtures for both other consumers. Pair upper-right keyed symbols and colors with panel names. Disable both on toggle, free movement or failure.
- [x] Replay every authored opening prefix through the illustrated Italian line. Book wins even without worker. Exclude puzzle FENs and isolated moves. Otherwise serialize exact depth-10 unrestricted and played-only searches from the pre-move position with history. Test UCI readiness, both colors, mate normalization, clamping and all five grade boundaries per architecture.
- [x] Run real worker in Playwright with correct MIME. Test cancellation, delayed scores, timeout, missing scores, navigation and worker failure. Drain or terminate obsolete work. Keep play responsive and variations private.
- [x] Provide visible local notices with authors, full GPLv3, equivalent matching source, scripts, network and rebuild instructions while offering binaries. Check downloadable hashes, chess.js and font notices. Credit likely puzzle source and explicitly record unresolved supplied-file provenance before redistribution.

## Comments

- 2026-12-21 17:19:08 UTC · 05 · start · build05 assigned Browser engine, notices and build integration. Overlaps 05, 06 and 07 after reviews of 01 and 02. Isolated outputs.
- 2026-12-21 17:23:18 UTC · 05 · review · build05 finished, check05 started. Initial navigation assertion failed on whitespace, fixed. Moved build notes from README to docs/engine.md, verified README original digest.
- 2026-12-21 17:24:35 UTC · 05 · fix · check05 confirmed real grading and noted hard-to-find inline links plus a gap in unequal loss tests for Black. Requested underlined notices and explicit mate vs blunder tests.
- 2026-12-21 17:25:19 UTC · 05 · pass · build05 fixed mobile link visibility and added an explicit Black-side mate versus blunder test with real WASM. Coordinator reran npm run build, node --test tests/analysis.test.mjs and test_analysis_browser.py, all passed including five browser cases (verify-05-corrected.txt).
- 2026-12-21 17:56:04 UTC · 05 · release · Stage 15, run-261221-02, R9bJIV6m. Five browser tests plus Node analysis and packaging cases passed. Verified real WASM, Black mate versus blunder, Book priority, grade labels and colors, cancellation and all four downloadable checksums. Preserve source and notices with binaries.
