# 01: Play and pause a shared Open Board

Status: completed

**What to build:** Start a game immediately, explore edits and return to the exact paused position.

**Blocked by:** None (can start immediately)

**Ownership** — Integrator owns shell, Open Board, shared board, replay, storage, Node build and lock, shared test fixtures and browser harness. Include dedicated automated tests.

**References** — [Spec](../spec.md), [brief](../../../INITIAL.md), [architecture](../../../docs/architecture.md), [discovery](../../../docs/brainstorming.md), [identity](../../../docs/design/identity.html), [wireframes](../../../docs/design/wireframes.html), [mockups](../../../docs/design/mockups.html), [restore](../../../docs/adr/0001-return-to-validated-play.md), [contract](../../../CONTRACT.md)

## Acceptance and validation

- [x] Build a clean, allowlisted ES module client with locked chess.js 1.4.0, local tokens, signature, fonts, icons, pieces, profiles, artwork and unchanged puzzles. Freeze and smoke-test all four hash routes, mount and cleanup, scoped style loading and service imports before parallel consumers. Allow independent mode delivery.
- [x] Open Board defaults to validated play. Require strict UCI replay, show SAN history, side, check and terminal state. Block illegal and post-terminal moves. Test castling, en passant, all promotion choices, mate precedence, stalemate, insufficient material, current threefold and 100 half-move draws using shared legal and illegal fixtures for both runtimes. Publish valid and failing contract stream fixtures for 06 and 07.
- [x] Render title only above play, panel at right or below at 760 px and narrower, status first. Test both orientations, labeled squares and pieces, visible focus, keyboard, touch, live feedback, selection frame, dots, capture rings, both last-move marks, sliding including rook, capture removal and reduced motion.
- [x] Wire Flip, coordinates, Reset, Clear and optional evaluation through shared services. Test the grade and panel display, cancellation and unavailable state with injected analysis pending 05. No mode-specific worker dependency.
- [x] In free movement allow either side to move to empty squares only, without turn, captures, promotion or grading. Save edits and last edit separately across reload. Test Restore game and Keep exploring after edits including paused castling rights and history.
- [x] Use versioned per-mode records scoped by application path. Test replay validation, corrupt saves and Clear, blocked-write feedback and in-memory practice. Reset restarts activity, Clear removes that mode and preferences. Invalidate callbacks on cleanup, storage changes, reset and clear. Verify with Node and desktop/mobile Playwright.

## Comments

- 2026-12-21 17:11:37 UTC · 01 · start · build01 started at 17:10:50, overlapping build02. Owns shared imports, build, browser harness and Open Board.
- 2026-12-21 17:15:30 UTC · 01 · review · check01 started review of front end and harness. Initial browser run looked for a newer Chromium than the cache, worker added an explicit executable setting.
- 2026-12-21 17:16:44 UTC · 01 · fix · build01 first handoff at 17:16:12. npm run build, npm test 20/20 and test_open_browser.py 7/7 passed coordinator checks. check01 found pinned en passant could hide current threefold repetition. Requested normalization and shared fixture.
- 2026-12-21 17:17:28 UTC · 01 · fix · check01 found fast grading canceled slides, last-move styles shrank selection/capture markers, free king edits animated a stationary piece and announced a stale move. Also flagged subpath server and stale build staging. Sent all findings to build01.
- 2026-12-21 17:18:41 UTC · 01 · pass · check01 and coordinator verified all seven fixes and reran isolated build, npm test (22/22) plus test_open_browser.py (8/8). Five widths clean. Verified 01-final evidence. Shared interfaces frozen. Three temporary build stubs expected until feature integration.
- 2026-12-21 17:56:04 UTC · 01 · release · Stage 15, run-261221-02, R9bJIV6m. Open Board passed eight browser tests plus shared rules and storage checks. Verified both layouts, promotions, draw and mate handling, castling and en passant, restore after free edits, offline e4 and persistence.
