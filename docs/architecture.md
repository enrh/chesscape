# Chesscape technical architecture

Proposed for build approval. The [product brief](../INITIAL.md),
[discovery decisions](brainstorming.md), [glossary](../GLOSSARY.md) and
[wire contract](../CONTRACT.md) govern behavior. The depths, quality thresholds,
timings and practice defaults below are initial engineering choices.

Build the browser application and stateless Agent API together. Publish just
the static output to GitHub Pages. Serve the exact same files behind a
streaming proxy in Compose. Only Agents checks for the API. There are no
accounts, sessions on the server, database or background turn queue.

## Component boundaries

Use Node 24, npm with a lockfile, Vite, strict TypeScript, native DOM controls
and CSS Grid. One HTML entry and four hash links avoid server routing. Start on
Open Board unless a valid hash or saved last mode selects another page.
The shell disposes the previous mode before mounting the next one.

| Owner in the source tree | Interface to other components |
| --- | --- |
| `frontend/src/app` | Mount a mode with board and panel containers, scoped storage and an abort signal. Abort on exit. Own navigation, shell CSS and shared controls. |
| `frontend/src/board` | Render pieces by square, orientation, coordinates, selection, legal targets, last move and optional quality. Emit square activation or a move intent with origin, destination and optional promotion. |
| `frontend/src/rules` | `replay(startFen, moves)` derives a position, SAN history, turn, legal UCI moves and outcome. `apply(position, uci)` returns the next position or rejects without mutation. |
| `frontend/src/evaluation` | `classify(startFen, priorMoves, played, signal)` resolves to a quality label or no badge. Own worker lifecycle and book lookup. |
| `frontend/src/modes/{open,vision,puzzles,agents}` | Each owns its panel, activity transitions, state validation and tests. Only Agents imports the HTTP client. |
| `frontend/src/agents` | `ready(signal)` returns a boolean. `requestTurn(id, moves, onTool, signal)` resolves to one validated result after stream closure or rejects. It cannot write history. |
| `backend/` | HTTP boundary, strict Pydantic schemas, immutable profiles, request-local turn logic, native engine and shared provider adapter. |
| Root build and acceptance files | Own asset copying, service worker manifest, package metadata, Compose, proxy and cross-component fixtures. |

For three parallel workers, separate shared browser infrastructure, mode
features and API work. Publish the signatures above, a sample board state and
shared HTTP fixtures first. A single integrator owns common entry points,
dependency locks and build files. Modes can then work independently against
the same board and transport contracts. Keep tests beside their respective
owners. Use [the prototype](../prototypes/agent-play/README.md) as evidence
and a reference, with no runtime import from the prototype directory.

## Board and activity

Follow the [identity](design/identity.html), [wireframes](design/wireframes.html)
and [mockups](design/mockups.html). Reuse the design tokens, logo, icons and
twelve piece SVGs. Keep only the title in the heading. Place status, feedback,
history and controls in the right panel, stacked below the board at 820 px
and narrower. The roster takes the board's place before play.

Use a square 8×8 grid with named squares. Orientation changes display order
only. Tap or click twice, drag with pointer events, or navigate with arrow
keys and activate with Enter or Space. Escape cancels selection. Offer all
four promotions before committing. Distinguish destinations and captures.
Slide pieces on commit, including the castling rook, respect reduced motion,
mark both ends of the latest move and announce status in the panel.

