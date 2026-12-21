# Chesscape architecture

Build one static frontend and a stateless Python API for Agent turns. The browser owns every activity. Only Agent games need a live connection. The [product brief](../INITIAL.md), [discovery decisions](brainstorming.md) and [wire contract](../CONTRACT.md) govern behavior.

## Integration boundaries

Use native ES modules, DOM controls and CSS Grid. A small Node build copies an allowlist into a clean `dist/`, including the browser ESM distribution of `chess.js@1.4.0` and the local engine below. Pin npm dependencies with a lockfile. There is no application server in the static build. Each row below defines a separate editing area. The paths describe planned source files.

| Owner and paths | Interface |
| --- | --- |
| Shell, `web/index.html`, `web/app.js`, `web/app.css`, `web/storage.js` | Hash routes for Open Board (default), Vision, Puzzles and Agents. Each mode exports `mount(root, services)` returning a cleanup function. Provide per-mode load, save, clear, the board renderer, analysis and bundled profiles. Call cleanup before switching. |
| Shared play, `web/board.*`, `web/rules.js` | Render a position, orientation, coordinates, selection, legal destinations, last move and optional grade. Emit algebraic square activations. Rules take a start position and UCI array, replay strictly and return pieces, side, legal UCI moves, SAN history, FEN and end state. |
| Activities, `web/modes/open/`, `vision/`, `puzzles/`, `agents/` under the same directory | Each owns its panel, state transitions, scoped styles and tests. Keep request and stream logic in the Agents directory. No mode imports another. |
| Analysis, `web/analysis/` | Accept a starting FEN or standard start, moves through the graded ply and abort signal. Resolve to a named grade or unavailable. Never edit game state. |
| API, `chesscape/api.py`, `schemas.py`, `profiles.py` | FastAPI routes, strict Pydantic models, roster projection, replay and NDJSON encoding. Pass an Agent profile, request-local board and action callback to the turn runner. |
| Agent behavior, `chesscape/turn.py`, `observations.py`, existing `provider.py` | Emit real tool actions. Return one validated move and observation or raise a categorized failure. The route owns terminal events. |
| Packaging, `scripts/`, `web/sw.js`, root manifests, Dockerfiles and Compose | Stage local assets, licenses and source downloads. Generate the cache manifest. Serve identical frontend bytes on both hosts. |
| Integration, `tests/` | Shared positions and contract streams, browser tests, deployment checks. Keep feature-specific tests in distinct files. |

Freeze interfaces, fixtures and shell import paths before parallel edits. A single integrator owns changes to shared entry points, locks and build scripts. Keep [design assets](design/assets/agents.json) authoritative. Copy `docs/design/tokens.css` and required `docs/design/assets/` files preserving relative paths. Both frontend and API read the same twelve profile records. The API image needs only the JSON from that directory. Design specimen scripts and prototype services stay outside the application.

## Board and activities

Follow the [identity](design/identity.html), [wireframes](design/wireframes.html), [mockups](design/mockups.html) and [character guide](design/agents.html). Use the signature, local fonts, twelve piece SVGs and all 24 pixel-art images at integer scales. Keep only the title in the heading. Place the panel to the right, stacking below the board at 760 px and narrower. Lead with the prompt or status, then controls and details. Use native buttons with visible focus, keyboard and touch selection, square and piece labels, and live panel feedback.

Map an 8×8 grid to fixed square names in either orientation. Select origin then destination. Show legal moves as dots, captures as rings and selection as a frame. Ask for queen, rook, bishop or knight before committing a promotion. Highlight both endpoints, slide moved pieces including the castling rook, honor reduced motion and remove captured pieces including en passant. Offer Flip and a coordinates toggle on every board. Flip changes presentation only. Reset restarts the current activity. Clear saved activity removes that mode's record and preferences.

For validated play and Agents, rebuild from chronological UCI history at the standard start. Require exact membership in generated legal moves, including lowercase promotion suffixes. Derive SAN and status during replay. Block input after checkmate, stalemate, insufficient material or a draw. Use the same casual automatic draw policy on both sides at three occurrences of the current position or 100 half-moves without pawn move or capture, with mate taking precedence. Test the equivalent python-chess predicates on the current board, excluding claims based on a potential next move.

Use one versioned localStorage record per mode, namespaced by application path. Validate shape, identifiers and replay on restore. Keep invalid saves isolated and offer Clear. Report blocked writes in the panel. Allow practice in memory when persistence fails. Require a successful game save before initiating a paid turn. Keep pending requests, timers, tool activity, selections and worker handles in memory. Invalidate obsolete callbacks on navigation, reset, clear or external storage changes.

