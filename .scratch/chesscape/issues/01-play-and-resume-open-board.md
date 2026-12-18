# 01 Play and resume Open Board

Status: ready-for-agent
State: closed

Blocked by: None (can start immediately)

## Objective and scope

Deliver a runnable React, TypeScript and Vite application where a player can play out a legal game locally on the Open Board from the first release.

## Acceptance criteria

- [x] Render the approved twelve piece variants and square-based board, with the controls alongside it on desktop and in the approved mobile arrangement.
- [x] Use chess.js for legal moves, side to move, castling, en passant, promotion, history and terminal outcomes. A rejected move preserves the position.
- [x] Flip the board, toggle coordinates and reset the game. Restore a valid versioned Open Board snapshot after reload and recover from unreadable data. Clear local activity returns this mode to its defaults.

## Tests and validation

- Document and run the install, development and production build commands. Add TypeScript and Vitest checks in CI and shared positions covering special moves, repetition and terminal games.
- Use Playwright against the built app at desktop and mobile sizes to play, flip, reload and clear a game. Check square identity and compare the resulting board and controls with the approved mockups.

## Human involvement

No human input required. The approved designs and roster are the acceptance references.

## Comments

Integrated after review. TypeScript, seven Vitest checks, the production build, and desktop and mobile Playwright checks passed.
