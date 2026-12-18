# Technical exploration

Before establishing the technical architecture, we will develop a small,
working prototype to validate the technologies and integrations required for
Agent play. This exploratory work, commonly referred to as a technical spike,
helps resolve technical uncertainties before application development begins.

```text
Delegate this task to a fresh subagent using gpt-6.3-astra
with high reasoning effort.

Read INITIAL.md and the product discovery documentation.

Read PREFLIGHT.md and CONTRACT.md. Reuse the adapter and the
configured provider, model and effort verified during preflight.
Exercise the move endpoint and NDJSON events from CONTRACT.md.
Keep the readiness check independent of the HTTP smoke test.

Develop a minimal, independently executable prototype under
prototypes/agent-play/ that demonstrates all of these capabilities.

- Communication with a real model provider using PydanticAI.
- Chess position management and validation using python-chess.
- Stockfish analysis exposed to the model through tools.
- Agent selection of a legal move.
- Agent commentary on the current position.
- Capture and streaming of actual tool activity without exposing
  candidate moves or private reasoning.

Expose the prototype through a minimal HTTP API.

Provide a compose.yaml under prototypes/agent-play/ with
two services.

- api runs the prototype application.
- smoke executes a live-provider smoke test against the API.

Use chesscape-agent-play as the Docker Compose project name prefix.
Append the run ID. Apply the same COMPOSE_PROJECT_NAME to preflight,
startup, smoke, logs and teardown for this prototype. Use a distinct
project name for the production stack.

Use the default Docker Compose bridge network for communication
between services. Do not publish a host port or restrict outbound
DNS and HTTPS connectivity required by model providers.

Use CHESSCAPE_MODEL to configure the model identifier. Explicitly
forward supported provider environment variables to the API service
and support configuration through an optional .env file.

Provider credentials must only be available to the API service.
Verify that required credentials are present without displaying
their values.

The smoke test must verify that a real model uses the provided
tools, returns a legal move, and provides positional commentary.

Enforce legal move selection and mandatory tool execution.
Require concise, nonempty commentary about the current position
without imposing rigid sentence structures or vocabulary.

Instruct the model not to reveal candidate moves, planned
variations, or private reasoning. Allow the maintainer to assess
the quality of commentary during live validation.

Help the operator distinguish these failures in server diagnostics.

- Missing or invalid provider configuration.
- Authentication and authorization failures.
- Network connectivity and timeout failures.
- Provider rate limits and model availability.
- Unsupported model parameters and tool schemas.
- Tool execution, response validation, and application errors.

Record exception types, underlying causes, HTTP status codes,
provider error codes, and specific validation failure reasons
where available and safe to disclose.

Do not expose credentials, authorization headers, or sensitive
request or response data in diagnostic output.

Do not substitute a simulated model for live-provider validation.
Explicitly distinguish locally verified behavior from behavior
that requires live-provider validation by the maintainer.

Keep the prototype small and focused on resolving technical
uncertainty. Do not implement the production application.

Document relevant findings and limitations for subsequent
technical architecture and implementation stages.

Do not request, store, or log real provider credentials.

Wait for the subagent to complete and report its deliverables.
```

## Live validation

Use the model and effort verified during preflight. Rerun the local
checker against the rendered configuration once `compose.yaml` exists.
Repeat this check for the production stack.

With the provider key exported and the live check authorized, run the
smoke test from the repository root. Substitute the run's project name
and validated model for the examples. Keep startup, logs and teardown
in one shell so they use the same project even on failure.

```shell
(
  set -e
  cd prototypes/agent-play
  export COMPOSE_PROJECT_NAME="chesscape-agent-play-${RUN_ID:?}"
  export CHESSCAPE_MODEL="${CHESSCAPE_MODEL:?}"

  trap 'docker compose down' EXIT
  docker compose up --build -d api
  status=0
  docker compose run --build --rm smoke || status=$?
  docker compose logs --tail=100 api
  exit "$status"
)
```

With the provider key exported and the live check authorized, run the smoke
test from the repository root. Set `RUN_ID` to the supplied run ID and
`CHESSCAPE_MODEL` to the model validated during preflight. Keep startup,
logs and teardown in one shell so they use the same project even on failure.

Verify successful model communication, tool execution, legal move selection,
and positional commentary. Resolve any reported failures before proceeding.
Record the validation results and save the prototype milestone before
moving to visual identity.
