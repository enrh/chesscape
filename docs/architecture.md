# Chesscape architecture

The browser owns all four modes and their histories. Only Agent play needs
a server. Build the static client and stateless API together. Deploy the
same client directory on GitHub Pages and in Compose. See the
[product decisions](brainstorming.md), [visual states](design/mockups.html),
[API contract](../CONTRACT.md) and [validated experiment](../prototypes/agent-play/README.md).

## Integration boundaries

Use TypeScript, React, Vite with a relative base (`./`), plain CSS and
chess.js 1.4.0. Keep navigation in the URL fragment. An explicit valid
fragment wins, otherwise restore the last mode, defaulting to Open Board.

| Area | Owns | Interface for other areas |
| --- | --- | --- |
| `web/src/app/` | Shell, navigation, shared panel controls, storage and mode registration | Render one mode at a time. Keep mode state in the app root. Supply `load(mode)`, `save(mode, snapshot)` and `clear(mode)`. |
| `web/src/chess/` | Rules, square types, UCI replay and SAN formatting | `replay(startFen, moves)` returns pieces, turn, FEN, SAN history, legal UCI list and outcome or rejects invalid input. |
| `web/src/board/` | Controlled board, orientation, coordinates, selection, highlighting, slide animation and quality symbol | Inputs are square-to-piece map, bottom color, coordinate flag, last move, selected square, targets and optional quality. Emit `onSquare(square)` or disable input. |
| `web/src/analysis/` | Worker lifecycle, opening data and scoring | `evaluate(beforeFen, uci, afterFen, outcome, signal)` resolves to a quality or no indicator. |
| `web/src/modes/{open,vision,puzzles,agents}/` | Each mode owns its state transitions, panel, scoped styles and tests | Export one view per mode. Agents owns its session controller, availability and HTTP reader. Other modes never import the Agent client. |
| `chesscape/api.py` | FastAPI routes, projections, request validation and NDJSON | Consume the contract and call `choose(profile, board, model, emit)` from `chesscape/turn.py`. |
| `chesscape/turn.py` | python-chess replay, PydanticAI, native Stockfish, typed reply | Emit only real tool actions, then return a validated result or raise a categorized failure. Reuse [providers.py](../chesscape/providers.py). |

One integrator owns dependency manifests and locks, shared TypeScript
interfaces, app wiring, Vite, asset copying, service worker, root Compose
and Docker context rules. Agree on types and example states first. Board,
analysis and modes can work against fixtures in parallel. Client and API
share example requests and byte streams in `tests/fixtures/` checked
against the contract. Each area tests its own behavior before integration.

## Browser state and play

Use one versioned localStorage record per mode and a separate last-mode
key, scoped to the app base path. Validate restored data, replay histories
and isolate damaged records. If storage fails, keep the session in memory
and warn that reload can lose progress. Persist after committed actions.
Reset restarts the activity with preferences intact. Clear discards only
that mode's data and invalidates pending work.

Follow the [wireframes](design/wireframes.html) and [identity](design/identity.html).
Keep the title alone above the board and panel. Stack below 801 px, with
the selected profile above mobile roster cards. Use named, focusable
squares with tap, click and keyboard selection, panel feedback and visible
focus. Mark both endpoints, animate accepted moves and honor reduced motion.
Offer all four promotion choices before committing. Flip changes presentation
only. Derive castling, en passant, check, mate and draws from replay. End
play on stalemate, insufficient material, current threefold repetition or
100 halfmoves without a capture or pawn move. Match this in python-chess
using current-position checks, with checkmate taking priority.

- **Open Board** stores canonical lower-case UCI moves from the standard
  start. Accept exact legal moves only. With validation off, edit a separate
  piece map, either color to any empty square. Suspend scoring and preserve
  legal history. Confirm discarding edits before restoring the legal game.
- **Vision** stores target, correct and attempt counts, feedback, chosen
  orientation for next session and actual orientation for this one. Resolve
  Random once at restart. Use an empty board without coordinates and a
  matching light or dark target. Count each attempt, advance on success.
