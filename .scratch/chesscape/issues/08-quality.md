# 08: Evaluate local moves

Status: complete

**Blocked by:** [04 Play local chess and edit](04-open-board.md)

**What to build:** Show optional, accessible move classifications while play stays responsive.

**Ownership:** Analysis owner owns Worker, opening data, scoring and Open Board evaluation integration after 04.

**References:** [Stories 3, 6](../spec.md#user-stories), [requirements](../../../INITIAL.md), [architecture](../../../docs/architecture.md), [identity](../../../docs/design/identity.html), [mockups](../../../docs/design/mockups.html).

## Acceptance and validation

- [x] Use pinned Lite single-threaded Stockfish.js in a classic Worker. Serialize depth-10 before and after searches, use final complete scores from the mover’s perspective and follow architecture for mate, draws, clamping and all five cutoffs.
- [x] Give Book precedence for verified exact position and move pairs including the mockup Italian line. Show six distinct accessible symbols and colors at the piece’s upper right, clear of markings.
- [x] Cancel stale jobs on toggle-off, edits, position or mode changes. Ignore late results by ID. Suppress failures and timeouts without blocking play. Never expose lines or choose an Agent move.
- [x] Use Vitest with injected scores for signs, boundaries, book keys, terminal moves, cancellation and errors. Exercise the real WASM pair in a browser and verify Open Board toggling and placement.

## Comments

- 2026-12-20 04:20 UTC · Fresh implementer `implement08` assigned after approval. Worker, scoring, book checks and Open Board evaluation. Test with an isolated browser harness before production wiring in 11.

- 2026-12-20 04:26 UTC · `check08` verified all six Vitest cases and real engine response using Vite with the exported evaluator injected. Found a small badge outline overlap on 320 and 390px screens, delegated correction. Primary also passed the engine and Italian line check.

- 2026-12-20 04:27 UTC · Worker added a container query and badge inset, with 12-piece silhouette checks. Intermediate 320px queen still overlapped. Primary reran all four Playwright quality checks after the final changes. All passed including clearance at 320/390/801 and real JS/WASM classification.
