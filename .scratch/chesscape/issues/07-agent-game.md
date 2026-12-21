# 07: Start and resume an Agent game safely

Status: completed

**What to build:** Browse the bundled roster, play a turn and see only a complete legal reply added once.

**Blocked by:** 01

**Ownership** — Agents mode, styles, game record, availability probe, stream consumer and exclusive writer. Use intercepted HTTP independent of 06. Include dedicated automated tests.

**References** — [Spec](../spec.md), [brief](../../../INITIAL.md), [architecture](../../../docs/architecture.md), [wireframes](../../../docs/design/wireframes.html), [mockups](../../../docs/design/mockups.html), [characters](../../../docs/design/agents.html), [prototype](../../../prototypes/agent-play/README.md), [contract](../../../CONTRACT.md), [availability](../../../docs/adr/0002-one-static-client.md), [commit](../../../docs/adr/0003-agent-turn-commit.md)

## Acceptance and validation

- [x] Show all twelve selectable profiles with correct target Elo and portrait and body artwork at integer scales immediately on entry. No board or play controls until a fresh uncached relative GET matches every public field by unique ID. Reject HTML, timeout, failure and mismatch. Browsing leaves the save untouched.
- [x] Enable Start and Resume separately. Confirm replacement, default player to White, preserve game ID, Agent, side, moves, last observation and preferences. Support legal play, promotion, status, terminal states, Flip, Reset, Clear, coordinates, shared evaluation and return to roster. Toggle actual tool activity and commentary independently. Show observations as text.
- [x] Use one application-scoped exclusive nonqueued Web Lock for every mutation. Reread and compare target record inside it. Block stale, busy or denied writes and POSTs visibly. Hold through human save, snapshot, request and commit or abort cleanup. Save failure blocks paid requests. A restored outstanding turn needs explicit Retry.
- [x] Send only complete UCI history to the selected endpoint. Check status and media type, incremental UTF-8, newline framing, exact event schemas and matched tool counts. Accept zero tools or interleaving. Require exactly one terminal and clean EOF. Verify token, game, Agent, side, saved history and legal canonical UCI before atomic move and observation save.
- [x] Test Node fixtures and desktop/mobile Playwright with intercepted streams. Show progress before result. Assert one append on success and unchanged board, observation and byte-identical move history from immediately before POST on invalid, interrupted, stale or failed-save outcomes. Test basic lock exclusion, missing locks and no automatic requests on Resume or reload.

## Comments

- 2026-12-21 17:19:08 UTC · 07 · start · build07 assigned Agents game, roster, stream and lock. Overlaps 05, 06 and 07 after reviews of 01 and 02. Isolated outputs.
- 2026-12-21 17:23:18 UTC · 07 · review · check07 started. Worker delivered first pass and coordinator ran protocol and five browser tests successfully. Pending independent review.
- 2026-12-21 17:24:35 UTC · 07 · fix · build07 complete checks passed (17 Node and 8 browser). check07 found Clear left player side Black, ambiguous replacement copy and failed-save wording. Correcting before 08.
- 2026-12-21 17:25:52 UTC · 07 · pass · build07 corrected all three issues. Coordinator verified code, 17/17 protocol tests and 9/9 intercepted browser tests via node --test tests/agent_protocol.test.mjs and test_agents_game_browser.py (verify-07-final.txt).
- 2026-12-21 17:50:24 UTC · 07 · fix · fullreview14 found that scrolling to Start on small phones left the board behind the sticky header. Assigned repair14 to reset scroll at game/roster transitions and test mobile taps.
- 2026-12-21 17:52:19 UTC · 07 · pass · repair14 corrected mobile transitions and rejected duplicate JSON members, including escaped equivalents. fullreview14 confirmed three phone sizes, valid escaped punctuation and unchanged save on malformed replies. Coordinator passed all 60 Node and 23 targeted browser/design/guard tests on verify-14-reviewed.
- 2026-12-21 17:56:04 UTC · 07 · release · Stage 15, run-261221-02, R9bJIV6m. Nine game tests and three transition tests passed alongside the protocol suite. Verified 12 profiles, small phone navigation, hostile streams and single legal commits. Live game retained one game ID across three consecutive Juno replies. Board, SAN, UCI and commentary matched.
