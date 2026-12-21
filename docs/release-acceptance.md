# Chesscape release acceptance

**Passed on 20 December 2026 · run261220-01.** The final build passed 227 automated checks. In one production game Pip returned three consecutive legal replies with accurate commentary and visible tool activity. The operator stopped at three of six authorized move POSTs. The [operating guide](self-hosting.md) covers private deployment and real provider checks.

## Repeat the checks

Start in a keyless Bash shell at the repository root with Python 3 and venv, Git, Make, Node 24, npm, Chromium, curl and a working Docker daemon with Compose. Install the host preflight environment with `make venv-create` if needed. Use three unused ports and a separate Compose project per run. The following commands reproduce the acceptance host's settings. On another host use local Node and Chromium paths, a private writable npm cache and `unset CHESSCAPE_NETWORK_OVERRIDE` when normal Docker network allocation works. The reviewed host required a [run-local bridge](self-hosting.md#run-specific-network-settings).

```bash
unset OPENAI_API_KEY ANTHROPIC_API_KEY
export PATH=/data/ainalyze/Execution/nvm/versions/node/v24.16.0/bin:$PATH
export COMPOSE_PROJECT_NAME=chesscape-run261220-01 FRONTEND_PORT=26120 API_PORT=26121
export CHESSCAPE_MODEL=openai:gpt-6-luna CHESSCAPE_EFFORT=low
export CHESSCAPE_NETWORK_OVERRIDE="$PWD/.scratch/runs/run261220-01/scripted-network.yaml"
export CHESSCAPE_TEST_PORT=26712 CHROMIUM_PATH=/usr/bin/chromium-browser
export npm_config_cache=/tmp/chesscape-run261220-01-JqBIDaav/npm-cache
deploy/verify
```

[The runner](../deploy/verify) prints a temporary evidence path. Preserve its log and captures before cleanup. The log ends with the last step and exit status. Stop at the first failure and repeat the complete command after correction. The deployment checks remove their containers and network. If interrupted, check ownership and use `CHESSCAPE_SCRIPTED=1 deploy/compose down` for this project.

For a narrower browser or build diagnosis, keep the same settings and run the following commands separately. These produce partial results only.

```bash
(
  set -eu
  export CHESSCAPE_DIST=dist
  cd frontend
  npm ci
  npm run build
  npm test
  npm run e2e -- --workers=2
)
```

```bash
deploy/accept
```

## Evidence

The evidence links point to the separate local run archive under `.scratch/runs/run261220-01/`. Keep it outside the application transfer. The [run record](../.scratch/runs/run261220-01/run.md) preserves approvals and review history. Each row links one invocation of `deploy/verify`. Counts are Vitest, static browser, deployment browser and Python tests, in that order. No isolated reruns contribute to the totals.

| Log | UTC start–finish | Last step and exit | Results |
| --- | --- | --- | --- |
| [Implementation 01](../.scratch/runs/run261220-01/verification/01-worker/run.log) | 22:36:38–22:36:41 | dependencies 226 | npm's default cache was read-only. Later runs used a writable cache. |
| [Implementation 02](../.scratch/runs/run261220-01/verification/02-worker/run.log) | 22:36:56–22:38:44 | complete 0 | 77 / 98 / 5 / 19 |
| [Integration 03](../.scratch/runs/run261220-01/verification/03-primary/run.log) | 22:38:54–22:40:40 | complete 0 | 77 / 98 / 5 / 19 |
| [Reviewed build 04](../.scratch/runs/run261220-01/verification/04-integrated/run.log) | 22:44:54–22:46:45 | complete 0 | 87 / 110 / 5 / 21 |
| [Acceptance 05](../.scratch/runs/run261220-01/verification/05-acceptance/run.log) | 22:47:23–22:49:10 | complete 0 | 87 / 110 / 5 / 21 |
| [Revision 06](../.scratch/runs/run261220-01/verification/06-release/run.log) | 22:52:22–22:54:08 | complete 0 | 87 / 112 / 5 / 21 |
| [Final 07](../.scratch/runs/run261220-01/verification/07-final/run.log) | 22:54:11–22:56:01 | complete 0 | 87 / 114 / 5 / 21 |

After run 07 no containers or networks remained for this project. The independent runs used host Python 3.14.10, Node 24.16.0, npm 11.13.0, TypeScript 5.9.3, Vite 8.4.4, Vitest 5.1.2, chess.js 1.4.0, Playwright 1.66.1 and Chromium 158.0.8127.88. Docker 29.10.1 and Compose 5.8.1 built the images. The API ran Python 3.13.18, aiohttp 3.14.5, Pydantic 2.14.4, pydantic-ai-slim 2.83.0, chess 1.11.2 and native Stockfish 15.1-4. Browser evaluation used Stockfish.js 19.0.2 lite single-thread.

