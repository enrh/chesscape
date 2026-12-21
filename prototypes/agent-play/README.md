# Agent play exploration

This prototype plays one turn as Pip after 1.e4 e5 2.Nf3. It uses the preflight adapter mounted read-only from the repository. Compose publishes no host ports. Run these commands from the repository root in the same shell.

```sh
cd prototypes/agent-play
export COMPOSE_PROJECT_NAME=chesscape-agent-play-run261220-01
export CHESSCAPE_MODEL=openai:gpt-6-luna
export CHESSCAPE_EFFORT=low
```

Choose a fresh project name with the same prefix for a new run. Compose also accepts nonsecret settings through its optional local `.env`. Keep credentials out of files. Only the API service receives the exported provider keys (`OPENAI_API_KEY` or `ANTHROPIC_API_KEY`). Do not print rendered Compose settings.

## Offline verification

```sh
docker compose build api
docker run --rm --network none \
  -v "$PWD/../../backend/provider.py:/app/backend/provider.py:ro" \
  "$COMPOSE_PROJECT_NAME-api" python -m unittest -v
```

Twelve tests passed with a scripted PydanticAI FunctionModel and real Stockfish. The HTTP tests used container loopback with external networking disabled. A client saw the start of a blocked tool before completion, and disconnecting cancelled it. The client accepts a legal result only after both tools finish and the stream ends cleanly. Truncated, late and trailing events leave the player's move intact. In a browser, cancel on leaving Agents and invalidate the pending turn even if the transport delivers a late result. Retry only on explicit player action.

The server rejects repeated or absent tools and checks the final move independently of the analysis. Pip gets one legal move list and one depth-five evaluation with one suggestion. This tests tool limits and leaves selection to the model. The effect of varying depth, suggestions and call counts on target Elo still needs comparative play. Model requests use the remaining output allowance. Tests force exhaustion of request and output limits and verify that no further request starts.

## Live validation

Only with separate authorization for a single turn, follow the local rendered configuration check and live sequence in [stage 07](../../stages/07-technical-exploration.md). Keep the exported settings above through teardown. The API checks the key's presence without printing it. The smoke client sends one POST to `/agent/pip/move`, with redirects disabled. The Agent turn has a 300-second timeout, at most eight model requests, zero SDK retries and 32,768 cumulative provider-reported output tokens. Missing usage information stops further requests. A cancellation cannot recover costs already incurred.

The smoke client prints only typed tool actions and the validated final result. The server sends tool names and statuses directly from execution, keeping arguments, engine results and model messages private. Commentary must be printable, nonempty and at most 180 characters. Screening for notation and plans is heuristic. Inspect the sample for grounded observations, Pip's voice and unintended hints or reasoning. The first connected sample selected a legal move but misattributed the attacked pawn to the opponent. The revised prompt uses python-chess to identify the last move, the moved piece and the opposing pieces it directly attacks before Pip replies. It clarifies ownership from the speaker's perspective and leaves the wording open. In this opening White's knight on f3 attacks Pip's black pawn on e5. Regression tests check the prompt facts for both colors.

Two subsequent turns triggered the disclosure screen. The rejected commentary was withheld, so the precise trigger is unknown. The prompt now puts plain English facts after the FEN and omits coordinates from those facts. Only a possible disclosure can trigger one PydanticAI output correction in the same turn. The move must stay fixed, the chess tools cannot execute again, and the original request, time and token limits still apply. Another disclosure ends the stream with an error. Offline tests exercise both a successful correction and rejection of repeated disclosures, changed moves and other validation failures. The offline checks cannot establish live provider access or language quality. Record the separate live result and sample in the run log.

The prototype's `GET /ready` returns 204 on local model configuration and engine availability, or 503 on setup failure. It spends no model turn. Treat an unreachable API or a failed readiness check as a reason to preserve the saved game and hide play controls. On recovery, offer explicit resume. A successful probe cannot confirm provider authentication, quota or network access. Handle turn errors without automatically replaying a request.
