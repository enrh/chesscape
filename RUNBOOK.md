# Chesscape runbook

Coordinate one run in the supplied workspace as the primary agent.
Read files [INITIAL.md](INITIAL.md), [PREFLIGHT.md](PREFLIGHT.md)
and [CONTRACT.md](CONTRACT.md) before starting. Apply the
[orchestration and review rules](stages/02-agent-orchestration.md)
throughout the run, including the environment checks.

Include Agent play in every run. Build and validate the frontend and
stateless API together. The Agents page must also work without the API
by showing only the bundled roster. Treat this as runtime behavior of
the same application.

Require three separate live checks at stages 01, 07 and 15. If a check
lacks authorization or credentials, report the blocker and resume at
that check once resolved. Never waive Agent play to advance the run.

Open each stage file in order. Follow both its prompt and the
instructions outside the code blocks. Run commands from the repository
root unless the stage specifies another directory. All project paths in
the prompts are relative to that root.

Record progress in `.scratch/runs/<run-id>/run.md`. On resumption, verify
the last completed stage and any required approvals before continuing.
Leave all Git commits to the maintainer. Keep working between the two
approval stops without waiting for a commit.

## Setup and discovery

Verify skill availability in stage 03. Leave plugin installation to the
maintainer. Relay the Superpowers and Pocock questions to the maintainer.
Pass brainstorming answers into discovery to avoid repeated questions.

During stages 05–06, record each Superpowers and Pocock question
that could change the build, the recommended answer (if any), and
the maintainer's actual answer in the run record as you go. Note
when the maintainer accepts the recommendation.

| Stage | Instructions | Deliverable |
| --- | --- | --- |
| 01 | [Execution environment](stages/01-execution-environment.md) | Primary and subagent checks, readiness checker and preflight results |
| 02 | [Agent orchestration](stages/02-agent-orchestration.md) | Run record, review responsibilities and milestone snapshots |
| 03 | [Verify Pocock and Superpowers skills](stages/03-pocock-skills-and-codex.md) | Verified skill availability and planning skill names |
| 04 | [Project setup](stages/04-project-setup.md) | Agent instructions, local tracker, triage labels and domain conventions |
| 05 | [Superpowers brainstorming](stages/05-superpowers-brainstorming.md) | Product direction and open questions in `docs/brainstorming.md` |
| 06 | [Product discovery](stages/06-product-discovery.md) | Decisions, assumptions and technical uncertainties |

## Stop 1. After discovery

**Wait for the maintainer before technical exploration.** Present the
setup and discovery milestones, including `docs/brainstorming.md`, the
decisions and assumptions, any glossary or ADR changes, and the questions
the prototype will test. Include preflight results and the proposed live
smoke test with its provider, model and limits.

Address requested revisions. Record the maintainer's discovery approval
and authorization for the prototype check separately. Once approved and
the required checks are authorized, continue through implementation
planning without another routine pause. Include
[wireframes](stages/09-wireframes.md),
[mockups](stages/10-visual-mockups.md) and
[Agent designs](stages/11-agent-character-design.md) in design reviews.

## Exploration, design and planning

| Stage | Instructions | Deliverable |
| --- | --- | --- |
| 07 | [Technical exploration](stages/07-technical-exploration.md) | Agent play prototype, live smoke test and findings |
| 08 | [Visual identity](stages/08-visual-identity.md) | Palette, logo, icons and `docs/design/identity.html` |
| 09 | [Wireframes](stages/09-wireframes.md) | Desktop and mobile layouts in `docs/design/wireframes.html` |
| 10 | [Visual mockups](stages/10-visual-mockups.md) | Four modes and the full piece set in `docs/design/mockups.html` |
| 11 | [Agent character design](stages/11-agent-character-design.md) | Twelve profiles and reusable artwork in `docs/design/agents.html` |
| 12 | [Technical architecture](stages/12-technical-architecture.md) | Architecture, integration contracts, testing strategy and ADRs |
| 13 | [Implementation planning](stages/13-implementation-planning.md) | Specification, tickets, dependencies and proposed parallel assignments |

## Stop 2. Before implementation

**Wait for the maintainer before assigning any implementation ticket.**
Present the reviewed milestones together.

- Prototype findings, live smoke test evidence and sample commentary.
- Desktop and mobile views of the identity, wireframes, mockups, all
  twelve chess piece variants and all twelve Agent profiles and assets.
- Architecture, ADRs, specs, test strategy and ticket dependencies.
- Proposed parallel assignments, file ownership, integration order and
  the production live test with its provider, model and limits.

Address requested revisions. Obtain explicit approval for the designs,
plan and start of implementation. Record authorization for the
[production live check](stages/15-release-acceptance.md#live-validation)
separately. After build approval, proceed unattended through
implementation, independent review, release acceptance and final
integration. If a required live check lacks authorization, report the
blocker and keep acceptance open.

## Implementation and release

| Stage | Instructions | Deliverable |
| --- | --- | --- |
| 14 | [Orchestrated implementation](stages/14-orchestrated-implementation.md) | Integrated tickets, automated tests and independent reviews |
| 15 | [Release acceptance](stages/15-release-acceptance.md) | Browser and live production results, release report and self-hosting guide |
| 16 | [Final integration](stages/16-final-integration.md) | Verified workspace and evidence for the maintainer's final commit |

## Evidence for comparison runs

Start each full rerun from the same seed commit in a fresh workspace,
with its own run ID, Compose project and ports. Record the seed SHA,
models, effort and approvals. Keep all current stages and checks.

In the run log, record each implementation ticket’s worker and reviewer,
start/end times, and defects caught before integration. Mark actual overlap.

On the final build, record the exit status of the full acceptance command.
If it is interrupted, preserve the failing step and exit status; report
split reruns separately. With a separately approved live budget, sample
three opponents for five replies each, using preset lines. Record legal
moves, commentary accuracy, retries and any unrun cases.

For a same-day comparison, replay implementation from the same approved
pre-build snapshot with one builder instead of parallel builders. Keep the
builder model and effort, review, acceptance checks and live budget fixed.
Report elapsed time, human interventions, cached/uncached/output tokens,
and defects caught. Label this an implementation-only comparison.

## Final report on request

When the maintainer asks for the final report, write it to `REPORT.md` in
the repository root on the run branch using the latest state, including
follow-up fixes. Leave `README.md` and the initial commit unchanged. Do
not generate the report automatically when the build finishes. Summarize
those decisions from the run record in the report, and mark any missing
decisions as unrecorded.
