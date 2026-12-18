# Orchestrated implementation

With the implementation tickets established, we will begin developing
Chesscape through coordinated delegation. Independent tickets can be developed
in parallel, while dependencies determine the order of subsequent work.

Implementation and code review will use different models to provide an
independent perspective on correctness, quality, and maintainability.

```text
Act exclusively as the orchestration agent throughout implementation.

Read INITIAL.md, AGENTS.md, the approved project documentation,
and all implementation tickets.

Determine the implementation order from ticket dependencies.
Identify independent tickets that can be executed in parallel.

Complete this sequence for every implementation ticket.

- Delegate implementation to a fresh subagent using gpt-6.2-astra
  with medium reasoning effort.
- Provide the ticket, relevant documentation, and integration contracts.
- Require implementation and automated tests for the acceptance criteria.
- Delegate independent code review to a fresh subagent using
  gpt-6.3-astra with high reasoning effort.
- Delegate resolution of review findings to an implementation agent.
- Verify the resulting changes before proceeding.

Coordinate file ownership and dependencies to prevent conflicting
changes between concurrent subagents.

Use the validated Agent play prototype as the reference for
production model integration and provider configuration. Preserve
the approved visual identity, mockups, and character assets.

Maintain implementation tickets throughout execution, recording
implementation progress, review findings, and validation results.

Do not assume that the supplied workspace contains a Git repository.
The maintainer manages Git commits externally.

Keep the supplied workspace as the canonical project workspace.
If temporary isolated workspaces are necessary, integrate their
deliverables and remove them after use. Do not leave duplicate
repositories or generated build artifacts in the project.

After all implementation tickets are integrated, delegate an
independent review of the complete application to a fresh subagent
using gpt-6.3-astra with high reasoning effort.

Resolve consequential review findings through further delegation
and execute the available automated validation.

Continue until all implementation work is complete or a genuine
blocker prevents further progress.

Do not create Git commits or mark unperformed validation as passed.

Report completed tickets, review outcomes, validation results,
and any outstanding work requiring release acceptance.
```

Review the implementation and remaining validation requirements. Do not commit
the application code yet. Implementation and release acceptance will be
included together in the final application commit.
