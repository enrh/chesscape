# 09 Play the full Agent roster

Status: ready-for-agent
State: closed

Blocked by: 08 Play a self-hosted game against Pip

## Objective and scope

Allow self-hosted players to choose any roster member and face its specified style and target difficulty.

## Acceptance criteria

- [x] Bind every roster identity to its documented personality, favored tactics and weaknesses. Configure difficulty-specific access to legality, move options and optional native Stockfish analysis, with bounded option counts and search budgets.
- [x] Enforce the selected policy on the server for each turn. The model chooses the final move even when an analysis tool is available. Preserve the selected opponent across reload.

## Tests and validation

- Use scripted models to exercise each policy, verify prompt traits and tool availability against the roster, and test budget exhaustion and legal final selection. Smoke-test the packaged native engine on a legal position.
- Start a self-hosted game with each Agent and complete a turn. Check that the chosen opponent and its displayed rating survive reload.

## Human involvement

Automated acceptance uses a scripted model. The listed ratings are targets. Empirical Elo calibration is outside this ticket.

## Comments

Integrated after review. All 13 server tests, 15 unit tests, 24 public browser tests and 10 hosted browser tests passed.
