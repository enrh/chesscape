# Chesscape product direction

The maintainer approved this direction at stop 1 alongside the [discovery decisions](discovery.md).

Chesscape gives players four places to spend a few minutes at a board. Each tab remembers its current activity in the browser and offers a way to clear it. Switching from a puzzle to Open Board leaves the puzzle ready to continue. The static demonstration supports all three local board activities and the full Agent roster.

| Mode | What the player returns to |
| --- | --- |
| Open Board | The position they were exploring or playing together. Standard rules are the default. With validation off, pieces can move freely to empty squares. |
| Vision | An empty board, the current target coordinate, orientation and session score. The panel shows the coordinate on its square color and gives feedback. |
| Puzzles | The current puzzle at the chosen difficulty and the player's progress. A new puzzle starts after its supplied first move has been applied. |
| Agents | All twelve bundled opponents and their artwork. When the API is available, players can start a game or resume their saved one. During play, commentary and actual tool activity have separate controls. Neither reveals candidate moves or variations. |

The board takes visual priority during play. The page heading contains the title alone. The panel holds status, feedback and controls, to the right on desktop and within reach on mobile. Before an Agent game starts, browsing opponents takes priority.

## Approaches and working choices

- **Entering Chesscape.** Open Board gives first-time visitors an immediately usable board. On return, reopen the last visited tab. Always opening Open Board would give everyone the same entrance, at the cost of an extra step for returning players.
- **Restoring Agent access.** While the API is unavailable, show only the roster, hide game controls and preserve the saved game. When access returns, keep the roster in view and offer Resume with the opponent's name. Wait for the player to resume before requesting a move. Automatically opening the game would save a click but interrupt someone browsing opponents.
- **Changing opponents.** Keep one current Agent game. Starting another while one is saved requires confirmation before replacement. Canceling preserves the game. A save per opponent would support parallel matches but require players to keep track of multiple games.

## Discovery handoff

These choices assume players usually return to one current activity per mode and value control over when an interrupted Agent turn continues. Carry them into discovery as working answers. One remaining product question is what feedback a player should see when the roster API responds but the move provider fails.

The Agent play prototype has distinct technical questions. Can the model use tools suited to its target difficulty, choose its own legal move and give brief in-character commentary without disclosing a line? Can actual tool events convey progress without exposing move choices? Can the client distinguish loss of API access from a failed turn, leave the position intact after an interrupted stream, and apply a verified legal reply exactly once on success? A successful roster request alone gives no evidence of model availability.
