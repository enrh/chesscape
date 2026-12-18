# Agent orchestration

Coordinate design and implementation using the primary model and reasoning
effort selected for this session. Delegate engineering tasks to fresh
subagents using the model and reasoning effort specified in each stage.
Verify their deliverables and coordinate their work throughout the run.

Keep implementation tickets and execution logs throughout the run so
the maintainer can evaluate the process and review each milestone.
The maintainer manages Git commits externally. Agents must never initialize
a repository or create commits, including when a skill suggests doing so.

## Reviews and commits

Use a fresh independent reviewer with `gpt-6.3-astra` and high reasoning
effort at each stage. Check the deliverables against the inputs, delegate
corrections and verify revisions before advancing. Open each design HTML
file at desktop and mobile sizes. Include the rendered views in stop 2.

Use the stated project settings for setup. Have the reviewer check the
setup draft, proposed test boundaries and ticket breakdown when the
Pocock skills request confirmation. Treat intermediate approvals as
working decisions. Reserve product direction and authorization to build
for the maintainer at the two stops. Keep each skill within its stage,
even if it suggests moving directly into planning or implementation.

Keep a run record at `.scratch/runs/<run-id>/run.md`. Give each fresh
subagent the relevant inputs and decisions. Record the following.

- Run ID, workspace, unique Compose project names and distinct host ports.
- Provider, model, adapter, effort, authorized checks and limits.
- Local and live results separately, including failures and skipped checks.
- Stage deliverables, commands, reviewers, decisions, approvals and next step.

Keep credentials out of logs and snapshots. At each milestone, save the
reviewed file versions and changed paths under
`.scratch/runs/<run-id>/milestones/` in numbered order. Exclude the run
directory, secrets, caches and builds. Preserve the snapshots for the
maintainer to commit externally. Keep implementation and release acceptance
together for the final commit.

Only the maintainer can approve the two stops. Show requested revisions
again at the same stop. A commit or an answer to a discovery question does
not grant approval. If work is blocked, record the cause and the first
unfinished step. On resumption, verify the evidence and continue from
there. Never skip a stage or mark an unperformed check as passed.
