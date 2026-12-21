# Chesscape discovery

At stop 1 the maintainer approved the following decisions and the three choices in [product direction](brainstorming.md).

## Decisions

- **Agents.** When the roster API is reachable but an Agent turn fails, stay in the game. Keep the position after the player's move. Show an error in the panel alongside Retry. Retry requests the pending reply from that same history. If the API becomes unavailable, preserve the game and show the roster. On recovery, let the player choose Resume before requesting a move.
- **Open Board.** Preserve the standard game when validation is switched off. After a free move, switching validation on asks whether to discard the free moves and resume the saved game. Cancel keeps the free position. Resuming restores the original turn, history, castling rights and en passant rights. With no free moves, resume immediately.
- **Puzzles.** After the supplied opening move, accept the next player move in the supplied line. Leave a wrong attempt unapplied and invite another try. Play each supplied opponent reply automatically. The final player move completes the puzzle. Keep the solved position on screen until the player chooses another puzzle.
- **Vision.** Practice is one continuous, untimed session until the player clears it. A miss keeps the same target. A correct selection solves it and advances to the next. Show first-try solves out of all solved targets, counting each solved target once. Returning to the session restores the score, orientation, target and whether that target has already been missed. Flipping the board keeps the target and score.

## Assumptions to verify

The bundled puzzle lines have even lengths of 2–16 plies, including the supplied opening move. A two-ply puzzle therefore ends on the player's first correct move. For difficulty selection, assume the requested rating is a target and offer a puzzle at the nearest available rating, choosing among ties.

The Agent prototype should test whether the model chooses a legal move with tools appropriate to the opponent's target Elo and supplies a brief, accurate observation without revealing a variation. Check that visible tool events match actual calls and disclose no move choices. Exercise a provider failure while the roster still responds, loss of API access, an interrupted stream and an invalid result. Verify that each preserves the pending position and that a successful retry applies exactly one legal reply. One smoke test can demonstrate this flow but cannot establish playing strength across twelve opponents.
