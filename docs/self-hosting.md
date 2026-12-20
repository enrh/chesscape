# Run Chesscape privately

Compose serves the same static client as [the Pages build](release-acceptance.md)
and adds a stateless Agent API. Only a game against an Agent needs model
access. Keep both ports on loopback. Anyone who can reach the API can spend
the operator's provider budget. There is no authentication or shared spending
limit.

Run the Bash blocks from the repository root in one shell. Stop on a failed
step. For scripted tests without a provider, use the [release checks](release-acceptance.md)
with the project stopped.

## Prepare the host

Use Linux with Git, GNU Make, Python 3.13 or 3.14 with pip and venv,
Node 24 with npm, and a running Docker daemon with the Compose plugin.
The API image runs Python 3.13 and native Stockfish. Builds need package
registry access.
Allow outbound DNS and HTTPS from the API for model requests.

Start with the selected key already exported privately on the host. Disable
shell tracing. Keep credentials out of files, command arguments, build
contexts, diagnostic output, browser processes and screenshots. Avoid
printing the environment, rendered Compose configuration or container
details. Docker administrators can read container environments. Only the
API service receives the selected key.

The example uses run-01's project, ports and provider. Choose a distinct
project and two unused host ports for each separate deployment. Keep those
settings through teardown. The release browser script specifically requires
the example values.

```bash
set +x
unset ANTHROPIC_API_KEY COMPOSE_ENV_FILES
export COMPOSE_PROJECT_NAME=chesscape-run-01 COMPOSE_FILE=compose.yaml
export API_PORT=18101 FRONTEND_PORT=15101 COMPOSE_DISABLE_ENV_FILE=1
export CHESSCAPE_MODEL=openai:gpt-6-luna CHESSCAPE_EFFORT=low
export PYTHONDONTWRITEBYTECODE=1
```

| Model setting | Adapter | API environment |
| --- | --- | --- |
| `openai:gpt-6-luna` | OpenAIResponsesModel | `OPENAI_API_KEY` |
| `anthropic:<model-id>` | AnthropicModel | `ANTHROPIC_API_KEY` |

For Anthropic, unset the OpenAI key instead and supply a supported model ID.
Unset `CHESSCAPE_EFFORT` to omit effort. The API accepts low, medium, high,
xhigh and max, plus minimal and none for OpenAI. Individual models may
support fewer options. Only the first configuration with low effort is used
for this release check.

Create the host preflight environment once. For the browser check, also
install the locked client dependencies and Chromium. Skip the Chromium
install if `CHROMIUM_EXECUTABLE_PATH` already points to a compatible binary.
A completed [qualification run](release-acceptance.md) provides these prerequisites.

```bash
(
  set -e
  unset OPENAI_API_KEY ANTHROPIC_API_KEY
  make venv-create
  cd web
  npm ci
  if [[ -z ${CHROMIUM_EXECUTABLE_PATH:-} ]]; then
    npx playwright install chromium
  fi
)
```

## Build and check locally

This local check captures the rendered configuration privately. It checks
dependencies, project availability, host ports, loopback mappings and
credential isolation. It makes no model request. Stop on any conflict.
Inspect `docker compose ls --all` and `ss -tan` without disturbing other
projects. If only this run's closing TCP connections remain, wait for
TIME-WAIT to expire and repeat the check.

```bash
chesscape_local_check() (
  unset OPENAI_API_KEY ANTHROPIC_API_KEY
  .venv/bin/python -m chesscape.preflight local \
    --project "$COMPOSE_PROJECT_NAME" --api-port "$API_PORT" \
    --frontend-port "$FRONTEND_PORT" --provider "${CHESSCAPE_MODEL%%:*}" \
    --model "${CHESSCAPE_MODEL#*:}" ${CHESSCAPE_EFFORT:+--effort "$CHESSCAPE_EFFORT"}
)
chesscape_local_check
```

Build both production images. If the clean release suite just passed on the
same source and project, use its reviewed production images and skip this
build. Keep `COMPOSE_FILE=compose.yaml` for production. The scripted test
overlay selects a different API image.

```bash
(
  set -e
  unset OPENAI_API_KEY ANTHROPIC_API_KEY
  DOCKER_BUILDKIT=0 COMPOSE_BAKE=false docker compose build --no-cache
)
```

## Start and verify readiness

Repeat the local check immediately before starting the empty project.
Run the following with only the selected key exported. The private API
binds to 127.0.0.1:18101 and nginx to 127.0.0.1:15101 with these settings.

```bash
chesscape_local_check && docker compose up -d --no-build
```

Wait for the same-origin roster through nginx. This checks all twelve public
profiles and the API's local readiness flag without making a billable call.
It cannot verify provider access. Stop before browser validation if it fails.

