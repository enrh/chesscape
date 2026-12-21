# Chesscape product direction

Working recommendation for discovery. The maintainer reviews the direction at stop 1.

## Four places to play

Open Board is the starting place for exploring a position or sharing a board across a table. The other tabs take the player directly to a square-finding exercise, a puzzle, or the Agent roster. Switching tabs preserves each activity in the browser. Players can clear saved activity. The first three modes work independently of the API.

| Mode | What the player comes back to |
| --- | --- |
| Open Board | Their pieces and orientation. Play follows standard rules by default. With validation off, a piece can move freely to an empty square. |
| Vision | An empty board and a prominent target coordinate on its square color. Choose White, Black or random orientation at session start. A miss counts as an attempt and keeps the target for another try. A correct answer advances the exercise. Orientation stays fixed until the player flips it. |
| Puzzles | The current attempt at the chosen difficulty. Each supplied puzzle starts after its first recorded move. A wrong attempt returns the player to the position they were solving so they can try again. |
| Agents | Twelve bundled opponents with distinctive artwork, personalities and target ratings. Browsing profiles works on the static demo. A playable game pairs the board with the opponent’s panel. |

The board is the focus during play. A title identifies the page, while its panel carries the current prompt or game status, then controls and supporting details. Desktop places the panel alongside the board. Mobile should keep the board and current prompt easy to see together. Preserve the requested custom pieces, move animation, last-move highlights and optional move evaluations, with book precedence when supported.

## Approaches to returning to Agents

Recommend opening the roster on entry, with Resume for a saved game and Start for a selected opponent when play is available. Automatically reopening a saved board would save returning players one action. Roster-first gives players a predictable place to compare opponents, including after an outage. Merely browsing another profile preserves the game. Confirm replacement before starting over.

While availability is unknown or the API is unreachable, show the bundled roster alone and retain the saved game. An interrupted turn preserves the position and history from before the request. If the API is reachable but a turn fails, explain the failure in the panel and allow an explicit retry. A recovered connection makes Resume available. Only a successfully completed stream with a verified legal reply advances the game, once.

## Decisions for discovery and prototype

Discovery recommends Open Board on the first visit so two people can play immediately. Keep the Vision target and puzzle position available after a miss so the player can correct the same attempt. For puzzles, follow the supplied line and accept any legal immediate checkmate as a solution.

Entering Agents opens the roster. Resume opens the saved board. If the Agent still owes a reply after an interruption, Retry requests it. Reloading, restoring connectivity and opening the saved board each leave that choice with the player because a fresh request can incur another model charge.

The return from free movement is recorded in [Return to the paused Open Board game](adr/0001-return-to-validated-play.md). These discovery decisions are provisional until stop 1.

For the Agent play prototype, test whether the model selects legal moves with tools appropriate to contrasting target ratings, how long a turn takes and whether the observations distinguish the opponents. Treat the ratings as targets. Check whether real tool events and the final observation can be displayed independently without disclosing candidate moves or variations. Determine how reliably a roster check distinguishes an unreachable API from a reachable API whose model cannot complete a turn. The roster endpoints are provider-free, so a successful roster check alone cannot establish model readiness.
