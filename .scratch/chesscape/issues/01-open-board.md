# 01 Open Board local game

Status: ready-for-agent

Outcome: Complete · release accepted in run-261221-03

Blocked by: None after stop 2

## What to build

Play a complete local game, leave for free exploration and return to the exact standard game.

**Ownership** — Client shell, frontend locks and scripts, board, rules, storage helpers, Open Board and test harness. Establish conventions before handing off to parallel owners.

See [stories 1–5](../spec.md#user-stories), [identity](../../../docs/design/identity.html), [wireframes](../../../docs/design/wireframes.html), [mockups](../../../docs/design/mockups.html), [board and records](../../../docs/architecture.md#board-and-browser-records), [ADR 0002](../../../docs/adr/0002-restore-validated-position.md) and the [verification strategy](../../../docs/architecture.md#verification-strategy).

## Acceptance and validation

- [x] On Node 24 run npm ci, strict type checks, Vitest, Vite production build and Playwright smoke from a clean install. Document commands. Provide automatic fragment route registration, teardown, relative asset copying, mode test discovery and optional evaluation input/output slots per [boundaries](../../../docs/architecture.md#boundaries). Allow mode-owned validation steps without concurrent shell or lock edits.
- [x] At desktop, 800 px and 320 px verify title alone, right then stacked panel, approved marks, tokens, local font and twelve SVG pieces. Test drag, two taps and keyboard after flipping, visible focus, square and piece labels, live status, coordinates, targets, both last squares, sliding including castling rook and reduced motion.
- [x] Replay lower-case UCI in chess.js 1.4.0. Assert numbered SAN, check, en passant, both castles, all four promotion choices and cancel, illegal move immutability, mate priority, stalemate, insufficient material, third occurrence and 100 halfmoves. Reject prospective draws and lock final positions.
- [x] Disable validation. Move either color to empty squares only, including a pawn to the last rank without promotion. Reload, cancel discard, then confirm. Verify restored history, turn, rights and repetition. No free evaluation.
- [x] Exercise path-scoped versioned saves and revisions across navigation and reload. Reset retains preferences. Clear removes only this activity and preferences. Isolate malformed records, offer clear and warn on temporary storage. Verify cancellation on exit.

## Comments

- 2026-12-21 19:41:24 UTC · Started in parallel at 19:41 UTC. build01 owns frontend and build02 owns backend and shared fixtures. No overlapping write paths.

- 2026-12-21 19:43:52 UTC · Independent review by inspect01 began with client sources while test work continued. Primary requested readable formatting and removal of generated package defaults.

- 2026-12-21 19:45:10 UTC · inspect01 reproduced a missed repetition with a pinned en passant pawn, hidden move animations, a false rook slide in free play, right-button drags, flip selection loss and marker collisions. Fixes and regression coverage requested from build01.

- 2026-12-21 19:47:05 UTC · All six code defects verified fixed by inspect01. Primary reran npm run check, npm test (10), npm run build, npm run e2e (11) and checked production preview at 1440/390/320. Independent manual checks verified save isolation, free occupancy, restored special rights, repetition and terminal lock. Further regression tests requested.

- 2026-12-21 19:48:00 UTC · Integrated after review and follow-up. build01 added four browser regression cases, ran check/test/build (10 unit cases) and all 15 Open Board Playwright tests. Primary independently verified all 15 browser tests after revisions. Further shared wiring checks in 05 and 10.

- 2026-12-21 20:24:42 UTC · Stage 15. Open Board and shared rules passed the main browser and parity tests. Touch input worked at 320 px and during an API stop. [Release evidence](../../../docs/release-acceptance.md)
