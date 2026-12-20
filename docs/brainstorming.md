# Chesscape product direction

These working decisions are provisional until the maintainer reviews discovery at stop 1.

## Moving between modes

The maintainer chose Open Board for a first visit and the last-used mode for a return visit. Always opening Open Board would give every visit the same starting point. Remembering the mode lets a returning player go straight back to a puzzle, Vision session, casual board or Agents. Each mode retains its own activity in the browser and offers a way to clear it.

Open Board supports exploring positions and playing across the same board. Vision trains square recognition, with orientation fixed for each session. Puzzles offers practice by difficulty and presents the position after the puzzle’s supplied first move. All three work independently of the Agent API.

The maintainer chose to restore the last legal game when a player turns move validation back on. Warn the player before discarding free edits. This preserves a playable history at the cost of losing the edited position.

Puzzles follow the supplied solution and also accept any equivalent immediate checkmate. This recognizes a winning finish while keeping other continuations tied to the puzzle’s intended line.

## Browsing and playing Agents

The twelve bundled profiles and their artwork are always browsable. With the API available, the player can select any Agent and start a game. If the API becomes unavailable, the Agents page shows only the roster, hides game controls and preserves the saved game. When play becomes available again during browsing, the maintainer chose to offer **Resume game**. Automatically reopening the board would save a click for a waiting player but would interrupt someone reading another profile.

The maintainer chose to let a pending Agent turn finish in the background when the player switches modes. Apply a complete, verified legal reply only if it belongs to the same game and the position and history are unchanged. After a reload or interruption, offer **Retry** when play is available. This takes one more click and avoids an automatic repeat request that could incur a second charge.

## Questions for the Agent play prototype

- Can the model use difficulty-appropriate tools and choose its own legal move while producing a brief observation that fits the Agent and gives away no candidate moves or variations?
- Can a player follow actual tool activity independently of commentary, and can the browser preserve the position through an interrupted turn and apply a successful reply exactly once?

The preflight verified a tool call and legal reply. The prototype still needs to exercise the application stream and game behavior. Carry these working decisions into product discovery.
