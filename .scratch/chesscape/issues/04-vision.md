# 04: Practice Vision

Status: ready-for-agent

Outcome: integrated

**What to build:** Practice square identification on an empty board from a stable perspective.

**Blocked by:** [01 Play and resume a standard game](01-standard-game.md)

**Ownership** · Vision worker owns this mode and tests. Register through the integrator.

[Stories 2–4, 8](../spec.md#user-stories) · [Architecture](../../../docs/architecture.md#board-and-activity) · [Mockups](../../../docs/design/mockups.html) · [Wireframes](../../../docs/design/wireframes.html)

## Acceptance and validation

- [x] Show a large contrasting target on its true square color. Support White, Black and Random selected once per session. Keep orientation through answers and allow manual flip.
- [x] Count attempts and hits, report the last answer, advance after each answer and restore all session fields. Support coordinates, End session and Clear activity. Never analyze or contact the API.
- [x] Control randomness in Vitest to test both orientations, colors and correct and incorrect answers. Verify keyboard and touch, navigation, reload, end and clear in browser.

## Comments

2026-12-20 22:23:44 UTC · 04 · Started build04 concurrently with build03 and audit09.

2026-12-20 22:25:20 UTC · 04 · build04 finished. audit04 started with 03 and 09 being corrected.

2026-12-20 22:26:19 UTC · 04 · Primary reran build, 3 Vitest and 2 Playwright cases and checked rendered target colors and layout. audit04 reproduced corrupt storage causing a blank board due to extra targets and an API matcher gap. Delegated to build04.

2026-12-20 22:26:54 UTC · 04 · Integrated after independent audit04 and primary verification. build04 narrowed board inputs, validated scoring and fixed network checks. Primary verified code and repeated build, npm test -- vision (4), npm run e2e -- vision (4 across desktop and mobile), including saved session with unexpected fields.

2026-12-20 22:58:24 UTC · Stage 15 verification · Both orientation choices, stable random practice, score restoration, scoped clear and touch and keyboard answers passed. [Evidence](../../runs/run261220-01/verification/07-final/run.log)
