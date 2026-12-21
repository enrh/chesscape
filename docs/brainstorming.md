# Chesscape product direction

Working direction for product discovery. The maintainer will review it at stop 1.

## Four ways to use the board

A player can leave any mode and return to its current activity in the same browser. Open Board supports local two-player chess and free exploration. Vision asks the player to identify a square on an empty board. Puzzles presents a position at the chosen difficulty after the supplied first move. All three work offline after the initial download. Each keeps its own progress and offers a way to clear it.

Agents opens with the twelve bundled opponents. Players can browse their personalities, playing styles and target ratings even on the static demo. A reachable API enables play against any opponent. In a game, the board takes focus and the panel shows the turn, with independent controls for in-character commentary and actual tool activity. Neither reveals candidate moves or variations.

## Returning to a game

When the API becomes unavailable, show only the roster and preserve the saved game. When access returns, offer Resume on the roster. Reopening the board automatically would save a click but could interrupt someone reading a profile. Resume lets the player choose the moment to continue. A failed Agent turn leaves the position and history as they stood before the request.

Keep one current Agent game in the browser. Before a new game replaces it, name the saved opponent and ask the player to confirm. A save per opponent would allow parallel games but would require players to track several unfinished games. One save follows the pattern of resuming a single activity in each mode.

## Questions for the Agent play prototype

Can a player distinguish an unreachable API from a failed model turn while retaining the same saved game? A roster response establishes API reachability only. Check that an interrupted stream can be retried from the saved history and that only one verified legal reply reaches the board. Examine whether the model's own moves and brief observations reflect different target strengths and personalities without disclosing variations. Treat Elo as a target until playing strength has been evaluated.
