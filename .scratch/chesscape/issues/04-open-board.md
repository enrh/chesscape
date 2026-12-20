# 04: Play local chess and edit

Status: complete

**Blocked by:** [01 Remember mode and activity](01-shell.md), [02 Verify cross-runtime play examples](02-play-examples.md)

**What to build:** Play a local game, explore free edits and safely return to the saved legal position.

**Ownership:** Board owner owns chess replay, controlled board and Open Board mode with scoped styles and tests.

**References:** [Stories 2–5](../spec.md#user-stories), [requirements](../../../INITIAL.md), [architecture](../../../docs/architecture.md), [identity](../../../docs/design/identity.html), [mockups](../../../docs/design/mockups.html), [wireframes](../../../docs/design/wireframes.html).

## Acceptance and validation

- [x] Render all twelve approved pieces on named, focusable squares. Support click, tap and keyboard, visible selection, legal targets, both last-move endpoints, sliding and reduced motion. Expose the quality slot and coordinate, flip and reset controls. Flip changes presentation only.
- [x] Replay exact legal UCI from standard start or supplied FEN, returning SAN, pieces, legal list, turn and outcomes. Offer four promotion choices before commit. Show history, check and terminal feedback in the panel and stop play per architecture.
- [x] With validation off allow either color to any empty square, preserve legal history separately and suppress evaluation. Warn before restoring legal play, with cancellation. Restore edits and legal history across reload and isolate Clear.
- [x] Run Vitest against 02 including castling, en passant, promotion, draws and mate priority. Exercise both orientations, input methods, invalid moves, edit cancellation and restoration on desktop and mobile.

## Comments

- 2026-12-20 04:12 UTC · Fresh implementer `implement04` assigned after approval. Shared chess rules, controlled board and Open Board.

- 2026-12-20 04:19 UTC · `check04` found a threefold draw discrepancy on pinned en passant, animation stacking and stale restore, focus and history visibility gaps. Corrections include repetition from normalized FEN, both castling pieces sliding, restored focus, target and quality descriptions, bounded history. Primary reran web `npm test`, `npm run build`, `npm run test:browser` (22 unit and 9 browser checks passed including touch, promotion, edits and game end).
