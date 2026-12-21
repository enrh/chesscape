# Chesscape architecture

The browser owns four activities. It can play local chess, run Vision, solve every supplied puzzle, evaluate moves and show all twelve Agent profiles without a server after the first successful download. The only remote game operation is asking an Agent for one reply. The API reconstructs the position for that request and discards it afterwards. No accounts, sessions, database, server saves or model conversation store are needed.

This is the proposed implementation for [the product direction](brainstorming.md), [INITIAL.md](../INITIAL.md) and [CONTRACT.md](../CONTRACT.md). The [prototype](../prototypes/agent-play/README.md) validated a real HTTP turn after `e2e4 e7e5 g1f3` with `openai:gpt-6-luna`, `OpenAIResponsesModel` and low effort. Rivet used both tools and chose `b8c6`. The observation about development was plausible but generic. That result supports the integration approach. Browser recovery, other opponents, multi-turn play and playing strength still need separate evidence.

## Boundaries

Use Vite, React, strict TypeScript, CSS and [chess.js](https://github.com/jhlywa/chess.js) 1.4.0. Keep the four routes in the URL fragment so direct links work under a static project path. Use plain functions for transitions, React for views and a small controller per mode for storage and asynchronous work. Keep requests out of render and mount effects that might repeat a paid turn.

| Owner | Input and output |
| --- | --- |
| `frontend/src/app` | Mount one mode at a time. Own routing, shared page frame, panel controls, storage helpers and offline status. Dispose the prior mode's pending work on navigation. |
| `frontend/src/chess` | Replay an initial position and UCI moves into a snapshot of pieces, legal UCI moves, side to move, SAN history, last move and outcome. Applying a legal move returns a new snapshot. Reject invalid input without mutation. |
| `frontend/src/board` | Render pieces, orientation, coordinates, selection, targets, last move and optional quality. Emit a square selection or a move intent with origin, destination and optional promotion. The mode decides acceptance. |
| `frontend/src/modes/{open,vision,puzzles,agents}` | Own each mode's record, actions and panel. Receive chess, evaluation and transport results as data. The puzzle loader and roster reader consume local files. |
| `frontend/src/evaluation` | Evaluate a committed ply from its root position, preceding moves and actual UCI move. Return the caller's revision and a quality label or unavailable. |
| `frontend/src/agent-api` | Probe the roster and request a turn with Agent ID, history, cancellation signal and tool callback. Return one complete validated result or a typed failure. Never write game state. |
| `backend` | FastAPI routes own HTTP and strict Pydantic models. A turn function receives a profile, replayed python-chess board and event sink. It owns PydanticAI, tool calls and output validation. Reuse [agent_model.py](../backend/agent_model.py). |

Keep shared wire examples in test fixtures readable by both languages. The build owns dependency locks, static asset copying, service worker manifest and Compose wiring. Mode code consumes these interfaces without editing another mode or the API. The prototype stays independently executable.

## Board and browser records

Follow the [identity](design/identity.html), [wireframes](design/wireframes.html), [mockups](design/mockups.html) and [tokens](design/tokens.css). Reuse the marks, local font, twelve SVG pieces and badge symbols. Keep only the mode title in the heading. The panel goes beside the board and stacks below it at 800 px and narrower. Use native controls, visible focus, keyboard square navigation, square and piece labels and live text for status. Test at 320 px as well as desktop.

Map pointer drag, tap twice and keyboard selection through one square mapping. Flipping changes only that mapping. Display the selected square and legal targets, offer queen, rook, bishop or knight before committing promotion, and allow cancellation. Animate accepted moves including the castling rook, honor reduced motion, and keep both last-move markers visible. A rejected move changes only feedback. Board input is locked during an automatic reply or after a game ends.

Use canonical lower-case UCI including promotion for exact membership checks. Derive SAN and move numbers from replay. Both rules libraries must agree on check, castling, en passant, promotions and terminal states. For casual play, end on mate, stalemate, insufficient material, third occurrence of the current position or 100 halfmoves without a pawn move or capture, with mate taking priority. Check repetitions from full history. Align python-chess explicitly with these automatic draw choices, including `is_repetition(3)` and `is_fifty_moves()`. Never end on a merely prospective claim.

Store one versioned JSON record per mode in localStorage, keyed by site base path and mode. Include preferences, orientation and a revision. Validate shape, ID and replay on load. Isolate invalid records and offer to clear the affected activity. Reset or New keeps preferences. Clear cancels pending work and removes only that mode's record, including preferences. Keep selection, animation, network status and tool progress transient. If storage fails, warn that local activity is temporary. Require a successful save before starting a paid request or showing a returned move.

- **Open Board** starts in standard play. Save moves from the start. Free play uses a separate copy of the piece map and a dirty flag. Either color can relocate to an empty square without captures, promotion, turns or evaluation. Preserve the validated history. Confirm before discarding free edits and restore by replay per [ADR 0002](adr/0002-restore-validated-position.md).
- **Vision** uses an empty board. Save the target, attempts, correct count, feedback, orientation choice and actual facing. Count every guess, keep the target on a miss and choose another on success. A new untimed session resets counts and samples Random once. Manual flip persists. Use the target square's color for its contrasting coordinate tile.
- **Puzzles** saves target rating, puzzle ID, consumed ply count and feedback. Restore only a prefix of the bundled solution line. See below.
- **Agents** saves one game ID, opponent ID, player color, moves and last accepted observation. Start the player as White as shown in the mockups. Derive whose turn is due by replay. Confirm replacement by naming the saved opponent. Save a legal player move immediately, then request a reply only if play continues. A restored game awaiting the Agent offers Retry.

### One active Agent game across tabs

On Start, Resume or a standalone save action such as Clear, acquire one exclusive Web Lock named after the mode's storage key with `ifAvailable: true`. Hold it for the open game's lifetime, including save writes, paid requests and stream validation. A standalone action releases the lock as soon as it finishes. Only the owner can mutate the record, clear it or issue a turn. If another tab holds the lock, stay on the browsable roster and explain that the game is open elsewhere. Let the player explicitly try again after that tab leaves. If locking is unsupported or denied, explain the browser limitation and keep the save read-only, with no paid calls. Local modes remain usable.

Reread the save under the lock on acquisition, before every mutation and before a paid request. Check game ID, revision and history against the expected record, including an expected empty slot. On mismatch discard stale actions, leave the game, refresh the roster and require fresh confirmation for replacement. On leaving the game, page hide, outage or loss of ownership, invalidate pending callbacks and abort the stream before releasing the lock by settling its callback. A restored page must reacquire ownership through Start or Resume. Never steal a lock or queue a deferred paid request.

## Puzzle data

Copy the supplied [puzzles.json](../puzzles.json) unchanged as a static asset. It contains 5,000 distinct IDs, ratings from 500 through 2500 and 24,198 plies. Validate each `{id, fen, moves, rating, themes}` entry at build time, including unique IDs, valid FEN, an even line of at least two plies and legal replay. Select uniformly from positions within 50 points of the chosen target in 100-point steps, widening to the nearest available rating if needed. Avoid the previous ID when possible. Inject the random source for tests.

Apply `moves[0]` to the FEN **before the first render** and face the player to move. For `haGiN`, the first visible board is after `e6d5`, with White to play `d4g7`. Compare each legal player move with the next exact UCI entry. On mismatch leave the board and cursor untouched and say “That move is outside the puzzle line.” On success advance through the next automatic reply if present. Save that whole step together, animate the plies in order and finish at line end. Reload cannot repeat setup or skip a reply. Stockfish never judges completion or reveals the next move. See [ADR 0003](adr/0003-follow-supplied-puzzle-lines.md).

## Local move quality

Run the [Stockfish.js lite single-threaded build](https://github.com/nmrugg/stockfish.js/tree/v19.0.2) in one dedicated Web Worker. Serve the unchanged `stockfish-19-lite-single.js` and matching WASM side by side with JavaScript and `application/wasm` MIME types. This build works without cross-origin isolation headers. It is independent of native Stockfish in the API.

1. On a committed standard move with evaluation enabled, check for an exact opening prefix from the standard start. The two authored Italian and Exchange lines in [agents.json](design/agents.json) are the entire initial book. A match wins over engine scoring. Never infer book moves from puzzle FENs.
2. Otherwise wait for `uciok` and `readyok`. At the same pre-move root, run one unrestricted depth-10 search and one depth-10 search restricted to the played move with `searchmoves`. Read the final exact score for each at `bestmove`. Both scores are from the mover's perspective. Use signed 100,000 for forced mate, prioritizing mate over material. Ignore bounds, missing scores and incomplete searches.
3. Clamp best minus played to zero or higher. Initial centipawn loss bands are Excellent 0–15, Good 16–50, Inaccuracy 51–100, Mistake 101–200 and Blunder above 200. These are adjustable feedback thresholds. Pair symbol and color with a named label in the panel and accessible text. Place the badge at the moved piece's upper right.
4. Serialize searches, discard stale revisions and terminate a busy worker on cancellation or timeout. Clear badges on disable or free play. If loading or analysis fails, keep play available with evaluation unavailable. Never display engine lines.

## Static delivery and recovery

Build one `frontend/dist` with relative URLs. Serve it at the origin root or a trailing-slash project path such as `/chesscape/`. Resolve workers, data, artwork, license links and `./api/` from the app directory. Use HTTPS or loopback for service workers. Pages serves only these static files. Compose serves the same files and routes `./api/` to FastAPI, stripping the prefix. The complete release includes both build targets. See [ADR 0004](adr/0004-one-static-client.md).

Generate a versioned precache list from build output for HTML, JS chunks, CSS, font, icons, chess pieces, all profiles and images, puzzles, engine files and notices. Cache these local GETs during installation, including assets for unvisited modes. Serve navigations to the app directory or its index from the cached index, including offline reloads of all fragment routes. Resolve listed static assets from the matching cache. Mark offline readiness after successful installation and activation. Keep the prior working cache on failed updates. Let old tabs finish before activation and delete only obsolete caches for this app base. Browser eviction or a failed download can require another online load. Exclude API requests, all POSTs and source archives from the precache. Never serve API paths from cache or an HTML fallback.

Use [agents.json](design/agents.json) as the sole profile source in both builds. Preserve the matching relative paths for all 12 portraits and 12 full figures, rendered pixelated as in [the character reference](design/agents.html). Public views can expand profiles while offline. The service projects exactly `id, intro, name, elo, about` for each `AgentInfo`, retaining the required nullable intro. Never replace local art or profile text with a network response.

| Trigger | Browser action |
| --- | --- |
| Enter Agents, regain focus or come online | Show the local roster while reachability is unknown. Fetch `./api/agents` with no cache, a short timeout and no redirects. Require HTTP 200, JSON and all twelve matching public profiles. Ignore stale probes. During play, keep the current board and status during a routine check and on a compatible response. |
| Browser offline or roster probe fails, times out, returns HTML or is incompatible | Abort pending turns, retain the saved game and show only the browsable roster and availability message. Hide the board and **all** play controls, including Resume, Retry and Clear. Repeat the free probe every 30 seconds while Agents is visible, including during play. |
| First compatible roster or recovery from outage | Enable selection and Start. Offer Resume if a save exists. Keep the roster open until the player chooses. Starting, resuming and probing cost no model calls. |
| Valid turn error | The API responded. Keep the saved position open, show safe feedback and offer explicit Retry. |
| Broken, timed-out or invalid response | Preserve history. Recheck reachability. Keep the board with Retry when reachable, otherwise return to the roster. No automatic POST on recovery, refresh or Resume. |

## Stateless Agent service

Follow the [wire contract](../CONTRACT.md) directly on the API port. The proxy only rewrites the path. Use strict models with forbidden extra fields and no response caching.

| Route | Behavior |
| --- | --- |
| `GET /agents` | Return the twelve public profiles in target Elo order. |
| `GET /agents/{agent_id}` | Return the matching profile or 404. Neither GET initializes a model or engine. |
| `POST /agent/{agent_id}/move` | Accept only JSON `{"moves":["e2e4", "e7e5", "g1f3"]}` or the analogous complete UCI history, including an empty list for the start. Unknown ID returns 404. Invalid body shape returns a sanitized 422. Stream accepted requests as HTTP 200 `application/x-ndjson`. |

Replay from `chess.Board()`. Check exact legal UCI membership before every push, rejecting null moves, moves after game over and terminal input with an `invalid_history` event before provider access. The browser supplies no FEN, prompt, profile overrides or engine scores.

### Selecting a move

Adapt the [prototype producer](../prototypes/agent-play/api.py) and [validators](../prototypes/agent-play/protocol.py). Construct a fresh PydanticAI Agent with a typed `{move, about}` output. Supply the history, current FEN, side, last move and the selected profile's name, target Elo, voice, tactics, strategy and common mistake. Ask for an independent legal choice and one brief observation grounded in the current position or recent move. Exclude move notation, squares, plans, variations, private reasoning and tool data. Some authored examples name squares. Use them only to review voice, never as model replies. Apply the stricter notation policy to live commentary.

Every Agent must call `legal_moves` exactly once for the full list. Register and require `stockfish` exactly once where listed below. Its only model-visible output is each leading move and side-to-move score. Bound analysis with python-chess UCI, launch the native engine with a clean environment and close the transport in a finally block. Both tools operate on the same immutable position. Enforce the required calls and reject duplicates, missing completions, or final output before required tool results have been returned to the model.

| Profiles | Native Stockfish budget |
| --- | --- |
| Pip, Patch, Kite, Mica | Legal moves alone |
| Rivet, Juno, Flint, Nyx | Depth 8, up to three lines as in the prototype |
| Sable, Cipher, Vesper, Axiom | Depth 12, up to five lines |

These initial tiers express target strength. The model may choose **any** legal move, including one outside the analysis. Never substitute a server-selected move. Validate the move and require nonblank commentary with letters, up to 240 characters. Reject notation including UCI, castling, squares and SAN candidates. Sanitize failures to `response_validation`. Natural language checks cannot guarantee accuracy or discretion. Assess those in live review.

### Stream and commit

1. Stream UTF-8 JSON objects, one per line terminated by LF. Tool callbacks enqueue only `{"event":"tool","tool":"legal_moves","status":"started"}` or the corresponding `stockfish` and `complete` forms as work actually starts or succeeds. Interleaving is allowed. No synthetic progress, arguments, candidate moves, scores or model token deltas. Cancel the producer on disconnect and clean up its resources.
2. End with exactly one `{"event":"result","move":"b8c6","about":"That knight is eyeing my pawn."}` or `{"event":"error","category":"timeout"}`. These are illustrative fixtures. A failed tool may have a start without a completion on error. Send nothing after the terminal line.
3. Send the paid POST with fetch option `redirect: "error"`. Treat any redirect as a failed request, including 307 and 308 which could otherwise replay the body. The browser incrementally decodes a fetch stream, carrying partial UTF-8 and lines across chunks. Check HTTP status and media type, strict event fields, and one open call per tool. Accept zero or more matching tool pairs before success per CONTRACT.md. Required tool policy belongs on the server. Reject unmatched completions, unfinished calls on success, malformed data, duplicate or trailing events, missing terminal, truncation or read failure. Display only validated tool statuses and plain text. Tool activity and commentary have independent visibility controls.
4. Allow one in-flight request under the exclusive game lock. Snapshot the game ID, opponent, history and request generation. Disable duplicate actions. On clean EOF recheck ownership, reread the save and verify that the request is current, the same game still awaits a reply at that exact history and the staged move is a single legal UCI string. Validate the observation before rendering it. Persist one append with the observation, then publish the new snapshot. Any failure leaves the pre-request history and board intact, **including the player's move**. Invalidate callbacks on abort, navigation, clear, replacement and external save changes. See [ADR 0001](adr/0001-resume-agent-games.md) and [ADR 0005](adr/0005-commit-agent-replies-after-eof.md).

## Operations

Use Python 3.14, pinned FastAPI/Uvicorn, python-chess 1.999, PydanticAI slim 2.83.0 with both provider extras and the system Stockfish executable. Lock transitive versions and record the native engine version. Use the shared preflight adapter for `CHESSCAPE_MODEL=provider:model`. OpenAI uses `OpenAIResponsesModel` with `OPENAI_API_KEY`. Anthropic uses `AnthropicModel` with `ANTHROPIC_API_KEY`. Forward optional `CHESSCAPE_EFFORT` only when specified. Validate provider, model and key presence at turn time. Never switch providers on failure.

Keep the prototype's per-turn deadline of 300 seconds, six model requests and 16,384 cumulative output tokens. Cap each request to the remaining output allowance and disable SDK, validation and proxy retries. Set proxy read and browser deadlines above the server deadline. Map errors to safe categories for configuration, authentication, authorization, connectivity, timeout, rate limiting, model availability, unsupported parameters or tool schema, usage limit, tool execution, response validation, invalid history and application failure. Allowlist diagnostic cause types, integer HTTP statuses, known provider codes and fixed reasons. Suppress raw exceptions, headers, bodies, environment values, tracebacks and request logging. Display generic text for unrecognized categories.

Use a root Compose project with two services on the default bridge. Publish the static Nginx frontend and API on distinct loopback ports. Disable buffering and compression of NDJSON. Resolve the API service by Compose DNS even after recreation and keep the static site usable when the API is down. Bind only to a trusted host because reachable users can incur provider costs. Use shell exports for the selected key in the API container alone. Keep keys out of build arguments, static files, source, tests and logs. Extend the root `.dockerignore` allowlist explicitly for production inputs with classic Docker builds. Exclude local environment files, scratch data and caches.

For local development use Node 24, `npm ci` in `frontend`, the Vite dev server with the same prefix rewrite to the local API, and the Compose API service. Run production browser checks against the built static output. Always use [preflight](../PREFLIGHT.md) from the root with the same exported settings as deployment. For this run the **local** check is

```sh
export COMPOSE_PROJECT_NAME=chesscape-run-261221-03 FRONTEND_PORT=26131 API_PORT=26132
export CHESSCAPE_MODEL=openai:gpt-6-luna CHESSCAPE_EFFORT=low
.venv/bin/python preflight.py --project "$COMPOSE_PROJECT_NAME" \
  --frontend-port "$FRONTEND_PORT" --api-port "$API_PORT" \
  --model "$CHESSCAPE_MODEL" --effort "$CHESSCAPE_EFFORT"
```

Choose a new project and free ports on each run. Stop on any conflict. Check the rendered Compose configuration privately before startup. Keep the same project, ports and files through build, logs and teardown. If automatic address pools are exhausted, check host routes and Docker networks and supply a temporary default-bridge subnet override throughout preflight and operation. The prototype reached the provider on `172.31.5.0/28` after DNS failed on a different subnet. Recheck availability and DNS/TLS without credentials. Never hard-code a host subnet or remove other projects' networks.

## Distribution and notices

Provide an accessible local licenses and sources page in both deployments. Generate a release inventory of shipped components, versions, hashes, origin links, copyright and license texts. Include the [font license](design/assets/RedHatDisplay-LICENSE.txt), chess.js BSD notices and notices for bundled dependencies. Distribute only the reviewed Chesscape artwork and lettering with the site.

- **Puzzles** come from the supplied subset of the [Lichess open puzzle database](https://database.lichess.org/#puzzles), released under [CC0](https://creativecommons.org/publicdomain/zero/1.0/). Architecture review matched all 5,000 IDs, FENs, move sequences, ratings and theme sets against the [export](https://database.lichess.org/lichess_db_puzzle.csv.zst) last modified 2026-12-01. Credit Lichess and identify the supplied file by SHA-256 `7a7feadad04e3f32292b4aecddd2c4ff4e3d22b5e228a974549d40e4ac5d03d0`. Keep the source and attribution with offline data. Do not refresh ratings or fetch a remote dataset at runtime.
- **Browser Stockfish** uses the unmodified [19.0.2 release](https://github.com/nmrugg/stockfish.js/releases/tag/v19.0.2). Ship upstream notices, authors and full licenses alongside the JS/WASM pair. Offer its matching [source tree](https://github.com/nmrugg/stockfish.js/tree/v19.0.2), network, build scripts, toolchain versions and rebuild instructions as free downloads alongside each deployed version, linked directly from the notices. Include any changes and their dates. Retain access for as long as required by [GPLv3 §6(d)](https://github.com/official-stockfish/Stockfish/blob/master/Copying.txt). Test the links in both deployments.
- **Self-hosted software** builds locally from source and locked inputs. Preserve [python-chess GPLv3-or-later](https://github.com/niklasf/python-chess#license), native Stockfish and base image notices. Before redistributing images or other binaries, review license compatibility for the covered work and supply matching corresponding source, including package revisions, patches, networks and build instructions. No prebuilt server image publication is required.

For the browser engine, package the [tagged source archive](https://codeload.github.com/nmrugg/stockfish.js/tar.gz/refs/tags/v19.0.2) with `src/nn-61e7af4bb97d.nnue` and instructions for Emscripten 6.0.9 and `npm run build-single-lite`. The archive alone lacks the network. If the upstream net download is unavailable, the pinned npm WASM contains the original network in initialized linear memory. The following values were checked during architecture review. Verify both hashes before packaging. The offset applies only to this build.

| Input | SHA-256 |
| --- | --- |
| `stockfish-19-lite-single.wasm` | `ee4f115bdb2d32cadf96cada104a05b5ec257d7ad6f57582190b49bc71f096de` |
| Network, 1,166,381 bytes beginning at memory offset 39,600 after applying WASM data segments | `61e7af4bb97d51eeeb25d322916f86513b5cd3a827ce189c98c6e31946f99e5b` |

## Verification strategy

Run the deterministic suite without keys or provider access. Record exact commands, exit status and failing steps. Keep real-provider evidence separate.

| Layer | Required evidence |
| --- | --- |
| Vitest and component tests | Replay special moves and terminal fixtures shared with Python. Check flip, drag, tap, keyboard and promotion, free edits and restoration, per-mode clear, reload, corrupt records and storage failure. Seed Vision and puzzle selection. Replay all puzzle lines, including alternate legal mates and multi-reply reloads. |
| Evaluation | Script UCI scores for both colors, mates, thresholds, book precedence, interruption and stale results. Verify a real worker labels a non-book move offline. |
| Python and wire tests | Use pytest, a scripted PydanticAI FunctionModel and real native Stockfish as in [offline.py](../prototypes/agent-play/offline.py). Verify all profiles, tool tiers, event ordering, model freedom, refusal of illegal histories and missing tools, remaining budgets, cancellation, provider diagnostics and secret redaction. Check adapter selection and omitted effort. |
| Browser stream tests | Split bytes within a character and across lines, combine events, delay EOF after a result and assert zero appends until closure, then exactly one. For error, timeout, disconnect after result, malformed or extra data, illegal or multiple moves, stale replies and unmatched tools, compare board and saved history with the pre-request snapshot. Retry once explicitly and verify one new move. |
| Browser redirect tests | Return 307 and 308 separately from the move route to a counting endpoint. Assert one original POST, zero target requests, no automatic retry and unchanged board and saved history. |
| Two-tab browser tests | In one browser context race two tabs to Resume and Retry the same saved turn. Hold the stream open. Assert one owner and one POST. The other tab cannot clear or replace the save. Close the owner mid-stream, resume in the other tab and verify the same history, no automatic POST and exactly one append after explicit Retry. Also test stale replacement confirmation and unavailable locking. |
| Production browser tests | Use Playwright at desktop and phone sizes. Compare all modes, portraits, figures and badge placements with the references. Serve the same artifact at a static project path and through Compose. Load once, disconnect, reload and enter previously unvisited modes. Inspect requests and caches. Test all twelve opponents with deterministic responses, both display toggles and named replacement. Interrupt a turn, stop the API, verify roster alone and local play, restart and exercise Resume and Retry without rebuilding. Check direct API routes and streamed delivery through the proxy. |
| Live acceptance | With separate maintainer authorization, limits and exported key, run the production stack and play several browser turns through the real adapter. Verify legal replay, real tool activity before completion, one append, continued play and brief, accurate, in-character observations without leaked lines. Record provider, model, adapter, effort, actual calls, failures and skipped checks separately from the readiness receipt and prototype. Any additional comparison sample needs its own budget. |

Record release evidence in `docs/release-acceptance.md` and reproducible build, deployment and real-provider instructions in `docs/self-hosting.md` during acceptance. A short live sample cannot establish calibrated Elo.
