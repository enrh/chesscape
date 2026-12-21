# Chesscape release acceptance

**Passed on 21 December 2026.** The final build passed the independent offline suite and one separately authorized production game against Juno. The package was tested locally under a GitHub Pages project path. No site or container image was published. Confirm the puzzle file’s provenance before public redistribution.

The evidence directory is `.scratch/runs/run-261221-02/`. All attempt IDs below refer to its `offline-attempt-<ID>/` directories. See `full.log` for expanded commands, `result` for exit status and `pages-files.txt` for the archive listing. The ten tickets in `.scratch/chesscape/issues/` retain their individual outcomes.

## Reproduce the offline checks

Prepare the dependencies in the [self-hosting guide](self-hosting.md#prepare-the-host) first. The suite needs Docker, the local Node image, installed npm packages, the verified engine cache, the host Python environment and Playwright Chromium. From the repository root, the exact command for this host was

```bash
bash .scratch/runs/run-261221-02/offline10.sh
```

The wrapper selects the retained bridge override, ports 26221 and 26222, and this machine’s browser. For a fresh host with normal Docker networking and Playwright installed in the venv, choose a new run directory, unique project and available ports. Use the repository script directly.

```bash
unset OPENAI_API_KEY ANTHROPIC_API_KEY CHESSCAPE_KEY_NAME COMPOSE_FILE COMPOSE_SUBNET
unset CHESSCAPE_CHROMIUM PYTHONPATH
export RUN_DIR=.scratch/runs/local-acceptance
export COMPOSE_PROJECT_NAME=chesscape-local-acceptance WEB_PORT=18221 API_PORT=18222
mkdir -p "$RUN_DIR"
bash scripts/accept-offline.sh
```

The script removes both provider credentials, runs local preflight, verifies the engine inputs, builds the site and lists the Pages archive. It runs Node tests with networking disabled, builds and launches Compose, tests the native runner and API in an isolated container, and runs every host suite including Playwright. It repeats the recovery suite, dry-runs the paid command guard and removes the deployment on exit. The proxy test temporarily stops the API and replaces its upstream. Use an isolated project.

## Final offline result

Attempt **R9bJIV6m**, 17:52:47–17:54:37 UTC, returned `exit=0 step=complete` and cleanup 0. There was no failed step. **60 Node and 82 distinct Python tests passed**, plus eight deliberate recovery repeats for 90 Python executions. Zero framework skips. The host used Python 3.14.10 and Playwright 1.66.1. Production used Node 24.16.0, Python 3.13, PydanticAI 2.83.0 and native Stockfish 15.1. The dry guard sent zero POSTs. The separate live preflight was intentionally omitted from this command.

| Area | Observed result |
| --- | --- |
| Open Board | Validated moves, SAN, castling, en passant, promotion choices, mate, stalemate, repetition and draw boundaries passed. Free edits stayed separate from the paused game across reload. Verified keyboard, touch, sliding, last-move marks, reduced motion, preference saves and isolated clearing. |
| Vision | Both tile colors, miss and hit handling, score, flip, session-level random orientation, persistence and blocked storage passed. |
| Puzzles | All 5,000 lines replayed legally and all IDs were reachable. The build retained SHA-256 `7a7feadad04e3f32292b4aecddd2c4ff4e3d22b5e228a974549d40e4ac5d03d0`. Verified first-ply setup, solver orientation, promotion, alternate immediate mate, paired replies, restart and resume. |
| Move quality | Real Stockfish.js 19.0.2 Lite WASM graded offline. Black’s mating move earned Excellent and a missed mate earned Blunder. Book precedence, depth-10 comparisons, thresholds, cancellation, missing scores, symbols and colors passed. All four binary, source and network hashes matched. |
| Design | Opened the identity, wireframes, mockups and character guide at 1440 × 980 and 390 × 844. Reviewed six application views at each size against the approved layouts. Panels sit beside or below the board, with no horizontal overflow. All 12 piece SVGs, 24 character PNGs and design tokens matched byte for byte. Checked six grade labels and colors. Start and Resume kept the board below the header even at 320 × 568. |
| Hosting | SHA-256 comparisons matched the static build on both a local `/chesscape/` host and Compose, including downloads. Verified WASM MIME, cold and warm loads, offline reload, cache repair, failed and waiting upgrades, save retention and local notices. |
| Agents | All profiles and both colors exercised with scripted model choices and native tools. Validated all four strength tiers, real starts and completions, mandatory tools, illegal outputs, strict stream framing, private results, cancellation, provider and engine failures, limits and safe diagnostics. |
| Recovery | Missing key returned a safe error while keeping the board. Static and unreachable API states showed only twelve profiles and artwork. The other three modes remained usable. An interrupted stream preserved the pre-request save including the human move. Restoring the upstream enabled Resume without a rebuild or POST. Explicit Retry advanced once. Separate browser tests checked board and history after interrupted EOF, concurrent tabs, owner closure, unavailable locks and redirects. |

The provider-free proxy game completed three Juno replies through Nginx using a test-only model. This exercised delivery and replay. The production evidence below covers real provider behavior.

### Earlier attempts and separate checks

| Attempt | Exit | First failure or completion |
| --- | --- | --- |
| A07Fibsg | 1 | `python-native` could not traverse the mounted tests as the image user. Switched the test process to the workspace UID and GID. Host suites, repeat and dry guard unrun. |
| JPNIKpoo | 1 | `host-tests`, first Agents browser suite. Two status assertions also matched the footer. Scoped to the game. All following suites, repeat and dry guard unrun. |
| pc2r0Lpm | 1 | `host-tests`, proxy outage assertion expired during a probe. Increased the assertion timeout. Puzzle, design, guard and Vision suites, repeat and dry guard unrun. |
| ZyUaXS5w and 2vZ9E5Wx | 0 each | Both completed before final review corrections. Each passed 58 Node and 79 Python tests plus eight repeats. |

Separate `bash .scratch/runs/run-261221-02/proxy10.sh` checks exited 1, 1, 1 and 0. Attempts to capture the response lost the CDP body, missed observer initialization and then encountered a canceled clone. Observing the application reader fixed capture. See `proxy10-rerun1.log` through `proxy10-rerun4.log`. After the mobile scroll, duplicate JSON key and redirect fixes, a separate 60 Node and 23 Python subset passed in `verify-14-reviewed.txt`. The independent complete run above followed these changes.

## Static packaging and browser evidence

With the dependency preparation complete and `RUN_DIR` selected, build, check and stage the site for Pages. The final suite used the same build and package scripts. Only the extracted archive contents belong on the static host. Serve under the project directory on HTTPS or localhost. Keep the source archive, network and notices alongside the site.

```bash
export CHESSCAPE_DIST="$RUN_DIR/acceptance-dist"
docker run --rm --pull=never --network=none --user "$(id -u):$(id -g)" \
  -e HOME=/tmp -e CHESSCAPE_DIST -v "$PWD:/work" -w /work \
  node:24.16.0-bookworm-slim npm run build
sh scripts/package-pages.sh > "$RUN_DIR/pages.tar"
tar -tf "$RUN_DIR/pages.tar"
preview=$(mktemp -d)
mkdir "$preview/chesscape"
tar -xf "$RUN_DIR/pages.tar" -C "$preview/chesscape"
(cd "$preview/chesscape/engine" && sha256sum -c SHA256SUMS)
.venv/bin/python -m http.server 18080 --bind 127.0.0.1 --directory "$preview"
```

Open `http://127.0.0.1:18080/chesscape/`, wait for **Available offline**, disconnect and reload. Stop the preview with Ctrl+C. The scoped service worker requires a complete download and retained browser storage.

For this run, with the [deployment environment](self-hosting.md#choose-the-deployment) selected and the build present, the separate browser checks were

```bash
.venv/bin/python -B "$RUN_DIR/capture15.py"
.venv/bin/python -B "$RUN_DIR/pages15.py"
```

The captures in `release15-views/` use an intercepted roster for connected layouts. The extracted archive matched all 79 published files. In both offline viewports, played e4, answered a Vision target, solved haGiN and viewed all twelve opponents with no game controls or POSTs. The first extra archive check exited 1 after sending puzzle input before the new board was ready. Waiting for the puzzle heading fixed the test. The rerun exited 0. See `capture15.log`, `pages15-initial.log` and `pages15.log`.

## Provider evidence

The separately authorized preflight verified a fresh tool receipt and legal move in two requests with 56 output tokens. The subsequent prototype returned legal moves for Pip and Axiom but both observations misplaced bishops. Production keeps the model’s legal move choice and uses its typed focus to render facts verified by replay. Regression tests confirm Black’s bishops on c8 and f8 and describe Pip’s castle as completed. See `live.txt`, `prototype-live.txt` and [ADR 4](adr/0004-grounded-observations.md).

### Production game

The coordinator followed [the real-provider procedure](self-hosting.md#qualify-one-real-game) once, 17:54:55–17:55:14 UTC, using `openai:gpt-6-luna`, OpenAIResponsesModel and low effort. Local preflight and deployment checks passed. Two startup roster GETs returned HTTP 502 before the API was ready. The provider-free probe recovered before play. Browser and full command exited 0. See `production15.sh`, `production15.txt` and `production15.exit`. Both containers and the network were removed.

The host browser used the production web port with service workers blocked for POST accounting. The offline suite separately tested service workers. One game against Juno as Black produced **1. Nh3 Nf6 2. Ng5 d5 3. Nxh7 Nxh7**. Independent python-chess replay confirmed every move. Each turn showed a start and completion for each tool before one result. Only tool names and statuses, the selected move and observation were public. The saved game ID stayed fixed, and UCI history, rendered SAN, board and observation agreed after each single append.

| Human → Juno | legal_moves start / end ms | stockfish start / end ms | Browser / API seconds | Requests | Input / cached / output tokens |
| --- | --- | --- | --- | --- | --- |
| g1h3 → g8f6 | 2087 / 2087 | 2089 / 2140 | 3.469 / 3.342 | 2 | 820 / 0 / 69 |
| h3g5 → d7d5 | 913 / 913 | 926 / 988 | 2.444 / 2.319 | 2 | 847 / 0 / 69 |
| g5h7 → f6h7 | 893 / 893 | 907 / 979 | 2.803 / 2.680 | 2 | 912 / 0 / 167 |

Tool times are browser display offsets from the start of each turn. Total usage was six requests, 2,579 input tokens, zero cached and 305 output. Every turn stayed within 300 seconds, eight requests and 8,192 output tokens. No paid retries.

1. “Mark that. My knight just left the back rank.” The knight moved from g8 to f6.
2. “My pawn. On d5.” The d7 pawn advanced two squares.
3. “Their knight came off the board on my move. Count it.” The knight from f6 captured White’s knight on h7.

The short, competitive observations were accurate and disclosed no plans. This sample covers one opening and one Agent. Target Elo remains uncalibrated. The separate three-opponent, five-reply comparison had no authorization and all 15 cases remain unrun. Other production opponents and Anthropic were not live-tested. Browser coverage used Chromium with emulated touch and viewport sizes. The supplied puzzles resemble Lichess data, but the exact export, transformations and redistribution terms remain unconfirmed.
