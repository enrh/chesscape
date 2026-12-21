# 01: Play and restore standard Open Board

Status: ready-for-agent

**What to build:** Play a complete game locally and return to it across navigation or reload.

**Blocked by:** None. Requires [stop 2](../../../RUNBOOK.md#stop-2-before-implementation) approval.

**Ownership:** Web scaffold, shared app, board, storage, rules, standard Open Board and test tooling.

See [stories 1–4, 6](../spec.md#user-stories), [architecture](../../../docs/architecture.md#browser-boundaries) and [mockups](../../../docs/design/mockups.html).

## Acceptance and validation

- [x] Use Node 24, npm 11, Vite, React, TypeScript, CSS and chess.js 1.4.0. Lock dependencies including Stockfish.js 19.0.2. Supply relative URLs, dev proxy, stable mode mounts, shared evaluation hook and discoverable asset, validation and test registration. Reserve analysis implementation and badge rendering for 06.
- [x] Match [identity](../../../docs/design/identity.html) and [layouts](../../../docs/design/wireframes.html) including local marks, font, twelve pieces, title alone, panel stacking at 760 px, status and controls. Support named squares, keyboard, touch, focus, announcements, selection, destinations, coordinates, flip, last move and sliding with reduced motion.
- [x] Honor valid hash, then last tab, then Open Board. Validate path-scoped versioned per-mode saves. Clear independently, isolate corrupt saves and warn on in-memory fallback. Never restore transient jobs.
- [x] Replay legal canonical UCI, prompt for all promotions, animate both castling pieces and show turn, recent notation and terminal outcome. Stop at mate before draw checks, stalemate, insufficient material, third occurrence or 100 halfmoves.
- [x] Run Vitest for replay including en passant, invalid moves, draws, reset and storage failures. Run production browser checks at both widths including reload, keyboard, touch and reduced motion.

## Execution record

- Resolved by build01. The shared web contracts are in web/README.md.
- Independent review by audit01 caught pinned en passant repetition, per-key storage failure, destination visibility, repeated promotion announcements and keyboard focus. Worker corrected all five. Coordinator verified regressions.
- Verified npm test (16), npm run build and npm run test:e2e (10) on the production frontend at desktop and mobile widths.

## Comments

- 2026-12-21 14:50 UTC · Assigned to build01 after Stop 2 approval. Parallel with 02.
