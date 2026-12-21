# Chesscape

Status: ready-for-agent

## Problem Statement

I want to share a board, practise and play distinctive opponents on my phone or computer. Losing connectivity should leave my practice available and my game intact. I need control over requests that could cost money.

## Solution

Open directly into a playable board. Keep four independent activities on this device. Bundle practice and the illustrated roster for offline use after download. Enable games when a compatible self-hosted API responds.

## User Stories

1. As a player, I want to start in validated play so that two people can share a game.
2. As a player, I want to see legal targets and promotion choices so that I can move confidently.
3. As a player, I want motion, last-move marks and notation so that I can follow play.
4. As a player, I want to flip the board and toggle coordinates so that I can play from either side.
5. As a keyboard or touch user, I want readable controls and feedback so that I can play on either device.
6. As an explorer, I want free movement so that I can reposition either side on empty squares.
7. As an explorer, I want to restore my paused game or keep exploring so that edits never silently replace history.
8. As a learner, I want optional local grades with Book priority so that I can assess my moves.
9. As a Vision player, I want a fixed or randomized starting side so that I can practise both orientations.
10. As a Vision player, I want a contrasting target, retries and accuracy so that I can track progress.
11. As a solver, I want puzzles near my rating with setup complete so that I can start immediately.
12. As a solver, I want retries, automatic replies and credit for any immediate mate so that a valid finish counts.
13. As a returning player, I want to resume each activity so that switching modes preserves progress.
14. As a player, I want separate reset and clear controls so that I can remove one save and its preferences.
15. As a visitor, I want twelve illustrated profiles with target Elo so that I can compare opponents even offline.
16. As a player, I want to start or resume explicitly so that browsing cannot replace my game.
17. As a player, I want model-selected legal moves and truthful observations so that each Agent plays in character.
18. As a player, I want separate commentary and tool switches so that I can follow real activity without hints.
19. As a player, I want interruptions to preserve my last saved move so that I can retry after recovery.
20. As a player, I want two tabs to coordinate so that they cannot request competing replies.
21. As an operator, I want one client for static and self-hosted play so that restoring the API requires no rebuild.
22. As an operator, I want bounded requests and safe diagnostics so that I can investigate failures privately.

## Implementation Decisions

- Follow the [brief](../../INITIAL.md), [discovery](../../docs/brainstorming.md), [glossary](../../GLOSSARY.md) and [architecture](../../docs/architecture.md). Use the [identity](../../docs/design/identity.html), [wireframes](../../docs/design/wireframes.html), [mockups](../../docs/design/mockups.html) and [character guide](../../docs/design/agents.html).
- Share board rendering, strict replay and worker analysis. Isolate browser records by mode and application path. Keep [free edits separate](../../docs/adr/0001-return-to-validated-play.md).
- Ship [one client](../../docs/adr/0002-one-static-client.md) with local assets and a scoped offline cache. Keep [API traffic](../../CONTRACT.md) uncached. A matching roster establishes reachability alone.
- Hold one browser writer lock across each turn. Save the human move first and [commit a verified reply only after clean EOF](../../docs/adr/0003-agent-turn-commit.md). Require explicit Retry for restored pending turns.
- Reuse the [prototype](../../prototypes/agent-play/README.md) adapter and real tools. Correct its inaccurate bishop claims with [verified facts and character phrasing](../../docs/adr/0004-grounded-observations.md).

## Testing Decisions

- Assert visible behavior, wire events and saved outcomes. Exercise identical production files in Playwright under a Pages project path and Compose, including desktop, mobile, real WASM, offline reload, two tabs, interruption and recovery.
- Share replay fixtures between Node and Python. Cover mode transitions, all puzzle lines, grade boundaries and hostile stream chunking deterministically.
- Extend [preflight](../../PREFLIGHT.md) tests for rendered service mappings. Follow the prototype's scripted PydanticAI tests with real native Stockfish, provider access disabled, through the production HTTP boundary.

## Out of Scope

Accounts, server saves, calibrated Elo, remote practice dependencies, automatic paid retries and disclosure of candidate lines or private reasoning.

## Further Notes

[Stop 2](../../RUNBOOK.md#stop-2-before-implementation) gates implementation. Only separately authorized [production acceptance](../../stages/15-release-acceptance.md) establishes live play. Keep simulated, preflight, prototype and production evidence separate.

### Parallel assignments after approval

Use up to three builders. Start 01 and 02 independently against the architecture's fixed interfaces. After 01 freezes shared imports and fixtures, prioritize 07 and 05 alongside 06 when 02 is ready. Fill available slots with 03, 04 and then 08 once 07 lands. Assign shared entry points, build scripts and locks to one integrator at a time. Keep feature tests and styles with their owners. Use isolated build outputs for simultaneous checks. Integrate in dependency order, then run 09 and 10 sequentially.

For every ticket follow [implementation review](../../stages/14-orchestrated-implementation.md). Automate the criteria, retain commands, outcomes, review findings and corrections under Comments, and verify fixes before unlocking dependents. Independently review the complete application before release acceptance.
