# 03 Vision practice

Status: ready-for-agent

Outcome: Complete · release accepted in run-261221-03

Blocked by: [01 Open Board local game](01-open-board.md)

## What to build

Practise locating squares with stable orientation and immediate score feedback.

**Ownership** — Vision mode, its record and tests only. Use 01 registration and input conventions.

See [stories 1–3, 7–8](../spec.md#user-stories), [mockups](../../../docs/design/mockups.html), [records](../../../docs/architecture.md#board-and-browser-records) and the [verification strategy](../../../docs/architecture.md#verification-strategy).

## Acceptance and validation

- [x] Use seeded Vitest cases for White, Black and Random. Start an empty untimed board, sample Random once per session and keep manual flips through guesses and reload.
- [x] Guess incorrectly then correctly. Assert the same target after a miss, a new target on success, 1/2 score, matching high-contrast light and dark coordinate tiles and accessible panel feedback.
- [x] In Playwright check flipped square input and coordinates on phone and desktop. Navigate away and reload to recover score, feedback, target and facing. New session resets counts. Clear removes only Vision including preferences. Verify no API dependency.

## Comments

- 2026-12-21 19:49:21 UTC · Started 19:49 UTC after 01. build03 owns Vision with dedicated unit and browser tests. Concurrent with 04 and 06 under distinct paths.

- 2026-12-21 19:53:21 UTC · inspect03 found ambiguous orientation without coordinates for randomized sessions. build03 correcting and testing flip and reload.

- 2026-12-21 19:54:00 UTC · Integrated. build03 added facing text and regression. Type check, production build, 5 Vision unit tests and 3 Playwright tests passed. Primary previewed 1440/390/320 widths and reran the 3 browser tests on dist03 including coordinates hidden and random flip persistence.

- 2026-12-21 20:24:42 UTC · Stage 15. Vision passed the production browser suite, offline reopening and the stopped-API touch exercise. Random facing is announced even with coordinates hidden. [Release evidence](../../../docs/release-acceptance.md)