- **Puzzles** stores difficulty, ID and accepted plies. Select within 100
  rating points of the requested difficulty, avoiding immediate repeats
  when possible. Start from `fen`, apply `moves[0]` before first render
  and orient for the solver. On reset repeat setup. On restore replay setup
  exactly once. Follow the supplied line, automatically playing the next
  opposing move after a correct answer. Accept another legal move only
  when it and the expected move both mate immediately. Keep wrong attempts
  off the board. Record the actual finish and offer Next puzzle.
- **Agents** stores one game with unique ID, opponent ID, UCI history,
  pending turn marker, last observation, public activity and independent
  preferences. Keep roster selection separate from opponent identity.
  The player starts as White. Confirm replacing an active game. A new game
  or reset gets a fresh ID. Disable reset while thinking.

## Move quality

Run [Stockfish.js](https://github.com/nmrugg/stockfish.js) as a dedicated
classic Worker. Use the Lite single-threaded engine to avoid special
hosting headers. After UCI initialization, serialize depth-10 searches
before and after an accepted move. Use the last complete score, invert
the after-score to the mover's perspective and clamp negative loss to zero.
Treat mate as signed 100,000 centipawns, direct mate as Excellent and a
terminal draw as zero after-score. Start with these tunable cutoffs.

| Loss in centipawns | 0–15 | 16–50 | 51–100 | 101–200 | 201+ |
| --- | --- | --- | --- | --- | --- |
| Quality | Excellent | Good | Inaccuracy | Mistake | Blunder |

Book takes priority for exact position and move pairs from a small
locally authored list of verified opening lines, including the Italian
line in the mockup. Match placement, side, castling and en passant.
Use the mockup's distinct symbols, colors and accessible names at the
piece's upper right, clear of destination markings. Cancel obsolete work
on position or mode change and toggle-off. Discard stale results by
request ID. On timeout or worker failure, omit the score and keep play
responsive. Never show engine lines or use local analysis to choose an
Agent reply.

## Static files and offline operation

Generate `web/dist/` with these paths relative to its root. Stage the same
assets for local development. Keep authoritative inputs in place.

- Copy [tokens.css](design/tokens.css) and `docs/design/assets/` to
  `tokens.css` and `assets/`, preserving relative font paths, licenses,
  branding and all 12 `assets/pieces/{white,black}-{type}.svg` files. Use
  [profiles.json](design/assets/agents/profiles.json) in `assets/agents/`
  for both client and API. Resolve each portrait and full body there.
  Verify 12 unique IDs and all 24 SVGs against the [gallery](design/agents.html).
- Copy [puzzles.json](../puzzles.json) unchanged to `data/puzzles.json`.
  Validate IDs, ratings, themes, FENs and every UCI ply during the build.
  Credit the [Lichess open database](https://database.lichess.org/#puzzles)
  (CC0) in the distribution notices. All 5,000 IDs, FENs, move sequences,
  ratings (500–2500) and theme sets match the
  [puzzle export](https://database.lichess.org/lichess_db_puzzle.csv.zst)
  dated 2026-12-01. The export URL changes contents over time. Keep the
  supplied subset fixed and independent of the upstream download.
- From pinned `stockfish@19.0.2` copy `bin/stockfish-19-lite-single.js`
  and its sibling `.wasm` into `engine/`. Serve JavaScript and
  `application/wasm` correctly. Include `licenses/` with third-party
  notices, GPLv3 text and accessible matching engine source, network,
  modifications and build instructions. Verify corresponding source access
  for distributed native binaries too.

| Verified puzzle source | SHA-256 |
| --- | --- |
| Supplied JSON | `7a7feadad04e3f32292b4aecddd2c4ff4e3d22b5e228a974549d40e4ac5d03d0` |
| Compressed December export | `5ca83388981ff2f480ebc2e18f532bef820ec89312ec0583cd5c19a9d52ef12a` |

On HTTPS or localhost register `./sw.js` scoped to the app directory.
Generate a versioned precache manifest from the finished runtime files,
including the shell, lazy chunks, fonts, artwork, data, worker and WASM.
Require successful installation before declaring offline readiness. Serve
only listed static GETs from this cache, map app navigation to the cached
index and bypass every API request. Activate updates after old clients
close, removing only this deployment's obsolete caches. No external
runtime downloads. Test a cold load beneath a Pages project path followed
by a disconnected reload before visiting any other mode.

## Agent availability and recovery

Follow [ADR 0002](adr/0002-same-origin-agent-play.md). Resolve `./api/`
against the document directory. The proxy strips that prefix. The API
serves `GET /agents` and `GET /agents/{agent_id}` directly from the
bundled profiles, projecting only `id`, `intro`, `name`, `elo` and
`about`. Return 404 for an unknown profile. Neither endpoint contacts a
model. Include `X-Chesscape-Play: unavailable` for invalid local settings,
a missing or blank provider key or a missing native engine. Only a live
turn can establish whether the provider accepts the key.

Start unavailable. Probe the roster on Agents entry, focus, reconnect,
transport failure and every 15 seconds while Agents is visible. Use
`cache: "no-store"`, a three-second timeout and ignore superseded probes.
Require HTTP 200 JSON matching all 12 bundled projections by ID, without
the unavailable flag. HTML fallbacks, incompatibility and failed probes
all mean roster only. Hide board and every game action, including Clear,
while preserving saved state. Keep browsing on recovery and offer Start
and, where applicable, **Resume game** with the saved opponent. Provider
errors on a reachable API leave the interrupted turn available for Retry.

### One Agent turn

1. After a legal nonterminal player move, save the resulting history and
   mark a unique pending attempt before issuing one
   `POST /agent/{agent_id}/move` with `{"moves":[...]}`, the complete
   chronological UCI history from the standard start. Only this action
   and explicit Retry may issue the POST. Lock move input until a verified
   reply returns the turn to the player.
   Keep the controller alive across navigation per
   [ADR 0001](adr/0001-pending-agent-turns.md).
2. Require HTTP 200 `application/x-ndjson`. Incrementally decode strict
   UTF-8 across arbitrary chunks and parse each newline-terminated JSON
   object against the contract. Render zero or more real tool actions as
   received, pairing each complete with a prior start for that tool.
   Display only labels and statuses. Accept exactly one final result or
   error. Hold the result until clean EOF, rejecting partial lines,
   unmatched activity on success, unknown fields, duplicates or trailing
   bytes. Commentary and activity switches affect display independently.
3. Require a nonblank observation of at most 240 characters. Match the
   single UCI string exactly against the current legal list. Recheck
   attempt, game and opponent IDs, full history and replayed FEN against
   the request snapshot in the same synchronous update that appends once,
   saves the observation as plain text and retires the attempt. Ignore
   superseded callbacks, including after clear or replacement.
4. Error, timeout, cancellation, invalid response or interrupted reload
   leaves the pre-request board and history intact, including the player's
   last move. Mark the current attempt interrupted. On reload any orphaned
   pending marker is interrupted. When available, offer **Retry** with a
   warning about a possible additional charge. Never replay a POST during
   recovery, navigation, rendering or cache synchronization.

### Stateless API

Use Python 3.13, FastAPI, Uvicorn and the [prototype](../prototypes/agent-play/turn.py)
as the reference. Reject malformed bodies before streaming. Replay each
request with python-chess. Before provider use, reject unknown Agents,
null moves, noncanonical or illegal moves and histories that reach or
continue past game over. A per-request async queue streams tool events
and one terminal result or safe error category. Cancel work on disconnect
and close the native engine in cleanup. No server sessions, accounts,
database or game logs.

Prompt with side, FEN, recent six plies and the profile's target Elo,
personality, communication, tactics, strategy and characteristic mistakes.
Use examples for tone. Require one model-invoked `legal_moves` call at
every level. Require one native `stockfish` call for 1400–1850 (depth 6)
and 2000–2400 (depth 10), returning up to three first moves and scores
privately. Omit Stockfish for 800–1250. These are initial assistance
levels. The [live Juno turn](../prototypes/agent-play/README.md) established
tool use and legality only. Target ratings remain uncalibrated.

Use PydanticAI tool preparation to remove used tools and withhold typed
output until all required tools finish. Emit started at invocation and
complete only after success. The model chooses any legal move itself.
Validate its typed `move` and `about` before streaming. Ask for a brief
in-character observation grounded in the actual position and recent
moves. Reject illegal choices and observations that lack letters, exceed
240 characters or disclose candidate notation. Keep plans, variations,
private reasoning, tool inputs and results out of public events. Review
prose for leaks and accuracy, since notation filters cannot ensure either.

## Running and diagnosing

Use the existing PydanticAI adapter with `CHESSCAPE_MODEL=openai:gpt-6-luna`
and `CHESSCAPE_EFFORT=low` for run-01 (OpenAIResponsesModel). Retain
AnthropicModel for `anthropic:<model>`. Omit effort settings when unset.
Check the selected exported `OPENAI_API_KEY` or `ANTHROPIC_API_KEY` only
in the API environment. Keep keys out of image contexts, browser builds,
logs, rendered configuration output, tests and snapshots. Lock dependencies
against the prototype versions. Preserve 300 seconds, eight model requests
and 16,384 total output tokens per turn, reducing each allowance by reported
usage. Fail on missing usage. Disable SDK and validation retries. Provider
reporting limits the precision of cost controls.

Return only safe categories. Follow the [prototype diagnostics](../prototypes/agent-play/api.py)
for server-side exception types, causes, HTTP status, allowlisted provider
codes and validation field reasons. Distinguish configuration, authentication,
authorization, connectivity, timeout, quota, rate limit, model availability,
unsupported parameters or schemas, usage, tool, validation and internal
failures. Suppress raw messages, headers, inputs, transcripts and traces.

Use a root `compose.yaml` with two services on the default bridge.
Publish loopback only. For run-01 use `COMPOSE_PROJECT_NAME=chesscape-run-01`,
`API_PORT=18101` to `api:8000` and `FRONTEND_PORT=15101` to
`frontend:80`. nginx serves the build independently and proxies `/api/`
to the API via runtime service DNS, with buffering and retries disabled.
Allow 330 seconds at the proxy and client. Keep this unauthenticated,
billable service private. Permit API outbound DNS and HTTPS.

Run [local preflight](../PREFLIGHT.md) against rendered Compose before
startup. Verify both mappings and credential isolation privately. Stop on
any project or port conflict. Use the same project for build, startup,
logs and teardown. For local edits use Node 24, `npm ci` and `npm run dev`
in `web/` with Vite proxying to the loopback API. Run only the API service
when Vite occupies the frontend port. Disable service workers in dev.

## Verification before release

- **Vitest** exercises replay, special moves, draws, persistence and
  clear, free edit restoration, fixed Vision orientation, puzzle setup
  and alternate mate (`5VimD`, `b8e8` or `e1e8`), engine score signs,
  cutoffs, book precedence and stale jobs. Inject clocks, random selection
  and worker output.
- **Python unittest** exercises roster parity, history rejection and
  agreement with browser outcomes. Script PydanticAI and provider
  transports offline with real chess tools. Assert tool restrictions,
  budgets, cleanup, terminal errors and redaction.
- **Shared stream tests** split bytes inside Unicode and JSON. Cover
  zero tools, interleaving, late error after result, broken EOF, malformed
  or illegal replies, duplicate delivery, navigation, reload and stale
  games. Assert one legal append on success and identical FEN and history
  on failure. Count POSTs to detect unrequested retries.
- **Playwright** runs the production build at desktop and mobile sizes
  against static subpath hosting and private Compose. Check the approved
  artwork, all four modes, actual WASM evaluation offline, per-mode
  restoration, all 12 selections, streamed activity before completion,
  API shutdown mid-turn and recovery without rebuilding. Use deterministic
  responses for failure cases.
- **Live acceptance** requires separate authorization and limits. Play
  multiple turns in the deployed browser against the selected real model.
  Verify legal replies, actual tool pairs, voice, positional accuracy and
  absence of disclosed plans. Record commands, observations and limitations
  separately from simulated tests in `docs/release-acceptance.md`. Supply
  reproducible operating instructions in `docs/self-hosting.md`.
