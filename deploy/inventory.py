"""Capture release metadata from the running project. Run from the repository root."""
import argparse
import hashlib
import json
import subprocess
from pathlib import Path

parser = argparse.ArgumentParser()
parser.add_argument("--output", type=Path, required=True)
args = parser.parse_args()
OUT = args.output
OUT.mkdir(parents=True, exist_ok=True)


def run(*args):
    return subprocess.check_output(args)


def inside(service, *args):
    return run("docker", "compose", "exec", "-T", service, *args)


def save(name, data):
    (OUT / name).write_bytes(data)
    return {"path": name, "sha256": hashlib.sha256(data).hexdigest()}


def inspect(ref):
    image, = json.loads(run("docker", "image", "inspect", ref))
    return dict(id=image["Id"], platform=image["Os"] + "/" + image["Architecture"])


images = {}
for service in ["frontend", "api"]:
    recipe = Path(f"deploy/{service}.Dockerfile").read_text()
    refs = [line.split()[1] for line in recipe.splitlines() if line.startswith("FROM ")]
    image_id = run("docker", "compose", "images", "-q", service).decode().strip()
    print(service, image_id)
    images[service] = {"platform": inspect(image_id)["platform"], "bases": [
        {"ref": ref, "origin": "https://hub.docker.com/_/" + ref.split(":")[0], **inspect(ref)}
        for ref in refs]}

# Keep the notices as distributed with the Debian packages and upstream CPython/pip.
images["api"]["licenses"] = save("api-licenses.tar.gz", inside("api", "sh", "-ec",
    "cd /; { find usr/share/doc -follow -name copyright; find usr/share/common-licenses -type f; "
    "find usr/local/lib/python3.14 -path '*pip-*.dist-info/licenses/*' -type f; "
    "echo usr/local/lib/python3.14/LICENSE.txt; } | sort | "
    "tar --dereference --mtime=@0 --numeric-owner --owner=0 --group=0 -czf - -T -"))
debian = inside("api", "dpkg-query", "-W",
    "-f=${binary:Package}\t${Version}\t${source:Package}\t${source:Version}\n").decode()
images["api"]["debian"] = [
    dict(name=name, version=version, source=f"https://sources.debian.org/src/{src}/{rev}/")
    for name, version, src, rev in (line.split("\t") for line in debian.splitlines())]
images["api"]["python"] = json.loads(inside("api", "python", "-m", "pip", "list", "--format=json"))
images["api"]["stockfish_sha256"] = inside("api", "sha256sum", "/usr/games/stockfish").decode().split()[0]
images["frontend"]["licenses"] = save("nginx-licenses.tar.gz",
    inside("frontend", "tar", "-C", "/", "-czf", "-", "usr/share/licenses"))
alpine = []
for record in inside("frontend", "cat", "/lib/apk/db/installed").decode().strip().split("\n\n"):
    fields = dict(line.split(":", 1) for line in record.splitlines() if line[:2] in
                  ("P:", "V:", "U:", "L:", "C:", "o:", "c:"))
    alpine.append(dict(name=fields["P"], version=fields["V"], origin=fields["U"],
                       license=fields["L"], apk_checksum=fields["C"],
                       source_package=fields["o"], build_commit=fields.get("c")))
images["frontend"]["apk"] = alpine
(OUT / "images.json").write_text(json.dumps(images, indent=2) + "\n")
