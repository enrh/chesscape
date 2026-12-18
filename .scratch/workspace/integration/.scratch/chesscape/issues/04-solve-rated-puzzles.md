# 04 Solve rated puzzles

Status: ready-for-agent
State: closed

Blocked by: 01 Play and resume Open Board

## Objective and scope

Let players choose a rating and solve puzzles from a curated, bundled and rating-indexed subset of the Lichess CC0 puzzle export.

## Acceptance criteria

- [x] Present a puzzle from the selected rating range after applying its setup move. Show the solving side and accept the expected legal solution moves with automatic opponent replies.
- [x] An incorrect attempt leaves the puzzle recoverable. Offer retry, next puzzle, flip and coordinates. Mark completion only at the end of the solution.
- [x] Save and resume puzzle identity, rating and progress. Clear only puzzle activity. Include dataset provenance and license in the distribution.

## Tests and validation

- Validate all bundled solution lines by legal replay and cover a multi-reply puzzle, wrong answer, retry, next and rating changes. Exercise mobile controls, mid-line reload and clear with external requests disabled.

## Human involvement

No human input required. The approved designs and roster are the acceptance references.

## Comments

Integrated after review. The production build, unit tests and all eight desktop and mobile browser tests passed.
