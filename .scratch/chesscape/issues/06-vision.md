# 06: Practice Vision

Status: complete

**Blocked by:** [04 Play local chess and edit](04-open-board.md)

**What to build:** Train square recognition in a scored session from a consistent perspective.

**Ownership:** Vision owner owns Vision mode, styles and tests.

**References:** [Stories 2, 3, 7](../spec.md#user-stories), [requirements](../../../INITIAL.md), [architecture](../../../docs/architecture.md), [mockups](../../../docs/design/mockups.html), [wireframes](../../../docs/design/wireframes.html).

## Acceptance and validation

- [x] Use an empty coordinate-free board. Present a large light or dark target with contrasting text and all scoring, feedback and controls in the panel.
- [x] Count every attempt, keep the target on a miss and advance on success. Offer White, Black or Random for the next session. Resolve Random once on restart and reset counts.
- [x] Restore actual orientation, next preference, target, feedback and counts independently. Test deterministic random choices, square colors, both orientations, attempts, restart, reload and Clear in Vitest and check touch and keyboard play.

## Comments

- 2026-12-20 04:22 UTC · Fresh implementer `implement06` assigned after approval. Vision practice mode, independent persistence, desktop and touch tests.

- 2026-12-20 04:26 UTC · `check06` passed the five unit tests, touch and keyboard sessions, target contrast and both Random outcomes. Primary repeated `npm test -- src/modes/puzzles src/modes/vision`, both Chromium Vision checks, and inspected Vite preview at 1440, 801, 390 and 320. No overflow or score or restoration discrepancies.
