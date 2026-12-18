# Introduction

Chesscape is a simple chess application that allows users to explore an open
chess board, practice chess vision, solve puzzles, and play against AI agents.

# Execution environment

Verify that Node.js and npm are available in the host environment before
launching Codex from the repository root.

```shell
codex \
  --sandbox workspace-write \
  --ask-for-approval never \
  -c 'sandbox_workspace_write.network_access=true' \
  -c "shell_environment_policy.set.PATH=\"$PATH\""
```

Verify the execution environment before proceeding.

From within Codex,
```
Using default sandbox permissions, verify that both the primary
agent and a fresh subagent can:

- Create and remove a temporary workspace directory.
- Install chess.js@1.4.0 using a fresh npm cache.
- Bind a temporary HTTP server to localhost and retrieve a response.

Disable npm lifecycle scripts and retries.

Do not request elevated permissions. Clean up all temporary
files and processes.
```

Resolve reported environment issues before proceeding with product discovery.

# Agent orchestration

The primary agent is responsible exclusively for orchestration. All engineering
work must be delegated to fresh subagents using the explicitly specified model
and reasoning effort.

The primary agent coordinates execution, verifies deliverables, and reports
results. It must not perform the delegated engineering work itself.

# Pocock skills and Codex

From your command line,
```shell
codex plugin marketplace add mattpocock/skills
codex plugin add mattpocock-skills@mattpocock
```

Once you are in Codex,
```
Delegate this task to a fresh subagent using gpt-6.2-astra
with low reasoning effort.

Have the subagent use $mattpocock-skills:setup-matt-pocock-skills
with the following configuration:

- AGENTS.md as the root agent instruction file.
- Local Markdown issue tracking under .scratch/.
- Default triage labels.
- Single domain context with GLOSSARY.md and docs/adr/.

Do not introduce additional configuration beyond what is necessary
for the skills to operate.

Wait for the subagent to complete and report its deliverables.
```

# Product discovery

Initial product vision is captured in `INITIAL.md`. Discovery should resolve
consequential ambiguities without prematurely defining implementation details.

From within Codex,
```
Delegate this task to a fresh subagent using gpt-6.2-astra
with low reasoning effort.

Have the subagent use $mattpocock-skills:grill-with-docs
and follow these instructions:

Read INITIAL.md and conduct a lightweight product discovery session.

Ask at most five questions in a single round, and only if the answers are
necessary to proceed with design or architecture. If no questions are
necessary, conclude discovery immediately.

Make reasonable decisions independently where they are easily reversible.
Defer implementation details until implementation.

Document only consequential decisions and assumptions. Do not restate
existing requirements or unnecessarily create documents.

Do not modify INITIAL.md or begin implementation.

Wait for the subagent to complete and report its deliverables.
Relay any questions to me without conducting discovery yourself.
```

# Wireframes

With product discovery complete, establish the application layout before
making visual design or implementation decisions.

From within Codex,
```
Delegate this task to a fresh subagent using gpt-6.2-astra
with low reasoning effort.

Have the subagent follow these instructions:

Using INITIAL.md and any discovery documentation, create a standalone
HTML document containing responsive, low-fidelity wireframes for
Chesscape.

Include all four pages, showing both the Agent roster and an active
Agent game on the Agents page.

Demonstrate desktop and mobile layouts, including the placement of
the chess board, navigation, controls, and relevant information.

Use grayscale, simple shapes, and placeholders. Focus exclusively
on layout, hierarchy, and usability rather than visual styling.

Save the wireframes to docs/design/wireframes.html.

Do not introduce application dependencies, implement chess
functionality, or begin building the application itself.

Wait for the subagent to complete and report its deliverables.
```

Open the wireframes in a browser and review them at desktop and mobile sizes.

# Visual mockups

Using the approved wireframes, establish the visual identity of Chesscape
before application development begins.

