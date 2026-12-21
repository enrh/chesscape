# Chesscape browser

Use Node 24. From this directory run `npm ci`, `npm run check`, `npm test`, `npm run build`, then `npm run e2e`. The browser suite serves the production artifact on loopback port 4317. Set TEST_PORT for another port, TEST_BASE_URL to test an existing server (include the deployment path and trailing slash), TEST_OUTPUT_DIR for Playwright artifacts, BUILD_DIR for build and preview, or CHROMIUM_PATH for a different Chromium executable.

## Mode integration

Export a default React component from src/modes/{open,vision,puzzles,agents}/index.tsx. The shell supplies navigation and the title, then mounts the current component. Render a .layout with a Board and an aside. Dispose outstanding work on unmount. Read BoardProps in src/board/index.tsx for selection and movement callbacks, orientation, targets, last UCI move and optional quality symbol. src/chess supplies replay(moves, fen?), canonical applyMove, outcome and pieceMap. storageKey(mode) scopes a record or Web Lock to the hosting path. readRecord(mode, validate) isolates JSON or replay failures.

npm ci and build copy approved design assets to public/assets. Put a mode-owned .mjs in scripts/hooks/prepare, scripts/hooks/check or scripts/hooks/postbuild to register a deterministic asset, validation or distribution step. Hooks run in filename order with frontend as the working directory. Place unit tests under src as *.test.ts[x] and browser tests under e2e as *.spec.ts. Run npm run prepare after adding an asset hook during development.

To supply local move evaluation, export evaluate from src/evaluation/index.ts. The caller passes {fen, moves, move, revision, signal}, where moves excludes the committed move. Return a promise of {revision, quality}, where quality is a classification or null. The controller aborts prior work and only displays a matching revision. The stockfish 19.0.2 npm package includes the engine assets for deterministic local packaging.

## Static release

Publish the entire build directory at an HTTPS directory URL with a trailing slash (loopback HTTP also supports service workers). Preserve the filenames, archive MIME types and relative directory structure. Wait for “Ready for offline use” before disconnecting. Installation verifies the release inventory, including unvisited modes. Keep existing tabs open to use their installed version. Close them to activate a waiting update. After browser storage eviction, reload online to install again.

The postbuild step uses GNU tar and gzip. It verifies the vendored upstream Stockfish.js v19.0.2 source archive from codeload.github.com/nmrugg/stockfish.js/tar.gz/refs/tags/v19.0.2, extracts the original neural network from the verified npm WASM memory and assembles the matching archive with normalized metadata. Keep each published version, its notices and its matching source download together at a stable release URL. Retain free access to the matching source for as long as its object code is offered under GPLv3 section 6(d), including previously available binary releases you continue to serve. Server image redistribution requires separate corresponding sources and notices as described in deploy/README.md.
