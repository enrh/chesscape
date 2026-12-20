#!/usr/bin/env bash
unset OPENAI_API_KEY ANTHROPIC_API_KEY
set -euo pipefail
cd "$(dirname "$0")/.."
export COMPOSE_PROJECT_NAME=chesscape-run-01 API_PORT=18101 FRONTEND_PORT=15101
export DOCKER_BUILDKIT=0 COMPOSE_BAKE=false COMPOSE_FILE=compose.yaml
export COMPOSE_DISABLE_ENV_FILE=1 PYTHONDONTWRITEBYTECODE=1
export SCRIPTED_DELAY=1 SCRIPTED_ERROR= SCRIPTED_EFFORT=low
preflight() {
  .venv/bin/python -m chesscape.preflight local --project "$COMPOSE_PROJECT_NAME" \
    --api-port "$API_PORT" --frontend-port "$FRONTEND_PORT" \
    --provider openai --model gpt-6-luna --effort low
}
preflight
(cd web && npm ci && npm run build && npm test && npm run test:browser -- --workers=2)
docker compose build --no-cache
tar -cf - chesscape/*.py tests/*.py tests/fixtures docs/design/assets/agents/profiles.json | docker run --rm -i --network none -w /tmp chesscape-run-01-api sh -c 'tar xf - && chmod -R u+rX chesscape tests docs && python -B -m unittest discover -s tests -v'
export COMPOSE_FILE=compose.yaml:tests/compose.scripted.yaml
docker compose build api
preflight
trap 'docker compose down --remove-orphans' EXIT
docker compose up -d --no-build
# The worker includes a content hash of the entire precached bundle.
docker compose exec -T frontend cat /usr/share/nginx/html/sw.js | cmp web/dist/sw.js -
node web/tests/deployment/private.mjs
node web/tests/deployment/two-turns.mjs --scripted
docker compose down --remove-orphans
trap - EXIT
node web/tests/deployment/static.mjs
