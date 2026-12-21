# Run Chesscape with Agent play

Use a trusted host. The API has no accounts or authentication. Anyone with access can spend the provider budget. The two services bind to loopback. Open the **web** port for play. Nginx serves the same files as [static hosting](release-acceptance.md) and forwards uncached Agent requests to the stateless API. Saves live in the browser, scoped to the origin and application directory. The server sends the position and move history to the configured provider during a turn.

## Prepare the host

Run from the repository root in Bash. Use Linux, Docker with Compose v2 or later, GNU Make, Git, Python with venv, curl, tar and sha256sum. The API image uses Python 3.13, native Stockfish 15.1 and the pins in `require/api.txt`. Docker handles the Node build. The host needs Playwright and Chromium for qualification. On a fresh host, prepare the dependencies once, before loading any credential.

```bash
python3.13 -m venv .venv
.venv/bin/python -m pip install -r require/api.txt playwright==1.66.1
.venv/bin/python -m playwright install chromium
docker pull node:24.16.0-bookworm-slim
docker run --rm --user "$(id -u):$(id -g)" -e HOME=/tmp -v "$PWD:/work" -w /work \
  node:24.16.0-bookworm-slim npm ci --ignore-scripts --no-audit --no-fund
sh scripts/fetch-engine.sh
```

Install Chromium system libraries if needed. Run the [offline suite](release-acceptance.md) before qualification. It produces the local build used by the browser harness.

During acceptance the existing host virtual environment and cached Chromium ran with Playwright installed separately. After cleanup, reuse that environment by skipping the venv creation and browser installation above, replacing the pip install with the following command. Repeat the Node, npm and engine preparation above because cleanup removes generated builds, node_modules and the engine cache.

```bash
.venv/bin/python -m pip install --target .scratch/runs/run-261221-02/browserlib playwright==1.66.1
```

## Choose the deployment

Use a unique project and two unused ports per run. These are the settings for `run-261221-02` after its offline stack has stopped. The last four lines select this host's cached Playwright, browser and bridge because Docker's default address pools were exhausted. The bridge file belongs only to the retained run evidence. On a fresh host with normal Docker networking, keep the RUN_DIR, project and ports exported by the offline suite. Omit the last four lines and use the installed Playwright browser. The defaults below apply when those variables are unset. For another run, change the project, ports and run directory together.

```bash
set +x
unset ANTHROPIC_API_KEY CHESSCAPE_KEY_NAME COMPOSE_FILE COMPOSE_SUBNET CHESSCAPE_CHROMIUM
export RUN_DIR="${RUN_DIR:-.scratch/runs/run-261221-02}"
mkdir -p "$RUN_DIR"
export COMPOSE_PROJECT_NAME="${COMPOSE_PROJECT_NAME:-chesscape-run-261221-02}"
export WEB_PORT="${WEB_PORT:-26221}" API_PORT="${API_PORT:-26222}"
export CHESSCAPE_MODEL=openai:gpt-6-luna CHESSCAPE_EFFORT=low
export CHESSCAPE_DIST="$RUN_DIR/acceptance-dist" PYTHONPATH=.:tests
export PYDANTIC_AI_NO_BANNER=1 PYTHONDONTWRITEBYTECODE=1
export PYTHONPATH="$PYTHONPATH:$RUN_DIR/browserlib"
export CHESSCAPE_CHROMIUM=$(find "$HOME/.cache/ms-playwright/chromium_headless_shell-1234" -name chrome-headless-shell -type f | head -1)
export COMPOSE_FILE=compose.yaml:$RUN_DIR/bridge.yaml
export COMPOSE_SUBNET=172.31.5.0/24
```

For the example, have the host supply the already exported `OPENAI_API_KEY` privately. Keep tracing off. Never put credentials in command lines, files, images, screenshots or logs. Avoid printing Compose configuration or container environments. The wrapper ignores project environment files and selects only the matching provider overlay. Build with both keys removed in a subshell. The runtime API receives only the selected key.

