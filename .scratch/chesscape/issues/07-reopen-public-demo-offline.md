# 07 Reopen the public demo offline

Status: ready-for-agent
State: closed

Blocked by: 02 Explore free placement, 03 Practice Vision, 04 Solve rated puzzles, 05 Evaluate Open Board moves, 06 Browse all 12 Agents

## Objective and scope

Package the complete public demo for static HTTPS hosting so a returning player can use every local activity after the initial download.

## Acceptance criteria

- [x] A versioned service worker manifest covers the application, artwork, fonts, puzzle and opening data, and engine files. Indicate offline readiness only after the entire release has cached successfully.
- [x] An interrupted update leaves the previous release usable. Completing an update provides a consistent release across navigation and reload.
- [x] Offline reload supports legal and free Open Board, evaluation, Vision, Puzzles and roster browsing. Clearing each mode preserves cached assets and other modes’ activities.

## Tests and validation

- Run Playwright against a production build. Cache it, disconnect, reopen each mode, resume and clear it, solve a puzzle and obtain an engine result. Check that public browsing never calls the backend.
- Interrupt a new release during precache, reload offline into the previous release, reconnect and verify a successful update.

## Human involvement

No human input required. The approved designs and roster are the acceptance references.

## Comments

The integrated production build passed type checking, 15 unit tests, 24 public desktop and mobile browser tests including interrupted upgrades, 8 server tests and 4 hosted browser tests.

Integrated review verified that partial cache eviction hides offline readiness, reconnecting restores missing assets and readiness, and the repaired asset remains available offline. All 26 public browser checks passed.
