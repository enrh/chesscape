#!/bin/sh
set -eu
root=$(cd "$(dirname "$0")/.." && pwd)
cache=${CHESSCAPE_ENGINE_CACHE:-"$root/.scratch/engine-cache"}
mkdir -p "$cache"
cd "$cache"
if [ -f nn-61e7af4bb97d.nnue ] && sha256sum -c "$root/scripts/engine.sha256"; then exit 0; fi
tmp=$(mktemp -d ./download.XXXXXX)
trap 'rm -rf "$tmp"' EXIT
(
  cd "$tmp"
  curl -fsSL --retry 3 https://registry.npmjs.org/stockfish/-/stockfish-19.0.2.tgz -o package.tgz
  tar xzf package.tgz --strip-components=2 package/bin/stockfish-19-lite-single.js package/bin/stockfish-19-lite-single.wasm
  curl -fsSL --retry 3 https://codeload.github.com/nmrugg/stockfish.js/tar.gz/6ab3d63f7fe06d609b113f1caff2eac039542843 -o stockfish-source.tar.gz
  curl -fsSL --retry 3 https://tests.stockfishchess.org/api/nn/nn-61e7af4bb97d.nnue -o nn-61e7af4bb97d.nnue
  sha256sum -c "$root/scripts/engine.sha256"
  mv stockfish-* nn-*.nnue ..
)