For regular play, `openai:MODEL` selects OpenAIResponsesModel and `anthropic:MODEL` selects AnthropicModel. For Anthropic, unset `OPENAI_API_KEY` and supply only the host's exported `ANTHROPIC_API_KEY`. Leave `CHESSCAPE_EFFORT` unset when unspecified and omit the corresponding preflight option. The qualification below requires the exact OpenAI example.

## Build and launch

Run each command in order and stop at any failure. Local preflight checks dependencies, the project, both ports and rendered mappings. It makes no model request. Do not add `--live` to preflight. That would initiate a separate billed check. Resolve conflicts before starting. Never stop another deployment to free a port.

```bash
.venv/bin/python -B preflight.py --project "$COMPOSE_PROJECT_NAME" \
  --web-port "$WEB_PORT" --api-port "$API_PORT" \
  --node-image node:24.16.0-bookworm-slim --model "$CHESSCAPE_MODEL" --effort low
if [[ -n ${COMPOSE_SUBNET:-} ]]; then
  .venv/bin/python -B scripts/check-network.py "$COMPOSE_SUBNET"
fi
( unset OPENAI_API_KEY ANTHROPIC_API_KEY; sh scripts/compose.sh build )
sh scripts/compose.sh up -d --no-build
curl -fsS --retry 10 --retry-delay 1 --retry-connrefused \
  "http://127.0.0.1:$WEB_PORT/agents" -o /dev/null
.venv/bin/python -B tests/qualify_juno.py
```

The GET checks reachability. The last command is a dry run without browser traffic. A successful roster does not establish model access. Open `http://127.0.0.1:26221/` for this run or `http://127.0.0.1:18221/` for the fresh-host example. A compatible roster enables Start and Resume. Paid play requires browser storage and Web Locks on localhost or HTTPS. Choosing Black can request an opening move immediately. Keep manual play separate from a bounded qualification.

## Qualify one real game

**This command incurs provider charges.** Run once only with explicit authorization for one game against Juno, three consecutive replies at low effort, each capped at 300 seconds, eight model requests and 8,192 output tokens. The game permits at most 24 requests and 24,576 output tokens. SDK and Agent retries are disabled. Stop at the first failure. Repeating the command requires separate authorization.

```bash
.venv/bin/python -B tests/qualify_juno.py --authorize-stage15-juno-3x300s-8requests-8192tokens
```

Read the command status before inspecting filtered API summaries, including on failure.

```bash
sh scripts/compose.sh logs --no-color api 2>&1 | grep -E 'Agent turn (seconds=|failure )'
```

The host checks the deployed port, model and limits. It opens a fresh Chromium context with service workers blocked so it can count outgoing POSTs and permit only the three expected Juno histories. The offline suite exercises the service worker separately. After each reply, the harness checks legality, the rendered board and SAN with python-chess. It verifies the saved game ID and UCI history directly and matches the observation to Juno’s templates. Review each statement against the position. Verify three successful turns, actual started and complete events for both tools, visible activity before each result, one legal append per reply and factual Juno commentary without alternatives or plans. Compare elapsed times and aggregate token and request counts with the limits. Preserve only public results, safe timings and filtered usage.

## Recovery and shutdown

A failed roster check hides game controls and keeps saved play. Once the API returns, reopen Agents or wait for its next visible probe. Resume opens the saved board. A reachable API can still report a missing key, authentication, model, rate, schema, engine or timeout failure. Check the selected model, access, effort and safe category before restarting with corrected settings. An interrupted request may have consumed tokens. Only explicit Retry requests an outstanding move and may incur another charge. Do not retry a bounded qualification.

After use, remove this project's containers and network with the same settings, including after a failed startup that created resources.

```bash
sh scripts/compose.sh down
```

Keep engine notices, network and matching source downloads with the web files. This procedure builds locally. Before distributing API images, also provide corresponding sources, notices and build instructions for native Stockfish, python-chess and other covered components. Confirm the supplied puzzle file's origin and redistribution terms before publishing.
