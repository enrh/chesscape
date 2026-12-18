# Execution environment

When following the runbook, record the results of the session checks.
Reuse passing results for both agents from this session if the workspace,
environment and permissions are unchanged. Otherwise run the checks below.
Always complete preflight before discovery.

## Session checks

```text
Using default sandbox permissions, have both the primary agent
and a fresh subagent perform each check independently.

- Create and remove a temporary workspace directory.
- Install chess.js@1.4.0 using a fresh npm cache.
- Access Docker and Docker Compose.
- Communicate with the Docker daemon.
- Bind a temporary HTTP server to localhost and retrieve a response.

Disable npm lifecycle scripts and retries. Limit the npm fetch
timeout to 10 seconds.

Do not request elevated permissions. Clean up all temporary
files and processes.
```

Report any environment issues and resolve them before proceeding with
project setup.

## Preflight

Delegate the readiness checker to a fresh subagent before discovery.
The command handoff ends only that subagent's task.

```text
Read PREFLIGHT.md and build the readiness checker.
Use .venv/bin/python for the local check.
Give me the exact commands to run from the repo root
for both local and live provider validation.
Stop after handing me the commands.
```

Share the commands with the maintainer. Run the local check first,
then the explicitly authorized live Agent play check. If authorization
or credentials are missing, record the live check as **not run** and
report the blocker. Require both checks to pass before discovery.
Repeat preflight if the environment, provider, model, adapter or
reasoning effort changes.
