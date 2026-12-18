# Superpowers brainstorming

Use [obra/superpowers](https://github.com/obra/superpowers) to explore
the product direction before Pocock's `grill-with-docs` session.

```text
Delegate this task to a fresh subagent using gpt-6.2-astra
with medium reasoning effort.

Have the subagent use $superpowers:brainstorming.

Read INITIAL.md, CONTRACT.md, PREFLIGHT.md and the project conventions.
Treat the product requirements and API contract as settled. Agent
play is required. Explore how the four modes fit together, including
the transition between the roster alone and playable Agents as API
availability changes.

Ask only a few short questions that the project documents leave
open. Offer a recommendation with each. Keep the direction provisional
until stop 1, after Pocock discovery.

For consequential open choices, present the viable approaches,
their trade-offs and a recommendation. Distinguish product choices
from technical uncertainties for the Agent play prototype.

Record the chosen direction, assumptions and unresolved questions
in docs/brainstorming.md. Keep it short. Hand it to the next
discovery agent for review.

Leave implementation planning, tickets and application code for later.
Leave INITIAL.md, CONTRACT.md and PREFLIGHT.md unchanged.

Wait for the subagent to complete and report its deliverables.
Relay any decisions requiring my input.
```

Review the proposed direction in `docs/brainstorming.md` before
starting product discovery. Include it in the discovery milestone.
