# Chesscape

Status: ready-for-agent

The maintainer approved implementation at [stop 2](../../RUNBOOK.md#stop-2-before-implementation). All ten tickets passed [release acceptance](../../docs/release-acceptance.md) in run-261221-03. The status label records the original triage decision.

## Problem Statement

I want to practise chess and play on one familiar board, even without a connection. If an opponent becomes unavailable, I need to know whether my move counted and how to continue.

## Solution

Let players return to four activities in one browser. Keep local play, practice and all twelve profiles available offline after download. Enable games when the stateless API is reachable.

## User Stories

1. As a player, I want to tap, drag or use keys on a phone or desktop so that I can play comfortably.
2. As a player, I want to flip the board, toggle coordinates and follow the last move so that I can orient myself.
3. As a returning player, I want to resume or clear each activity independently so that I control my saved progress.
4. As a local player, I want standard rules, promotion choices, history and results so that I can share a game.
5. As an explorer, I want to move either side freely to empty squares and recover my standard game so that experiments are reversible.
6. As a learner, I want optional local move feedback with book recognition so that I can review moves offline.
7. As a Vision player, I want a contrasting target and stable chosen or random orientation so that I can practise finding squares.
8. As a Vision player, I want feedback, attempts and correct counts so that I can track an untimed session.
9. As a solver, I want rated puzzles set up for my turn so that practice starts immediately.
10. As a solver, I want automatic replies and another try outside the solution line so that I can finish it unaided.
11. As a visitor, I want artwork, style and target Elo for every Agent so that I can compare opponents even on the static demo.
12. As a player, I want to start as White against any available Agent so that I can experience distinct styles.
13. As a player, I want separate commentary and actual tool activity controls so that I can follow the turn without spoilers.
14. As a returning player, I want a named replacement warning so that I keep control of my one saved Agent game.
15. As a disconnected player, I want my last move preserved so that I can Resume and explicitly Retry when service returns.
16. As a player with several tabs, I want one active game owner so that requests and replies cannot double up.
17. As an operator, I want one site for static and self-hosted use with local notices and source links so that I can distribute it and keep provider access on the server.

## Implementation Decisions

- Follow the [brief](../../INITIAL.md), [discovery](../../docs/brainstorming.md), [glossary](../../GLOSSARY.md), [designs](../../docs/design/mockups.html) and [architecture](../../docs/architecture.md). Share the board and legal replay across modes with versioned browser records.
- Preserve the [standard position](../../docs/adr/0002-restore-validated-position.md) and judge [supplied puzzle lines](../../docs/adr/0003-follow-supplied-puzzle-lines.md) independently of local Stockfish.
- [Discover the API at runtime](../../docs/adr/0004-one-static-client.md). Lock [one saved game](../../docs/adr/0001-resume-agent-games.md) across tabs. Save the player move first. Accept one legal [contract](../../CONTRACT.md) result [after clean EOF](../../docs/adr/0005-commit-agent-replies-after-eof.md). The model chooses its move.

## Testing Decisions

Test observable outcomes through the [verification strategy](../../docs/architecture.md#verification-strategy). Use Playwright on both deployments for visual, offline, real worker, stream, recovery and concurrency checks. Use Vitest for board and mode behavior, seeded practice and scripted engine scores. Share replay and wire fixtures with pytest. Extend the [prototype’s](../../prototypes/agent-play/README.md) scripted model and native engine checks at the HTTP boundary. Keep deterministic tests keyless and record authorized production play separately.

## Out of Scope

Accounts, server saves, multiple saved Agent games, automatic paid retries and calibrated Elo claims.

## Further Notes

The prototype showed feasibility in one Rivet turn. The [release stage](../../stages/15-release-acceptance.md) received separate live authorization. [Release acceptance](../../docs/release-acceptance.md) verified recovery after an API interruption and three legal replies in one production game. The second observation described the position before Rivet’s move and sounded stale after it.
