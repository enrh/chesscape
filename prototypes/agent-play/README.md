# Agent play spike

This two-opponent experiment targets the move endpoint and NDJSON stream in
[the contract](../../CONTRACT.md). It includes a provider-free roster probe
for just these opponents. It omits production profiles, game storage and UI.

## Local checks

From the repository root, build and run offline tests without provider access.

```sh
docker build -f prototypes/agent-play/Dockerfile -t chesscape-agent-play-run-261221-02:offline .
docker run --rm --network=none chesscape-agent-play-run-261221-02:offline python -m unittest -v
```

The tests use scripted model responses and actual Stockfish. They exercise
legality, mandatory tools, commentary bounds, diagnostics and stream handling.
A successful roster response establishes API reachability only. With a missing
key, the same server still lists the roster and ends a valid move request with
an error. Preserve the position and require an explicit retry after a failure.

## Authorized live check

The smoke command can incur charges. Run only with separate authorization,
once per approved smoke check. Use [stage 07](../../stages/07-technical-exploration.md)
from the repository root with the following settings already exported for
this run. Repeat local preflight on the rendered configuration before startup.

```sh
export RUN_ID=run-261221-02
export COMPOSE_PROJECT_NAME="chesscape-agent-play-${RUN_ID}"
export CHESSCAPE_MODEL=openai:gpt-6-luna
export CHESSCAPE_EFFORT=low
```

The API uses the shared preflight adapter and checks for the selected
provider's exported OPENAI_API_KEY or ANTHROPIC_API_KEY before inference.
Compose can read optional configuration from a local .env in this directory.
Keep credentials in the shell and out of project files and logs. Leave
CHESSCAPE_EFFORT unset when no effort was chosen. No host ports are published.

The smoke service waits for the roster and posts once each for Pip and Axiom,
both as White after 1. e4 e5 2. Nf3 Nc6 3. Bc4 Nf6. Each turn has 300 seconds,
8 provider requests and 8192 output tokens in total. SDK and Agent retries
are disabled. A failure stops the smoke test. The smoke client checks actions
and the single legal result, then displays the public commentary and timing.
The API logs aggregate usage and filtered diagnostics. Actual live results
belong in the run record, separately from offline test evidence.

## What to assess

- Pip receives a depth-3 score. Axiom receives up to three depth-12 move
  scores. Both still choose from all legal moves. This comparison cannot
  establish playing strength or calibrate Elo.
- Tool actions contain only name and status, so a client can hide the
  observation independently. A failed tool can leave an unmatched start
  followed by an error. A successful turn requires both tools to complete.
- Commentary is prompted for position, character and privacy. The server
  checks length and nonempty text. Human review must check accuracy, voice
  and whether the observation discloses any plans or analysis.

## Live findings for run-261221-02

Both HTTP streams passed. Each showed a start and completion for each tool
and ended with one legal move. Pip chose `e1g1` in 2.930 seconds and Axiom
chose `f3g5` in 2.715 seconds. Each turn used two provider requests.

Both observations misdescribed the bishops. Black's bishops were still on
c8 and f8. Pip also described the selected castle as a future intention,
which could sound like a plan. For production, ground commentary in verified
board facts and the completed move, reject disclosures of candidate moves or
plans, and review samples for factual accuracy.
