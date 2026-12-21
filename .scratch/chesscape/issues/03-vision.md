# 03: Practise square recognition

Status: completed

**What to build:** Find squares repeatedly from a chosen perspective and resume the session.

**Blocked by:** 01

**Ownership** — Vision mode and scoped styles. Include dedicated automated tests.

**References** — [Spec](../spec.md), [brief](../../../INITIAL.md), [architecture](../../../docs/architecture.md), [discovery](../../../docs/brainstorming.md), [wireframes](../../../docs/design/wireframes.html), [mockups](../../../docs/design/mockups.html)

## Acceptance and validation

- [x] Show an empty board with coordinates initially hidden. Present a large black or white tile matching the target square with contrasting text. Keep all feedback and controls in the panel.
- [x] Test White, Black and deterministic Random on new session. Only Flip changes orientation mid-session. Count attempts, retain target on misses, advance to a different target on hits and display hits and accuracy safely at zero attempts.
- [x] Verify with Node and desktop/mobile Playwright including keyboard and touch, both square colors, coordinates, Reset, navigation, reload preserving preference, orientation, target, feedback and score, isolated Clear and operation without API.

## Comments

- 2026-12-21 17:25:06 UTC · 03 · start · build03 assigned Vision implementation and tests. Overlaps build04 and build07 corrections.
- 2026-12-21 17:28:03 UTC · 03 · review · build03 finished Vision. Initial three Node and two browser tests passed, storage tests added at handoff.
- 2026-12-21 17:29:37 UTC · 03 · fix · check03 identified missing actual side display in Random sessions and active-side focus ring with no contrast. build03 correcting and adding coverage.
- 2026-12-21 17:30:22 UTC · 03 · pass · Corrected selected button contrast and label tied to current orientation. Coordinator verified code and reran node --test tests/vision.test.mjs and test_vision_browser.py. 3+3 passed including keyboard, touch, blocked writes and restore (verify-03-corrected.txt).
- 2026-12-21 17:56:04 UTC · 03 · release · Stage 15, run-261221-02, R9bJIV6m. Three Node and three browser cases passed. Verified single Random orientation per session, both target colors, score and restore, keyboard and touch. Solved a target offline on both sizes from the extracted package.