From within Codex,
```
Delegate this task to a fresh subagent using gpt-6.2-astra
with medium reasoning effort.

Have the subagent follow these instructions:

Read INITIAL.md and docs/design/wireframes.html.

Create responsive, high-fidelity visual mockups based on the
approved wireframes.

Establish a cohesive visual identity, including colors, typography,
spacing, navigation, controls, and chess board styling.

Design and showcase all six chess piece types in both colors.
Demonstrate move evaluation indicators on light and dark squares.

Preserve the approved layout and follow the visual direction
established in INITIAL.md.

Save the mockups to docs/design/mockups.html.

Do not implement chess functionality, introduce application
dependencies, or modify the approved wireframes.

Wait for the subagent to complete and report its deliverables.
```

Open the mockups in a browser and review them at desktop and mobile sizes.

# Agent character design

With the application mockups approved, establish a consistent visual identity
for the Agent roster.

From within Codex,
```
Delegate this task to a fresh subagent using gpt-6.2-astra
with medium reasoning effort.

Have the subagent follow these instructions:

Read the Agent descriptions in INITIAL.md and the approved visual
design in docs/design/mockups.html.

Create original pixel-art avatars and full-body character icons
for all twelve Agents.

Maintain consistent proportions, perspective, rendering style,
and color palette while preserving each Agent's distinctive
visual characteristics.

Save the individual reusable assets under docs/design/assets/agents/.

Create docs/design/agents.html to showcase the complete roster with
each Agent's name, target rating, avatar, and full-body icon.

Do not modify the approved application mockups or begin application
development.

Wait for the subagent to complete and report its deliverables.
```

Open the roster in a browser and review them at desktop and mobile sizes.

# Technical architecture

With the product requirements and visual designs established, define the
technical architecture for Chesscape.

From within Codex,
```
Delegate this task to a fresh subagent using gpt-6.2-astra
with medium reasoning effort.

Have the subagent follow these instructions:

Review INITIAL.md and the approved design artifacts in docs/design/.

Produce a concise technical architecture covering:

- Technology stack and repository structure.
- Frontend and backend responsibilities.
- Chess logic and Stockfish integration.
- Offline functionality and browser-local persistence.
- Agent orchestration, tools, and stateless API contracts.
- Public demonstration and self-hosted deployment.
- Automated testing and validation strategy.

Prefer established technologies, simple architectural boundaries,
and minimal dependencies.

Verify the feasibility of consequential technology choices.
Make reasonable, reversible decisions independently.

Keep the document under 800 words. Avoid duplicating product
requirements or prematurely specifying implementation details.

Save the architecture to docs/architecture.md.

Do not begin implementation or create implementation tickets.

Wait for the subagent to complete and report its deliverables.
```

Review and approve the technical architecture before proceeding to planning.

# Implementation planning

With product requirements, designs, and technical architecture approved,
decompose the project into independently verifiable implementation tickets.

From within Codex,
```
Delegate this task to a fresh subagent using gpt-6.2-astra
with medium reasoning effort.

Have the subagent use $mattpocock-skills:to-tickets and follow
these instructions:

Use INITIAL.md, docs/architecture.md, and the approved design
artifacts to create an implementation plan.

Organize the work into vertical slices that deliver independently
testable functionality.

Each ticket should include:
- Objective and scope.
- Acceptance criteria.
- Testing and validation requirements.
- Dependencies.
- Whether human involvement is required.

Aim for 8 to 12 tickets. Avoid unnecessary decomposition,
documentation duplication, and isolated horizontal layer tasks.

Ensure the first ticket produces a minimal, working application
rather than infrastructure alone.

Save the tickets to the configured local issue tracker.

Do not begin implementation.

Wait for the subagent to complete and report its deliverables.
```

Review tickets and dependencies, and implementation plan before execution.

# Orchestrated implementation

With the implementation plan approved, execute the ticket dependency graph
using delegated agents and isolated Git worktrees.

Clear the current Codex session using `/clear` before proceeding. The
orchestration agent should begin with a fresh context, relying exclusively
on committed repository artifacts rather than previous conversation history.

