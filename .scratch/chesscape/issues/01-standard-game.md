# 01: Play and resume a standard game

Status: ready-for-agent

Outcome: integrated

**What to build:** Deliver a runnable responsive Open Board and shared browser contracts.

**Blocked by:** None (can start immediately after build approval)

**Ownership** · Integrator owns shell, board, rules, shared fixtures, frontend lock and build. Serialize shared registration and asset changes as each mode lands.

[Stories 1–5](../spec.md#user-stories) · [Architecture](../../../docs/architecture.md#component-boundaries) · [Identity](../../../docs/design/identity.html) · [Wireframes](../../../docs/design/wireframes.html) · [Mockups](../../../docs/design/mockups.html)

## Acceptance and validation

- [x] Build relative output with locked Node 24 npm dependencies, Vite, strict TypeScript and native controls. Provide Vitest and production Playwright commands. Publish mode registration, scoped storage, abort, board, rules and evaluation hooks, sample state and shared replay and HTTP stream fixtures for 05–09.
- [x] Honor valid hashes, saved mode and first-visit Open Board in order. Dispose previous work. Restore validated versioned activity per base and mode. Preserve options on reset, clear only that activity and its options, isolate corruption and warn on save failure while retaining in-memory state.
- [x] Use approved branding, all twelve piece SVGs, title alone, panel on right and below at 820 px or less. Support coordinates on by default, flip, named squares, selection, distinct moves and captures, both last squares, slides including castling rook, reduced motion, panel announcements and SAN history.
- [x] Test chess.js exact legal UCI and immutable rejection including null moves, all promotion choices before commit, en passant, castling, mate priority, stalemate, insufficient material, current threefold and 100 halfmoves. Reject further play. Share ending cases with Python.
- [x] Run desktop and mobile browser games using tap, click, pointer drag, arrow keys, Enter, Space and Escape. Check geometry, focus, reload, reset and clear. Exercise storage failures and route disposal in Vitest.

## Comments

2026-12-20 22:06:09 UTC · 01 · Started build01. Tickets 01 and 02 overlap.

2026-12-20 22:10:30 UTC · 01 · Independent audit01 started on the shared board, app and tests while build01 finishes its validation.

2026-12-20 22:11:33 UTC · 01 · Original worker fixed keyboard focus loss. Primary confirmed initial build and 12 unit and 6 initial browser cases. audit01 identified pinned en passant repetition, fast evaluation interrupting animations, capture ring collision and en passant marking. Pending fixes by build01.

2026-12-20 22:13:04 UTC · 01 · Integrated after independent audit01 and primary verification. build01 fixed the reviewed draw discrepancy, capture indicators, animation, multi-pointer input, promotion focus and accessible status/selection. Primary inspected changes and reran frontend npm run build, npm test -- standard and npm run e2e -- standard.spec.ts, passing 13 unit and 16 desktop/mobile cases. position.captures carries legal capture UCIs.

2026-12-20 22:42:45 UTC · 01 · Whole application review found Back from Vision to the initial hashless entry rerendered Vision. Assigned fix14client to retain the initial mode in browser history.

2026-12-20 22:43:58 UTC · 01 · whole14 also found clipped Cancel in the promotion row at 320 and 821 pixels. Assigned layout and regression coverage to fix14client.

2026-12-20 22:44:55 UTC · 01 · fix14client pinned initial history entries and wrapped promotions. Build, 87 unit and 58 targeted desktop/mobile checks passed (worker). Primary full verification started.

2026-12-20 22:53:26 UTC · 01 · Supplemental release15 pointer test found accent-colored text on a matching accent background on Next puzzle, Restore position and Replace and play. Assigned fresh fix15hover to correct shared styles and test computed contrast.

2026-12-20 22:54:06 UTC · 01 · fix15hover protected primary and chosen button states and keyboard focus. Primary independently reran both contrast tests in desktop and mobile Chromium. Both passed with text and SVG contrast across all four modes.

2026-12-20 22:58:24 UTC · Stage 15 verification · Standard play, special moves, promotion geometry, history navigation, persistence and hover contrast passed. [Evidence](../../runs/run261220-01/verification/07-final/run.log)
