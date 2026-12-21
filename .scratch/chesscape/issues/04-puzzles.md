# 04 Rated puzzles

Status: ready-for-agent

Outcome: Complete · release accepted in run-261221-03

Blocked by: [01 Open Board local game](01-open-board.md)

## What to build

Choose a difficulty and solve the supplied line from the first playable position, including after a reload.

**Ownership** — Puzzle mode, data validation, asset declaration and tests. Consume 01 copy and build conventions.

See [stories 1–3, 9–10](../spec.md#user-stories), [mockups](../../../docs/design/mockups.html), [puzzle data](../../../docs/architecture.md#puzzle-data), [ADR 0003](../../../docs/adr/0003-follow-supplied-puzzle-lines.md) and the [verification strategy](../../../docs/architecture.md#verification-strategy).

## Acceptance and validation

- [x] Build with the unchanged supplied asset. Check checksum, schema, unique IDs, FEN, even length of at least two and legal replay for 5,000 lines and 24,198 plies. Fail builds on malformed fixtures.
- [x] Seed selection across targets 500–2500 in 100 steps. Verify uniform eligible sampling within 50, nearest fallback and avoidance of immediate repeats where possible.
- [x] In Playwright show haGiN only after e6d5 facing White. Solve with d4g7. Test Black orientation, flip and next puzzle. Verify a legal alternative including another mate preserves board and cursor with “That move is outside the puzzle line.”
- [x] Save correct move and automatic reply as one step. Animate in order with input locked. Reload mid-sequence and at completion, validating ID and prefix, feedback and target without repeating setup or skipping plies. Solve only at line end. Clear only this activity. Expose committed moves for optional evaluation without hints or scoring dependence.

## Comments

- 2026-12-21 19:48:42 UTC · Started at 19:48 UTC after 01. build04 owns puzzles and supplied data validation. Overlaps build06 with separate deployment and browser output paths.

- 2026-12-21 19:53:21 UTC · inspect04 independently validated the corpus and alternate mate but found setup animation on replacement and a missing timer/unlock test. build04 correcting both.

- 2026-12-21 19:54:08 UTC · Integrated. build04 keyed the board by puzzle and exercised live automatic reply timing. Type check, checksum and legality of all 24,198 plies, production build, 25 unit cases and 4 browser cases passed. Primary saw 1440/390/320 and repeated all 4 browser tests including both automatic replies with lock and unlock.

- 2026-12-21 19:59:11 UTC · Follow-up integration check with 05. Requested build04 preserve move feedback during coordinate and flip changes and use direct engine import, as in 07.

- 2026-12-21 19:59:59 UTC · build04 integrated the evaluator, keyed results to puzzle and ply and verified real Stockfish on haGiN. Primary reran all five production puzzle browser tests, passed including the new preference regression.

- 2026-12-21 20:24:42 UTC · Stage 15. All 5,000 puzzle records and 24,198 plies validated. Production, offline and stopped-API browser tests passed including automatic replies and feedback. [Release evidence](../../../docs/release-acceptance.md)
