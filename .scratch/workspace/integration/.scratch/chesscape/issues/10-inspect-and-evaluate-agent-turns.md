# 10 Inspect Agent turns and evaluate completed moves

Status: ready-for-agent
State: closed

Blocked by: 05 Evaluate Open Board moves, 08 Play a self-hosted game against Pip

## Objective and scope

Let a player follow actual tool activity during an Agent turn and independently view local move classifications on the game board.

## Acceptance criteria

- [x] Stream optional allowlisted tool labels and phases only from actual invocations. Keep candidate moves, variations, raw arguments, model prose and tool output out of activity records.
- [x] Show or hide activity independently of move evaluation. Apply the existing local evaluation and book badges to committed legal game moves, with the approved placement after a flip.
- [x] Tie stream events and engine results to the current request and position. Disconnects, resets and late records cannot append a duplicate move or update a replacement game.

## Tests and validation

- Stream real scripted invocations and a no-tool turn. Assert the exact allowed event fields and phases and inspect the wire output for candidate leakage.
- Exercise both toggles independently, reconnect after interruption and inject late events and evaluations after reset. Verify the final legal move commits once and its badge tracks the destination square on desktop and mobile.

## Human involvement

No human input required. The approved designs and roster are the acceptance references.

## Comments

Nine server tests and eight hosted desktop/mobile browser checks passed, including live activity, independent controls, badge placement after rotation, retry, and delayed messages after reset.

Integrated after review. All 13 server tests, 15 unit tests, 24 public browser tests and 10 hosted browser tests passed.
