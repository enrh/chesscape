# 07: Solve puzzles

Status: complete

**Blocked by:** [04 Play local chess and edit](04-open-board.md)

**What to build:** Solve puzzles near the selected difficulty and receive automatic opposing replies.

**Ownership:** Puzzles owner owns mode, scoped styles, dataset validator and tests. Use injected evaluation fixtures from 01.

**References:** [Stories 2, 3, 6, 8, 9](../spec.md#user-stories), [requirements](../../../INITIAL.md), [architecture](../../../docs/architecture.md), [mockups](../../../docs/design/mockups.html), [wireframes](../../../docs/design/wireframes.html).

## Acceptance and validation

- [x] Validate all 5,000 supplied IDs, ratings, themes, FENs and legal UCI lines for build integration. Select within 100 rating points and avoid immediate repeats where possible.
- [x] Apply the first ply before display, orient for the solver, follow the supplied line and auto-play opposing replies. Keep wrong attempts off the board. Allow another legal move only when both moves mate immediately.
- [x] Save difficulty, ID and actual accepted plies. Restore setup exactly once, reset to the prepared puzzle and offer Next puzzle on completion. Support flip, coordinates, Clear and evaluation without giving away solutions.
- [x] Test deterministic selection, malformed data, multi-ply play, reload, reset, wrong answers, injected quality on completion and 5VimD with both b8e8 and e1e8 in Vitest. Run the full validator.

## Comments

- 2026-12-20 04:20 UTC · Fresh implementer `implement07` assigned after approval. Puzzle mode and build-time dataset validator.

- 2026-12-20 04:25 UTC · `check07` found missing intermediate slide, flip reset and loose rating/FEN validation. Assigned fixes. Primary confirmed 5,000 puzzles / 24,198 plies using `cd web && node scripts/validate-puzzles.mts`.

- 2026-12-20 04:26 UTC · Worker preserved flip, split solver and opponent slides, locked input until ready and tightened validation. Primary reran 10 Vitest cases, full validator and Playwright with real evaluation injected in memory. At 375px measured five distinct piece slides for CyQ6i ending in checkmate, and confirmed flip survived Reset. Build wiring belongs to 11.
