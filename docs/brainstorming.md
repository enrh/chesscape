# Chesscape product direction

Working decisions for Pocock discovery. Product direction remains provisional until the maintainer reviews it at stop 1.

| Player decision | Chosen behavior | Alternative considered |
| --- | --- | --- |
| Where a visit begins | Open Board on the first visit. Reopen the last mode on return so players can continue their activity directly. | Always opening on Open Board gives a consistent starting point but adds a switch for returning players using another mode. |
| How a game resumes after an outage | Keep the player in the roster when the API returns. Offer a named action such as “Resume against Pip.” | Automatically reopening the board saves a tap but interrupts browsing. |
| Starting another Agent game | Keep one current Agent game. Ask before replacing it and retain it if the player cancels. | One game per opponent supports alternating between rivals but gives players more games to track. |

## How the modes fit together

Open Board supports exploration and two people sharing a board. Vision offers square recognition practice, and Puzzles offers challenges at the player's chosen difficulty. All three work independently of the API. Each mode retains its own activity in the browser and offers a way to clear it. The working assumption is that switching modes leaves the activity you just left ready to resume.

Agents always offers the 12 bundled profiles. With the API available, a player can choose any opponent and start a game. When the API becomes unavailable, show only the roster, hide game controls and preserve the saved game. This also applies when Agents was the last mode visited. An interrupted Agent turn leaves the position and history as they were before the request.

## Questions for the Agent play prototype

- What signal should switch the roster into playable mode and detect recovery? The roster endpoint makes no provider call, so a successful response alone cannot establish that a model turn will succeed.
- Which tool limits produce recognizable differences in play across the target Elo range while leaving the final move to the model?
- Can players follow real tool activity and independently toggle in-character commentary while candidate moves and variations stay private? Check successful and interrupted turns against the stream contract.

## Discovery decisions

- Leaving Agents while the opponent is thinking cancels the pending turn. The player's move stays on the board. Discard any late reply and offer to retry when the player returns. Only the player's choice starts a fresh request.
- On Open Board, remember the last position played with validation enabled. After a free move, turning validation back on offers to restore that position, including the side to move, castling rights, en passant and move history. Cancel keeps the free position and validation stays off. With no intervening free move, re-enable validation immediately. The working assumption is that the last standard position remains available after reopening Open Board.

## Proposed prototype check

Use one Agent turn through the Compose API with OpenAI `openai:gpt-6-luna`, `OpenAIResponsesModel` and low reasoning effort. Limit the turn to 300 seconds, eight model requests and 32,768 cumulative output tokens. Send the HTTP move request once. Verify actual calls to both legal move generation and Stockfish, matching tool events, one legal final move and brief in-character commentary grounded in the position. Inspect the public stream for candidate moves, planned variations or private reasoning.

Exercise interruption and late replies locally, including a reply that arrives after the player leaves Agents. Explore how the client detects API loss and recovery without spending a model turn. The live turn demonstrates actual tool use. Verify enforcement of tool limits with local tests that attempt to exceed them. Measuring how closely each Agent plays to its target Elo requires a larger sample.