## Deterministic results

| Area | Observed behavior and test scope |
| --- | --- |
| Build and deployment | Locked install, strict type check, Vite production build and service worker manifest passed. nginx served all expected files with matching SHA-256 digests. The first acceptance build had 63 files. The interface revision added one CSS file, bringing the count to 64. Both Vite and nginx routed the four API paths. Rendered bindings and dummy-key isolation passed for both providers. |
| Open Board | Legal play, all promotions, castling, en passant, mate and draws passed. Free moves accepted empty destinations and left standard history intact. Reload, cancellation and restoration preserved turn, rights and repetition. Keyboard, drag, touch, reduced motion, navigation, scoped clearing and storage failure cases passed. |
| Vision | Correct and wrong answers, contrasting target colors, scores, manual flip, stable random orientation, resume and End session passed. |
| Puzzles | All 5,000 distinct records replayed legally and the original dataset digest matched. The browser showed IxSSN after e6g7 and accepted h7h8 mate. Rating selection, retries, alternate mate, automatic replies, promotion, reset, Next and single-count solves passed. |
| Evaluation | Real WASM returned an assessment for a3 in production, offline and through nginx. Controlled scores covered thresholds and mate signs. Book took priority for authored prefixes. Six symbols, exact colors, upper-right placement, accessible labels, cancellation and missing scores passed. |
| Static and offline | A local `/chesscape/` host returned either 404 or HTML 200 for readiness. Agents showed only 12 illustrated choices, retained the seeded game and exposed no play controls. The same checks passed after installation and offline reload. Open Board, Vision and Puzzles remained playable. Failed upgrades preserved the cache. New bundles waited for old tabs to close. |
| Private deployment | With a scripted model, the browser showed tool progress before the result. Switching commentary and activity independently, multiple turns, replacement cancellation and a recoverable provider error passed. Stopping the API after d2d4 against Patch left only that saved move. The roster retained 12 portraits and no play controls. All three local modes worked during the outage. Restart without rebuilding restored named resume and the pawn on d4. Only Retry turn sent another POST. Play continued. Separate tests injected gateway 502, 503 and 504. |
| Stream integrity | Both sides tested malformed histories and stream failures. The client waited for clean EOF, rejected invalid, duplicate, trailing and late results, rechecked legality and protected a replacement made in another tab. Simulated starts covered all 12 Agents. |

### Design comparison

Compared the [approved views](../.scratch/runs/run261220-01/views/index.html) with [static captures](../.scratch/runs/run261220-01/verification/07-final/static/) and [Compose captures](../.scratch/runs/run261220-01/verification/07-final/compose/). Desktop at 1280 × 920 retained the charcoal shell, turquoise selection, title-only heading, large square board and right panel. At 390 × 844 with touch emulation the panel stacked below the board and the roster used two columns. The final portraits replace the initials in the layout studies. The distributed profile JSON and SVGs matched the approved originals byte for byte. All 12 piece variants loaded, and selecting each profile loaded its portrait and full figure.

A further local browser comparison reproduced the mockup after 4...Nf6 with the f3 knight selected. At 1440, 390, 320 and 821 pixels, the Book badge, capture ring, destinations and markers fit the board. Review identified a red check on correct intermediate puzzle answers, absent touch cancellation for Agent promotions, and differences in move history and Agent action emphasis. After correction, the latest move and quality icon matched the approved history. Tapping Cancel preserved the pawn on b7 without submitting a turn. Correct answers showed turquoise checks and wrong answers red warnings. The resumed game showed the interrupted status in red and a turquoise Retry turn button. No horizontal overflow occurred at the four widths.

