# Chesscape release acceptance

21 December 2026 · run-261221-01

**Release acceptance passed.** The corrected build passed 182 tests and
deployment checks. In the [final live game](#final-production-game),
Cipher played two consecutive legal replies with accurate positional
commentary and visible tool activity. The browser saved both replies
exactly once. The production stack was taken down.

## Reproduce the deterministic run

Use the [host prerequisites and Python setup](self-hosting.md#prepare-the-deployment).
Run from the repository root with the stack down. The runner owns the selected
project throughout, including deliberately stopping the test API. Use a fresh
project and free ports when repeating this check. The final run used
`.scratch/runs/run-261221-01/15-reviewed-browser/`. The commands below make a new
absolute capture directory each time to preserve that evidence.

```bash
unset OPENAI_API_KEY ANTHROPIC_API_KEY
export COMPOSE_PROJECT_NAME=chesscape-run-261221-01b WEB_PORT=26131 API_PORT=26132
export CHESSCAPE_MODEL=openai:gpt-6-luna CHESSCAPE_EFFORT=low
export COMPOSE_DISABLE_ENV_FILE=1 COMPOSE_FILE="$PWD/compose.yaml"
R=.scratch/runs/run-261221-01
CHESSCAPE_CAPTURES=$(mktemp -d /tmp/chesscape-captures.XXXXXXXX) || exit 1
export CHESSCAPE_CAPTURES
printf 'Browser captures in %s\n' "$CHESSCAPE_CAPTURES"
# Release host only, with exhausted Docker address pools and an unused subnet
export COMPOSE_FILE="$COMPOSE_FILE:$PWD/$R/production-subnet.yaml"
export PATH=/data/ainalyze/Execution/nvm/versions/node/v24.16.0/bin:$PATH
export npm_config_cache=/tmp/chesscape-run-261221-01-npm
export PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH=/home/ainalyze/.cache/ms-playwright/chromium_headless_shell-1234/chrome-headless-shell-linux64/chrome-headless-shell
bash tests/acceptance.sh
```

Elsewhere, omit the four host-specific exports. With Node 24 and npm 11 on
PATH, install the matching browser once with
`(cd web && npm ci && npx playwright install chromium)`. This run used
Node 24.16.0, npm 11.13.0, Python 3.14.10 and Chrome for Testing 151.0.7922.34.
The [runner](../tests/acceptance.sh) uses local preflight, disables implicit
Compose credentials and makes no paid calls. Package and image downloads
may require network access.

### Static build and browser checks

These commands reproduce the static portion separately. With a clean production
build, the last command also exercises nginx, the production API and teardown
using the settings above. Run it only on an unused project.

```bash
unset OPENAI_API_KEY ANTHROPIC_API_KEY COMPOSE_ENV_FILES AGENT_TEST_API AGENT_TEST_FAIL_API
CHESSCAPE_CAPTURES=$(mktemp -d /tmp/chesscape-static.XXXXXXXX) || exit 1
export CHESSCAPE_CAPTURES
(cd web && npm ci && npm test && npm run build &&
  npm run test:e2e -- --grep-invert @compose --workers=2)
cmp puzzles.json web/dist/puzzles.json
for file in docs/design/assets/*.* docs/design/assets/*/*; do
  cmp "$file" "web/dist/${file#docs/design/}" || exit 1
done
bash tests/distribution.sh
```

For GitHub Pages, use the contents of `web/dist/` as the Pages artifact.
To stage an isolated copy locally, run the following after building.

```bash
stage=$(mktemp -d)
mkdir "$stage/chesscape"
cp -a web/dist/. "$stage/chesscape/"
python3 -m http.server 8001 --bind 127.0.0.1 --directory "$stage"
```

Open `http://127.0.0.1:8001/chesscape/#agents`. Expect twelve profiles and
no game controls. Stop the local server with Ctrl-C. The automated browser
tests use an equivalent subpath on ephemeral loopback ports. No public
deployment was made. Keep the [notices and engine source instructions](../web/NOTICES.txt)
and licenses in the artifact. Offline reload requires HTTPS or loopback
and one successful service worker installation.

## Deterministic results

The [complete release run](../.scratch/runs/run-261221-01/15-reviewed-full.txt)
exited **0** with **182 passing tests**, plus production deployment checks.
No skipped or separately rerun cases contributed to that result.

| Suite | Passed | Coverage |
| --- | ---: | --- |
| Local preflight tests | 15 | Compose isolation, ports, model, provider key selection, optional effort, budgets, redaction |
| Vitest | 99 | Activity state, replay, move quality, storage, stream and commentary validation, shared fixtures |
| Playwright under a Pages-style subpath | 46 | Desktop and mobile, offline installation and update, all modes, including simulated API cases |
| Network-disabled Python API tests | 18 | Real routes, FunctionModel, mandatory native Stockfish, board facts, validation, budgets, cancellation and diagnostics |
| Controlled API with browser | 2 | All twelve Agents on each viewport, correct tools, legal replies and replacement |
| Controlled API through production nginx | 2 | Streamed progress, injected provider failure, Retry, actual API interruption and Resume |

The [deployment check](../tests/distribution.sh) also passed. The nginx tree
matched `web/dist/` byte for byte. MIME types, licenses, puzzle checksum,
engine package and absence of test code and provider keys were checked.
The two logged 502 responses were expected while the API was absent.
The index stayed available and the roster returned after recreation.
The runner removed its containers and network.

### What worked in the browser

- **Open Board.** Keyboard selection, touch, sliding on castling, reduced
  motion, promotion, flip, coordinates, reset and restoration passed. Free
  movement rejected occupied destinations and restored the prior game after
  confirmation. Replay tests covered en passant, pinned repetition,
  checkmate, stalemate, insufficient material, threefold and 100 halfmoves.
- **Analysis.** The e4 opening received Book at the upper right. After c5,
  Stockfish.js 19.0.2 loaded its local single-thread WASM and returned one
  classification. Disabling evaluation or entering free movement removed
  the badge. Fixed engine transcripts covered both sides, mate, exact depth
  10 scores, all loss thresholds, cancellation and failure.
- **Vision.** Both square colors, misses, first-try solves, manual flips,
  stable orientation, reload and clear passed. **Puzzles** validated all
  5,000 unique lines at build. Tests covered nearest rating and ties,
  first move applied before display, unchanged wrong attempts, promotion,
  automatic replies, reload at a decision and a retained finish.
- **Offline and unavailable API.** After installation, both subpaths
  survived a broken update. Roster probes bypassed cache. At the static
  site and after stopping the API mid-turn, Agents showed twelve illustrated
  profiles with zero game buttons. The three local activities remained
  usable and preserved progress across reload.
- **Agent recovery.** Through nginx, Axiom's tool activity appeared before
  the reply. A controlled provider failure kept the board and saved history
  after White's move. Retry sent the identical history once and added one
  legal reply. Killing the API on the next turn preserved the save. After
  restart without a rebuild, no POST occurred until Resume. The restored
  board matched the interrupted position before exactly one legal append.
  The two display switches worked independently.

### Design review

Compared all [16 final captures](../.scratch/runs/run-261221-01/15-reviewed-browser/),
the [initial release captures](../.scratch/runs/run-261221-01/15-browser/)
and [stage 14 views](../.scratch/runs/run-261221-01/14-browser/) with the
[approved references](../.scratch/runs/run-261221-01/views/index.html).
At 1440 × 1000 the panel sits beside the board and the roster has four
columns. At 390 × 844 with touch emulation the panel stacks below the
board, the roster has two columns and longer controls require scrolling.
The title stands alone. Highlights, contrasting piece outlines, badge
position, mint controls, typography and avatar order match the references.
Targets, puzzle positions, scores and actual tool progress vary with play.
The [asset comparison](../.scratch/runs/run-261221-01/15-assets.txt) matched
all 43 design files, including 12 piece SVGs, 12 portraits and 12 full-body
images, plus the puzzle data. The roster uses portraits.

### Turn contract and provider failures

The [prototype](../prototypes/agent-play/README.md) informed the
[production API](../chesscape/api.py) and [browser parser](../web/src/modes/agents/api.ts).
The server replays UCI history, runs tools for real and requires their
outputs before the model chooses from the full legal set. Tests include
a choice outside engine suggestions. All Agents use legal moves. The first
four have no engine. The next four use depth 6 with up to two suggestions,
Sable and Cipher depth 10 with three, Vesper and Axiom depth 14 with three.
Only tool names and statuses precede a terminal result or error.
The browser waits for clean EOF and checks legality and ownership of the
pending turn before saving. Malformed, truncated, late and duplicate
results failed safely.

Offline cases covered missing configuration, authentication, permissions,
rate limits, model availability, unsupported settings, tool schema,
validation, timeouts, exhausted budgets and engine failure. Diagnostics
excluded injected sensitive text. These were simulated failures.

### Earlier runs and fixes

| Full command attempt | Exit | Outcome |
| --- | ---: | --- |
| [09 worker first](../.scratch/runs/run-261221-01/09-worker-first.txt) | 1 | Final Compose browser discovery stopped on a missing JSON import attribute. |
| [09 worker second](../.scratch/runs/run-261221-01/09-worker-second.txt) | 0 | Passed after correction. Review then strengthened cleanup ownership, image and POST checks. |
| [09 coordinator first](../.scratch/runs/run-261221-01/09-primary.txt) | 1 | Initial preflight found port 26131 in TIME_WAIT. |
| [09 coordinator repeat](../.scratch/runs/run-261221-01/09-primary-rerun.txt) | 0 | All 165 passed after socket expiry. |
| [14 post-review](../.scratch/runs/run-261221-01/14-full.txt) | 0 | All 171 passed after independent whole-application review and corrections. |
| [15 first](../.scratch/runs/run-261221-01/15-full-first.txt) | 1 | An incomplete local Chromium path prevented all 46 subpath tests from launching at line 14. Later steps did not run. |
| [15 repeat](../.scratch/runs/run-261221-01/15-full.txt) | 0 | All 171 passed after correcting the executable path. |
| [15 intermediate](../.scratch/runs/run-261221-01/15-final-full.txt) | 0 | All 180 passed. Further commentary changes landed after this run started. |
| [15 final](../.scratch/runs/run-261221-01/15-reviewed-full.txt) | 0 | All 182 passed on the reviewed sources, including the additional contraction checks. |

The [review ledger](../.scratch/runs/run-261221-01/implementation.md)
records ticket corrections and independent reviews. The final whole-app
review closed three gaps before release testing. The API rejects non-JSON
moves before provider access, preflight compares optional effort, and both
commentary guards reject ellipsis pawn notation and zero-form castling.
The first replacement game then exposed the separate commentary issue below.

## Real provider checks

The separately authorized [readiness probe](../.scratch/runs/run-261221-01/live.txt)
passed with two requests and 75 output tokens. The
[prototype smoke test](../.scratch/runs/run-261221-01/prototype-live.txt)
passed with two requests and 101 output tokens for Cipher's legal `b8c6`.
Both used `openai:gpt-6-luna` through OpenAIResponsesModel at low effort.
Their counts are excluded from production totals.

### Initial production game

The maintainer authorized one browser game as White against Cipher with
`openai:gpt-6-luna`, OpenAIResponsesModel and low effort. The coordinator
verified the selected key was exported, used the [self-hosting procedure](self-hosting.md)
and kept the production Compose file and subnet overlay without any test
provider. The limit was three replies, 180 seconds, six requests and
16,384 output tokens each, at most 18 requests and 49,152 output tokens
in all. No comparison sampling or automatic full-turn retry was authorized.

The [production build and checksum command](../.scratch/runs/run-261221-01/15-production-build.txt)
exited 1 after both images built. The final checksum step compared the
updated ticket 10 assignment with its stage 14 snapshot. The coordinator
confirmed the expected tracker edit and verified the other 172 hashes.
All [58 distribution files](../.scratch/runs/run-261221-01/15-build.sha256)
matched on recheck. [Production startup](../.scratch/runs/run-261221-01/15-start.txt)
exited 0. Both direct and proxied rosters returned twelve profiles and
the API reported the approved model, effort and limits. The separate
[browser fixture](../.scratch/runs/run-261221-01/15-browser-fixture.txt)
used no provider.

After White played `e2e4`, the browser received
[HTTP 200](../.scratch/runs/run-261221-01/15-initial-post.txt). The
[progress capture](../.scratch/runs/run-261221-01/production-game/1-progress.png)
shows Legal moves and Stockfish each starting and completing while the
board still awaited Black's reply. The visible introduction is Cipher's
bundled greeting. The [API usage record](../.scratch/runs/run-261221-01/15-initial-usage.jsonl)
reports success with **two model requests, 100 output tokens and two tool
calls**. There was one browser move request and no retry.

The [operator checker](../.scratch/runs/run-261221-01/production-game.cjs)
stalled after capturing progress, beyond 195 seconds, before it recorded
the response body or verified the board. The
[browser transcript](../.scratch/runs/run-261221-01/15-game.txt) contains
no completed turn. The coordinator stopped the checker with Ctrl-C at
15:33:56 UTC and observed pipeline exit 1. [Teardown](../.scratch/runs/run-261221-01/15-down.txt)
exited 0 and removed the project containers and network. The evidence
does not establish whether the browser committed a reply. No positional
commentary was captured for review. The cause of the stall remains unconfirmed.

A [revised checker](../.scratch/runs/run-261221-01/supervised-game.cjs)
reads the displayed board and saved reply directly. Its
[first local fixture](../.scratch/runs/run-261221-01/15-supervised-fixture.txt)
exited 1 with a syntax error. The
[corrected fixture](../.scratch/runs/run-261221-01/15-supervised-fixture-revised.txt)
exited 0. Neither fixture requested a model turn. The subsequent
[controlled proxy check](../.scratch/runs/run-261221-01/15-controlled-checker.txt)
verified the revised checker over two simulated replies and exited 0.
This separate deterministic check is outside the 182-test total.

### Replacement production game

In response to the request for a replacement game using the two remaining
replies, the maintainer said “You may try 5 more times”. The coordinator
planned two supervised Cipher replies with the same model, effort and
per-turn limits. The original aggregate ceilings include the first game's
usage.

[Startup](../.scratch/runs/run-261221-01/15-replacement-start.txt) exited 0.
After `1. e4`, [the browser](../.scratch/runs/run-261221-01/15-replacement-game.txt)
showed both tools starting and completing with only White's move saved.
Cipher chose the legal `c7c5`. The [turn record](../.scratch/runs/run-261221-01/supervised-game/1.json)
and [screenshot](../.scratch/runs/run-261221-01/supervised-game/1-reply.png)
confirmed the saved history, all 64 squares, displayed observation and
return to White's turn. [Replacement usage](../.scratch/runs/run-261221-01/15-replacement-usage.jsonl)
was two model requests, 106 output tokens and two tool calls for one POST.

**Commentary failed review.** The analytical tone suited Cipher and the
observation correctly placed White's pawn on e4. It suggested White's d-
and f-pawns already supported that pawn. From d2 and f2 they both cover
e3, leaving e4 undefended. The reference to Black immediately challenging
the center with the c-pawn also hinted at the selected response.
The coordinator stopped before a second White move. The checker and
[teardown](../.scratch/runs/run-261221-01/15-replacement-down.txt) both
exited 0. No automatic retry occurred.

### Commentary correction

The API now computes facts from the position before the reply and asks
the model to express one of them in the Agent's voice. The model still
selects from all legal moves with the same tools and limits. The server and
browser reject the two problematic phrases. Independent review identified
an additional gap in contracted statements of intent. Both filters now
cover straight and curly apostrophes, and the reviewer cleared the changes.

The [standalone network-disabled API run](../.scratch/runs/run-261221-01/15-fix-api.txt)
passed 18 checks and exited 0. It is separate from both complete reruns.
After the intermediate run, the coordinator repeated `bash tests/acceptance.sh`
from the beginning on the fully reviewed sources. The final browser captures
showed the same approved layouts and readable tool statuses on both screens.

### Final production game

**Passed on the corrected build.** The [production build](../.scratch/runs/run-261221-01/15-reviewed-build.txt)
recorded [58 distribution files](../.scratch/runs/run-261221-01/15-reviewed-build.sha256).
[Startup](../.scratch/runs/run-261221-01/15-reviewed-start.txt) confirmed
the production API and nginx, both rosters, `openai:gpt-6-luna` through
OpenAIResponsesModel at low effort and the original per-turn limits.
The only Compose overlay selected the bridge subnet. Build, startup and
[teardown](../.scratch/runs/run-261221-01/15-reviewed-down.txt) exited 0.

The [supervised browser checker](../.scratch/runs/run-261221-01/reviewed-game.cjs)
played White in one game. The [transcript](../.scratch/runs/run-261221-01/15-reviewed-game.txt)
and [proxy records](../.scratch/runs/run-261221-01/15-reviewed-posts.txt)
show one successful POST per turn with the full history. In each turn,
Legal moves started and completed, then Stockfish started and completed
while the board still showed White's move. The checker verified all 64
squares, the saved history, the displayed observation and the return to
White's turn after exactly one legal append.

| Turn | Cipher reply | Model requests | Output tokens | Browser evidence |
| --- | --- | ---: | ---: | --- |
| [1. e4](../.scratch/runs/run-261221-01/reviewed-game/1.json) | c5 (`c7c5`) | 2 | 87 | [Progress](../.scratch/runs/run-261221-01/reviewed-game/1-progress.png) · [Reply](../.scratch/runs/run-261221-01/reviewed-game/1-reply.png) |
| [2. Nf3](../.scratch/runs/run-261221-01/reviewed-game/2.json) | Nc6 (`b8c6`) | 2 | 96 | [Progress](../.scratch/runs/run-261221-01/reviewed-game/2-progress.png) · [Reply](../.scratch/runs/run-261221-01/reviewed-game/2-reply.png) |

The coordinating and release review agents checked the observations
against the [positions before each reply](../.scratch/runs/run-261221-01/15-board-checks.txt).
The complete text is included for maintainer inspection. No separate
human sign-off was recorded.

**After 1. e4**

> One pawn has advanced; it attacks a central square, and nothing directly guards its arrival square.

The pawn on e4 attacks d5. No White piece directly defends e4.

**After 2. Nf3**

> One knight now attacks the central squares d4 and e5, while the queen and g-pawn directly defend the knight on f3.

The knight on f3 attacks both named squares. The queen on d1 reaches
f3 through the vacated e2 square, and the pawn on g2 defends f3.
Both observations fit Cipher's methodical voice by counting pieces and
identifying what they attack or defend. Neither disclosed a candidate,
planned reply or variation.

### Production usage

| Game | Browser POSTs | Model requests | Output tokens | Tool calls |
| --- | ---: | ---: | ---: | ---: |
| [Initial, checker interrupted](../.scratch/runs/run-261221-01/15-initial-usage.jsonl) | 1 | 2 | 100 | 2 |
| [Replacement, commentary failed](../.scratch/runs/run-261221-01/15-replacement-usage.jsonl) | 1 | 2 | 106 | 2 |
| [Corrected, two replies verified](../.scratch/runs/run-261221-01/15-usage.jsonl) | 2 | 4 | 183 | 4 |
| **Total** | **4** | **8** | **389** | **8** |

There were no automatic turn retries. The coordinator stopped after two
consecutive successful replies, leaving two additional attempts unused.

## Limits of the evidence

- Browser qualification used desktop Chromium and mobile emulation.
  Physical devices, assistive hardware and other browser engines were untested.
- Book covers prefixes of the King's Pawn and Italian examples. Other
  classifications use depth 10 and heuristic loss thresholds.
- Agent Elo values are targets. One opponent cannot establish playing
  strength or personality consistency across the roster. Prose guards can
  reject common notation but cannot guarantee accuracy or discretion.
- No other production opponents, Anthropic live requests, comparison
  sampling or public deployment were authorized for this check.
