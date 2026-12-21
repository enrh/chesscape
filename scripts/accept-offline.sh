#!/usr/bin/env bash
# Run from the project root with an unused Compose project, ports and optional bridge override.
set -Eeuo pipefail
unset OPENAI_API_KEY ANTHROPIC_API_KEY
: "${RUN_DIR:?Set a run directory under .scratch/runs}" "${COMPOSE_PROJECT_NAME:?}" "${WEB_PORT:?}" "${API_PORT:?}"
export CHESSCAPE_DIST="$RUN_DIR/acceptance-dist" CHESSCAPE_MODEL=openai:gpt-6-luna CHESSCAPE_EFFORT=low
export CHESSCAPE_WEB_URL="http://127.0.0.1:$WEB_PORT/" CHESSCAPE_PROXY_TEST=1
export PYTHONPATH=".:tests${PYTHONPATH:+:$PYTHONPATH}" PYTHONDONTWRITEBYTECODE=1 PYDANTIC_AI_NO_BANNER=1
attempt=$(mktemp -d "$RUN_DIR/offline-attempt-XXXXXXXX")
echo "Evidence: $attempt"
exec > >(tee "$attempt/full.log") 2>&1
step=setup
deployed=0
finish() {
    code=$?
    set +e
    if ((deployed)); then
        sh scripts/compose.sh down
        cleanup=$?
        if ((cleanup && !code)); then code=$cleanup; step=cleanup; fi
    fi
    printf 'exit=%s step=%s\n' "$code" "$step" | tee "$attempt/result"
    exit "$code"
}
trap finish EXIT
node_image=node:24.16.0-bookworm-slim
node=(docker run --rm --pull=never --network=none --user "$(id -u):$(id -g)" -e HOME=/tmp -e CHESSCAPE_DIST -v "$PWD:/work" -w /work "$node_image")
py=.venv/bin/python
set -x
step=preflight
"$py" preflight.py --project "$COMPOSE_PROJECT_NAME" --web-port "$WEB_PORT" --api-port "$API_PORT" --node-image "$node_image" --model "$CHESSCAPE_MODEL" --effort low
step=network
if [[ -n ${COMPOSE_SUBNET:-} ]]; then "$py" scripts/check-network.py "$COMPOSE_SUBNET"; fi
step=build
(cd .scratch/engine-cache && sha256sum -c ../../scripts/engine.sha256)
"${node[@]}" npm run build
sh scripts/package-pages.sh | tar -tf - > "$attempt/pages-files.txt"
step=node
"${node[@]}" npm test
step=compose-build
sh scripts/compose.sh build
step=compose-up
deployed=1
sh scripts/compose.sh up -d --no-build
step=python-native
api_image=$(sh scripts/compose.sh images -q api)
docker run --rm --user "$(id -u):$(id -g)" --network=none -e PYDANTIC_AI_NO_BANNER=1 -v "$PWD:/work:ro" -w /work "$api_image" python -B -m unittest discover -s tests -p 'test_agent_*.py' -v
step=host-tests
for suite in tests/test_*.py; do
    case "$suite" in tests/test_agent_*) continue;; esac
    step=${suite##*/}
    "$py" -m unittest discover -s tests -p "${suite##*/}" -v
done
step=two-tab-repeat
"$py" -m unittest discover -s tests -p test_agents_recovery_browser.py -v
step=live-guard-dry
"$py" tests/qualify_juno.py
step=complete
