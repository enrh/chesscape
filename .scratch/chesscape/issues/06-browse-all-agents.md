# 06 Browse all 12 Agents

Status: ready-for-agent
State: closed

Blocked by: 01 Play and resume Open Board

## Objective and scope

Deliver the public roster as a standalone browsing experience with all twelve Agents and the approved pixel artwork.

## Acceptance criteria

- [x] Display Pip through Axiom with their specified names and target Elo ratings, avatars, full-body icons, personalities, preferred tactics and weaknesses from a shared roster.
- [x] Selecting an Agent displays its details in the approved roster layout without a board. Explain that playing requires a configured self-hosted instance.
- [x] Restore the selected Agent on reload and clear Agents activity independently. The public roster makes no Agent API requests.

## Tests and validation

- Check each of the twelve identities, ratings and asset pairs against the approved roster. Exercise desktop and mobile selection, reload and clear with the API unavailable and assert zero API calls.

## Human involvement

No human input required. The approved designs and roster are the acceptance references.

## Comments

Validation: Production build passed. Four desktop and mobile roster and artwork checks passed.
