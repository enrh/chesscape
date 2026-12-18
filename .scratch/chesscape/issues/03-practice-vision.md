# 03 Practice Vision

Status: ready-for-agent
State: closed

Blocked by: 01 Play and resume Open Board

## Objective and scope

Provide a Vision activity that asks the player to locate a prompted square on an empty board.

## Acceptance criteria

- [x] Offer white, black and random board orientations. Interpret taps by the displayed orientation and keep the prompt consistent with the board.
- [x] Give feedback for an incorrect square and present a new prompt after a correct answer. Save and resume the current prompt and displayed orientation, including a random choice.
- [x] Clearing Vision resets its activity and preserves Open Board. Match the approved desktop and mobile practice layout.

## Tests and validation

- Exercise corner and central squares in both orientations. Use controlled randomness to exercise both random outcomes. Check wrong and correct answers, reload and independent clearing in the browser.

## Human involvement

No human input required. The approved designs and roster are the acceptance references.

## Comments

Integrated after review. The production build, unit tests and all eight desktop and mobile browser tests passed.
