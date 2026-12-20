# 01: Remember mode and activity

Status: complete

**Blocked by:** None (can start after stop 2 approval)

**What to build:** Open the right mode in a responsive shell and preserve each activity independently.

**Ownership:** Integrator owns app root, navigation, registration, storage, shared interfaces, all dependency manifests and locks, build and asset staging.

**References:** [Stories 1–3, 15](../spec.md#user-stories), [requirements](../../../INITIAL.md), [architecture](../../../docs/architecture.md), [identity](../../../docs/design/identity.html), [wireframes](../../../docs/design/wireframes.html).

## Acceptance and validation

- [x] Use Node 24, React, TypeScript, Vite with relative base, plain CSS and pinned chess.js and Stockfish. Lock Python 3.13 dependencies against the prototype. Stage approved assets, font licenses, engine pair and unchanged puzzle data for development and builds.
- [x] Render the title alone, a desktop panel beside the board and a stacked layout below 801 px. Preserve focus and approved tokens. A valid fragment wins over last mode, then default to Open Board.
- [x] Expose the architecture’s storage, board, replay, mode and injectable evaluate contracts with example states. Keep mode state and pending work alive above navigation. Reserve registration changes for the integrator.
- [x] Scope versioned records by app base and mode. Save committed actions, validate restores with mode validators, isolate corruption, warn on in-memory fallback and distinguish preference-preserving reset from mode-only clear and pending work invalidation.
- [x] Verify clean installs, build and existing preflight tests. Use Vitest and a responsive browser smoke test with sample views for routing, reload, corruption, storage denial, isolation and reset versus clear.

## Comments

- 2026-12-20 04:08 UTC · Fresh implementer `implement01` assigned after approval. Scope covers shared contracts, shell, dependency locks, storage and asset staging.

- 2026-12-20 04:12 UTC · `check01` identified warning placement, fixture routing and stale Clear on storage quota failure. Worker fixed all three and aligned replay outcomes. Reviewer verified revisions. Primary reran `npm test`, `npm run build`, `npm run test:browser` in web (3 Vitest and 2 Chromium checks passed) plus 12 Python checks using isolated locked Python 3.13. Stage assets are generated in web/public and excluded from milestones. Complete.