- **Open Board** starts with validation on. Save moves and view settings. Free movement uses a separate piece map and last edit. Either color may move to any empty square without captures, turn changes, promotion or evaluation. Preserve the paused game on reload. After edits, offer Restore game or Keep exploring when reenabling validation, per [ADR 1](adr/0001-return-to-validated-play.md).
- **Vision** saves starting-side preference, actual orientation, target, hits, attempts and feedback. Random chooses orientation once per new session. Only Flip changes it mid-session. Show an empty board with coordinates initially hidden. Use a black or white target tile matching square color with contrasting text. Count every attempt, keep the same target on a miss and choose a different target on a hit. Show accuracy with a safe zero-attempt value.
- **Puzzles** saves difficulty, exact case-sensitive ID, accepted plies and solved state. Choose among the nearest ratings, varying the puzzle on Next. Load the supplied FEN and apply `moves[0]` before first display and on restart. Orient initially toward the player now to move. Accept the prescribed move or any legal immediate checkmate. On a miss leave the last accepted position intact. Auto-play the next recorded response if present, then return control. Save the actual line including an alternate mate. Enable Next on solution. Restore by replay without duplicating the setup or automatic response.
- **Agents** saves one game ID, Agent ID, player side (White by default), moves, latest committed observation and view preferences. Commentary and tool visibility are independent. The outstanding side follows from replay. Enter through the roster, confirm before replacing a game and keep profile browsing separate from Resume.

## Local move analysis

