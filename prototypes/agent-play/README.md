# Agent play experiment

This spike gives Rivet one stateless turn after `e2e4 e7e5 g1f3`. Rivet has a
target Elo of 1400 and favors straightforward exchanges. The smoke client
calls `POST /agent/rivet/move` once. Only the API receives provider settings.
Compose reads exported variables or an optional local `.env` in this
directory. Set `OPENAI_API_KEY` for OpenAI or `ANTHROPIC_API_KEY` for
Anthropic outside the project. The API checks presence before initializing
the shared adapter. Keep credentials out of this tree and avoid printing
rendered Compose configuration. The root `.dockerignore` allows only the
runtime source files needed here.

## Check locally

Run from the repository root, using the run ID and model from preflight.
Keep the same exports for all subsequent Compose commands.

If Docker has exhausted its automatic address pools, choose a free subnet
that avoids host routes and existing Docker networks. Set it under
`networks.default.ipam.config` in a local
`prototypes/agent-play/compose.override.yaml` before preflight. Both the
checker and Compose include this optional file. Keep it through teardown,
then remove the host-specific override.

```sh
export RUN_ID=run-261221-03
export COMPOSE_PROJECT_NAME="chesscape-agent-play-${RUN_ID:?}"
export CHESSCAPE_MODEL=openai:gpt-6-luna
export CHESSCAPE_EFFORT=low
.venv/bin/python preflight.py --project "$COMPOSE_PROJECT_NAME" --internal-only \
    --model "$CHESSCAPE_MODEL" --effort "$CHESSCAPE_EFFORT"
(
    set -e
    cd prototypes/agent-play
    docker compose build api
    docker run --rm -i --network none "${COMPOSE_PROJECT_NAME}-api" python - <offline.py
)
```

The offline check runs the FastAPI handler with a scripted PydanticAI model
and real Stockfish. It checks both tools, the remaining output budget, the
NDJSON sequence, legal reply, missing tools and malformed history. The
expected failures emit safe diagnostics. The client rejects interrupted
streams, unmatched actions, illegal replies and events after a result.
It can validate the unchanged history again after interruption. The check
leaves the original history untouched.

## Live smoke

Run only with fresh authorization for one billable turn. The independent
readiness check in `preflight.py` has its own authorization. Use the exports
from the local check. No host ports are published.

```sh
(
    set -e
    cd prototypes/agent-play
    trap 'docker compose down' EXIT
    docker compose up --build -d api
    status=0
    docker compose run --build --rm smoke || status=$?
    docker compose logs --tail=100 api
    exit "$status"
)
```

The deadline is 300 seconds with up to six model requests and 16,384
cumulative output tokens. Each model request is capped at the remaining
budget. Provider retries and validation retries are disabled. The smoke
client never retries a failed turn. Review the single result against the
position and Rivet's style. Record live evidence separately in the run log.

## Findings and limits

Tool callbacks can stream real start and completion events while keeping
arguments, scores, candidate moves and model internals private. Stockfish
analyzes up to three moves at depth eight. The model sees those evaluations
and the full list of legal moves, then selects its own reply. The client
accepts one verified result only after the stream ends. HTTP reachability
via `/health` is independent of provider access. An error event still proves
the API was reachable. A broken connection requires a separate reachability
check before offering an explicit retry.

The prompt asks for an in-character observation of the current position.
Validation rejects blank text, over 240 characters, UCI notation and likely
candidate moves in algebraic notation. A square reference may be ambiguous.
Natural language can still reveal plans or make an inaccurate observation.
Only live review can judge relevance, discretion and character. One example
cannot measure playing strength, compare opponents or validate browser
persistence and recovery. A production build will need its own Docker build
context rules.
