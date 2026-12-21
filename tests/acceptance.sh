#!/usr/bin/env bash
# Run from repository root with an isolated project, ports, model and optional effort.
set -Eeuo pipefail
unset COMPOSE_ENV_FILES OPENAI_API_KEY ANTHROPIC_API_KEY AGENT_TEST_API AGENT_TEST_FAIL_API
export COMPOSE_DISABLE_ENV_FILE=1 DOCKER_BUILDKIT=0 COMPOSE_BAKE=false
export COMPOSE_FILE="${COMPOSE_FILE:-$PWD/compose.yaml}"
: "${COMPOSE_PROJECT_NAME:?}" "${WEB_PORT:?}" "${API_PORT:?}" "${CHESSCAPE_MODEL:?}"
trap 'echo "Acceptance failed at line $LINENO (exit $?): $BASH_COMMAND" >&2' ERR
preflight() {
  .venv/bin/python preflight.py --project "$COMPOSE_PROJECT_NAME" --web-port "$WEB_PORT" --api-port "$API_PORT" --model "$CHESSCAPE_MODEL" ${CHESSCAPE_EFFORT:+--effort "$CHESSCAPE_EFFORT"}
}
preflight
.venv/bin/python -m unittest discover -v -s tests -p test_preflight.py
(cd web && npm ci && npm test && npm run build && npm run test:e2e -- --grep-invert @compose --workers=2)
bash tests/distribution.sh
work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT
cleanup() {
  status=$?
  docker compose down --remove-orphans || status=1
  rm -rf "$work"
  exit "$status"
}

# Distribution tears down its containers. The standard Compose image tag remains.
api_image="${COMPOSE_PROJECT_NAME}-api:latest"
tar -cf - tests/agent tests/fixtures | docker run --rm -i --network none "$api_image" sh -ec 'cd /tmp && tar xf - && /usr/games/stockfish --help >/dev/null && PYTHONPATH=/app:/tmp/tests/agent python -m unittest discover -v -s tests/agent'
cp tests/agent/controlled.py "$work/"
docker build --build-arg API_IMAGE="$api_image" -f tests/agent/Dockerfile.controlled -t "${COMPOSE_PROJECT_NAME}-controlled" "$work"
export COMPOSE_FILE="$COMPOSE_FILE:$PWD/tests/agent/compose.controlled.yaml"
preflight
trap cleanup EXIT
docker compose up -d --no-build --wait
(cd web && AGENT_TEST_API="http://127.0.0.1:$API_PORT/" npm run test:e2e -- agents.spec.ts --grep 'all twelve opponents' --workers=1)
(cd web && CHESSCAPE_CONTROLLED=1 npm run test:e2e -- --grep @compose --workers=1)
