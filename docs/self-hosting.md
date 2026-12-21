# Run Chesscape with Docker Compose

Run these Bash commands from the repository root on a trusted machine. Both ports bind to loopback. Anyone who can reach either service can spend your provider credits. Chesscape has no authentication. Keep Docker access private and serve only the [static build](release-acceptance.md#static-site) publicly.

## Prepare the host

The tested Linux amd64 setup uses Docker with Compose, Python 3.14 with venv and pip, Node 24 with npm, Git, Make, GNU tar, gzip and curl. Builds need network access for images and packages. For a fresh checkout create the local preflight environment once.

```bash
python3.14 -m venv .venv
.venv/bin/python -m pip install --require-hashes -r backend/requirements.lock
```

Choose a unique project name and two free ports. Keep this shell and any override through teardown. Start with only the selected provider key exported by your secret manager. Keep keys out of files, shell history, logs and build arguments. Avoid shell tracing, environment dumps and unredacted Compose output.

```bash
unset ANTHROPIC_API_KEY COMPOSE_FILE COMPOSE_ENV_FILES
export COMPOSE_DISABLE_ENV_FILE=1
export COMPOSE_PROJECT_NAME=chesscape-run-261221-03 FRONTEND_PORT=26131 API_PORT=26132
export CHESSCAPE_MODEL=openai:gpt-6-luna CHESSCAPE_EFFORT=low
```

OpenAI uses `OPENAI_API_KEY` and `OpenAIResponsesModel`. To use Anthropic instead, unset `OPENAI_API_KEY`, export only `ANTHROPIC_API_KEY` and set `CHESSCAPE_MODEL` to `anthropic:<your-model-id>` for `AnthropicModel`. Use an effort your model supports or `unset CHESSCAPE_EFFORT` to omit it. Only the API service receives provider settings at runtime.

If Docker has no free address pools, inspect `ip route` and `docker network inspect --format '{{json .IPAM.Config}}' $(docker network ls -q)`. The example below uses `172.31.5.0/28`. Confirm that the subnet is free and does not overlap any Docker network, host route, LAN or VPN range, or substitute a subnet that meets those conditions. Save the YAML in a local-only `compose.override.yaml` at the repository root before preflight. Keep the same project name and Compose files for every command through teardown. Remove only your temporary override afterward.

```yaml
networks:
  default:
    ipam:
      config:
        - subnet: 172.31.5.0/28
```

## Check and launch

Stop on any failure. Resolve project and port conflicts before continuing. Local checks render Compose privately and make no provider calls.

```bash
check_chesscape() {
  .venv/bin/python preflight.py --project "$COMPOSE_PROJECT_NAME" \
    --frontend-port "$FRONTEND_PORT" --api-port "$API_PORT" \
    --model "$CHESSCAPE_MODEL" ${CHESSCAPE_EFFORT:+--effort "$CHESSCAPE_EFFORT"} "$@"
}
check_chesscape && docker compose config -q
```

For a new run or changed environment, provider, model or effort, obtain separate approval for one billable [readiness turn](../PREFLIGHT.md) and run `check_chesscape --live` before startup. Require one legal move lookup, its fresh receipt and a legal UCI move. This check runs without the server. The browser game needs its own budget.

Build both images. Skip these two builds if [qualification](release-acceptance.md) just built them for this exact project and revision.

```bash
DOCKER_BUILDKIT=0 docker build -t "$COMPOSE_PROJECT_NAME-api" -f deploy/api.Dockerfile . &&
DOCKER_BUILDKIT=0 docker build -t "$COMPOSE_PROJECT_NAME-frontend" -f deploy/frontend.Dockerfile .
```

Start production using the root Compose configuration. Never use the scripted test override for live checks.

```bash
docker compose up -d --no-build &&
curl -fsS --retry 30 --retry-all-errors --retry-delay 1 \
  "http://127.0.0.1:$FRONTEND_PORT/api/agents" -o /dev/null
docker compose ps
curl -fsS "http://127.0.0.1:$API_PORT/agents/rivet"
```

From the running API container, check provider DNS and complete a TLS handshake that verifies the certificate chain and hostname. The probe sends no HTTP request or credentials. Compare installed packages with the [release inventory](../deploy/README.md#distribution-inventory).

```bash
docker compose exec -T api python - <<'PY'
import os, socket, ssl
provider = os.environ["CHESSCAPE_MODEL"].split(":")[0]
host = {"openai": "api.openai.com", "anthropic": "api.anthropic.com"}[provider]
with socket.create_connection((host, 443), timeout=10) as raw:
    with ssl.create_default_context().wrap_socket(raw, server_hostname=host) as tls:
        print(host, tls.version())
PY
inventory=$(mktemp -d)
python3 deploy/inventory.py --output "$inventory" && diff -qr deploy/notices "$inventory"
```

## Verify a live game

Roster GETs establish only API availability. Open <http://127.0.0.1:26131/#agents> using your chosen port in a fresh browser profile with local storage and Web Locks enabled. Open the Network panel, expand Rivet, select Rivet and start as White. Starting is free. Leave Commentary and Tool activity on.

With explicit approval, play e2–e4 and continue legally in the same game for three completed replies. Stop at success or the approved limit, whichever comes first. The release test allowed at most five move POSTs including two explicit retries total. Each attempt allows 300 seconds, six model requests and 16,384 cumulative output tokens. These limits apply per attempt. The operator controls the game budget.

1. For each player move, check one POST to `/api/agent/rivet/move` carrying the full UCI history. Inspect the NDJSON response for `started` and `complete` events for both `legal_moves` and `stockfish` before the result. Verify the start of `legal_moves` in the stream because it can finish before the browser paints its running state.
2. After the NDJSON stream closes, check one legal opponent move in history and a return to your turn. Compare the observation with the positions before and after the reply. Verify Rivet’s style and check for leaked plans, candidates or scores.
3. Record moves, observations, tool timing, attempts and failures. Reload and Resume to check the saved game without sending another turn.

The [release game](release-acceptance.md#live-provider-evidence) completed three replies without retries. The moves and observations can vary on a new run.

## Recovery and shutdown

Use `docker compose logs --tail=100 api` for safe error categories. For configuration, authentication or authorization, check the selected key and model access. For schema or parameter errors, check model tool support and effort. For connectivity, timeout, rate or usage limits, check the network and quota. For tool or validation errors, inspect the reported reason. There is no provider fallback. After correcting exports, run `docker compose up -d --no-build --force-recreate api`.

On a failed turn, keep the player's saved move. A stopped API leaves the roster and local modes available. Use `docker compose start api` after a stop, then refocus Agents or wait for the next 30-second probe. Resume and choose **Retry turn** only within budget. An interrupted attempt may already have incurred charges.

```bash
docker compose down
unset OPENAI_API_KEY ANTHROPIC_API_KEY
```
