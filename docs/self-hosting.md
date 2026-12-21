# Run Chesscape on a trusted host

The API accepts unauthenticated moves and can incur charges. Keep both ports
on loopback and restrict access to trusted users, including access to Docker.
The browser saves games locally. Each Agent turn sends the full game history
to the API and the position and history to the configured model. Static
hosting needs no credentials or API. See [release acceptance](release-acceptance.md)
for the offline tests and Pages build.

## Prepare the deployment

Run these blocks in order from the repository root in the same Bash shell.
Stop on any failure. Use Python 3.13 or 3.14 with venv and pip, Node 24,
npm 11, Git, Make, curl, Docker Engine and the Compose plugin with `--wait`.
For a fresh checkout, prepare the local checker once. The API image installs
its own dependencies and native Stockfish.

```bash
set +x
(
  set -e
  unset OPENAI_API_KEY ANTHROPIC_API_KEY
  python3 -m venv .venv
  .venv/bin/python -m pip install -r require/api.txt
)
```

Use a unique project and two free ports for each run. This example selects
the production check's OpenAI model and effort. Disable implicit environment
files and use only the production configuration.

```bash
set +x
unset COMPOSE_ENV_FILES AGENT_TEST_API AGENT_TEST_FAIL_API CHESSCAPE_CONTROLLED
export COMPOSE_DISABLE_ENV_FILE=1 COMPOSE_FILE="$PWD/compose.yaml"
export COMPOSE_PROJECT_NAME="chesscape-$(date -u +%Y%m%d%H%M%S)-$$"
export WEB_PORT=26131 API_PORT=26132
export CHESSCAPE_MODEL=openai:gpt-6-luna CHESSCAPE_EFFORT=low
unset ANTHROPIC_API_KEY
```

If Docker has exhausted its automatic address pools, choose an unused
subnet after checking routes and existing Docker networks. The release host
used `172.31.5.0/24`. Substitute a free subnet for your host. This temporary
overlay works independently of the release evidence directory. Use it only
if needed and keep the same file selection through teardown.

```bash
chesscape_overlay=$(mktemp /tmp/chesscape-subnet.XXXXXXXX) || exit 1
cat > "$chesscape_overlay" <<'YAML'
networks:
  default:
    ipam:
      config:
        - subnet: 172.31.5.0/24
YAML
export COMPOSE_FILE="$PWD/compose.yaml:$chesscape_overlay"
```

## Build without credentials

The local preflight checks project and port conflicts and verifies the
rendered configuration internally. If it fails, resolve the conflict or
choose new settings before continuing. A recently closed socket may need
time to expire. The web image copies the local `web/dist/` tree, so build
the frontend first. Use this same sequence after any source change.

```bash
chesscape_preflight() {
  .venv/bin/python preflight.py --project "$COMPOSE_PROJECT_NAME" \
    --web-port "$WEB_PORT" --api-port "$API_PORT" --model "$CHESSCAPE_MODEL" \
    ${CHESSCAPE_EFFORT:+--effort "$CHESSCAPE_EFFORT"}
}
(
  set -e
  unset OPENAI_API_KEY ANTHROPIC_API_KEY
  chesscape_preflight
  (cd web && npm ci && npm run build)
  docker compose build
)
```

## Start and check the production services

Use an approved provider and model with tools and typed output. Supply only
the selected key through the host process environment. Keep tracing off.
Do not put keys in files, commands, screenshots or transcripts. Avoid printing
the environment, rendered Compose configuration or container inspection data.
Only the API receives the selected credential at runtime.

| Model setting | Adapter | Required export | Unset before startup |
| --- | --- | --- | --- |
| `openai:gpt-6-luna` | OpenAIResponsesModel | `OPENAI_API_KEY` | `unset ANTHROPIC_API_KEY` |
| `anthropic:MODEL` | AnthropicModel | `ANTHROPIC_API_KEY` | `unset OPENAI_API_KEY` |

For a separately authorized alternative, replace the model setting before
building and substitute its supported effort. Use `unset CHESSCAPE_EFFORT`
to omit reasoning effort. The following checks presence without displaying
the key. The local checker skips its separate billable probe. Do not add
`--live` to this procedure.