A separate [Chromium hover check](../.scratch/runs/run261220-01/verification/visual/hover.log) found identical text and background colors on Next puzzle, Restore position and Replace and play. The [final check](../.scratch/runs/run261220-01/verification/visual/final/hover.log) showed dark text (#071A13) on turquoise (#66FFCC) on all three and Play against Pip. The [final captures and log](../.scratch/runs/run261220-01/verification/visual/final/) cover the opening, roster, promotion and both puzzle feedback states at all four widths.

To repeat these supplemental checks against the current production files, use the environment above. The scripts serve the local build on an ephemeral loopback port, supply a controlled readiness response and use no model.

```bash
visual=.scratch/runs/run261220-01/verification/visual
captures=$(mktemp -d) &&
  node "$visual/hover.cjs" &&
  node "$visual/inspect.cjs" "$captures"
```

### Agent implementation

Compared [the exploration](../prototypes/agent-play/README.md) with [production turn logic](../backend/turn.py), [HTTP handling](../backend/api.py) and [client validation](../frontend/src/agents/turn.ts). The API reconstructs each game and supplies ownership and attacked-piece facts for the speaker. Tests used scripted PydanticAI with real native Stockfish across 12 profiles. Each successful production turn requires both tools. Actual execution emits the public status pairs. The model can choose a legal move outside the suggestions. Analysis limits range from depth 5 with one suggestion to depth 14 with four.

The tests exercised a single disclosure correction with the move fixed, rejection of repeated disclosures and ambiguous output, usage ceilings, missing usage, disconnect cancellation, disabled replay and sanitized diagnostic categories. Adapter configuration covered OpenAI and Anthropic. A successful local readiness probe does not establish provider access.

## Production game

The maintainer separately approved a Pip game through OpenAIResponsesModel with `openai:gpt-6-luna` and low effort. The stop condition is three consecutive verified replies, with at most six move POSTs including manual retries. Each permits 300 seconds, eight model requests, two chess tool calls and 32,768 reported output tokens. No automatic replay or comparison sample. The earlier live receipt check and single successful prototype sample qualify only their respective stages.

The operator ran the [production procedure](self-hosting.md#build-start-and-check) from the host with the reviewed network override and a fresh address. Rendered preflight passed, a keyless container verified TLS 1.3 and nginx returned 204 for readiness. Playwright drove a [fresh 1440 × 960 Chromium session](../.scratch/runs/run261220-01/production/0-start.png) with service workers blocked to count requests. Each White move was individually authorized in the controller. No network responses were simulated.

The [sanitized event record](../.scratch/runs/run261220-01/production/evidence.jsonl) covers 22:56:28–22:57:15 UTC. Each POST returned HTTP 200 and streamed `legal_moves` started and complete, then `stockfish` started and complete. Each screenshot shows both completed activities, one new Black move and control returned to White. The browser checked legality after stream closure. Independent python-chess replay confirmed the six moves, SAN, ownership and attacks.

| UTC POST–result | Game and screenshot | Model requests | Output tokens | Observation check |
| --- | --- | ---: | ---: | --- |
| 22:56:39–22:56:43 | [1. e4 d5](../.scratch/runs/run261220-01/production/1-reply.png) | 2 | 89 | White’s king was on e1 and the advanced pawn attacked no Black piece before Pip replied. |
| 22:56:54–22:56:58 | [2. exd5 Nf6](../.scratch/runs/run261220-01/production/2-reply.png) | 3 | 132 | White took Black’s central pawn. Black’s back rank was still undeveloped before the knight moved. |
| 22:57:04–22:57:07 | [3. Bb5+ Nbd7](../.scratch/runs/run261220-01/production/3-reply.png) | 2 | 95 | The bishop checked on the b5–e8 diagonal. The b8 knight blocked on d7 and the f6 knight defended it. |

Pip’s first two observations were direct and accurate, with little of the profile’s usual enthusiasm. The third showed surprise and described the actual block. The other knight’s support was already present on the resulting board. No candidate list, planned variation, engine score or private reasoning appeared. This is a short sample of voice and positional accuracy.

**Session total** was three successful POSTs, seven model requests, six chess tool calls and 316 reported output tokens. There were no retries, failed turns or comparison requests. The operator stopped at the third verified reply and teardown exited 0. No further live validation is needed for this run.

## Static hosting

Build and serve locally from the repository root. Stop with Ctrl-C.

```bash
(cd frontend && npm ci && CHESSCAPE_DIST=dist npm run build) &&
  python3 -m http.server 26712 --bind 127.0.0.1 --directory frontend/dist
```

Open `http://127.0.0.1:26712/`. For GitHub Pages, publish the complete contents of `frontend/dist/` as a static artifact under the site's HTTPS directory with a trailing slash. Keep relative paths, the service worker and JavaScript and WebAssembly MIME types intact. The Pages-style checks used a local subpath. No public deployment was performed.

## Limits and maintainer checks

- Browser evidence covers Chromium and emulated touch. Physical phones and other browser engines remain unverified. Offline use requires a successful initial installation and available storage.
- Target Elo and move grades are heuristic. Commentary screening cannot guarantee accuracy or privacy for every response. The approved sample covers one opponent and provider configuration.
- Review the full puzzle selection's provenance before redistribution. Three records matched the apparent Lichess source. The supplied file lacks a complete export record.
- Retain notices, GPL terms, engine checksums and access to matching source, build instructions and network weights listed in `engine/NOTICE.txt`. Recheck availability at publication. Review native Stockfish and python-chess source availability before redistributing API images.
