# Introduction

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

Run ID = run-<261220-01>
Agent play provider and model = <provider:model>
Reasoning effort = <effort or unset>
```

## After the run

Review the saved milestones and handle their commits in order. Transfer
the completed workspace into the original repository, keeping the run
logs and snapshots separate. Review the changes and commit the
implementation and release acceptance deliverables together.