From within Codex,
```
$mattpocock-skills:implement-spec

Treat INITIAL.md, docs/architecture.md, and the approved design
artifacts as the product specification. Use the existing tickets
in the local issue tracker.

Act exclusively as the orchestration agent. Delegate all hands-on
implementation, debugging, integration, and review work to fresh
subagents.

Use gpt-6.2-astra with medium reasoning effort for implementation
agents and gpt-6.3-astra with medium reasoning effort for independent
code review agents.

Create a separate integration branch and use isolated Git worktrees
for implementation tickets. Respect ticket dependencies and limit
concurrent implementers to three.

Implement and validate the foundation ticket before starting tickets
that depend on it.

Implement, test, review, and commit each ticket within the isolated
branches. Run automated validation following integration.

Resolve routine implementation decisions autonomously. Request
human involvement only for consequential blockers.

Once all tickets are implemented, perform an independent integrated
code review and resolve its findings.

Report validation results accurately, distinguishing passed, failed,
and unexecuted checks.

Do not commit application code to the original branch or merge the
integration branch into it. Preserve the integration branch for
release validation and final approval.
```

Review integrated application and validation before proceeding to release.

# Release acceptance

Before committing the implementation, independently validate the integrated
release candidate.

From within Codex,
```
Delegate this task to a fresh subagent using gpt-6.2-astra
with low reasoning effort.

Have the subagent locate the integrated Chesscape release candidate
and verify the production build and complete automated test suite.

Validate the public static application and self-hosted application,
including offline functionality and desktop and mobile browser tests.

Ensure validation does not depend on previously generated build
artifacts.

Report the exact release candidate path, commands executed, and
validation results. Distinguish passed, failed, and unexecuted checks.

Provide commands for any remaining validation that must be performed
outside the Codex sandbox.

Do not modify application code or create commits.

Wait for the subagent to complete and report its findings.
```

Resolve outstanding release validation issues before accepting implementation.

# Final integration

With release acceptance complete, integrate the validated application into the
original repository while preserving its engineering history.

From within Codex,
```
Delegate this task to a fresh subagent using gpt-6.2-astra
with medium reasoning effort.

Have the subagent locate the original Chesscape repository and
the validated implementation in the integration workspace.

Verify that the original repository retains its existing Git
history and is on the intended branch.

Transfer the validated implementation, including application source,
tests, assets, dependency manifests, configuration, and relevant
documentation and ticket status updates.

Preserve the existing engineering documentation and approved design
artifacts.

Exclude Git metadata, dependency caches, generated build artifacts,
temporary files, test output, and secrets.

Verify that the transferred implementation matches the validated
release candidate. Review the resulting Git diff for unintended
changes and run git diff --check.

Stage all intended changes and create a single commit with the
message "Implement Chesscape".

Do not initialize another repository, rewrite existing history,
merge unrelated histories, or push to a remote.

If Git permissions prevent staging or committing, report the exact
commands to execute from the host terminal.

Wait for the subagent to complete and report the final commit hash,
branch, change summary, and working tree status.
```

Verify the resulting commit and confirm that the repository contains complete
engineering history followed by a single application implementation commit.

## Self-hosted Agent play

The following was written by Codex and may be updated by Codex in the future.

Build the browser from `web/` with `npm ci && npm run build`. From the
repository root, use Python 3.11 or newer in a virtual environment and run:

```sh
python -m pip install -r server/requirements.txt
export CHESSCAPE_AGENT_PLAY=1
export CHESSCAPE_MODEL=openai:gpt-4o-mini
# Optional for OpenAI models: set CHESSCAPE_REASONING_EFFORT to a value
# supported by the configured model, such as low.
# Supply OPENAI_API_KEY through the server environment.
python -m uvicorn server.app:app
```

Open http://127.0.0.1:8000/ and select Agents, then Play Pip. FastAPI serves
the built browser and the Agent API from the same origin and Uvicorn listens on
loopback by default. Supply model credentials only in the server environment.
A reverse proxy can forward the same origin to this listener for a shared
deployment. Agent play requires both the enable flag and a nonempty model
setting. Static hosting and deployments without those settings expose roster
browsing. After the browser shows Ready offline, local modes can reopen without
the server. Agent turns require a connection. The service reconstructs every
turn from the browser’s committed UCI history and uses no database or sessions.
