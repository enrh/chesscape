# 05 Evaluate Open Board moves

Status: ready-for-agent
State: closed

Blocked by: 01 Play and resume Open Board

## Objective and scope

Classify completed legal moves on Open Board with bounded local Stockfish analysis and bundled opening data.

## Acceptance criteria

- [x] Run the lite single-thread WebAssembly engine in a worker. Compare best and played scores from the mover’s perspective with explicit handling of mate scores. Match book entries by position and move.
- [x] Render Excellent (!), Good (✓), Book (▤), Inaccuracy (?!), Mistake (?) and Blunder (??) using the approved colors and upper-right square placement in either orientation.
- [x] The evaluation toggle hides badges when off. Discard late results after navigation or position changes and limit analysis to legal game positions. Package the engine license and matching source with the release.

## Tests and validation

- Use fixed engine outputs for both colors, mate and classification boundaries, and opening matches and misses. Simulate stale worker responses. Smoke-test the packaged engine and inspect the badge at desktop and mobile sizes.

## Human involvement

No human input required. The approved designs and roster are the acceptance references.

## Comments

Integrated after review. Production build, 15 unit tests and 16 desktop and mobile browser checks passed.
