# Implementation planning

Using the approved product requirements, visual designs, and technical
architecture, we will decompose the application into implementation tickets
that can be independently assigned, developed, reviewed, and validated.

```text
Delegate this task to a fresh subagent using gpt-6.3-astra
with medium reasoning effort.

Read INITIAL.md, the product discovery documentation, approved
visual designs, technical exploration, and technical architecture.

Use $mattpocock-skills:to-prd to establish the product specification,
then $mattpocock-skills:to-issues to create implementation tickets
in the configured local Markdown issue tracker.

For current Pocock releases use $mattpocock-skills:to-spec
followed by $mattpocock-skills:to-tickets for those same two tasks.
Keep the specification in .scratch/chesscape/spec.md and individual
tickets under .scratch/chesscape/issues/.

Keep the specification concise. Link to existing documentation
and avoid duplicating it.

Organize implementation into cohesive, independently testable
vertical slices wherever practical.

Include these details in each implementation ticket.

- Objective and scope.
- Relevant requirements and design references.
- Dependencies on other tickets.
- Acceptance criteria and required validation.

Identify opportunities for parallel implementation while
minimizing conflicting changes between subagents.

Ensure the tickets collectively cover the complete application,
including integration, automated testing, deployment, and
live-provider validation.

Use the verified Agent play prototype as a reference for the
corresponding implementation tickets.
Include acceptance criteria for playable Agents with the API,
the bundled roster alone without it, and recovery from an outage
without losing game history.

Avoid unnecessary ticket fragmentation and speculative enhancements.
Mark actionable tickets using the configured triage labels.

Do not begin implementation.

Wait for the subagent to complete and report its deliverables.
```

Review the product specification, implementation tickets and dependencies.
Save the planning milestone and identify the first independent tickets.

**Return to [stop 2 in the runbook](../RUNBOOK.md#stop-2-before-implementation)
and wait for the maintainer's approval.**
