# Chesscape architecture

## Repository and browser

Keep one repository with a TypeScript, React and Vite application in `web/`, a Python FastAPI service in `server/`, and shared roster data and chess test positions in `shared/`. Treat the [approved mockups](design/mockups.html) and [roster artwork](design/agents.html) as the visual references. Each mode owns its activity and controls. A shared board renders pieces, coordinates and evaluation badges from square identifiers, so flipping the board changes only its presentation.

Use chess.js for legal moves, promotion, history and game outcomes. Open Board’s free-placement mode keeps its own square map and permits relocation to empty squares. Preserve the last legal game when entering free placement. Returning to legal play can restore that game. Vision needs only square coordinates and orientation. Puzzles replay an initial position and solution moves from a bundled, rating-indexed subset of the Lichess CC0 export. [chess.js](https://github.com/jhlywa/chess.js) · [Lichess puzzle format and license](https://database.lichess.org/#puzzles)

Run the lite single-thread WebAssembly build of Stockfish in a Web Worker. Apply a bounded search to legal positions and compare the best and played moves from the mover’s perspective, handling mate scores separately. A local classification table maps score loss to the approved symbols. Identify book moves by matching position and move against bundled opening data. Discard late results after navigation or a position change. Package the engine license and matching source with the release. [Stockfish.js builds](https://github.com/nmrugg/stockfish.js)

## Offline use and saved activity

A service worker precaches a versioned manifest covering the application, artwork, fonts, puzzles, opening data and engine files. Signal offline readiness once the full cache succeeds. Keep the previous release usable during an interrupted update. Store small, versioned snapshots in localStorage under a separate key per mode, including the Agent game’s committed move history. Validate snapshots on load and expose a clear action for each activity. Resetting saved progress preserves downloaded assets.

## Agent turns and deployment

The public demo serves static files over HTTPS and exposes roster browsing with a self-hosting explanation. Self-hosting adds the Python service under the same origin at `/api/`. A deployment setting enables Agent play. The operator sets the model and credentials in the server environment. The default self-hosted listener is loopback. The service runs without accounts, sessions or a database.

Each `POST /api/v1/agent-move` supplies the Agent ID, Agent color and complete UCI move history from the standard starting position. python-chess replays the history, rejects illegal moves, and checks turn and game outcome. The server selects the roster policy and supplies PydanticAI tools for legality, move options and optional native Stockfish analysis. Difficulty controls tool availability, search budget and option count. The model chooses the final move. Verify it against the reconstructed board and allow bounded retries. Return an error if no legal choice arrives. [python-chess](https://python-chess.readthedocs.io/en/latest/) · [PydanticAI function tools](https://ai.pydantic.dev/tools/)

Stream newline-delimited JSON over the POST response. Optional activity records contain only allowlisted tool labels and phases emitted by actual invocations. A terminal record carries the selected UCI move or a typed failure. The browser commits a legal response only while its originating request and position are current. A disconnect leaves the prior history available for retry.

## Verification

Run TypeScript checks, Vitest and pytest in CI. Replay shared fixtures in both chess libraries for castling, en passant, promotion, repetition and terminal positions. Test score classification with fixed engine outputs. Exercise Agent budgets, event redaction and rejected model choices using a scripted model. Smoke-test the packaged browser and native engines. Use Playwright at desktop and mobile sizes to check board orientation, controls and roster presentation against the designs. Reload offline after caching, resume and clear each mode, and verify that only self-hosted Agent play calls the API.
