# Chesscape

Status: ready-for-agent

## Problem Statement

Players want short practice sessions and character games without losing their place when they switch activities or the connection drops.

## Solution

Offer four saved activities in one responsive application. Keep the board and practice modes usable offline after installation. Add games to the bundled roster when a compatible API responds.

## User Stories

1. As a new player, I want to open directly onto a playable board so that I can start immediately.
2. As a returning player, I want to resume my last tab and clear activities individually so that other progress survives.
3. As a keyboard or touch player, I want a readable board with accessible controls so that I can play on either screen size.
4. As a local player, I want standard rules, promotion and outcomes so that I can play a complete game.
5. As an explorer, I want to move freely to empty squares so that I can experiment and restore my game.
6. As a learner, I want to flip the board and toggle coordinates and move quality where applicable so that I control my aids.
7. As a Vision player, I want untimed targets from a chosen or random side so that I can practice consistently.
8. As a returning learner, I want misses and first-try solves remembered so that my score stays accurate.
9. As a puzzle solver, I want a challenge near my rating with setup applied so that I face the decision immediately.
10. As a solver, I want retries, automatic replies and a retained finish so that I can study the line.
11. As a visitor, I want to browse all twelve illustrated Agents offline so that I can compare opponents.
12. As a player, I want to play any available Agent and confirm replacement so that I control my saved game.
13. As a curious player, I want independent commentary and tool displays so that I can follow play without spoilers.
14. As a player, I want to retry a failed Agent turn so that my last move stands.
15. As a returning player, I want to resume by name after an outage so that no move request happens without me.
16. As an operator, I want to serve the same build on Pages and in Compose so that only my API needs provider access.

## Implementation Decisions

- Follow the [brief](../../INITIAL.md), [direction](../../docs/brainstorming.md), [discovery](../../docs/discovery.md) and [glossary](../../GLOSSARY.md).
- Preserve the [identity](../../docs/design/identity.html), [layouts](../../docs/design/wireframes.html), [states and pieces](../../docs/design/mockups.html) and [characters](../../docs/design/agents.html).
- Use the [architecture](../../docs/architecture.md) for browser records, replay, local Stockfish and [one static application](../../docs/adr/0001-one-static-application.md).
- Extend the [verified prototype](../../prototypes/agent-play/README.md) to the full [contract](../../CONTRACT.md). The model selects from legal moves. [Commit once](../../docs/adr/0002-agent-turns.md) after clean completion against the same pending history.

## Testing Decisions

Check observable behavior through the production browser and API on Pages-style hosting and Compose. Follow the [verification boundaries](../../docs/architecture.md#verification-boundaries) for Vitest replay and transitions, shared wire fixtures and offline Python route tests using the prototype's FunctionModel and real native engine. Exercise real WASM and both recovery paths in Playwright. Record separately authorized production play apart from simulations.

## Out of Scope

Accounts, server saves, multiple saved Agent games, automatic turn retries and calibrated Elo.

## Further Notes

All work awaits [stop 2](../../RUNBOOK.md#stop-2-before-implementation). [Production live validation](../../stages/15-release-acceptance.md#live-validation) needs separate authorization.
