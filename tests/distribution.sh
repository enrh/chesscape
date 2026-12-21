#!/usr/bin/env bash
# Run at repository root after npm ci and npm run build in web/.
set -euo pipefail
export COMPOSE_DISABLE_ENV_FILE=1 OPENAI_API_KEY= ANTHROPIC_API_KEY=
.venv/bin/python preflight.py --project "${COMPOSE_PROJECT_NAME:?}" --web-port "${WEB_PORT:?}" --api-port "${API_PORT:?}" --model "${CHESSCAPE_MODEL:?}" ${CHESSCAPE_EFFORT:+--effort "$CHESSCAPE_EFFORT"}
docker compose build
work=$(mktemp -d)
cleanup() {
  docker compose down --remove-orphans
  rm -rf "$work"
}
trap cleanup EXIT
docker compose up -d web
get() { docker compose exec -T web wget -qO- "http://127.0.0.1/$1"; }
for attempt in {1..30}; do if get '' > "$work/index"; then break; fi; sleep 1; done
cmp web/dist/index.html "$work/index"
if get api/agents >/dev/null; then exit 1; fi
docker compose cp web:/usr/share/nginx/html/. "$work/dist"
diff -qr web/dist "$work/dist"
(cd "$work/dist" && sha256sum -c <(grep -Eo '[a-f0-9]{64}' NOTICES.txt | awk 'NR==1 { print $1 "  puzzles.json" }'))
for license in stockfish chess.js react react-dom scheduler; do test -s "$work/dist/licenses/$license.txt"; done
test -s "$work/dist/assets/fonts/OFL.txt"
if grep -REl 'OPENAI_API_KEY|ANTHROPIC_API_KEY|FunctionModel|controlled:app' "$work/dist"; then exit 1; fi
docker compose exec -T web sh -ec 'test -z "${OPENAI_API_KEY-}${ANTHROPIC_API_KEY-}"'
for pair in 'engine/stockfish-19-lite-single.wasm application/wasm' 'engine/stockfish-19-lite-single.js javascript' 'puzzles.json application/json' 'assets/agents/pip-body.png image/png'; do
  read -r path mime <<< "$pair"
  docker compose exec -T web wget -SO /dev/null "http://127.0.0.1/$path" 2>&1 | grep -Ei "Content-Type:.*$mime" >/dev/null
done
docker compose up -d --wait api
check_roster() {
  for attempt in {1..30}; do
    if get api/agents > "$work/agents"; then
      .venv/bin/python -c 'import json,sys; assert len(json.load(open(sys.argv[1]))) == 12' "$work/agents"
      return
    fi
    sleep 1
  done
  return 1
}
check_roster
docker compose stop api
if get api/agents >/dev/null; then exit 1; fi
get '' | cmp - web/dist/index.html
docker compose up -d --wait --force-recreate api
check_roster
docker compose exec -T api sh -ec 'test "$(dpkg-query -W -f="\${Version}" stockfish)" = 15.1-4 && test ! -e /app/controlled.py && test -z "${OPENAI_API_KEY-}${ANTHROPIC_API_KEY-}"'
