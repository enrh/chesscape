# 08 Play a self-hosted game against Pip

Status: ready-for-agent
State: closed

Blocked by: 06 Browse all 12 Agents

## Objective and scope

Enable a player on a configured self-hosted instance to start and finish a game against Pip, with the model choosing each Agent move.

## Acceptance criteria

- [x] Document same-origin FastAPI deployment, loopback default and server-side model credentials. Gate play by deployment setting. Keep the public roster browsable.
- [x] For each POST /api/v1/agent-move replay the complete standard-start UCI history using python-chess, verify Agent ID, color, legality, turn and outcome. Keep the service stateless with no accounts or database.
- [x] Give Pip a bounded difficulty-appropriate PydanticAI tool policy. Validate the model’s final choice, retry within a fixed bound and return a typed failure on exhaustion. Stream a terminal move or failure as newline-delimited JSON.
- [x] On the game board show turns and outcome, support flip, coordinates and reset, resume committed history and clear the activity. Commit a legal reply only for the current request and position. A disconnect permits retry from the prior committed history.

## Tests and validation

- Run pytest in CI with a scripted model for valid and invalid choices, exhausted retries, illegal histories and wrong turns. Replay the shared chess fixtures in both libraries.
- Exercise self-hosted play through the browser, disconnect and retry, reload during play, and reset before a delayed reply. Verify public mode cannot start a game.

## Human involvement

Automated acceptance uses a scripted model. For live play the self-hosting operator supplies the model configuration and credentials.

## Comments

Integrated review verified model gating, returning to the roster with a resumable game, cross-tab replacement during a delayed turn, and a fresh hosted installation reopening offline. The production build, 15 web unit tests, 14 server tests, 24 public browser checks and 14 hosted browser checks passed.

Cross-tab display preferences now survive a pending move and the browser coordinates concurrent retries through Web Locks where available. All 16 hosted browser checks passed, including changes to orientation from a second tab while the first tab awaits a reply.
