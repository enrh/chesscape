#!/usr/bin/env bash
set -euo pipefail
cd /data/ainalyze/enasisnetwork/Ventures/chesscape
[[ $(git rev-parse --show-toplevel) == "$PWD" ]]
branch=$(git symbolic-ref --short HEAD)
head=$(git rev-parse --verify 'HEAD^{commit}')
git log -5 --oneline --decorate
printf "Original checkout branch %s at %s\n" "$branch" "$head"
git status --short --branch
read -rp 'Enter intended original branch: ' expected
[[ "$expected" == "$branch" ]]
read -rp 'Enter verified original HEAD hash: ' expected
[[ "$expected" == "$head" ]]
git diff --cached --quiet || { echo 'Index already contains staged changes. Preserve them before continuing.'; exit 1; }
handoff=.scratch/workspace/transfer
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
python3 - "$tmp" <<'PY'
from pathlib import Path
from hashlib import sha256
import subprocess,sys
r=Path('.scratch/workspace/transfer'); t=Path(sys.argv[1])
paths=(r/'transfer-paths').read_bytes().split(b'\0')[:-1]
for line in (r/'before').read_text().splitlines():
    digest,name=line.split('  ')
    if name!='README.md':
        assert sha256(Path(name).read_bytes()).hexdigest()==digest,name
    else:
        rc=Path('.scratch/workspace/integration/README.md').read_bytes()
        assert sha256(rc).hexdigest()==digest
        appendix=b'## Self-hosted Agent play'+rc.split(b'## Self-hosted Agent play',1)[1]
        original=(r/'original-readme').read_bytes()
        assert Path(name).read_bytes()==original.rstrip(b'\n')+b'\n\n'+appendix
        head=subprocess.check_output(['git','show','HEAD:README.md'])
        assert b'## Self-hosted Agent play' not in head
        (t/'readme').write_bytes(head.rstrip(b'\n')+b'\n\n'+appendix)
(t/'paths').write_bytes(b''.join(p+b'\0' for p in paths if p!=b'README.md'))
PY
git --literal-pathspecs add -f --pathspec-from-file="$tmp/paths" --pathspec-file-nul
mode=$(git ls-tree HEAD README.md | cut -d' ' -f1)
git update-index --cacheinfo "$mode,$(git hash-object -w "$tmp/readme"),README.md"
git diff --cached --stat
git diff --cached --check || git diff --cached --check -- . ':(exclude)server/native/COPYING.txt' ':(exclude)server/native/COPYRIGHT' ':(exclude)web/public/stockfish/COPYING.txt'
git diff --check
git diff --cached
read -rp 'After reviewing the staged implementation, type commit to proceed: ' decision
[[ "$decision" == commit && $(git rev-parse HEAD) == "$head" && $(git symbolic-ref --short HEAD) == "$branch" ]]
git commit -m 'Implement Chesscape'
git log -1 --format='%H %D %s'
git status --short --branch
