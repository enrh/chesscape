# 05: Solve rated puzzles

Status: ready-for-agent

Outcome: integrated

**What to build:** Choose a difficulty and solve the supplied puzzles with feedback and persistent progress.

**Blocked by:** [01 Play and resume a standard game](01-standard-game.md)

**Ownership** · Puzzles worker owns mode, dataset tests and provenance text. Integrator wires asset copying. Use a test double for evaluation.

[Stories 2–4, 7, 9](../spec.md#user-stories) · [Architecture](../../../docs/architecture.md#puzzles-and-provenance) · [Mockups](../../../docs/design/mockups.html)

## Acceptance and validation

- [x] Ship unchanged local data. Verify architecture checksum and replay every line of all 5,000 distinct IDs in Vitest. Document apparent CC0 source, limited sample evidence and unresolved full selection provenance.
- [x] Offer 500–2500 targets in 100-point steps starting at 800. Sample within 50 and avoid immediate repeats when possible. Before first display apply move zero to the FEN, highlight it and face the solver. Start answers at index one.
- [x] Keep the board unchanged on wrong answers with feedback. Accept expected moves or immediate mates. Persist answer and scripted reply together, animate sequentially and count a solve once. Resume from the same base. Reset the same puzzle, Next selects another.
- [x] Test selection, alternate mate, wrong answers, paired moves, resume, completion and reset. Verify evaluation defaults off and receives original FEN and prior history including setup exactly once. In browser show IxSSN after e6g7 and solve with h7h8.

## Comments

2026-12-20 22:18:06 UTC · 05 · Started build05 concurrently with build09 and audit08. Owns puzzle code, tests and source notice.

2026-12-20 22:20:37 UTC · 05 · build05 delivered, independent audit05 started. Distribution notice to be included by ticket 10.

2026-12-20 22:23:44 UTC · 05 · audit05 identified repeated error announcements, scripted turn messaging, promotion dismissal, success cue and lack of uninterrupted animation coverage. build05 revised all five.

2026-12-20 22:24:06 UTC · 05 · Integrated after independent audit05 and primary verification. Primary confirmed fixes in index.ts. Fresh build, npm test -- puzzles (4 tests including replay of 5,000 puzzles) and npm run e2e -- puzzles.spec.ts (6) passed. Desktop and mobile rendered with no missing images. Source caveat recorded for 10.

2026-12-20 22:49:39 UTC · 05 · Independent release15 verified deploy/verify passed (exit 0, 22:47:23–22:49:10 UTC). Review found error-colored check beside an intermediate correct answer. Fresh implementation agent fix15feedback assigned.

2026-12-20 22:50:39 UTC · 05 · fix15feedback separated feedback styles and checked computed CSS color in desktop and mobile browsers. Inspected status classes. 4 unit and 6 browser tests passed.

2026-12-20 22:52:17 UTC · 05 · Primary reran all 6 browser cases separately, then in the combined 70-case suite after all corrections. Passed.

2026-12-20 22:58:24 UTC · Stage 15 verification · All 5,000 lines replayed. Real offline solving and contrasting feedback passed. Full dataset provenance remains unverified. [Evidence](../../runs/run261220-01/verification/07-final/run.log)
