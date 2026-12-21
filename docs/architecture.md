# Chesscape architecture

Proposed for build approval. The [discovery decisions](discovery.md) and
[API contract](../CONTRACT.md) govern behavior and wire formats. See the decisions
on [deployment](adr/0001-one-static-application.md) and
[Agent turns](adr/0002-agent-turns.md).

One static application owns the four activities. Only Agent play requires a
server after installation. A same-origin proxy forwards
Agent requests to an isolated Python service. Only that service can invoke a
model. There are no accounts, server saves, database or background jobs.

## Browser boundaries

Use Vite, TypeScript, React and ordinary CSS in `web/`. Keep each mode's
transitions pure. Its component owns side effects and panel controls. Use
component state and plain functions across these boundaries.

| Module under `web/src/` | Interface and responsibility |
| --- | --- |
| `app/` | Resolve the hash to Open Board, Vision, Puzzles or Agents. Without a valid hash restore the last tab, defaulting to Open Board. Mount the active mode with its restored state and a save callback. |
| `storage.ts` | Load, save and clear one versioned JSON record per mode in localStorage, scoped by application path. Keep the last tab separately. |
| `rules.ts` | Replay `(initialFen, moves)` using [chess.js](https://github.com/jhlywa/chess.js) 1.4.0. Return placement, FEN, side, legal UCI moves, recent SAN, last move and outcome. |
| `board/` | Render placement, orientation, coordinates, selection, destinations, last move and optional quality. Emit square selections or a move intent with origin, destination and optional promotion. |
| `modes/{open,vision,puzzles,agents}/` | Convert intents to transitions, validate before saving, supply board and panel props. Inject randomness for Vision and puzzle ties. |
| `analysis/` | Evaluate a committed move asynchronously given its starting position, preceding history and UCI. Return a quality or no badge. |
| `agent-api.ts` | Probe the roster and request a reply with `(agentId, moves, onTool, signal)`. Resolve to one validated result only after EOF. Never write storage. |

Validate saved data including replay on load. Isolate corrupt or obsolete
records to the affected mode. If localStorage fails, keep each mode's latest
record in memory at the application level so it survives tab changes. Report
in the panel that reloading may lose progress. Save orientation and applicable
toggles per mode. Never restore an in-flight request, selection, timer or engine job.
Reset or clear cancels pending work and starts that mode from its defaults.

### Board and rules

Use the [identity](design/identity.html), [tokens](design/tokens.css),
[wireframes](design/wireframes.html) and [mockups](design/mockups.html).
Render a title alone above a square CSS grid and a right panel, stacking the
panel below at 760 px. Keep feedback, status and controls in the panel.
Use all twelve piece SVGs, the local font and marks. Support tap or click to
select and move, keyboard navigation and activation, named squares, visible
focus and announced feedback. Flip presentation only. Highlight both ends
of the last move and slide pieces, including the castling rook, respecting
reduced motion. Prompt for queen, rook, bishop or knight before promotion.

Match the entire canonical lowercase UCI string against generated legal moves
on both sides. Reject null moves, extra text and moves after game end.
Replay from the standard start for games to preserve rights and repetition.
Use checkmate, stalemate, insufficient material and automatic draws at the
third occurrence or 100 halfmoves without a pawn move or capture. Check mate
first. Mirror these thresholds explicitly in python-chess. Show the outcome
and stop input and Agent requests at game end.

### Activity records

- **Open Board** stores standard UCI history. With validation off, copy
  placement into a separate editable board. Either color can move to any
  empty square, without capture, promotion or turn changes. Track the last
  free move. Re-enable immediately if untouched. Otherwise confirm discard
  and replay the saved game, or cancel to keep the free position.
- **Vision** stores target, missed flag, first-try solves, total solved and
  resolved orientation. Sample Random once when selected. On the empty board
  a miss only sets the flag. A hit increments total and, if unmissed, first-try
  solves. Choose a different target, clear the flag and display its actual
  square color in the panel. No timer or automatic flip.
- **Puzzles** stores target rating, puzzle ID and applied ply count. Choose
  the nearest rating by absolute difference, randomly breaking ties. For a
  new puzzle load its FEN and **apply exactly the first move before display**. Face the
  player toward their side initially. Accept exactly the next supplied UCI.
  A miss leaves the board unchanged. On success commit the player move and
  any immediate supplied reply together, animating them in order. Keep the
  final player move on screen until New puzzle or Clear. Restore by replaying
  exactly the saved prefix.
- **Agents** saves one game with Agent ID, complete UCI history and latest
  accepted observation. The player has White as in the mockups. A nonterminal
  Black turn is a pending Agent turn. Browse preserves the game. Resume by
  name or confirm replacement before starting against another opponent.
  Cancel keeps the original game. Commentary and tool activity are independent
  display toggles. Render all prose as text.

## Move evaluation

Use the [Stockfish.js 19.0.2 release](https://github.com/nmrugg/stockfish.js/releases/tag/v19.0.2).
Ship only the adjacent `stockfish-19-lite-single.js` and matching WASM engine
files from the npm package. The [single-threaded worker](https://github.com/nmrugg/stockfish.js#browser)
needs no cross-origin isolation. Use a local classic Worker with UCI
`uci`/`uciok` and `isready`/`readyok` handshakes. Serve JavaScript and
`application/wasm` with correct media types.

For standard games, first look up the complete played prefix in a small
local table of named opening lines, including the King's Pawn and Italian
examples from the mockups. A match always gives Book. Otherwise compare
two depth-10 searches from the same pre-move position, unrestricted and
restricted with `searchmoves` to the played move. Read the last exact score
before each `bestmove`, both from the mover's perspective. Map forced mate
to signed 100,000 centipawns. Clamp best minus played to zero or above.

| Quality | Book ▤ | Excellent ! | Good ✓ | Inaccuracy ?! | Mistake ? | Blunder ?? |
| --- | --- | --- | --- | --- | --- | --- |
| Loss in centipawns | known prefix | 0–20 | 21–50 | 51–100 | 101–200 | over 200 |

These are starting heuristics. Show one named, colored badge at the upper
right of the last moved piece. Evaluate only committed moves, including
puzzle moves after setup. Disable in free movement and omit in Vision.
Serialize searches, stop and drain obsolete work, and discard replies with
an old position or job ID. Clear on toggle off. Worker failure or timeout
leaves play available without an invented score. Browser analysis never
selects an Agent move or exposes continuations.

## Static distribution and offline use

- Build with relative URLs and hash navigation. Publish only `web/dist/` to
  GitHub Pages or copy the same output into the web image. No SPA fallback
  for API paths. Resolve paths against the application directory, including
  under `/chesscape/`. Keep all runtime assets local.
- Copy the supplied [puzzles.json](../puzzles.json) unchanged. All 5,000 IDs,
  FENs, moves, ratings and themes match the December 1, 2026
  [Lichess CC0 puzzle export](https://database.lichess.org/#puzzles).
  The snapshot spans ratings 500–2500 and even lines of 2–16 plies.
  Credit Lichess and record the input checksum in release notices. Validate
  unique IDs and every line at build time. No runtime download from Lichess.
- Bundle [profiles.json](design/assets/agents/profiles.json) and both pixel-art
  files per Agent as shown in the [character designs](design/agents.html).
  Validate the twelve IDs, ratings and 24 images. Use this same file in the
  API image. Keep notices with the release, including Barlow OFL, chess.js
  BSD and GPLv3 for Stockfish. Provide access alongside the binaries to the
  exact corresponding source, network files and build instructions for the
  browser engine and any distributed native engine. Verify links and versions.
- Generate a service worker manifest from final assets, including index,
  scripts, CSS, font, marks, pieces, profiles, artwork, puzzles, opening data
  and both worker files. On HTTPS or localhost, install the whole versioned
  cache before activating it. Keep the prior version on failed install.
  Serve only listed static GETs from cache and map the application root to
  index. Scope cache names and cleanup by application path. Never cache API
  responses. Offline reload requires one successful installation.

## Agent availability and turn protocol

The browser uses relative `api/`. The proxy strips that prefix for the
[contract routes](../CONTRACT.md). Source the roster from the bundle. On entry,
return to focus, network recovery and every 15 seconds while Agents is visible,
probe `GET /agents` with no caching and a short timeout. Coalesce concurrent
probes and ignore stale responses. Require HTTP 200 and the exact twelve
bundled `{id, intro, name, elo, about}` projections by ID, including nullable
intro. `GET /agents/{agent_id}` returns one identical projection. Neither
route initializes a model. An unknown ID returns 404.

| Situation | Browser behavior |
| --- | --- |
| Initial check pending, static host, timeout, failed or incompatible roster | Only the browsable roster. Abort any outstanding turn on loss of access. Hide the board and all game controls. Preserve the save. |
| Healthy roster on entry or recovery | Offer Play and, if saved, Resume. Stay on the roster. Only explicit Resume can request an outstanding reply. |
| Turn failed, fresh roster probe succeeds | Keep the game open. Show a safe panel error and Retry for the same pending position. |
| Turn failed, fresh roster probe fails | Return to roster only. Continue recovery probes. |

1. Save the legal player move first. Lock move input on the Agent turn.
   Send exactly one `POST /agent/{agent_id}/move` with the full UCI history,
   e.g. `{"moves":["e2e4","e7e5","g1f3"]}`. Retry uses
   the identical history. Bind each request to its game, history and a fresh
   attempt ID. Cancel on clear, replacement, leaving play or timeout.
2. Require HTTP 200 and `application/x-ndjson`. Decode UTF-8 strictly across
   chunk boundaries, buffering incomplete lines. Validate each complete line
   against the exact discriminated event shape. Accept zero or more tool
   events. Count starts per tool and reject unmatched completions. Display
   only `legal_moves` or `stockfish` and `started` or `complete` as received.
3. Require one final newline-terminated `result` with move and about, or
   `error` with category. Reject malformed, missing, trailing or duplicate
   events, and unfinished calls on success. An error may interrupt a tool.
   Hold any result until clean HTTP EOF, even after its newline arrives.
4. Recheck that the active attempt still owns this exact saved turn, that
   the observation passes the prose checks below and that the move is a
   single legal UCI in the replayed position. Consume the attempt and save
   move and observation in one update. Every failure leaves the pending
   board and history unchanged. Never automatically retry a POST.

## Stateless API

Adapt the [validated prototype](../prototypes/agent-play/README.md) into
`chesscape/`. Keep Starlette and Uvicorn for HTTP, strict Pydantic models
for wire data, and a per-request asyncio queue between turn execution and
StreamingResponse. Cancel turn and engine work on disconnect. No saved
messages or shared chess board. Replay every request with python-chess
before provider access. Reject invalid histories and terminal positions.

Build PydanticAI instructions from the selected profile's personality,
voice, Elo, tactics, strategy, weakness and examples. Supply the replayed
FEN and history. Require one completed `legal_moves` call with all options
and, where enabled, one completed `stockfish` call. Emit events from actual
tool bodies only and complete only on success. Enforce these requirements
on the server independently of the browser's generic event parser.

| Agents | Native Stockfish assistance |
| --- | --- |
| Pip, Patch, Kite, Mica | Legal moves only |
| Rivet, Juno, Flint, Nyx | Depth 6, up to two suggestions |
| Sable, Cipher | Depth 10, up to three suggestions |
| Vesper, Axiom | Depth 14, up to three suggestions |

Launch native Stockfish via python-chess with an empty environment, 15-second
limit and cleanup on every exit. Return only first moves and mover-relative
scores to the model. It chooses from **all** legal moves. No engine fallback.
Validate the typed reply against the legal set. Require plain, nonempty
commentary containing letters, at most 240 characters, grounded in the
position before the reply and recent play. Forbid plans, alternatives,
tool data and private reasoning. Reject common move notation as in the
prototype. Human review checks factual accuracy, voice and disclosure.

The live Cipher prototype chose `b8c6` after 1. e4 e5 2. Nf3 using both
tools, two model requests and 101 output tokens. This validates the flow.
The other tool budgets are design choices and Elo remains a target.

### Configuration and diagnostics

Reuse [play_model](../chesscape/provider.py) with `CHESSCAPE_MODEL` set to
`openai:MODEL` (OpenAIResponsesModel) or `anthropic:MODEL` (AnthropicModel).
Omit effort unless `CHESSCAPE_EFFORT` is set. Inject only the selected
`OPENAI_API_KEY` or `ANTHROPIC_API_KEY` at API runtime. Keep secrets out of
build contexts, web code, tests, logs, snapshots and rendered config output.
Missing configuration fails the turn while leaving the roster reachable.

Use the prototype's 180-second deadline, six requests and 16,384 total
output tokens per turn. Set each request's maximum to the remainder and
disable SDK and Agent retries. Use longer client and proxy timeouts.
Stream one terminal error category on failure. Allowlist server diagnostics
as in the prototype, including usage counts, cause types, safe local reasons,
HTTP status and known provider codes. Distinguish history, configuration,
authentication, permission, quota, unavailable model, unsupported parameter,
tool schema, engine, connection, timeout, budget and validation errors.
Suppress raw exceptions, SDK debug output, prompts, headers and bodies.

## Development and deployment

Use Node 24 and npm 11 with a lockfile. Run Vite locally with the same
`/api/` proxy to the loopback API port. Reserve the web port for either
Vite or Compose. Pin Python dependencies against the prototype image.
Use explicit Docker build allowlists for each image, including only its
required source, dependencies and assets.

Root `compose.yaml` runs `web` (nginx) and `api` (non-root Python with
native Stockfish) on the project's default bridge. Publish only
`127.0.0.1:${WEB_PORT}:80` and `127.0.0.1:${API_PORT}:8000`.
Serve static files independently of API health. Resolve `api:8000` at
request time so restart or absence cannot break static hosting. Disable
proxy buffering, caching and retries for streams. Health checks use the
roster. Keep the unauthenticated, billable API on a trusted host.

Follow [preflight](../PREFLIGHT.md) before startup. Export a unique
`COMPOSE_PROJECT_NAME`, distinct `WEB_PORT` and `API_PORT`, model and
optional effort. Pass the same values to local `preflight.py` via
`--project`, `--web-port`, `--api-port`, `--model` and optional `--effort`.
Stop on conflicts. With exhausted Docker address pools, set `COMPOSE_FILE`
to the absolute base and local overlay paths separated by a colon. Add only
an unused subnet under `networks.default.ipam.config`. Preserve the project
and file selection through preflight, build, startup, checks and teardown.

## Verification boundaries

- **Vitest** exercises transitions, storage round trips and clears, special
  moves, draws, free placement restoration, Vision misses and flips, puzzle
  setup, ties, wrong moves, replies and two-ply finishes. Feed fixed UCI
  transcripts for both colors, mate, thresholds, Book precedence, stale
  results and worker failure.
- **Shared fixtures** cover exact histories and NDJSON in TypeScript and
  Python. Test zero-tool success, split UTF-8, mismatched actions, invalid
  shape, missing newline, duplicate or trailing events, provider errors,
  disconnection even after a complete result line, illegal, null or
  noncanonical UCI, and late results after reset or replacement. Assert
  unchanged pending board and saved record on failure, then exactly one
  append on a successful Retry from identical history.
- **Python offline tests** use the real routes, PydanticAI FunctionModel
  with external requests disabled, and native Stockfish in the image.
  Cover all profiles and tool policies, an independent model choice,
  cancellation, budgets, bad output and secret redaction. Fail acceptance
  if the required engine check skips.
- **Playwright** exercises the production build at a Pages subpath and the
  same files in isolated Compose with a test-only provider override. Check
  desktop and mobile layout against the designs, keyboard and touch,
  all modes, offline reload, real WASM evaluation and artwork. Verify tool
  progress through the proxy before EOF. Exercise two separate failures.
  - Fail the controlled provider while the roster remains healthy. Verify
    the game stays open with a panel error and the pending board and saved
    record unchanged. Restore the provider and click Retry. Assert one new
    POST with the identical history and exactly one committed legal reply.
  - Interrupt a turn by stopping the API. Check the saved game is unchanged,
    only the roster appears in Agents and local modes still work. Restore
    the API and assert zero move POSTs before Resume and one legal reply
    after it.
- **Release** records a full deterministic build and acceptance command,
  exit status and any separate reruns. With separate authorization and
  limits, run a real provider through the production browser and Compose
  over multiple turns. Record adapter, model, effort, usage, tools, legal
  replies and human commentary review separately from simulations and
  earlier live checks. Capture exact operating instructions, limitations
  and results in the self-hosting guide and release report.