Use [chess.js 1.4.0](https://jhlywa.github.io/chess.js/) for standard play.
Compare exact lowercase UCI strings against generated legal moves, including
promotion suffixes. Reject null moves and play after the end. For casual
play, end automatically at checkmate, stalemate, insufficient material,
three occurrences of the current position or 100 halfmoves without capture
or pawn movement. Give mate priority. Mirror these conditions in
[python-chess](https://python-chess.readthedocs.io/en/latest/core.html) using
current repetition and halfmove counts, avoiding prospective draw claims.

Store one versioned JSON record per mode and the last mode separately in
`localStorage`, namespaced by application base path. Validate on read and
replay legal history. Isolate corrupt records, warn if saving fails and
retain usable in-memory state. Persist each completed transition, including
orientation and display options. Keep transient inputs, animations, requests
and service availability in memory. Reset restarts the activity with its
preferences. Clear activity removes that mode's saved state and preferences
only. Cancel outstanding work before either action.

- **Open Board** starts with validation and evaluation on. Keep standard
  history from the initial position. With validation off, copy the piece map
  and allow either color onto any empty square. Keep this map, last free move
  and a dirty flag separate from legal history. Suspend evaluation. Re-enable
  immediately if untouched. After a free move, offer Restore position or
  Cancel, even after reload. Restore replays history with turn, castling,
  en passant and repetition intact. Cancel stays in free play.
- **Vision** uses an empty board and a random target. Show its true square
  color with contrasting text. Save the target, hits, attempts, last feedback,
  practice side and actual orientation. Random chooses once per session.
  Advance the target after each answer without flipping. Allow manual flip
  and End session.
- **Puzzles** saves difficulty, puzzle ID, accepted solution moves, solved
  status and count. **Agents** saves one current Agent game. Both default
  to evaluation off. Coordinates default on in all modes.

## Puzzles and provenance

Copy [the supplied JSON](../puzzles.json) unchanged into the static build.
It contains 5,000 distinct IDs rated 500–2500. All starting positions and
lines replayed successfully with python-chess. Record its SHA-256 in the
distribution notice as `7a7feadad04e3f32292b4aecddd2c4ff4e3d22b5e228a974549d40e4ac5d03d0`.

[Lichess releases its database exports under CC0](https://database.lichess.org/#puzzles).
The supplied fields and move convention match that format. Reconstructing
the game before its last ply for [CyQ6i](https://lichess.org/api/puzzle/CyQ6i),
[IxSSN](https://lichess.org/api/puzzle/IxSSN) and
[6hXVE](https://lichess.org/api/puzzle/6hXVE) matched each FEN and the
last move followed by the solution. The file carries no export date or
license declaration. Credit the apparent source and state this sample limit
in the notices. Record the unverified origin of the full selection as a
redistribution risk. Runtime and automated tests use only local data.

Offer target ratings in 100-point steps, initially 800. Sample within 50
points, avoiding an immediate repeat when possible. For each record read
`id, fen, moves, rating, themes`. Apply `moves[0]` to the FEN **before first
render**, highlight it and face the solver. On resume rebuild from this same
base. The player starts at index 1. Reject a wrong move with feedback and
no board change. Accept the expected move or any immediate checkmate.
Play the next scripted reply if present. Save the pair together, animate
in order and count completion once. Reset restores the same starting
challenge. Next selects another. For IxSSN show the position after `e6g7`
and accept `h7h8` as mate.

## Browser evaluation

Bundle only the adjacent `stockfish-19-lite-single.js` and `.wasm` pair
from [stockfish 19.0.2](https://github.com/nmrugg/stockfish.js/releases/tag/v19.0.2)
as engine executables. Copy them unchanged from the locked npm package.
Serve them as JavaScript and `application/wasm` respectively.
The [single-threaded worker](https://github.com/nmrugg/stockfish.js#browser)
needs no cross-origin isolation. Ship GPLv3, copyright notices, version,
checksums and a working link to the [matching source and build instructions](https://github.com/nmrugg/stockfish.js/tree/v19.0.2).
Verify access to matching source and network weights for distributed
binaries. Retain dependency licenses. If redistributing the API image,
review notices and corresponding source for native Stockfish and
[python-chess (chess 1.11.2, GPLv3 or later)](https://pypi.org/project/chess/1.11.2/).
See [Stockfish distribution guidance](https://stockfishchess.org/about/).

1. Only for histories from the standard starting position, check a small
   locally authored list of opening prefixes after a committed legal move.
   Include the mockup's Ruy López through 4...Nf6.
   An exact history match is Book. Never infer Book from an engine score.
2. Otherwise start one lazy worker. Await `uciok` and `readyok` after `uci`
   and `isready`. Use `position startpos` or `position fen <original puzzle FEN>`.
   Append `moves` and the prior UCI history exactly once when nonempty,
   including the puzzle setup move when it precedes the evaluated move.
   Never replay history from a derived FEN. Use this same pre-move position
   for `go depth 10` and then `go depth 10 searchmoves <played>`
   per the [UCI parser](https://github.com/nmrugg/stockfish.js/blob/v19.0.2/src/uci.cpp).
   At each `bestmove` take the final exact score from the mover's perspective.
   If the best move matches, use zero loss. Treat winning and losing
   mate as +100,000 and −100,000 respectively.
3. Loss is the nonnegative difference between best and played scores in
   centipawns. Use Excellent for 0–20, Good for 21–50, Inaccuracy for
   51–100, Mistake for 101–200 and Blunder above 200. These are heuristic
   labels. Pair each design symbol and color with accessible text at the
   moved piece's upper right. Keep engine lines private.
4. Never block play. On supersession, exit, reset or disable, terminate
   outstanding analysis and ignore stale replies by position revision.
   On timeout or missing score, omit the badge and report unavailable
   evaluation. Vision and free play never issue searches.

## Agent play

Bundle [agents.json](design/agents.json) and both SVGs for each of the
[12 characters](design/agents.html). The API reads the same immutable JSON.
Project only `id, intro, name, elo, about` for AgentInfo, including nullable
intro. Validate IDs, order, ratings, artwork and field equality in tests.
Render portraits in the roster and game, and full artwork in profile detail.

### Availability and game lifecycle

Follow [ADR 0001](adr/0001-agent-availability.md). Resolve paths relative to
the application directory. While Agents is visible, probe on entry, focus,
network recovery and every 15 seconds. Use a three-second timeout, bypass
caches, reject redirects and ignore obsolete probe responses. Treat HTTP
502, 503 or 504 from the gateway or API as loss of availability. If a
stream ends prematurely and the cause is unclear, mark readiness unknown
and immediately recheck `GET ./ready` without repeating the POST.

On unknown or failed readiness, offline notification or loss of API
access, cancel the turn and show only the browsable roster. Hide all game
controls and preserve the game. On recovery retain the selected profile,
offer named resume and enable new games. Confirm replacement before overwriting an
existing game, including reset. Cancel returns to the previous view.

Allow play against any of the 12 Agents. Start with the player as White.
Save opponent ID, player color, complete chronological UCI moves,
latest accepted observation and independent
commentary and activity preferences. The side to move determines whose
turn is pending on reload. After a legal player move, save it before
requesting a reply unless the game ended. Lock board input during the
Agent turn. Leaving Agents, returning to the roster, page exit, replacement
or clearing invalidates the turn token and aborts fetch. Resuming an
interrupted game offers Retry turn only while readiness is healthy.
Only the player's explicit retry sends another request. Never retry on
focus, reconnect or reload.

### HTTP boundary

| Method and API path | Response |
| --- | --- |
| `GET /ready` | 204 for locally configured model, key present and native engine available, 503 otherwise. No provider request or proof of quota, credentials or connectivity. |
| `GET /agents` and `GET /agents/{agent_id}` | JSON AgentInfo list or single projection, independent of model availability. |
| `POST /agent/{agent_id}/move` | JSON body such as `{"moves":["e2e4","e7e5","g1f3"]}`. On success stream 200 `application/x-ndjson`. |

Return 404 for unknown IDs, 400 for invalid shape, illegal or terminal
history and 503 for missing setup before opening a stream. Require JSON.
Rebuild each request from the standard start in python-chess. Trust no
client position, tool or prompt. Use asynchronous aiohttp writes with
disconnect cancellation. After headers, emit an error category on failure
if still connected. Close the engine and cancel provider work on disconnect
or deadline. No game data survives the request on the server.

The browser reads UTF-8 incrementally with fatal decoding, splitting only
complete newline-terminated JSON objects across arbitrary byte boundaries.
Require the [contract's exact fields and literals](../CONTRACT.md). Allow
zero or more real tool events. Match each completion to an outstanding start
for that tool. Only these labels update activity. The final event is either
`result` with one move and full observation, or `error` with a category.

**Commit only after clean EOF.** Hold the result privately until then.
Reject missing, duplicate or trailing records, invalid framing, unfinished
tools on success, invalid commentary, transport errors and non-success
responses. Recheck the active turn token, opponent, unchanged history and
side to move. Verify exact legal UCI membership again. Consume the token
and append one move with its observation in one state update. Render plain
text only. On any failure leave the board and history exactly as they were
after the player's move. A provider or validation error with healthy
readiness leaves retry available in the panel.

### Model and tools

Use the [validated Python integration](../prototypes/agent-play/api.py)
with Python 3.13, pinned aiohttp, python-chess and
`pydantic-ai-slim[openai,anthropic]==2.83.0`. Call
[backend.provider.agent_model](../backend/provider.py) for preflight and
production. For this run set `CHESSCAPE_MODEL=openai:gpt-6-luna` and
`CHESSCAPE_EFFORT=low` with OpenAIResponsesModel. Anthropic configuration
selects AnthropicModel. Omitted effort preserves provider defaults. No
fallback to a different model.

Give the model the chosen profile's voice, target Elo, tactics, strategy
and weakness, FEN, check status and recent move context. Derive explicit
ownership, moved piece and attacked opposing pieces with python-chess for
either color. End the prompt with coordinate-free facts. Ask for one
brief in-character observation grounded in the position before the reply.

Require exactly one real call each to `legal_moves` and `stockfish` for a
successful production turn. Run sequentially in the order requested. Emit
`started` immediately before execution and `complete` only after success.
The first tool returns all legal UCI moves. The other uses a request-local
native UCI subprocess with an empty environment. From lowest to highest
rating, group profiles in threes with depth limits 5, 8, 11 and 14 and
at most 1, 2, 3 and 4 ranked suggestions respectively. Only the model sees
the scores and suggestions. The model selects its own legal move, even
outside the suggestions. Elo remains a target. Only Pip's limits have
live prototype evidence.

Validate strict typed output, legality and completed tools. Enforce
printable, nonempty commentary up to 180 characters with letters. Screen
for notation, plans, variations, scores and private reasoning. The
prototype saw an ownership error and two withheld observations before
the revised sample passed. Permit one disclosure correction with the move
fixed and no more tools. Reject other errors and repeated disclosure.
Screening remains heuristic and requires human review.

Keep the prototype ceiling per POST of 300 seconds, eight model requests,
two tool calls and 32,768 cumulative reported output tokens, subject to
authorization. Pass only the remaining allowance to each request. Fail
closed on missing usage. Disable SDK retries, HTTP replay and redirects.
Cancellation cannot recover incurred costs.

Forward only the selected exported key (`OPENAI_API_KEY` or
`ANTHROPIC_API_KEY`) to the API process. Keep credentials
out of builds, files, browser, subprocesses and reports. Return safe error
categories. Log only allowlisted cause types, HTTP status, provider codes,
usage counts and validation reasons. Distinguish configuration, authentication,
authorization, connectivity, timeout, rate or quota, model availability,
parameters, schema, tools, limits, validation and application faults.
Suppress raw exceptions, headers, payloads, prompts and rejected text.

## Distribution and local operation

- Build with relative Vite base `./`. Copy assets under their referenced paths.
  Generate a [service worker](https://developer.mozilla.org/en-US/docs/Web/API/Service_Worker_API/Using_Service_Workers)
  next to the entry page. On HTTPS or localhost, install a scope- and
  content-versioned cache of HTML, bundles, CSS, art, profiles, puzzles,
  opening data, notices and both engine files. Require complete installation
  before promising offline use. Serve only listed static GETs from cache,
  mapping the directory entry to the index. Always bypass API paths.
  Retain the previous cache through failed updates and remove obsolete
  caches for this scope only on activation. Storage eviction requires a
  fresh download.
- Use `npm ci` and Vite locally with the same paths proxied to the assigned
  API port. Exercise offline behavior on production output. In root Compose,
  serve that output with nginx and route only the four API paths to
  `api:8080`. Resolve the service at request time through Docker DNS so the
  frontend starts independently and survives API recreation. Disable
  [proxy buffering](https://nginx.org/en/docs/http/ngx_http_proxy_module.html#proxy_buffering),
  response caching and retries. Set proxy and browser turn timeouts above
  the backend deadline. Bind both host ports to loopback. Keep the
  unauthenticated, potentially billable API private.
- Support the classic Docker builder with ordinary COPY and RUN layers,
  a root context allowlist via `.dockerignore` and no Buildx requirement.
  Include shared profiles and the existing adapter. Exclude secrets, local
  environments, scratch data, caches and prototype files.
- Follow [preflight](../PREFLIGHT.md) before startup. For this run export
  `COMPOSE_PROJECT_NAME=chesscape-run261220-01`, `FRONTEND_PORT=26120` and
  `API_PORT=26121`. Run `preflight.py` in local mode with matching model, effort,
  project and ports against rendered Compose. Stop on conflict. Verify
  the exact bindings and key isolation without printing configuration.
  Use one shell and identical project and Compose files through build,
  startup, checks, logs and teardown.
- The prototype exhausted Docker address pools and encountered broken
  container DNS. If reproduced, use only a run-local Compose override
  selecting a verified unused bridge subnet and, if needed, a freshly
  resolved provider address in API-only `extra_hosts`. Keep the hostname
  and TLS verification. Recheck rendered configuration and test DNS and
  TLS without credentials. Keep host addresses out of shipped settings.

## Verification boundaries

| Deterministic suite | Required evidence |
| --- | --- |
| TypeScript and Vitest | Inject randomness, storage, clocks and worker messages. Cover legal and illegal moves, all promotions, castling, en passant, endings, restoration, free moves, Vision orientation and scoring, every puzzle line and reset, quality thresholds, mate scores, Book priority and stale analysis. |
| Shared stream fixtures | Feed both sides legal histories and malformed cases. Split multibyte records, delay EOF, interrupt after result, inject illegal moves, bad tools, errors, extra events, late replies and repeated callbacks. Assert exactly one append on success, identical board and persisted history on all failures. Include contract success without tools separately from server tool enforcement. |
| Python unittest | Script PydanticAI FunctionModel without keys. Check all 12 profiles, both colors, independent move choice, actual native Stockfish, limits, correction, redaction, readiness and disconnect cleanup. Verify a started event arrives before a blocked tool finishes. |
| Playwright with production files | At desktop and mobile widths compare designs, all pieces, badges and artwork. Exercise keyboard, touch, all modes, reload and scoped clearing. On an online Pages-style subpath test both 404 and 200 HTML fallback for readiness. Require 12 illustrated profiles and zero game controls in both cases and after offline reload. Exercise all local modes offline, including real WASM analysis. Test failed cache upgrades. |
| Compose with test-only scripted provider | Serve the identical production files through the streaming proxy. Test HTTP 502, 503 and 504 and immediate readiness recheck after truncation. Stop the API mid-turn and verify unchanged board and saved history. During that outage require 12 illustrated profiles and zero game controls, then play Open Board, Vision and Puzzles. Restart without rebuilding, resume by name and retry explicitly. Test replacement cancellation, independent toggles and multiple turns. |

Run a clean production build and full acceptance command. Preserve exit
status and failing step, distinguishing split reruns. Record commands,
versions, screenshots, limitations and outcomes in the
[release deliverables](../stages/15-release-acceptance.md).

Production live validation remains separate and requires explicit approval.
Use the deployed browser and configured model across multiple replies within
the approved total and per-turn limits. Verify both real tools, legal updates,
continued play, commentary accuracy, voice and privacy by inspection. Record
sanitized results and usage separately from simulations, preflight and the
single successful prototype sample. Never transfer unused live authorization.
