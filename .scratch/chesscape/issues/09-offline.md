# 09 Static and offline distribution

Status: ready-for-agent

Outcome: Complete · release accepted in run-261221-03

Blocked by: [02 Stateless Agent service](02-service.md), [03 Vision practice](03-vision.md), [04 Rated puzzles](04-puzzles.md), [05 Local move quality](05-evaluation.md), [07 Play and recover one saved Agent game](07-agent-game.md), [08 Self-hosted operation](08-compose.md)

## What to build

Open a project subpath once and later use every local mode, engine and roster offline. Provide accessible notices and matching sources.

**Ownership** — Production asset assembly, service worker, offline status, notices, downloads and static browser tests. Consume the locked backend inventory from 02, verified image metadata and notices from 08 and all mode declarations.

See [stories 1–3, 6–11, 17](../spec.md#user-stories), [ADR 0004](../../../docs/adr/0004-one-static-client.md), [delivery](../../../docs/architecture.md#static-delivery-and-recovery), [distribution](../../../docs/architecture.md#distribution-and-notices) and the [verification strategy](../../../docs/architecture.md#verification-strategy).

## Acceptance and validation

- [x] Serve one relative production artifact at root and a GitHub Pages style trailing-slash project path over loopback or HTTPS. After installation and activation disconnect and reload fragment routes including unvisited modes. Play locally, practise, solve, view all art and label a non-book move with the actual worker offline.
- [x] Inspect versioned caches against build inventory including lazy chunks, icons, fonts, puzzles, profiles, engine and notices. Exclude source archives, API and all POSTs. Never answer API requests from cache or index. Simulate failed update and old tabs, preserving working caches until safe activation and isolating other bases.
- [x] Generate the component inventory, versions, origin links, hashes, licenses, authors, font and chess.js notices, Lichess CC0 credit and supplied checksum, plus backend, native engine and image notices. Preserve local attribution offline.
- [x] Verify both pinned WASM and network hashes. Provide free matching browser engine source, network, scripts, exact toolchain, rebuild instructions and changes if any alongside each release. Download and inspect through local notices. Document retention and server redistribution requirements.

## Comments

- 2026-12-21 20:01:45 UTC · Started after 01–08 integrated. build09 owns offline assembly, notices, corresponding sources, service worker and browser tests. Primary will verify Docker build and recheck published files.

- 2026-12-21 20:04:56 UTC · Primary used classic docker build for api and frontend (09-*-build.log) after local preflight and checked Nginx serves notices and Stockfish archive with build.js, REBUILD.txt and verified network path. Keyless Compose rehearsal with delayed scripted FunctionModel, real native Stockfish, Chromium and run-local turn-check.cjs. Initial harness waited on closed stdin before the first move, interrupted exit 130, stopped stack, fixed input listener. Second run exit 0. One Rivet game 1.e4 a5 2.Nf3 a4 3.Bc4 a3, one append per response, progressive real tool callbacks, three scripted POSTs, zero retries. No real model calls here. Stack down. inspect09 reviewing.

- 2026-12-21 20:06:08 UTC · During packaging Vite preview incorrectly decoded tar.gz downloads. Worker added binary preview handling and CC0 license. inspect09 found broader same-origin controller falsely reporting offline readiness during failed child installation, and final Docker notice globs overriding sensitive exclusions. Fixes and nested regression requested. Interim host and image outputs differed when notices were edited mid-build. Rebuild both from same revision.

- 2026-12-21 20:07:02 UTC · Integrated. inspect09 verified 101 asset hashes and original source plus network and rebuild instructions. Fixed inventory paths, install readiness, failed update test scope and copy allowlists. Worker reported 64 Vitest, tsc, 73 browser tests. Primary reran the two SW and archive Playwright cases, both passed. Classic image f84328a32669 and local dist09 match byte for byte on all 103 files, verified with cmp of SHA-256 manifests. Source SHA-256 996a4ad75a0e14066df55227c9cbead582d75a9d0ce85a70a23d97bd5b9f2a44.

- 2026-12-21 20:24:42 UTC · Stage 15. The releases matched byte for byte. Service worker, offline worker, scope and update checks passed. Static delivery was emulated locally under a project path. Source contents and network were verified without rebuilding Stockfish. [Release evidence](../../../docs/release-acceptance.md)
