#!/bin/sh
# Consume exported settings and the selected provider's exported credential only.
set -eu
root=$(cd "$(dirname "$0")/.." && pwd)
cd "$root"
case ${CHESSCAPE_MODEL:-} in
  openai:?*) provider=openai; key=OPENAI_API_KEY ;;
  anthropic:?*) provider=anthropic; key=ANTHROPIC_API_KEY ;;
  *) echo "Set CHESSCAPE_MODEL to provider:model" >&2; exit 2 ;;
esac
if [ "${CHESSCAPE_KEY_NAME:-$key}" != "$key" ]; then
  echo "Provider credential selection conflicts with CHESSCAPE_MODEL" >&2
  exit 2
fi
export COMPOSE_FILE="${COMPOSE_FILE:-compose.yaml}:$root/deploy/$provider.yaml"
unset COMPOSE_ENV_FILES
exec docker compose --env-file /dev/null "$@"
