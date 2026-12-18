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
