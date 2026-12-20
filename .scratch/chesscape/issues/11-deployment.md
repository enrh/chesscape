# 11: Ship offline and private deployments

Status: complete

**Blocked by:** [05 Play a streamed model turn](05-model-turn.md), [06 Practice Vision](06-vision.md), [07 Solve puzzles](07-puzzles.md), [08 Evaluate local moves](08-quality.md), [10 Play and recover Agent games](10-agent-game.md)

**What to build:** Run one production client under a Pages subpath or beside a private streaming API.

**Ownership:** Integrator owns registration, manifests, build checks, assets, service worker, Docker context, Compose, nginx, deployment tests and the isolated test-only Compose setup.

**References:** [Stories 1–15](../spec.md#user-stories), [requirements](../../../INITIAL.md), [architecture](../../../docs/architecture.md), [identity](../../../docs/design/identity.html), [agents](../../../docs/design/agents.html), [mockups](../../../docs/design/mockups.html), [discovery](../../../docs/adr/0002-same-origin-agent-play.md), [preflight](../../../PREFLIGHT.md), [prototype](../../../prototypes/agent-play/README.md).

## Acceptance and validation

- [x] Adapt the [05 provider fixture](05-model-turn.md) for isolated Compose tests without live credentials or provider calls. Document reuse by 12 and verify production images and configuration contain no scripted provider path.

- [x] Register modes and controllers. Wire and verify real evaluation, toggles and indicators in Open Board, completed Puzzles and Agents. Run puzzle validator on build and check approved assets, twelve unique profiles, 24 character SVGs, pieces, fonts, engine MIME and data integrity.
- [x] Ship notices, font licenses, Lichess CC0 credit, GPLv3 and corresponding engine sources, network, changes and build instructions including native distribution access. Exclude secrets and generated clutter from build contexts.
- [x] Precache all runtime files under deployment scope on HTTPS or localhost. Declare readiness only after successful installation. Cache listed static GETs and navigation only, bypass API entirely and update after old clients close without affecting other deployments. Disable in dev.
- [x] Serve static files independently via nginx with dynamic DNS, unbuffered no-retry /api/ proxy stripping the prefix and 330-second allowance. Support Vite proxy development. Allow API outbound DNS and HTTPS. Isolate credentials to API and prevent disclosure.
- [x] Run local preflight privately before startup. Check unique chesscape-run-01, loopback API 18101 and frontend 15101, stop on conflicts and use the same project through teardown. Smoke test clean build, subpath offline reload, cache upgrades, private scripted streaming and API-down static use.

## Comments

- 2026-12-20 04:27 UTC · Fresh implementer `implement11` assigned after approval. All prerequisites reviewed and verified. Integrate deployment, register evaluation, build controls, source and license access, offline operation and isolated simulated API setup. No live provider calls.

- 2026-12-20 04:32 UTC · Primary reran the Stage 01 local command with the production Compose file. It passed. Captured rendered config privately with a synthetic key. Both ports loopback, credential only in API. Confirmed separate scripted image tag. Verified browser source archive contains build.js and Makefile, Debian archives match source manifest (6726dd7c… and f4799831…). Confirmed network checksum. Primary served web/dist/ on an ephemeral loopback port at /sub/Chesscape/ with fresh Chromium, 390×844, cache-control no-store. Worker installed 53 assets including all pieces and engine. Disconnected and reloaded before visiting other modes. b2b3 scored Good, Vision and puzzles loaded, all 12 offline Agents selected and full-body assets decoded, no controls, server hits or POSTs. All 29 Python tests reran with no loop warning after test lifecycle repair. Expected deliberately incomplete usage warnings only.

- 2026-12-20 04:35 UTC · `check11` identified that a prior production worker can cache the same origin in development. Worker documented using a fresh profile or unregistering first. Verified no scripted API path in the production image, checked all 61 local files against nginx after refreshing a stale notice locally and removing the nginx placeholder. Byte-identical. Primary `npm test`, `npm run build`, `npm run test:browser` passed (71 Vitest and 22 Chromium tests). Worker passed failed-install and update checks, private scripted Juno and API-down smoke. After teardown optional second start correctly halted at local preflight. Verified 15101 was solely in TCP TIME_WAIT with no listener or project, waited for expiry, then repeated local check successfully. Primary identified a regression in isolated prototype config detection and assigned correction.

- 2026-12-20 04:35 UTC · Prototype exception scoped to its exact file, two services, no published ports, with credential isolation enforced. Reviewer confirmed. Primary reran both rendered local preflights at production 18101/15101 and prototype 18102/15102 and all 31 tests in a network-disabled production runtime with current sources. Passed. Worker and reviewer also verified isolated simulated rate-limit failure. No live checks at this stage.

- 2026-12-20 05:00 UTC · Stage 15 dependency audit. `fix15tools` updated Vite 7.3.1 to 7.3.8 and Vitest 4.0.18 to 4.1.12. Transitive esbuild now 0.28.2. The primary compared lock entries against milestone 14 and verified production packages unchanged. Release owner independently reviewed the delta. Isolated npm ci passed. Both `npm audit` and `npm audit --omit=dev` now report zero findings.
