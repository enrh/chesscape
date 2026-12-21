# 08: Install and deploy one offline-capable build

Status: ready-for-agent

**What to build:** Run the same application at a Pages subpath or with the self-hosted API and reload installed activities offline.

**Blocked by:** [03 Explore and restore free positions](03-free-movement.md), [04 Practice Vision](04-vision.md), [05 Solve rated puzzles](05-puzzles.md), [06 Classify committed moves](06-move-quality.md), [07 Browse and play Agents](07-agent-games.md). Requires [stop 2](../../../RUNBOOK.md#stop-2-before-implementation) approval.

**Ownership:** Final web packaging, web image allowlist, root .dockerignore inherited from 02 for shared packaging with the prototype and API allowlists preserved, service worker, notices, nginx, Compose and deployment tests.

See [stories 1–16](../spec.md#user-stories), [architecture](../../../docs/architecture.md#static-distribution-and-offline-use) and [mockups](../../../docs/design/mockups.html).

## Acceptance and validation

- [x] Publish only relative static output for Pages and serve identical files in Compose. Precache all final runtime assets including puzzles, artwork and engine at install. Version by application path, preserve prior cache on failed update, map root to index and exclude API traffic.
- [x] Include verified notices, puzzle credit and checksum, licenses and exact corresponding engine source, networks and build instructions for distributed binaries.
- [x] Follow [deployment](../../../docs/architecture.md#development-and-deployment) and [preflight](../../../PREFLIGHT.md) with unique project, distinct loopback ports and conflict checks. Keep API key runtime-only in API, builds allowlisted and health checks roster-only. Resolve upstream dynamically, strip api prefix, disable proxy retries, buffering and caching, and allow time beyond server deadline.
- [x] Automate static and Compose smoke checks including API absent at startup and restart, correct MIME types, offline reload after installation, failed cache upgrade, path isolation and uncached probes. Verify bundle parity, notices and no secrets or test provider in production.

## Execution record

- Resolved by build08. One static build, scoped integrity-checked service worker, nginx proxy and isolated Compose deployment. Source access and build instructions in web/NOTICES.txt.
- Audit08 flagged credential isolation, encoded paths and missing online cache bypass coverage. Worker addressed all, including loopback and container target verification. Use preflight before startup.
- Primary reran 14 readiness tests, local preflight, production build, 2 distribution Playwright cases and bash tests/distribution.sh. All passed. Verified upstream network hashes, initialized WASM bytes, six source URLs, bundle parity, absence, restart, MIME and teardown.

## Comments

- 15:09 UTC · Assigned build08 after 03–07 verification. Compose uses the same approved project and loopback ports with the production-subnet.yaml overlay.

- 15:25 UTC · Whole-application review by audit14. Build08 enforced exact optional reasoning effort in production preflight, including omitted versus set. All 15 preflight tests passed.
