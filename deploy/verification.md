# Release verification

Run from the repository root with Node 24 and npm on PATH, Chromium installed, the preflight Python environment ready, and the Docker daemon and Compose plugin available. Use one shell with an unused project and ports. The following assignments reproduce the stage 14 run on its assigned host.

```bash
unset OPENAI_API_KEY ANTHROPIC_API_KEY
export PATH=/data/ainalyze/Execution/nvm/versions/node/v24.16.0/bin:$PATH
export COMPOSE_PROJECT_NAME=chesscape-run261220-01 FRONTEND_PORT=26120 API_PORT=26121
export CHESSCAPE_TEST_PORT=26712 CHROMIUM_PATH=/usr/bin/chromium-browser
export CHESSCAPE_MODEL=openai:gpt-6-luna CHESSCAPE_EFFORT=low
export CHESSCAPE_NETWORK_OVERRIDE="$PWD/.scratch/runs/run261220-01/scripted-network.yaml"
export npm_config_cache=/tmp/chesscape-integration-npm
deploy/verify
```

On another host select locally available ports, Node and Chromium paths and a writable private npm cache. Unset the network override when normal Docker allocation works. For pool exhaustion, confirm an unused subnet before supplying a local override. Keep the same settings through teardown.

The command creates a private temporary evidence directory, prints its path and logs UTC step times, commands, exit status, versions and test results. Static Playwright artifacts include badges and installed-offline pages. The deployment screenshots show the interrupted game and recovery. Archive these outside generated build trees. A nonzero exit identifies the first failing step. Keep that evidence and run the whole command again after correction. Label any isolated diagnostic rerun with its own command, time, result and scope. Compose checks tear down their project on exit. After an interrupted shell, use the same settings and `deploy/compose down`.

## Static distribution

```bash
(cd frontend && npm ci && CHESSCAPE_DIST=dist npm run build) &&
  python3 -m http.server "$CHESSCAPE_TEST_PORT" --bind 127.0.0.1 --directory frontend/dist
```

Open the loopback server. Stop it with Ctrl-C. Publish the entire dist directory under a single HTTPS directory with a trailing slash. Preserve paths, MIME types, engine JS and WASM, service worker, dependency notices, checksums, and matching Stockfish source, build instructions and network weights identified in engine/NOTICE.txt. Review GPL source availability for the native Stockfish and python-chess dependencies before image redistribution. The supplied puzzle selection has only sample-level provenance. Offline operation requires a completed installation and available browser storage. Agent target Elo and commentary quality require separate assessment.

## Stage 15 private browser qualification

Use the independently reviewed build, the approved provider and the maintainer's separately authorized production session. Confirm the selected model, adapter, effort, total POST allowance and per-turn caps against the authorization. For the assigned OpenAI run use gpt-6-luna, OpenAIResponsesModel and low effort. The selected key must already be exported privately in this shell. Keep the provider key out of transcripts, configuration dumps, frontend and builds. The unauthenticated endpoints must remain loopback-only.

The following Bash subshell is for the assigned host. It selects the verified run-local network override before checking project ownership and binds. On a host with working container DNS and sufficient bridge subnets, omit the fresh address lookup and unset CHESSCAPE_NETWORK_OVERRIDE instead. Paste the block into an interactive Bash terminal. It pauses for manual browser play only after the production API returns 204 and a separate keyless container completes DNS resolution and a certificate-verified TLS handshake. Neither check starts a model turn.

```bash
(
  set +x
  set -eu -o pipefail
  unset CHESSCAPE_SCRIPTED CHESSCAPE_SCRIPTED_DELAY ANTHROPIC_API_KEY
  export -n OPENAI_API_KEY
  [[ -n ${OPENAI_API_KEY:-} ]] || { echo 'Selected key missing' >&2; exit 1; }
  [[ $CHESSCAPE_MODEL == openai:gpt-6-luna && $CHESSCAPE_EFFORT == low ]]
  export CHESSCAPE_NETWORK_OVERRIDE="$PWD/.scratch/runs/run261220-01/production-network.yaml"
  CHESSCAPE_OPENAI_IP=$(python3 -c 'import socket; print(socket.getaddrinfo("api.openai.com", 443, socket.AF_INET, socket.SOCK_STREAM)[0][4][0])')
  export CHESSCAPE_OPENAI_IP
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
  echo "Open $origin and follow the four browser steps below."
  read -r -p 'Press Enter when manual play has stopped to collect summaries and tear down. ' </dev/tty
  deploy/compose logs --no-color --no-log-prefix api | awk '
    /^completed requests=[0-9]+ output_tokens=[0-9]+$/ ||
    /^failure category=[a-z_]+ causes=[a-zA-Z/]+ http=(None|[0-9]+) provider_code=[a-zA-Z_]+ validation=[a-z_.,-]+$/'
)
```

1. Open the nginx frontend at the assigned loopback port. Open Agents, select Pip, start a new game as White, and enable commentary and tool activity. Count every move POST in the browser Network panel, including errors, interrupted requests and deliberate retries. Avoid exporting network traces.
2. Manually play one legal player move and wait for the reply before moving again. Observe the legal move list and Stockfish analysis activities, check that both complete, and inspect the resulting move against the current board and history. Verify the observation accurately describes piece ownership and position, fits Pip's voice, and reveals no analysis, plan, score, variation or private reasoning.
3. Continue manually in the same game through three consecutive verified replies. Stop immediately when verified, or at six total POSTs including retries, whichever comes first. Each POST allows 300 seconds, eight model requests, two chess tool calls, and 32,768 cumulative reported output tokens. SDK retries are disabled. An interrupted turn may already have incurred usage. Preserve the saved player move. Diagnose before explicitly retrying within the remaining authorization. Never replay automatically or submit comparison requests.
4. Record UTC times, attempted POST count, legal history and each verified observation, tool outcomes, request counts and reported output tokens. Keep unexpected failures and unavailable usage explicit. For provider diagnosis record only sanitized categories, allowlisted cause names, HTTP status, provider code and validation reason from the API's summary. Exclude raw exceptions, rejected output, prompts, headers, payloads and keys. Configuration, adapter, quota, connectivity, parameter, validation and timeout failures require distinct diagnoses. Stop when remaining authorization cannot cover the check.

After the subshell exits, unset the provider key in the parent shell when the authorized session ends.

The release reviewer records actual browser and deterministic results, versions, evidence paths, visual comparisons, limitations and unresolved checks in `docs/release-acceptance.md`, writes the operating guide at `docs/self-hosting.md`, then updates the report after the authorized production check. Preserve each implementation ticket's review and test history. Keep production evidence separate from deterministic simulations, preflight and prototype outcomes. Release remains open pending authorization and required production evidence.