```bash
(
  set -e
  case "$CHESSCAPE_MODEL" in
    openai:*) unset ANTHROPIC_API_KEY; test -n "${OPENAI_API_KEY:-}" ;;
    anthropic:*) unset OPENAI_API_KEY; test -n "${ANTHROPIC_API_KEY:-}" ;;
    *) exit 1 ;;
  esac
  chesscape_preflight
  docker compose up -d --no-build --wait
  docker compose ps
  curl -fsS "http://127.0.0.1:$WEB_PORT/" | cmp - web/dist/index.html
  curl -fsS "http://127.0.0.1:$API_PORT/agents" |
    .venv/bin/python -c 'import json,sys; assert len(json.load(sys.stdin)) == 12'
  curl -fsS "http://127.0.0.1:$WEB_PORT/api/agents" |
    .venv/bin/python -c 'import json,sys; assert len(json.load(sys.stdin)) == 12'
  docker compose exec -T api python -c 'from chesscape.api import configuration, TIMEOUT, REQUESTS, TOKENS; print(configuration(), TIMEOUT, REQUESTS, TOKENS)'
  printf 'Open http://127.0.0.1:%s/#agents\n' "$WEB_PORT"
)
```

The two roster checks establish reachability. Compare the last check's
provider, model, effort, seconds, requests and output tokens with the agreed
limits before playing. These checks make no model requests. A rejected key,
unsupported effort or quota problem can still prevent a move.

## Qualify play within a separately approved budget

1. Verify authorization, model, effort, game and turn limits first. Use a
   fresh browser profile at the printed web URL. Open developer tools to
   observe network events. Choose **Play Cipher** and leave **Agent
   commentary** and **Show tool activity** enabled.
2. Play White. Start with e2 to e4 and choose legal moves in response to
   Black. Each White move can trigger a paid turn. Each turn is capped at
   180 seconds, six model requests and 16,384 output tokens. Track cumulative
   usage separately, including any interrupted turns. Stop at the authorized
   limit, game end or first failure. The application enforces per-turn limits
   only. The [final release game](release-acceptance.md#final-production-game)
   passed with `1. e4 c5 2. Nf3 Nc6`. Model choices can vary.
3. Check one POST to `/api/agent/cipher/move` per turn with the entire UCI
   history. Expect HTTP 200 and `application/x-ndjson`. Watch Legal moves and
   Stockfish start and complete before the reply. Check one final result,
   a clean stream end and exactly one legal Black move on the board. Compare
   the panel text with the position **before** that reply. Look for a brief,
   accurate, analytical observation with no proposed moves or variations.
   Confirm White can continue from the new position.
4. Record moves, observations, tool order and usage per turn from the
   browser and these API diagnostics. Review each turn before the next move.

```bash
docker compose logs --no-log-prefix api
```

### Optional supervised browser check

The [release checker](../.scratch/runs/run-261221-01/reviewed-game.cjs)
exercises the same live game through Playwright. Use this in place of
manual play when separately authorized for up to two paid replies. It
requires the run files, the web port 26131 and a local Playwright Chromium
installation or `PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH`. Run from the root
after production startup. The temporary copy keeps the original captures
intact and runs without provider credentials in the browser process.

```bash
(
  set -e
  unset OPENAI_API_KEY ANTHROPIC_API_KEY
  test "$WEB_PORT" = 26131
  check_dir=$(mktemp -d /tmp/chesscape-live.XXXXXXXX)
  cp .scratch/runs/run-261221-01/reviewed-game.cjs "$check_dir/"
  export CHESSCAPE_BROWSER_DIR="$check_dir/profile"
  export CHROME="${PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH:-$(node -p 'require("./web/node_modules/playwright").chromium.executablePath()')}"
  printf 'Game evidence in %s/reviewed-game\n' "$check_dir"
  node "$check_dir/reviewed-game.cjs"
)
```

Enter `e2e4` at the first prompt. Review the first saved observation,
screenshots and API usage before continuing. Enter a legal White move
such as `g1f3` after `c7c5`, or enter `stop` to end the check. Inspect
the second reply and usage before teardown. Keep the browser profile private.

### Handling failures

A provider failure with a working roster leaves the saved White move and
offers **Retry**. Check the logged category and usage. Verify model access,
key selection, effort and quota for configuration or provider errors. If
the API disappears, expect only the roster until access returns. **Resume**
can then request a pending reply. Either action can incur a new charge.
Do not retry a failed validation game without new authorization.

## Stop

After startup, including a partial startup owned by this run, remove only
this project's containers and network. Browser saves persist independently.

```bash
unset OPENAI_API_KEY ANTHROPIC_API_KEY
docker compose down --remove-orphans
docker compose ps -a
```

If you created the temporary overlay, remove it after teardown with
`rm -- "$chesscape_overlay"`.
