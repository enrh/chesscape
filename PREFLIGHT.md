# Preflight

Verify the local environment and the configured Agent play provider
on every run. Both checks must pass before discovery.

## Local Environment

Run the local check first, in the same environment as the application.
Verify that the required tools and dependencies work.

Verify that the Docker daemon responds and the Compose plugin works.
Check that each run has a separate Compose project name and distinct
host ports. If a name or port is in use, stop and identify the conflict.

The first check may run before the Compose file exists. Once the file
exists, validate the rendered Compose configuration.

## Agent Play

The maintainer must explicitly request the live check since provider
charges may apply. Use the selected provider's exported API key. Never
include the key in output or error messages.

Test only the configured model and effort through the application's
PydanticAI adapter. Use `OpenAIResponsesModel` for OpenAI reasoning with
tools and `AnthropicModel` for Claude. Leave the effort unset if none
was specified.

Run one turn using generous defaults for the timeout, maximum model
requests, and output tokens. Allow enough time and tokens for the
configured reasoning effort, the tool call, and the typed response.
Allow the maintainer to override these defaults if necessary.

Have the model call `legal_moves` once. Use python-chess to return
the legal moves for a fixed position along with a fresh random receipt
available only in the tool result.

Require a typed response containing the same receipt and one legal UCI
move. Verify both against the tool result. A greeting or a legal move
alone cannot pass.

Run this check without starting a web server. See `CONTRACT.md` for the
application endpoints and event stream.

## Results

Report the local prerequisites and the live check separately as passed,
failed, or not run. Identify what failed or why a check was skipped. For
the live check, include the provider, model, adapter, and effort.
