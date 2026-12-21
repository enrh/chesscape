# Agent play spike

One stateless opponent, Cipher, tests the [move contract](../../CONTRACT.md).
The roster and profile routes return just this fixture without contacting a provider.
`POST /agent/cipher/move` replays the complete UCI history using python-chess.
Invalid histories, null moves and finished games fail before model access.

Cipher sees legal moves and three Stockfish suggestions at depth 10 with scores
from the current player's perspective. This is an exploratory tool budget for
a tactically inclined Agent. The model makes the final selection from all
legal moves. Both tool bodies must complete for a result. Their actual execution
emits only names and status changes through an asynchronous queue. The API
sends one terminal NDJSON event, including on a failed turn.

## Offline verification

From the repository root, export the supplied run ID and use these settings.
The optional `prototypes/agent-play/.env` file can supply nonsecret settings
to Compose. Keep the API key in the operator's environment for live validation.
Avoid printing rendered Compose configuration, which can include secrets.

```sh
export COMPOSE_PROJECT_NAME="chesscape-agent-play-${RUN_ID:?}"
export CHESSCAPE_MODEL=openai:gpt-6-luna CHESSCAPE_EFFORT=low
docker compose -f prototypes/agent-play/compose.yaml build api
docker run --rm -i --network none "${COMPOSE_PROJECT_NAME}-api" \
  python - -v < prototypes/agent-play/test_spike.py
```

The tests use an offline PydanticAI function model. Eight tests passed in the
image with network access disabled. They exercised Stockfish, model request
and output budgets, mandatory tool execution, history and result validation,
and diagnostics. The smoke client preserved a pending position across a
provider error with a working roster, loss of API access, truncated streams,
extra events and invalid replies. A subsequent valid stream added one move.
The client reads the complete HTTP body before committing the reply.
A browser can render tool progress incrementally while deferring any board
change until the stream ends cleanly.

## Separately authorized live check

Use the same project and settings throughout. Forward only the chosen provider's
exported key to the API. Compose supports `OPENAI_API_KEY` and
`ANTHROPIC_API_KEY`. Unset the unused variable and keep both out of the
build context, smoke service and Stockfish environment. The Dockerfile and
repository ignore files both restrict the build to named source files.
A production build will need its own allowed paths.

Run the local checker first. This check makes no model calls.

```sh
.venv/bin/python preflight.py --prototype --project "$COMPOSE_PROJECT_NAME" \
  --model "$CHESSCAPE_MODEL" --effort "$CHESSCAPE_EFFORT"
```

Only after explicit authorization, use the [stage 07 live procedure](../../stages/07-technical-exploration.md).
The smoke service runs on explicit invocation. It makes one move request
after 1. e4 e5 2. Nf3. The API reuses the preflight adapter with a 180-second
deadline, six model requests and 16,384 output tokens total. Each request
gets the remaining token allowance. No full turn is retried.

If Docker's automatic address pools are exhausted, set `COMPOSE_FILE` to
the absolute paths of this Compose file and a local overlay, colon-separated
on Linux, before preflight. Keep the setting through teardown. The overlay
can specify an unused subnet in `networks.default.ipam.config[0].subnet`.
This preserves service DNS on the project bridge and needs no host port.

## Interpretation

The authorized stage 07 check passed for `openai:gpt-6-luna` through
`OpenAIResponsesModel` at low effort. Cipher used each tool once and
selected the legal reply `b8c6` in two requests and 101 output tokens.
The observation correctly described the central pawns, White's knight on
f3 and the undeveloped queenside knight before the reply.

The live smoke checks both tool lifecycles, strict event shapes, legal move
selection and concise commentary. Inspect the displayed observation against
the position for accuracy, character and discretion. For instance, White's
knight attacks the black e-pawn. The prompt forbids revealing plans or private
reasoning and the API rejects common move notation. These measures cannot
certify the meaning of unrestricted prose. A single turn cannot establish
Elo or style across opponents. The run record holds live evidence separately.

Server diagnostics contain usage counts, exception types along the cause
chain, safe validation reasons, HTTP status and recognized provider codes.
Unknown provider strings and raw request, response and exception text are
omitted. A successful roster check establishes API reachability only.
