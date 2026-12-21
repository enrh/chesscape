# Chesscape release acceptance

**Accepted on 21 December 2026 · run-261221-03.** Integrated keyless qualification passed in one invocation after whole-application review. One separately authorized production game passed with three legal Rivet replies. One observation described the position just before Rivet moved and read as stale after the reply.

## Reproduce qualification

Use the [host prerequisites and preflight environment](self-hosting.md#prepare-the-host) plus Bash, a `python` command, Chromium and GNU diff. Start at the repository root with four unused ports and an unused Compose project. The example records the actual run. Adapt the NVM path, browser executable, run directory and project name to the host. This host needed a temporary `compose.override.yaml` assigning the default bridge a verified free subnet (`172.31.5.0/28`). Check your own routes and Docker networks before choosing an override.

```bash
unset OPENAI_API_KEY ANTHROPIC_API_KEY
export PATH="/data/ainalyze/Execution/nvm/versions/node/v24.16.0/bin:$PATH"
export COMPOSE_PROJECT_NAME=chesscape-run-261221-03 FRONTEND_PORT=26131 API_PORT=26132
export CHESSCAPE_MODEL=openai:gpt-6-luna CHESSCAPE_EFFORT=low
export DEV_PORT=26133 STATIC_PORT=26134 PYTHONDONTWRITEBYTECODE=1
run="$PWD/.scratch/runs/run-261221-03"
mkdir -p "$run"
export npm_config_cache="$run/npm-cache" QUALIFICATION_VIEWS="$run/views/release"
tests/deployment/qualify > "$run/stage15.log" 2>&1
```

Inspect the exit status and `tail -n 20 "$run/stage15.log"`. This run ended **`Qualification exit=0 step=complete`**. The [script](../tests/deployment/qualify) installs locked dependencies, checks TypeScript and inputs, builds both distributions, compares files, runs the tests, then removes its test servers, containers and network. It leaves the two tagged production images. The API test override injects a PydanticAI FunctionModel. The local preflight omits `--live` and neither service gets a provider key.

| Check | Result |
| --- | --- |
| Local preflight and Compose rendering | Passed, including one port regression. Python 3.14.10, Node 24.16.0, npm 11.13.0, Docker 29.10.1, Compose 5.8.1. |
| Production builds | Static files and Nginx root identical byte for byte. Linux amd64 image IDs begin with `8d93c3b7d485` (frontend) and `965a327b536c` (API). |
| Unit and contract tests | 99 Vitest and 114 pytest passed, including shared replay and stream fixtures. |
| Streaming | Direct API, Nginx and Vite passed real tool progress, delayed result and stream closure checks. Development outage diagnostics passed. |
| Chromium 158.0.8127.88 | 73 Playwright browser tests and 6 deployment scenarios passed. No skips or failures. |

The initial static readiness GET saw connection refusal before the server was listening. Its retry succeeded. Docker warned about the legacy builder. pytest reported one python-chess warning about Python’s deprecated asyncio event loop policy. Earlier integration attempts and corrections are retained in [ticket 10](../.scratch/chesscape/issues/10-qualification.md). Local evidence under `.scratch/runs/run-261221-03/` includes `run.md`, the prior passing `stage14-final.log` and `stage15.log`, which also covers the final accessible turn heading.

## What passed

- **Board and layout.** Compared 18 full-page captures in `views/release/` at 1280 and 320 px with the [wireframes](design/wireframes.html), [mockups](design/mockups.html), [identity](design/identity.html) and [Agent art](design/agents.html). Title-only headings, right or stacked panels, last-move marks and upper-right badges were legible without horizontal overflow. Prepared artwork, piece SVGs, font, tokens and mockup CSS matched the approved files byte for byte. Tests covered touch, drag, keyboard, reduced motion, independent saves, reload, corrupt data and per-mode clearing.
- **Open Board and evaluation.** Verified both castles, en passant, promotion choices, check, mate, stalemate, draw rules, free moves to empty squares and recovery of the validated position. Book precedence, six named classifications, signed mate scores, worker failure and stale feedback passed. Local Stockfish.js 19.0.2 labeled a non-book move offline. Open Board, Puzzles and Agents retained evaluation across presentation changes.
- **Vision and Puzzles.** Verified contrasting targets, scoring, random facing and manual flips. The build checked the supplied checksum and legally replayed 5,000 puzzles and 24,198 plies. Tests covered rated selection, setup before display, rejection of another legal mate outside the solution line, automatic replies, resumption and completion.
- **Offline and recovery.** Previously unvisited modes worked after disconnect and reload. Cache checks covered failed upgrades, waiting tabs, separate paths and exclusions for API, POST and source archives. Both deployments served matching notices and source downloads. The browser verified the Stockfish network, script and rebuild guide.
- **Interrupted game.** Static hosting and a stopped API showed only the twelve browsable profiles with artwork and no play controls. Stopping the API during Pip’s reply preserved the saved position after e2–e4. While down, the player moved on Open Board, solved haGiN and scored 1/1 in Vision. After restart, focus and Resume restored the same board and history without a rebuild or second POST. Explicit Retry appended one legal reply and the next turn reached four plies.
- **Agent integration.** Production applies the [prototype findings](../prototypes/agent-play/README.md) through the shared provider adapter, stateless legal replay, typed model choice and streamed tool callbacks. All twelve scripted opponents used legal move lookup. Native Stockfish 17.1 ran for the upper eight, with depth 8 or 12 by tier. The model could choose outside engine suggestions. Each result stayed uncommitted until clean EOF. Independent toggles, replacement, two-tab ownership, interrupted or malformed streams, redirects and failed saves passed.
- **Provider errors.** Tests covered both adapters with effort omitted and set, missing settings, authentication, permission, unsupported parameters, connectivity, model availability, rate and usage limits, timeout, tool and validation failures, cancellation and redacted diagnostics. No provider switch or automatic paid retry occurred.

## Static site

For a standalone production build and browser run, use a free preview port. Set `CHROMIUM_PATH` if Chromium is elsewhere than `/usr/bin/chromium-browser`.

```bash
(
  set -e
  unset OPENAI_API_KEY ANTHROPIC_API_KEY BUILD_DIR TEST_BASE_URL
  cd frontend
  npm ci --no-audit --no-fund
  npm run check
  npm run build
  npm test
  TEST_PORT=4317 npm run e2e -- --workers=2
)
```

For a GitHub Pages style preview, serve only the build in a fresh directory. Visit <http://127.0.0.1:26134/project/#agents>. Stop the preview with Ctrl+C.

```bash
site=$(mktemp -d)
cp -R frontend/dist "$site/project"
python3 -m http.server 26134 --bind 127.0.0.1 --directory "$site"
```

Publish the contents of `frontend/dist/` unchanged at a trailing-slash HTTPS project URL. Keep the notices and corresponding source downloads accessible alongside each offered release. Wait for **Ready for offline use** before disconnecting. Storage eviction requires another online load. For server image redistribution review the [distribution inventory](../deploy/README.md#distribution-inventory).

## Live provider evidence

The earlier [readiness check](../PREFLIGHT.md) passed one typed receipt turn. The separate prototype smoke initially failed on DNS and passed on its authorized retry with Rivet choosing `b8c6`. Both used OpenAI `gpt-6-luna`, `OpenAIResponsesModel` and low effort. Neither counts toward production play.

The [production browser check](self-hosting.md#verify-a-live-game) used those same provider settings and the two qualified images, with the scripted override removed. Local preflight and Compose configuration passed again. The selected key was confined to the API service. The operator verified the adapter, TLS 1.3 and the deployed package inventory. No extra live preflight ran.

**One game, three move POSTs, three successful replies, zero retries and zero failures.** The authorized ceiling was five POSTs, including at most two explicit retries, with 300 seconds, six model requests and 16,384 output tokens per attempt. The test stopped at three successes. Browser evidence counts move POSTs. Internal provider request and token totals were unavailable.

| Legal game | Stockfish visible in progress → complete | Commentary assessment |
| --- | --- | --- |
| 1. e4 e5 | 2,233 → 2,388 ms | Rivet joked about unpaid work and accurately described matching White’s central pawn. Future tense referred to the move committed with the text. |
| 2. Nf3 Nc6 | 1,369 → 1,532 ms | The bookkeeping remark correctly noted no exchanges. One knight had developed when the request began. Two had developed by the time the text appeared. |
| 3. Bc4 Nf6 | 1,294 → 1,447 ms | Rivet correctly noted no captures. The knight put pressure on the center, though “joins the center” was imprecise about its location. |

Times are relative to each player action. Each stream contained one start and completion for each tool before a single result. Legal move lookup finished too quickly for a distinct in-progress paint. No hidden alternatives, variations or engine scores appeared. The practical humor fit Rivet’s profile. Both chess.js and python-chess verified replay. Each player move was saved before sending, each result appended once and reload with Resume preserved all six plies. The operator shut down Compose. Local evidence includes `stage15-live.txt`, `production-image-ids.txt` and `views/live-rivet-{1,2,3}.png`.

## Limits

Mobile checks used Chromium emulation. Physical devices, other browser engines, screen reader hardware and an actual GitHub Pages publication were outside this run. Local project-path hosting exercised Pages compatibility. Anthropic and other live opponents were outside the authorized sample. Commentary filters cannot guarantee accuracy or discretion in future games. Target Elo remains a design goal.