Use [Stockfish.js 19.0.2](https://github.com/nmrugg/stockfish.js/releases/tag/v19.0.2) Lite single-threaded as a dedicated classic Worker. The [upstream browser guide](https://github.com/nmrugg/stockfish.js/tree/v19.0.2#browser) describes the adjacent JS and WASM files. This variant avoids cross-origin isolation headers. Serve JavaScript and `application/wasm` locally. The API's native engine is independent.

For the latest accepted chess move with evaluation on, check a small, authored set of exact UCI opening prefixes from standard start first. Include the illustrated Italian Game through `e4 e5 Nf3 Nc6 Bc4 Bc5 c3 Nf6 d4 exd4 cxd4 Bb4+`. Test every prefix by replay. A match always yields Book, even while the worker is unavailable. Avoid inferring book membership from a puzzle FEN or a move alone.

Otherwise initialize UCI, wait for `uciok` and `readyok`, then analyze the position **before** the move twice at depth 10, unrestricted and restricted to the played UCI move via `searchmoves`. Include the relevant history in `position`. Serialize searches through `bestmove`. Use final exact scores from the same mover's perspective. Map forced mate to signed 100,000, clamp centipawn scores inside that range and take `max(0, unrestricted − played)`. This deliberately treats all winning mates alike.

| Loss in centipawns | 0–10 | 11–50 | 51–100 | 101–200 | 201+ |
| --- | --- | --- | --- | --- | --- |
| Product grade | Excellent ! | Good ✓ | Inaccuracy ?! | Mistake ? | Blunder ?? |

These thresholds are display choices. Use the matching token and upper-right symbol, including B for Book, with the grade name in the panel. Hide both when disabled. Cancel or discard stale results by mode, history and generation. Stop and drain a search or terminate the worker before reusing it. On timeout, missing score or worker failure, leave the grade unset and keep play responsive. Never expose engine variations.

## Availability and Agent turns

[ADR 2](adr/0002-one-static-client.md) keeps the client independent of deployment settings. Resolve routes relative to the application directory. On self-hosting proxy them to the exact paths below. Follow [CONTRACT.md](../CONTRACT.md) without additional wire fields.

| Request | Response |
| --- | --- |
| `GET /agents` | Array of 12 profiles, each exactly `id`, `intro` (required, string or null), `name`, integer `elo` and `about`. The ID, name and about fields are strings. |
| `GET /agents/{agent_id}` | Same projection for that ID. Both GETs are provider-free. |
| `POST /agent/{agent_id}/move` | JSON containing only `moves`, the complete ordered array of UCI strings. Success uses HTTP 200 and `application/x-ndjson`. No client-supplied position, prompt or model. |

On Agents entry, show the bundled roster immediately. Probe the list with cache bypass and a short timeout. Accept only a successful JSON response matching every bundled public field by unique ID. Fail closed on static-host HTML, mismatch, failure or timeout. While Agents is visible, recheck periodically (30 seconds), on return to visibility, network recovery and after a transport failure. Ignore superseded probes. Offline or failed checks cancel an in-flight turn and show the browsable roster alone, without board or game controls. Keep the save. A fresh match enables Start and Resume without rebuilding. A roster match says nothing about provider credentials. If a turn fails while the roster still matches, retain the game view and offer Retry.

### One writer for Agent games

Use one exclusive [Web Lock](https://developer.mozilla.org/en-US/docs/Web/API/LockManager/request) per application directory for all changes to the Agents record, including Start, replacement, reset, clear and preferences. Use the same name across games and tabs. Request it with `ifAvailable: true`. If busy, leave state unchanged, send no POST and explain that another tab is using the game. Never queue or steal ownership. If locks are unavailable or denied, keep roster browsing and the saved game intact and explain that play requires Web Locks on HTTPS or localhost. Other modes remain independent.

Inside the lock, reread the saved record and compare it with the version the action targets, including the game ID and history. If stale, refresh the view and require a fresh action. Hold the lock from before saving a human move or initiating Retry through the entire request, validation and final save or abort cleanup. Only the owning tab can update preferences during that turn, within the same lock. To reset or clear in that tab, cancel and finish cleanup before acquiring the lock for the new action. Storage events refresh other tabs without starting requests.

### Turn sequence

1. Persist the legal human move and capture game ID, Agent, side, history and a fresh request token. Permit only one outstanding request. Lock further moves. A newly played human move can initiate the reply. Resume, reload and reconnect never initiate paid requests. A pending reply requires explicit Retry.
2. The API rejects unknown IDs (404), malformed bodies, illegal histories and terminal positions (422) before calling the provider. Reconstruct with python-chess from the standard start, checking every ply. A turn task sends actions to a request-local queue read by a streaming response. Cancel work on disconnect, close the UCI subprocess on every exit and disable proxy buffering and request retries.
3. Check HTTP status and media type. Decode UTF-8 incrementally across arbitrary chunks. Require complete newline-terminated JSON objects, exact fields and types, no blank lines or trailing fragments. A tool event carries only `event=tool`, `tool=legal_moves|stockfish` and `status=started|complete`. Count starts per tool and consume one for each completion. Allow interleaving and zero actions. Reject orphan completions and unfinished actions on a successful result. Show only actual names and statuses. An error may interrupt a tool. The final line is exactly one `event=result` with `move` and complete nonempty `about`, or `event=error` with a string `category`. No subsequent data is valid.
4. Hold any result until clean EOF. Recheck the request token, game identity, side and entire current history against the snapshot, including the saved record. Validate a single canonical legal UCI move. In one save append it and replace the observation, then render and retire the token. Render text as text. Keep the board and move history unchanged on partial data, invalid events, HTTP failures, errors, timeout, cancellation, stale replies, failed save or interruption, even after a result line. See [ADR 3](adr/0003-agent-turn-commit.md).

### Model, tools and commentary

Build on the [validated spike](../prototypes/agent-play/README.md) and [shared adapter](../chesscape/provider.py). Use Python 3.13 slim Bookworm, FastAPI, Uvicorn, python-chess, PydanticAI slim 2.83.0 with OpenAI and Anthropic support and Debian Stockfish at `/usr/games/stockfish`. Lock tested dependency versions. No accounts, sessions, server game storage or mutable user profiles.

Prompt with the selected profile's personality, target Elo, tactics, strategy and weakness, current FEN, side and replayed history. Require both real tools once on successful production turns. The wire parser also accepts contract-valid streams with no tool events. Emit starts on tool entry and completions only after successful execution. Reject missing or repeated calls. `legal_moves` returns all legal UCI choices. `stockfish` runs python-chess UCI analysis with an empty subprocess environment. Keep all results private. Initial tuning preserves the prototype settings for Pip and Axiom.

| Agents | Depth | Model receives |
| --- | --- | --- |
| Pip, Patch, Kite | 3 | Position score only |
| Mica, Rivet, Juno | 6 | Position score only |
| Flint, Nyx, Sable | 9 | Up to two move scores |
| Cipher, Vesper, Axiom | 12 | Up to three move scores |

Report scores from the Agent's perspective. The model chooses from the full legal set. Validate its strict typed output against that set and reject an illegal choice. Never substitute a Stockfish move. Target ratings remain uncalibrated.

Both live prototype observations misplaced bishops, and Pip anticipated castling. Apply [ADR 4](adr/0004-grounded-observations.md). Require a private typed move and focus such as recent piece movement or king safety. After validating the move, replay it on a copy. Use verified recent moves, piece locations, capture flags, check, mate or castling to choose a true observation for that focus. If a specific predicate fails, use an always-verifiable fact about the last piece moved. For example, after the prototype castle Pip could say “Whew! My king just castled.” Never infer that both bishops developed from a single bishop move. Give each Agent distinct phrasing and tactical emphasis. Validate the final 1–240 character observation. Reject failed validation. Send only the completed public observation with the move.

### Provider and failure handling

Select `CHESSCAPE_MODEL=provider:model` and optional `CHESSCAPE_EFFORT` via runtime environment. Leave effort unset when unspecified. Use OpenAIResponsesModel with OPENAI_API_KEY or AnthropicModel with ANTHROPIC_API_KEY. Pass only the selected exported key to the API. Keep model creation lazy so roster reads work without keys. Never fall back to another model. Exclude secrets from builds, client files, logs, snapshots, Compose output and test evidence.

Use the spike's per-turn defaults of 300 seconds overall, 8 provider requests and 8,192 output tokens, with SDK and Agent retries off. Bound each next request by remaining tokens and time. Give the proxy and browser a little longer than the server deadline. Emit a single safe category for streaming failures. Distinguish configuration, authentication, permission, model availability, rate limit, schema, timeout, network, usage, engine, illegal output and application failures. Use fixed user-facing messages. Log only allowlisted diagnostics such as category, status, provider code, exception classes, elapsed time and aggregate token and request counts. Suppress raw SDK errors, tracebacks, prompts, payloads and headers.

## Distribution and offline use

Copy [puzzles.json](../puzzles.json) unchanged. This run found 5,000 unique IDs, ratings 500–2500, legal lines of 2–16 plies, 2,500 starts per player color after setup, 258 promotion moves and 2,166 mating lines. Preserve the input SHA-256 `7a7feadad04e3f32292b4aecddd2c4ff4e3d22b5e228a974549d40e4ac5d03d0` and repeat replay validation at release.

[Lichess's puzzle database](https://database.lichess.org/#puzzles) publishes CC0 exports and describes this first-move convention. The supplied JSON appears derived from Lichess. Replaying public samples [CyQ6i](https://lichess.org/api/puzzle/CyQ6i), [haGiN](https://lichess.org/api/puzzle/haGiN), [G3x6Z](https://lichess.org/api/puzzle/G3x6Z) and [6hXVE](https://lichess.org/api/puzzle/6hXVE) matched FEN and full lines. These checks do not establish the exact export, date, transformations or rights for the whole file. Credit the likely source, distinguish the upstream license from the supplied file's undocumented provenance and record confirmation or remaining uncertainty for the maintainer before public redistribution. Never fetch replacement puzzles during play.

### Engine inputs and notices

Pin the two [v19.0.2 binaries](https://github.com/nmrugg/stockfish.js/releases/tag/v19.0.2), [matching source](https://codeload.github.com/nmrugg/stockfish.js/tar.gz/6ab3d63f7fe06d609b113f1caff2eac039542843) and [Lite network](https://tests.stockfishchess.org/api/nn/nn-61e7af4bb97d.nnue) at build time. Verify these SHA-256 digests before packaging, failing on a mismatch.

| File | SHA-256 |
| --- | --- |
| stockfish-19-lite-single.js | `2ecba87750dc4dbd47085c1975610980f0cedba87ebab2e47a91f43ba5c3404c` |
| stockfish-19-lite-single.wasm | `ee4f115bdb2d32cadf96cada104a05b5ec257d7ad6f57582190b49bc71f096de` |
| Source archive at 6ab3d63f7fe06d609b113f1caff2eac039542843 | `5ac4c607e2e16db3e1a09f1b68c08c5f1f8e9bf0e5ab5a02824bd6d8d947a419` |
| nn-61e7af4bb97d.nnue | `61e7af4bb97d51eeeb25d322916f86513b5cd3a827ce189c98c6e31946f99e5b` |

Provide a visible local notices page with copyright, authors, full [GPLv3 text including §6(d)](https://github.com/nmrugg/stockfish.js/blob/v19.0.2/Copying.txt), equivalent free access to the matching source archive, scripts, network and rebuild instructions for as long as the binaries are offered. Retain the exact unmodified pair. For rebuilding, unpack the archive, place the network in `src/` and use Emscripten 6.0.9 with `npm run build-single-lite` per the [tagged build guide](https://github.com/nmrugg/stockfish.js/tree/v19.0.2#how-do-i-compile-the-engine). Verify distribution bytes independently of any local recompilation. Keep [chess.js notices](https://github.com/jhlywa/chess.js/blob/v1.4.0/LICENSE) and both bundled font licenses. Document third-party rights separately from project licensing. If distributing API images, also provide matching source, notices and build instructions for native Stockfish, [python-chess](https://github.com/niklasf/python-chess#license) and other covered components.

### Static hosting and Compose

Publish only the generated static directory as a [GitHub Pages](https://docs.github.com/en/pages/getting-started-with-github-pages/what-is-github-pages) artifact. Resolve all assets, worker URLs and navigation relative to its project directory. Register a [service worker](https://developer.mozilla.org/en-US/docs/Web/API/Service_Worker_API/Using_Service_Workers) there on HTTPS or localhost. On install cache the complete runtime manifest including index, scripts, styles, fonts, local notices, artwork, profiles, puzzle data, opening lines and the engine pair in a path- and content-versioned cache. Declare offline readiness only after all required files succeed. Keep the previous worker until the new install succeeds and old clients close. Remove only obsolete caches for this path on activation. Map root navigation to cached index. Serve only manifest GETs from cache. Bypass all API routes, especially roster probes, and all POSTs. Source archives can remain separate downloads. Cache upgrades leave activity records intact. Offline use requires a completed first download and retained browser storage.

Compose runs a static web server with same-origin reverse proxy and a separate API service on the project network. Publish both ports on loopback. The web service must start and serve static files even when the API is absent. Resolve the upstream dynamically to support container replacement. Forward NDJSON progressively without caching, compression or transformation. Keep unauthenticated paid access within a trusted deployment. Build both services with allowlisted contexts, no credentials and no persistent server volumes.

For this run, use `.venv/bin/python` for local checks and cached `node:24.16.0-bookworm-slim` for npm and Node tests. Use project `chesscape-run-261221-02`, `WEB_PORT=26221`, `API_PORT=26222`. The host's default address pools were occupied. Recheck availability of `172.31.5.0/24` and use `COMPOSE_FILE=compose.yaml:.scratch/runs/run-261221-02/bridge.yaml` for this run only. Follow [PREFLIGHT.md](../PREFLIGHT.md) before startup. Verify the rendered project and both expected service-to-host mappings, reject missing, duplicate or conflicting ports and inspect configuration without printing secrets. Other runs allocate their own project, ports and any needed subnet. Tear down only this project's resources.

## Validation and release evidence

| Boundary | Required evidence |
| --- | --- |
| Deterministic Node and Python tests | Shared legal and illegal UCI fixtures including castling, en passant, all promotions, draws and terminal positions. Test restore, clear, free edits, fixed Vision randomness, all puzzle lines and alternate mates. Cover grade boundaries, both colors, mate, book priority, aborted searches and actual WASM startup. |
| Agent contract | Scripted PydanticAI responses with provider access disabled, real native Stockfish and all twelve profiles. Verify private tool results, profile projection, strength tiers, truthful observations, failed tool and disconnect cleanup, budgets and redaction. Include the prototype position with Black's bishops still on c8 and f8. |
| Stream consumer | Split UTF-8 and lines across chunks. Test interleaving, no tools, malformed objects, extra keys, orphan completions, multiple or missing terminals, trailing bytes, error, illegal move, stale request, cancellation and interruption after a result. Assert exactly one append on success and byte-for-byte identical history and unchanged board after every failure. |
| Two browser tabs | Open the same pending turn in two pages of one Playwright context. Race Retry against Retry with a delayed stream. Verify one POST, a busy message and no competing writes, including attempts to clear or replace. Confirm one append on success. Repeat with the owner closed midstream. Check the saved history, lock release and explicit Retry before a second POST. Test missing locks separately. |
| Browser and deployment | Run Playwright on the same production files under a Pages-style subpath and Compose. Check desktop and mobile against reviewed views, keyboard, touch, animation and panel states. Exercise all modes, cold and warm loads, offline reload, real grading, 12 portraits and sprites, source downloads and checksums. Interrupt a pending turn, stop and restore the API, confirm roster-only behavior and intact saves, then Resume and Retry without rebuild or automatic POST. Test reachable API with missing key separately. |
| Real provider | After separate stage 15 authorization, run the production Compose deployment from the host with exported credentials. Play multiple consecutive replies in one browser game using `openai:gpt-6-luna`, OpenAIResponsesModel and low effort within approved limits. Verify streamed actions, legal history, factual voice, privacy, timing and usage per turn. Stop at the authorized limit. |

Record exact commands, full-suite exit status, independent reruns, evidence, skipped cases and limitations in the run log and release report. Provide repeatable operating instructions in the self-hosting guide. Separate deterministic results, preflight, two-opponent prototype and production live evidence. Only the production check can satisfy [release acceptance](../stages/15-release-acceptance.md).
