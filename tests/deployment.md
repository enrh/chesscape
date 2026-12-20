# Production qualification

From the repository root, use Node 24, the root Python environment with preflight dependencies, Docker Compose, and Chromium. Set CHROMIUM_EXECUTABLE_PATH if Chromium lives outside Playwright's browser cache. The scripted suite clears both provider keys and requires exclusive use of project chesscape-run-01 and loopback ports 18101 and 15101. The development browser suite also uses loopback port 15109.

```bash
bash tests/qualify.sh
```

Set CHESSCAPE_SCREENSHOTS to an output directory to retain full-page PNGs at 1280 and 390 pixels. Compare them with docs/design/mockups.html, identity.html, wireframes.html, agents.html and the approved assets during independent review. Visually inspect spacing, focus order, legibility, artwork, board markers and touch targets.

The command runs a clean npm install and build, Vitest, Playwright, clean Compose image builds and the isolated backend unittest suite. It starts the scripted API only after a second successful local preflight and checks the runtime image before gameplay. Private browser coverage includes all twelve opponents, independent tool and commentary controls, a real SIGKILL during a delayed turn, other modes during the outage, recovery without a rebuild, explicit Retry, a synthetic provider failure and invalid configuration. A fresh browser then rehearses the two-turn release procedure against the scripted model. The EXIT trap removes the qualification stack even if a check fails. Static tests serve the production bundle at /chesscape/, disconnect immediately after installation, reload and exercise WASM evaluation, Vision, puzzles and the entire offline roster. They also cover failed worker installation, upgrade activation and scoped cache cleanup.

If preflight finds a project or port conflict, inspect it before running again. After a previous test teardown a port may still be in TCP TIME-WAIT. Wait for that state to clear and rerun the full command. To switch from the production frontend to Vite on the same origin use a fresh browser profile.

## Stage 15 authorized real-provider procedure

The reviewer must first confirm authorization for one production game with exactly two Juno replies using openai:gpt-6-luna, low effort, up to 300 seconds, eight model requests and 16,384 output tokens per reply. The maintainer supplies credentials in the API host environment. Before startup configure the API in the host shell.

```bash
export CHESSCAPE_MODEL=openai:gpt-6-luna CHESSCAPE_EFFORT=low
export COMPOSE_PROJECT_NAME=chesscape-run-01 COMPOSE_FILE=compose.yaml
export API_PORT=18101 FRONTEND_PORT=15101
```

Use the reviewed production images from the clean build. Run local preflight immediately before starting the empty project. Verify the production request cap in chesscape/turn.py. This browser procedure is the authorized gameplay itself. Do not add a separate billable provider preflight or automatically repeat a failed turn.

```bash
(unset OPENAI_API_KEY ANTHROPIC_API_KEY
 .venv/bin/python -m chesscape.preflight local --project "$COMPOSE_PROJECT_NAME" \
   --api-port "$API_PORT" --frontend-port "$FRONTEND_PORT" \
   --provider openai --model gpt-6-luna --effort low) && docker compose up -d --no-build
```

After startup and API readiness, run the authorized game once.

```bash
(unset OPENAI_API_KEY ANTHROPIC_API_KEY
 node web/tests/deployment/two-turns.mjs --authorized-live-two-juno-replies)
```

The script checks the runtime image, port bindings, backend model and limits. A fresh browser submits e2e4 and selects a legal second White move from the returned position. The browser permits one matching POST per move and never clicks Retry. Record each JSON output line containing public moves, FEN, tool events, rendered observation and browser timing. The timing compares the first visible tool row during the pending turn with the HTTP response end on the browser's monotonic clock. A missing or late measurement makes the procedure exit unsuccessfully after emitting its evidence. Review each observation against Juno's voice, the actual board and recent moves. Check for disclosed intentions or variations. Record the outcome of this qualitative review separately. If the run fails, report the completed turns and stop for review. On completion, remove the production stack with `docker compose down --remove-orphans`.
