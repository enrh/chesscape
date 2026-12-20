# Introduction

[`run-01` report](#run-01-report)
· [Release acceptance](docs/release-acceptance.md)
· [Self-hosting](docs/self-hosting.md)

Chesscape is a simple chess application that allows users to explore an
open chess board, practice chess vision, solve puzzles, and play against
AI agents who have different personalities and target Elo ratings.

Chesscape is also intended to demonstrate agentic engineering, both in
how the application is developed and iterated upon, and how agents are
used within the application itself.

Every build includes Agent play. When the self-hosted API is available,
players can start a game against any of the 12 Agents. When the API is
unavailable, the Agents page shows only the roster. Open Board, Vision
and Puzzles still work offline after the initial download.

# Getting Started

On Linux, you need Git, GNU Make, Python with `venv` and `pip`, and
Docker with the Compose plugin. Docker must be running before preflight.

## Create the development environment

Run this command from the repository root. This creates `.venv` and
installs the Python dependencies for preflight.

```sh
make venv-create
```

To select another interpreter, pass `PYTHON=/path/to/python` to `make`.

```sh
PYTHON=/path/to/python make venv-create
```

## Install the Codex plugins

With Codex signed in to ChatGPT and remote plugins enabled, install
[Superpowers](https://github.com/obra/superpowers) for brainstorming,
and [Matt Pocock's skills](https://github.com/mattpocock/skills) for
general planning and future issue triage.

```shell
codex plugin marketplace add mattpocock/skills
codex plugin add mattpocock-skills@mattpocock
codex plugin add superpowers@openai-curated-remote
```

## Configure model access

PydanticAI will look for specific environment variables depending on the
model and provider you specify:
- `OPENAI_API_KEY` for OpenAI
- `ANTHROPIC_API_KEY` for Anthropic

If you already export the key in your shell, you're ready to continue.
Otherwise you can specify them in `~/.chesscape.env` for, and secure with
`chmod 600 ~/.chesscape.env`, and load with `source ~/.chesscape.env`.

```bash
export <variable>='your-api-key'
```

Where `<variable>` is `OPENAI_API_KEY` or `ANTHROPIC_API_KEY`.

## Start the session

We use one interactive Codex session for [runbook](RUNBOOK.md).
Superpowers `brainstorming` and Pocock's `grill-with-docs` will ask a few
questions. You will review the product direction
[after discovery](RUNBOOK.md#stop-1-after-discovery) and the prototype,
designs, architecture and tickets
[before implementation](RUNBOOK.md#stop-2-before-implementation).
After your second approval, the agents work unattended through release
and final integration unless blocked. You handle all commits.

```shell
codex \
  --sandbox workspace-write \
  --ask-for-approval never \
  -c 'sandbox_workspace_write.network_access=true' \
  -c "shell_environment_policy.set.PATH=\"$PATH\""
```

### Check the session

Paste this prompt into Codex to check workspace access, npm, Docker,
localhost networking and plugin availability before starting the runbook.

```text
Run only the Session checks in
stages/01-execution-environment.md.
Have both the primary agent and a fresh subagent run them
independently. Verify that both can access the skills listed in
stages/03-pocock-skills-and-codex.md
without invoking those skills.

Report each result for both agents and explain any failures.
Clean up temporary files and processes, then stop. Do not
change project files, start preflight or call a model provider
for Agent play.
```

If a check fails, resolve the issue and rerun the prompt.

### Start the runbook

In the same session, send the prompt below with a unique run ID and
the provider and model the Chesscape Agents will use. These settings
are independent of the model running Codex. Leave the Agent play
reasoning effort unset unless you want to specify it.

The workflow validates Agent play against a real model provider during
preflight, technical exploration, and release acceptance. Provider
charges may apply.

```text
Read RUNBOOK.md and follow its numbered stages in order.
Coordinate fresh subagents and relay the Superpowers and
grill-with-docs questions to me. Wait for my approval at both
stops. After the second approval, continue through final
integration. I will handle all Git commits.

Run live preflight using the following configuration.

Run ID = run-01
Agent play provider and model = <provider:model>
Reasoning effort = <effort or unset>
```

## After the run

Review the saved milestones and handle their commits in order. Transfer
the completed workspace into the original repository, keeping the run
logs and snapshots separate. Review the changes and commit the
implementation and release acceptance deliverables together.

# Run 01 report

**20 December 2026 · 02:50:48–05:25:23 UTC · 2h 34m 35s elapsed.**
All 16 stages and 12 tickets completed. The two scheduled approval pauses
took 23m 48s, leaving 2h 10m 47s including questions, retries and rechecks.

## Timeline

Times use the run's milestone timestamps and Codex turn boundaries at
whole-second precision. Each row starts when the previous row ends.
Build tokens sum recorded usage changes across concurrent Codex sessions.

| Stage or approval | End UTC | Elapsed (mm:ss) | Build tokens |
| --- | ---: | ---: | ---: |
| 01 Environment and preflight | 02:55:05 | 04:17 | 1,790,682 |
| 02 Orchestration | 02:55:35 | 00:30 | 271,674 |
| 03 Skill checks | 02:55:58 | 00:23 | 172,419 |
| 04 Project setup | 02:57:50 | 01:52 | 903,826 |
| 05 Brainstorming | 03:02:01 | 04:11 | 2,250,337 |
| 06 Discovery | 03:03:34 | 01:33 | 919,289 |
| Stop 1 · Discovery and live prototype approved | 03:04:52 | 01:18 | 0 |
| 07 Agent prototype | 03:11:28 | 06:36 | 6,263,302 |
| 08 Visual identity | 03:15:22 | 03:54 | 3,427,977 |
| 09 Wireframes | 03:19:32 | 04:10 | 3,644,486 |
| 10 Mockups | 03:26:26 | 06:54 | 5,342,511 |
| 11 Agent characters | 03:33:26 | 07:00 | 6,510,357 |
| 12 Architecture | 03:38:48 | 05:22 | 8,256,508 |
| 13 Implementation plan | 03:45:17 | 06:29 | 7,482,784 |
| Stop 2 · Designs, plan, build and live game approved | 04:07:47 | 22:30 | 0 |
| 14 Implementation and review | 04:55:24 | 47:37 | 73,371,883 |
| 15 Release acceptance | 05:22:53 | 27:29 | 39,901,576 |
| 16 Final integration | 05:25:23 | 02:30 | 1,900,159 |

## Build agents

Codex recorded **162,409,770 tokens** across the primary (108,205,196)
and 57 subagents (54,204,574). Input totaled 162,014,228 including
159,572,562 cached. Output totaled 395,542 including 32,065 reasoning
tokens. The earlier session checks took 1m 22s and 296,165 tokens,
counted separately. Report preparation is excluded.

| Model | Effort | Assignment | Tokens |
| --- | --- | --- | ---: |
| `gpt-6.3-astra` | High | Primary, readiness, prototype, mockups, architecture, reviews and acceptance | 143,057,317 |
| `gpt-6.3-astra` | Medium | Implementation planning | 694,775 |
| `gpt-6.2-astra` | High | Visual identity and characters | 1,259,286 |
| `gpt-6.2-astra` | Medium | Brainstorming, discovery, wireframes, implementation, fixes and integration | 17,253,788 |
| `gpt-6.2-sol` | Low | Project setup | 144,604 |

## Live app tests and extra budget

OpenAI `gpt-6-luna` ran at low effort via `OpenAIResponsesModel`.
Actual live input and output tokens, provider request counts and costs
are **unavailable**. Preflight and the [prototype](prototypes/agent-play/README.md)
each passed in one turn. Production attempted five turns across three
Juno games and accepted four replies. There were no automatic retries.

Each turn allowed 300 seconds, eight model requests and 16,384 output
tokens. Preflight checked cumulative usage after each response. The
prototype and production also reduced the next request's allowance.
Each production game allowed two replies and up to 32,768 output tokens.

| Start UTC | Production result and follow-up |
| --- | --- |
| 05:07 | Two legal replies. Juno attributed her own pawn pressure to White. The prompt gained verified piece ownership and square control. |
| 05:14 | First extra game approved. The notation guard stopped turn one. The exact trigger was unavailable. The prompt switched to plain-language move facts and omitted examples with coordinates. |
| 05:21 | One more game approved plus five if needed. Both turns passed after 1.e4 c5 2.Nf3 d5. All five optional games went unused. |

The two additional approvals took 4m 58s and 5m 37s from request to
reply. Both intervals overlapped offline fixes and tests in Stage 15.

## Final checks

Review fixed a roster probe that could cancel a healthy turn and browser
tests that raced the first move. Vite and Vitest updates cleared four
development advisories. Two release checks ended with SIGTERM during
mobile testing. The remaining checks passed in separate sessions.

**Passed.** All four modes, 72 Vitest tests, 27 Chromium browser tests,
36 backend tests and 5,000 puzzles covering 24,198 plies. Static offline
play, private Compose recovery and all 12 scripted Agents passed. The
[final live game](docs/release-acceptance.md#final-production-game) showed
legal moves, accurate commentary and tool activity before each reply.

**Unverified.** Public GitHub Pages deployment, physical devices, other
browser engines, live Anthropic calls, calibrated Elo and sustained
commentary quality across the roster. The cause of the SIGTERM exits
remains unknown.
