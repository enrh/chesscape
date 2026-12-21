# Host Chesscape privately

The [static site](release-acceptance.md#static-hosting) includes all four modes. This deployment adds a stateless API for playing against Agents. nginx serves the same frontend and streams Agent traffic to the API. Keep **both ports on loopback**. Anyone who can reach the unauthenticated API can start a billable turn. Use a trusted machine and Docker daemon.

## Prepare the host

Use Bash from the repository root, Python 3 with venv (tested with 3.14.10), Make, Git, Node 24, npm, curl and Docker with the Compose plugin and classic builder. [Run deterministic verification](release-acceptance.md#repeat-the-checks) first in a separate shell without provider keys. It also builds `frontend/dist` for the frontend image. If building separately, run this block in that keyless shell and stop on failure.

```bash
(
  set -eu
  unset OPENAI_API_KEY ANTHROPIC_API_KEY
  test -x .venv/bin/python || make venv-create
  cd frontend
  npm ci
  CHESSCAPE_DIST=dist npm run build
)
```

## Configure one deployment

Use a unique project and two unused ports per run. These assignments reproduce the reviewed run. Use the same shell, directory, variables and `deploy/compose` wrapper through teardown. For a new run choose a fresh name and ports. Stop if preflight finds any conflict.

```bash
set +x
export -n OPENAI_API_KEY ANTHROPIC_API_KEY
unset CHESSCAPE_SCRIPTED CHESSCAPE_SCRIPTED_DELAY CHESSCAPE_NETWORK_OVERRIDE
export COMPOSE_PROJECT_NAME=chesscape-run261220-01
export FRONTEND_PORT=26120 API_PORT=26121
export CHESSCAPE_MODEL=openai:gpt-6-luna CHESSCAPE_EFFORT=low
```

Use the selected provider's existing private shell credential. Never paste its value into commands, files, build arguments or the browser. Avoid environment dumps, raw Docker inspection, rendered configuration and exported traces. Only the API receives the selected key during startup.

| Model selection | PydanticAI adapter | Shell variable |
| --- | --- | --- |
| `openai:gpt-6-luna` | OpenAIResponsesModel | `OPENAI_API_KEY` |
| `anthropic:` followed by a supported model ID | AnthropicModel | `ANTHROPIC_API_KEY` |

Omit effort with `unset CHESSCAPE_EFFORT` to use provider defaults. Match model, effort and budget to the authorization. The production procedure below targets the approved OpenAI configuration. An Anthropic run would need its own authorization, matching key and provider host, and revised checks. No automatic fallback occurs.

### Run-specific network settings

Skip this block on hosts with normal Docker address allocation and DNS. On the reviewed host the automatic address pools were exhausted and provider DNS failed in containers. Check the bridge ranges and host routes before using the run-local override. Stop on any overlap with `172.31.26.0/28`. The file belongs to the local run archive. The override assigns that bridge and maps only the API container's provider hostname. Refresh the address before each startup and retain hostname and certificate verification.

```bash
docker network inspect --format '{{.Name}} {{json .IPAM.Config}}' $(docker network ls -q)
ip -4 route
```

```bash
export CHESSCAPE_NETWORK_OVERRIDE="$PWD/.scratch/runs/run261220-01/production-network.yaml"
CHESSCAPE_OPENAI_IP=$(python3 -c 'import socket; print(socket.getaddrinfo("api.openai.com", 443, socket.AF_INET, socket.SOCK_STREAM)[0][4][0])') &&
  export CHESSCAPE_OPENAI_IP
```

## Build, start and check

Use the following block in an interactive terminal. The key must already be available. Build, preflight, TLS check and readiness spend no model turns. Local preflight checks project ownership, ports and rendered bindings. A 204 means the adapter initialized with a key present and the native engine is executable. Provider authentication, access and quota remain untested until a real turn succeeds.

```bash
(
  set +x
  set -eu -o pipefail
  unset ANTHROPIC_API_KEY CHESSCAPE_SCRIPTED CHESSCAPE_SCRIPTED_DELAY
  export -n OPENAI_API_KEY
  [[ -n ${OPENAI_API_KEY:-} ]] || { echo 'Selected key missing' >&2; exit 1; }
  [[ $CHESSCAPE_MODEL == openai:gpt-6-luna && $CHESSCAPE_EFFORT == low ]]
  deploy/compose preflight
  deploy/compose build
  trap 'deploy/compose down' EXIT
  trap 'exit 130' INT
  trap 'exit 143' TERM
  (export OPENAI_API_KEY; deploy/compose up -d --no-build)
  deploy/compose run --rm --no-deps -T api python - <<'PYTHON'
import os, socket, ssl
assert not {"OPENAI_API_KEY", "ANTHROPIC_API_KEY"}.intersection(os.environ)
host = "api.openai.com"
socket.getaddrinfo(host, 443, type=socket.SOCK_STREAM)
with socket.create_connection((host, 443), timeout=10) as sock:
    with ssl.create_default_context().wrap_socket(sock, server_hostname=host) as tls:
        print("Provider TLS verified", tls.version())
PYTHON
  origin="http://127.0.0.1:$FRONTEND_PORT"
  for attempt in {1..30}; do
    status=$(curl --noproxy '*' --silent --max-time 2 -o /dev/null -w '%{http_code}' "$origin/ready") || status=000
    [[ $status != 204 ]] || break
    sleep 1
  done
  [[ $status == 204 ]] || { echo "Readiness failed ($status)" >&2; exit 1; }
  echo "Open $origin and follow the browser procedure."
  read -r -p 'Press Enter when finished to collect summaries and shut down. ' </dev/tty
  deploy/compose logs --no-color --no-log-prefix api | awk '
    /^completed requests=[0-9]+ output_tokens=[0-9]+$/ ||
    /^failure category=[a-z_]+ causes=[a-zA-Z/]+ http=(None|[0-9]+) provider_code=[a-zA-Z_]+ validation=[a-z_.,-]+$/'
)
```

The shell keeps the services running while it waits for Enter. For a controlled browser session from a separate process, use the same startup sequence. Replace the terminal prompt with a pause for browser play after readiness. Collect the filtered summaries and always finish with `deploy/compose down`. The verified session used Playwright with a fresh Chromium context, service workers blocked for counting, and one permitted move POST per deliberate player action. Use that same command after an interrupted shell only for the project you started. Unset the key in the parent shell when the session ends.

## Qualify a real game

**Each player move can cost money.** Obtain separate approval before starting. The [completed qualification](release-acceptance.md#production-game) stopped after three verified replies. Its unused allowance cannot be reused. The limits below document this run only. The API enforces per-turn limits. The operator must count POSTs across the entire session, including interruptions, errors and manual retries.

1. Use a fresh browser profile at `http://127.0.0.1:26120/` or the displayed origin. Open Agents, choose Pip and select **Play against Pip**. Enable **Commentary** and **Tool activity**. Count `POST /agent/pip/move` in the Network panel.
2. Play one legal White move. Watch for started and complete events for both `legal_moves` and `stockfish`. Confirm exactly one legal Black move after the stream closes. Check the observation against the position before the reply, including ownership and attacks. Look for Pip's enthusiastic voice and reject any disclosure of candidates, planned lines, scores or private reasoning.
3. Continue one move at a time in this game. Stop at three consecutive verified replies or six POSTs total, whichever comes first. Stop earlier if the remaining allowance cannot cover the check. No comparisons or automatic replay. Each POST allows 300 seconds, eight model requests, two chess tool calls and 32,768 cumulative reported output tokens. One commentary correction may use remaining capacity with the same move and no further tools.
4. Preserve UTC times, POST count, accepted moves and observations, tool outcomes, request and output token counts and any failure categories. Mark missing usage unknown. Do not capture payloads, rejected text, headers, raw exceptions or private prompts. Press Enter for filtered summaries and teardown.

## Recover from a failure

An interrupted turn can already have incurred charges. The player's move should remain saved. Loss of readiness leaves only the illustrated roster. When the API recovers, stay in Agents for up to a probe interval of 15 seconds, then use **Resume against Pip**. Inspect the position and remaining authorization before choosing **Retry turn**. Resume alone sends no move request.

| Signal | Operator check |
| --- | --- |
| No frontend, 502 or 504 | Check `deploy/compose ps`, frontend binding and API reachability. |
| 503 on readiness | Check model name, effort, key presence and native Stockfish installation. |
| Authentication, authorization or model unavailable | Verify the selected account's key and access to the exact model privately. |
| Quota, rate limit or provider unavailable | Check provider status and account limits before any authorized retry. |
| Connectivity or timeout | Repeat the keyless DNS and TLS check and inspect proxy reachability. |
| Parameter, tool schema or configuration | Check adapter, model and effort compatibility with the pinned dependencies. |
| Validation, tool, usage, replay or application error | Keep the saved move. Inspect only the filtered category and validation reason. Reproduce with the deterministic suite before considering another paid turn. |
