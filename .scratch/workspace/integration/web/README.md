# Run Chesscape

Use Node.js 24 and run these commands from `web/`.

```sh
npm ci
npm run dev
```

Open the local address printed by Vite. Build and verify the production application with the following commands.

```sh
npm run typecheck
npm test
npm run build
npx playwright install chromium
npm run e2e
npm run preview
```

The production files are written to `dist/`.

## Local move evaluation

The release includes the Stockfish.js 17.1 lite single-thread worker, its WebAssembly binary, GPL license and corresponding source archive in `public/stockfish/`. The worker assets come from npm package `stockfish@17.1.0`. The source archive contains upstream revision `602fd7e1a571a2be71f242942db90483731f2a1f` and the matching `nn-9067e33176e8.nnue` network. Upstream documents Emscripten 3.1.7. Use `node build.js --lite --single-threaded --no-split` in the extracted source directory.

Both depth-10 searches use the pre-move position. The second search restricts the root to the played move. Centipawn losses through 10, 50, 100 and 200 grade Excellent, Good, Inaccuracy and Mistake respectively. Larger losses grade Blunder. A bundled opening position and move match takes precedence.

## Static offline release

Serve the complete contents of `dist/` over HTTPS, at the origin root or under a directory ending in a slash. Localhost also supports service workers. Wait for **Ready offline** before disconnecting. The build embeds a content-hashed asset manifest in `sw.js`, including the bundled puzzle and opening data, all portraits and the playable engine. Text uses system fonts. The engine source archive is available as a separate download.

When publishing an update, deploy the assets before the new worker. The browser checks each file against its release hash. The previous release serves open tabs until the complete replacement is installed and those tabs close. Reopening the demo then activates the new release.
