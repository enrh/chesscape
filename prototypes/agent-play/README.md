# Agent play experiment

This spike plays one turn as Juno from a standard UCI history through
`POST /agent/juno/move`. The API has no roster or browser interface.
`GET /ready` checks HTTP startup only. The separate [readiness check](../../PREFLIGHT.md)
verifies the configured provider independently.

## Running it

From this directory, run the offline checks with no credentials or network
in the test container. The initial image build downloads dependencies.

```sh
(
  set -e
  unset OPENAI_API_KEY ANTHROPIC_API_KEY
  export COMPOSE_PROJECT_NAME=chesscape-agent-play-run-01
  docker compose build api
  docker run --rm --network none "$COMPOSE_PROJECT_NAME-api" python -m unittest -v test_offline
)
```

For a separately authorized, billable smoke check, follow the
[Stage 07 shell sequence](../../stages/07-technical-exploration.md#live-validation)
with `CHESSCAPE_MODEL=openai:gpt-6-luna` and `CHESSCAPE_EFFORT=low`.
Use the same project name for every command. Compose also reads optional
settings from a local `.env`. Set effort to an empty string for the provider
default. Keep the chosen provider's API key in the exported environment.
Only the API service receives `OPENAI_API_KEY` and `ANTHROPIC_API_KEY`.
The API checks for a nonblank key before calling the shared adapter.
Avoid printing rendered configuration or container environments.

The smoke service makes one request after 1.e4 e5 2.Nf3 Nc6 3.Bc4.
It verifies both event pairs, one legal result and a brief observation.
Review the printed observation for a concrete detail of this position,
Juno's competitive voice and the absence of intended moves or reasoning.

## Offline findings

- Four tests passed in Docker with networking disabled. Scripted PydanticAI
  calls exercised real python-chess and Stockfish. The tool functions emit
  public events around execution. The model sees each function until it
  runs, then sees the typed result tool only once both functions finish.
  No tool arguments, results or model transcripts enter the event stream.
- Run 01 also tested the OpenAI Responses adapter offline using scripted
  transport responses. After two 100-token replies, successive output
  ceilings were 16,384, 16,284 and 16,184. The turn has a 300-second
  timeout, at most eight model requests and no SDK or validation retries.
  Enforcement depends on provider usage reporting. Missing usage stops
  the turn.
- Invalid history and configuration yielded terminal HTTP stream errors.
  The smoke reader waits for the end of the stream before applying a move.
  A separate disposable chess.js reader passed 12 offline cases in run 01,
  including interrupted streams, late errors, illegal moves, duplicate
  responses, replacement games and stale histories. Browser persistence,
  navigation and background turns still need integration testing.
- Stockfish returns up to three first moves at depth six with scores.
  The model can choose any legal move. This experiment establishes no Elo
  calibration. The API rejects empty or oversized observations and checks
  common forms of legal move notation. Prose can still reveal a plan.
  Positional relevance and voice require human review.

## Live validation

Run 01 passed on 2026-12-20. One authorized HTTP turn used OpenAI
`gpt-6-luna` with low reasoning effort via `OpenAIResponsesModel`.
The smoke reader verified started and complete events for both
`legal_moves` and `stockfish`, followed by a single legal reply,
`g8f6` (3...Nf6). Juno said

> White’s bishop is active on c4, but the center is still open. I’m developing with tempo in mind—one loose piece can make a fork or pin decisive.

The bishop is on c4 and the tactical comment fits Juno. The central
e-pawns face each other, so “open” is imprecise. No specific candidate
line or private reasoning appeared. A single turn cannot establish
consistent commentary quality or playing strength across the roster.
