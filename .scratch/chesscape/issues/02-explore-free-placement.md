# 02 Explore free placement

Status: ready-for-agent
State: closed

Blocked by: 01 Play and resume Open Board

## Objective and scope

Let a player switch off move validation, rearrange the position and return to the game they were exploring.

## Acceptance criteria

- [x] Entering free placement preserves the last legal position and history. Any piece can relocate to any empty square irrespective of turn or movement rules. Occupied destinations leave both pieces in place.
- [x] Reload restores the free arrangement, orientation and preserved legal game. Switching validation back on restores the legal game and its side to move. Clearing Open Board removes both histories.

## Tests and validation

- Test occupied and empty destinations for both colors, including after flipping. Play a legal move, relocate pieces illegally in free placement, reload, restore the legal game and continue it.

## Human involvement

No human input required. The approved designs and roster are the acceptance references.

## Comments

Integrated after review. The production build, unit tests and all eight desktop and mobile browser tests passed.
