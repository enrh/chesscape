# 04: Solve and resume rated puzzles

Status: completed

**What to build:** Choose difficulty, solve a line or deliver an immediate mate and move on.

**Blocked by:** 01

**Ownership** — Puzzles mode and scoped styles. Include dedicated automated tests.

**References** — [Spec](../spec.md), [brief](../../../INITIAL.md), [architecture](../../../docs/architecture.md), [discovery](../../../docs/brainstorming.md), [wireframes](../../../docs/design/wireframes.html), [mockups](../../../docs/design/mockups.html)

## Acceptance and validation

- [x] Select nearby ratings with variation on Next. Preserve case-sensitive IDs. Verify architecture SHA-256 and replay all 5,000 supplied lines in Node including promotions. Never fetch replacement data.
- [x] Apply setup once from FEN before initial display and restart, highlight it, orient toward solver and show side, goal and solution rules. Reject misses without changing accepted position. Auto-play recorded responses exactly once. Accept any legal immediate mate, save actual moves and enable Next on solution.
- [x] Test both colors, alternate mate, multi-reply puzzles, difficulty change and restart. Restore difficulty, ID, accepted plies, orientation, preferences and solved state without repeating moves. Check isolated Clear, Flip, coordinates and shared grade service using puzzle history. Exercise desktop/mobile Playwright without API.

## Comments

- 2026-12-21 17:23:49 UTC · 04 · start · build04 assigned Puzzles and dedicated tests. Overlaps 05 and 07 reviews.
- 2026-12-21 17:26:42 UTC · 04 · review · build04 reported 4 Node tests with full corpus, three browser tests. check04 independent review.
- 2026-12-21 17:28:03 UTC · 04 · fix · Coordinator and reviewer passed initial 4+3 tests. Additional CyQ6i walkthrough showed solver move animation skipped before automatic response and stale remaining mate count. Also requested final SAN and access to all 5,000 IDs through the nearest 100-point bands.
- 2026-12-21 17:29:37 UTC · 04 · pass · build04 implemented ordered animation and atomic paired saves, remaining mate count, final SAN and expanded ±50 pools. Coordinator passed 5 Node (all 5000 IDs reachable) and 4 Playwright tests including CyQ6i navigation and reduced motion. See verify-04-corrected.txt.
- 2026-12-21 17:56:04 UTC · 04 · release · Stage 15, run-261221-02, R9bJIV6m. Five Node cases and four browser tests passed. Replayed all 5,000 unchanged lines and checked alternate mate, promotion, setup, automatic reply and reload. Solved haGiN offline on both sizes. Source and redistribution terms still need confirmation.
