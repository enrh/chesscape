# Chesscape

Status: complete

## Problem Statement

Players want to explore chess, train and return to unfinished games from a phone or desktop. Losing access to an AI opponent should leave their position safe and their practice tools usable.

## Solution

Offer four modes in one browser app. Keep progress on the device, ship practice materials and opponent profiles with the app, and enable Agent games when a compatible private service is reachable.

## User Stories

1. As a player, I want Open Board on first visit and my last mode on return so I can resume quickly.
2. As a player, I want separate saved activities and controls to reset or clear each so I can start over selectively.
3. As a player, I want a readable board, visible moves and panel feedback so I can follow play with touch, mouse or keyboard.
4. As a local player, I want legal play, promotion and game outcomes so two people can finish a game.
5. As an explorer, I want free edits with a warning before restoring legal play so I can experiment safely.
6. As a learner, I want optional move quality and book indicators so I can review my decisions offline.
7. As a Vision trainee, I want a fixed session orientation, color-matched targets and scoring so I can practice square recognition.
8. As a solver, I want puzzles near my chosen rating with setup and replies played for me so I can focus on my moves.
9. As a solver, I want equivalent immediate checkmates accepted so a winning finish counts.
10. As a visitor, I want all twelve illustrated Agent profiles even offline so I can compare styles and target Elo.
11. As a player, I want to play White against my chosen Agent so I can experience its distinct tactics and personality.
12. As a player, I want independent commentary and tool activity controls so I can follow the game without seeing plans.
13. As a player, I want a pending turn to finish across mode changes so I can practice while waiting.
14. As a player, I want Resume game and explicit Retry after interruptions so I keep my history and control repeat charges.
15. As an operator, I want the same client on static and private hosts so I can enable play without embedding credentials.

## Implementation Decisions

- Follow the [requirements](../../INITIAL.md), [discovery decisions](../../docs/brainstorming.md) and [glossary](../../GLOSSARY.md). Use the [identity](../../docs/design/identity.html), [layouts](../../docs/design/wireframes.html), [states](../../docs/design/mockups.html) and [gallery](../../docs/design/agents.html).
- Use the [architecture](../../docs/architecture.md) for browser replay, storage, Stockfish, offline assets and deployment. Follow [discovery of play availability](../../docs/adr/0002-same-origin-agent-play.md) and [pending turns](../../docs/adr/0001-pending-agent-turns.md).
- Implement the [stateless contract](../../CONTRACT.md) using the [verified experiment](../../prototypes/agent-play/README.md). The model chooses its move. Commit one legal reply only after clean stream completion and matching game, attempt, position and history.

## Testing Decisions

- Assert observable outcomes. Use Vitest for replay, persistence, mode actions and scoring. Share history and stream fixtures with Python unittest, extending the prototype’s scripted provider tests with real tools. Count POSTs and verify unchanged FEN and history on failure.
- Run desktop and mobile Playwright against the production build. Reload disconnected after a cold static subpath visit before opening other modes. Exercise real WASM and stop the private API mid-turn, then recover without rebuilding.
- Separate [implementation automation and review](../../stages/14-orchestrated-implementation.md) from [release evidence](../../stages/15-release-acceptance.md), including separately authorized multi-turn live browser play.

## Out of Scope

Accounts, server-side game storage, public billable play, automatic retries, engine-selected Agent moves and calibrated Elo.

## Further Notes

The maintainer approved discovery at Stop 1 and the designs, implementation plan and start of development at Stop 2. All twelve tickets are complete. The separately authorized final production game passed two consecutive Juno turns on 20 December 2026. The [release acceptance report](../../docs/release-acceptance.md) records the observed moves and commentary, earlier attempts, corrections and remaining coverage limits.
