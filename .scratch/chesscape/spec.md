# Chesscape

Status: ready-for-agent

## Problem Statement

Players want one place to explore a position, practice, and play a distinctive opponent. Losing connectivity should leave their practice usable and their game intact.

## Solution

Offer four responsive modes in one static application. A privately hosted API enables Agent games with the same frontend. Follow the [brief](../../INITIAL.md) and [approved discovery](../../docs/brainstorming.md).

## User Stories

1. As a player, I want to start on Open Board and return to my last mode so that I can continue quickly.
2. As a player, I want to resume or clear each activity independently so that my other sessions stay intact.
3. As a player, I want touch, pointer and keyboard controls with clear move markers so that I can play on any screen.
4. As a player, I want to flip the board and toggle coordinates so that I can practice from either side.
5. As a casual player, I want legal play, history and outcomes so that I can share a board with a friend.
6. As an explorer, I want free moves and a choice to restore full legal play so that I can experiment safely.
7. As a learner, I want optional Stockfish classifications with opening recognition so that I can assess moves locally.
8. As a Vision learner, I want a stable practice side, color cues and scoring so that I can learn squares.
9. As a solver, I want rated puzzles set up for my move with feedback and retries so that I can train at my level.
10. As a visitor, I want to browse all 12 illustrated Agents without a server so that I can meet each opponent.
11. As a player, I want to challenge any available Agent so that I can face different styles and target strengths.
12. As a player, I want independent commentary and tool activity controls so that I can follow a turn without spoilers.
13. As a player, I want confirmation before replacing my current Agent game so that I avoid accidental loss.
14. As a player, I want named resume and deliberate retry after interruption so that my saved move stands without duplicate requests.
15. As a traveler, I want all three local modes offline after installation so that I can keep practicing.
16. As an operator, I want reproducible static and private deployments so that I can enable play while keeping provider access private.

## Implementation Decisions

- Follow the [architecture](../../docs/architecture.md) for browser modules, shared board and rules, versioned local activity, bundled data, worker analysis and offline cache.
- Apply the [identity](../../docs/design/identity.html), [layouts](../../docs/design/wireframes.html), [mockups](../../docs/design/mockups.html) and [final artwork](../../docs/design/agents.html).
- Use [same-origin readiness](../../docs/adr/0001-agent-availability.md) and the [stateless API](../../CONTRACT.md). Save the player move first. Append one legal model choice and observation only after a complete, current stream. Keep analysis private.

## Testing Decisions

- Test observable behavior in production browser journeys across static, offline and Compose deployments. Exercise actual outage and recovery with a scripted provider.
- Cover rules, puzzles, mode transitions and evaluation through public interfaces. Share replay and stream fixtures across client and API. Extend the [prototype checks](../../prototypes/agent-play/README.md) with scripted model responses and real native Stockfish.
- Keep [release acceptance](../../stages/15-release-acceptance.md) and separately authorized live gameplay distinct from deterministic tests.

## Out of Scope

Accounts, server-side game storage, multiple simultaneous Agent games, automatic turn retries and measured Elo calibration.

## Further Notes

Build approval is pending at [stop 2](../../RUNBOOK.md#stop-2-before-implementation). Tracker readiness grants no implementation or live authorization.

With three worker slots, start [01](issues/01-standard-game.md) and [02](issues/02-api-discovery.md) independently after approval. Prioritize 06, 07 and 08 once unblocked, then take 03–05 and 09 as slots free. The integrator serializes shared entry, build and lock edits as modes land. Run 10 and 11 in parallel when their blockers clear, then 12. Follow [implementation review](../../stages/14-orchestrated-implementation.md) for every ticket and the integrated application. Retain review and validation outcomes under Comments.
