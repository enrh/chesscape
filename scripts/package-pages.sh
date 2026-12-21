#!/bin/sh
# Write a GitHub Pages-compatible tar artifact to stdout.
set -eu
root=$(cd "$(dirname "$0")/.." && pwd)
cd "$root"
cd "${CHESSCAPE_DIST:-dist}"
test -f .chesscape-build && test -s sw.js && test -s index.html || exit 1
exec tar --exclude=./.chesscape-build -cf - .
