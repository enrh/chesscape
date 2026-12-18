# Product discovery

Initial product vision is captured in `INITIAL.md`. Discovery should resolve
consequential ambiguities without prematurely defining implementation details.

```text
Delegate this task to a fresh subagent using gpt-6.2-astra
with medium reasoning effort.

Have the subagent use $mattpocock-skills:grill-with-docs
for the discovery session.

Read docs/brainstorming.md and CONTRACT.md first. Test the
assumptions from brainstorming against the project requirements.
Carry the proposed direction forward. Avoid repeating questions
that have already been answered. Record consequential terms in
GLOSSARY.md and decisions in docs/adr/ as appropriate.

Read INITIAL.md and conduct a lightweight product discovery session.

Ask at most five questions in a single round, and only if the answers
are necessary to proceed with design or architecture. If no questions
are necessary, conclude discovery immediately.

Make reasonable decisions independently where they are easily reversible.
Identify technical uncertainties that warrant exploratory development.

Document only consequential decisions and assumptions. Do not restate
existing requirements or unnecessarily create documents.

Do not modify INITIAL.md or begin implementation.

Wait for the subagent to complete and report its deliverables.
Relay any questions to me without conducting discovery yourself.
```

Review the decisions and assumptions and save the discovery milestone.

**Return to [stop 1 in the runbook](../RUNBOOK.md#stop-1-after-discovery)
and wait for the maintainer's approval.**
