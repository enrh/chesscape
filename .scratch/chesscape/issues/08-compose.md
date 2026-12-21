# 08 Self-hosted operation

Status: ready-for-agent

Outcome: Complete · release accepted in run-261221-03

Blocked by: [01 Open Board local game](01-open-board.md), [02 Stateless Agent service](02-service.md)

## What to build

Serve the built site and stream turns through the same origin. Keep local play working during service restarts.

**Ownership** — Root Compose, container recipes, build context allowlist, Nginx, local dev proxy and deployment tests. Consume existing build outputs. Coordinate any Vite configuration through 01 conventions.

See [stories 15, 17](../spec.md#user-stories), [operations](../../../docs/architecture.md#operations), [contract](../../../CONTRACT.md), [prototype](../../../prototypes/agent-play/README.md), [preflight](../../../PREFLIGHT.md) and the [verification strategy](../../../docs/architecture.md#verification-strategy).

## Acceptance and validation

- [x] Run local preflight with unique project and distinct free loopback ports. Inspect rendered configuration privately. Build both services from locked inputs including classic Docker context checks. Keep key exports only in API runtime. Check for sentinel leaks in static files, layers, diagnostics and logs.
- [x] Serve the same relative site and strip the API prefix in dev and Compose. Test direct and proxied GET and POST paths with a deterministic provider harness. Observe a tool event before completion and delay closure after the result. Verify no buffering, compression or retries, no HTML API fallback and deadlines above the server limit.
- [x] Stop and recreate the API. Verify Open Board and static assets throughout and successful proxy DNS recovery without frontend restart. Document project-scoped commands, optional local network override checks and teardown. Never remove unrelated resources.
- [x] Give 09 the exact base image references, resolved digests, platform, built image IDs and installed package revisions for both services. Verify against the built images and supply origin links, hashes, copyright and license notices for the distribution inventory.

## Comments

- 2026-12-21 19:53:42 UTC · Started 19:54 UTC. build08 owns Compose, proxies, image notices and tests. Overlaps build07 and final corrections to 04. Verified free subnet 172.31.5.0/28 against host routes and Docker, copied prototype-network-retry.yaml as temporary compose.override.yaml to use throughout deployment tests.

- 2026-12-21 19:58:27 UTC · build08 fixed Nginx read permissions after an initial browser failure. Rendered local preflight passed with placeholder credentials. Direct, Vite and Nginx streaming and cancellation, 15 Open Board cases while stopped, re-creation with changed container IP, layer/static/log sentinel and inventory comparison passed per deploy/README.md. Primary reran local preflight and checked image IDs (compose-image-ids.txt), linux/amd64. inspect08 reviewing.

- 2026-12-21 19:59:11 UTC · inspect08 verified image IDs and license archive hashes. Found Vite query-bearing API root fallback, verbose dev outage errors and race probing after startup. Request fixes.

- 2026-12-21 20:01:30 UTC · Integrated. Worker added query root and outage test, sanitized dev logs, and poll including initial connection reset. TypeScript, local preflight, Vite, direct and Nginx checks passed and project is down. Primary checked routing, readiness and logger changes and ran DEV_PORT=4388 .venv/bin/python tests/deployment/dev_proxy.py successfully after initially omitting DEV_PORT.

- 2026-12-21 20:24:42 UTC · Stage 15. Both qualified linux/amd64 images ran unchanged in production. Direct, dev and Nginx streaming, in-flight interruption and restart passed. Image notices matched a fresh inventory and the isolated stack was removed. [Release evidence](../../../docs/release-acceptance.md)