```bash
(
  unset OPENAI_API_KEY ANTHROPIC_API_KEY
  .venv/bin/python - <<'PY'
import json, os, time
from pathlib import Path
from urllib.request import ProxyHandler, build_opener

origin = "http://127.0.0.1:" + os.environ["FRONTEND_PORT"]
profiles = json.loads(Path("docs/design/assets/agents/profiles.json").read_text())
expected = [{k: p[k] for k in ("id", "intro", "name", "elo", "about")} for p in profiles]
http = build_opener(ProxyHandler({}))
for _ in range(30):
    try:
        with http.open(origin + "/api/agents", timeout=3) as response:
            if response.headers.get("X-Chesscape-Play") == "unavailable":
                raise SystemExit("Check local API configuration.")
            if response.status == 200 and len(expected) == 12 and json.load(response) == expected:
                print("Roster ready at", origin)
                break
    except (OSError, ValueError):
        pass
    time.sleep(1)
else:
    raise SystemExit("Roster not ready. Check both services.")
PY
)
```

For ordinary use, open <http://127.0.0.1:15101/> and select **Agents**.
Choose an opponent and **Start game** to play White. Each nonterminal White
move and each explicit **Retry** can incur a charge. During bounded release
validation use only the script below. Avoid additional games.

## Authorized production game

Run this section **only with explicit authorization for one paid test**.
The run-01 scope covers up to two Juno replies in one game through OpenAI
`gpt-6-luna` at low effort. The earlier live preflight and prototype were
separate. Do not repeat either here.

Check [the turn limits](../chesscape/turn.py) before proceeding. Each reply
has 300 seconds, eight model requests and 16,384 cumulative output tokens.
The two replies allow up to 16 requests and 32,768 output tokens combined.
The remaining allowance shrinks with reported usage. Missing usage stops
the turn. Actual costs depend on provider accounting and include input
tokens. There are no SDK or validation retries.

Run the command once after readiness passes. It uses a fresh browser,
checks the production deployment and permits one matching POST per White
move. It starts with e2e4 and prefers g1f3 next if legal.

```bash
(
  unset OPENAI_API_KEY ANTHROPIC_API_KEY
  node web/tests/deployment/two-turns.mjs --authorized-live-two-juno-replies
)
```

Require two JSON records and a zero exit status. Check the chronological
moves, resulting FEN and two started/complete tool pairs per reply.
`beforeResponseEnd` must be true for each turn. Compare each displayed
observation with the board, recent moves and Juno's competitive tactical
voice. Check for disclosed plans, candidate moves or analysis. Keep only
public evidence. On failure record completed turns and stop. Repeating
the command or retrying a turn requires fresh authorization.

## Troubleshooting and recovery

- **Roster only.** Check that both services are running. A missing key,
  invalid model or effort, or missing engine can set the unavailable header.
  Recheck the private environment and recreate the deployment after
  teardown. Keep the frontend and API on the same origin through nginx.
  The proxy strips `/api/`, disables buffering and retries, and allows 330
  seconds. The browser probes on entry, focus, reconnect and every 15
  seconds while Agents is visible. Recovery offers **Resume game**.
- **Turn interrupted.** Check the safe API diagnostic category. Verify
  credentials and model access for authentication or authorization errors.
  Check provider capacity, quota or rate limits, model and parameter
  support, DNS and outbound connectivity as appropriate. Usage, tool or
  response validation errors also stop the turn. Do not enable raw HTTP
  traces. The player's move stays on the board. Retry only if another charge
  is acceptable. Without Web Locks, a tab closing uncleanly can delay
  Retry until the 330-second deadline.
- **Persistence.** The browser stores activity locally by origin, path
  and mode. Storage failure can limit it to the open session. The API
  replays the submitted history and stores no game. The provider receives
  the position, recent moves, profile instructions and tool exchanges.
  Provider retention and processing policies still apply.
- **Development.** After stopping Compose, use a fresh browser profile
  for Vite on the same origin to avoid a previously installed production
  service worker. For local development with the API, repeat local preflight,
  start only `docker compose up -d --no-build api`, and run
  `(unset OPENAI_API_KEY ANTHROPIC_API_KEY && cd web && npm run dev)`.
  Vite uses the example ports. Model requests there can also incur charges.

Use these commands for service status and the API's limited diagnostics.

```bash
(
  unset OPENAI_API_KEY ANTHROPIC_API_KEY
  docker compose ps
  docker compose logs --no-color --tail 30 api
)
```

## Stop the deployment

Remove this run's containers and network after use, including after a
failed browser check. Browser activity persists until cleared.

```bash
(
  unset OPENAI_API_KEY ANTHROPIC_API_KEY
  docker compose down --remove-orphans
  docker compose ps --all
)
```

Preserve the complete distribution including `licenses/NOTICE.md` and
the accompanying licenses and network. The [notice source](../web/notices.md)
provides corresponding source references and build instructions for the
browser and native Stockfish versions. Verify continued access when
redistributing the client or images.
