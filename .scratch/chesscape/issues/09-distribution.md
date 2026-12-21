# 09: Run one offline-capable client on Pages and Compose

Status: completed

**What to build:** Practise offline after a complete download and enable Agent games by running the API alongside the same files.

**Blocked by:** 03, 04, 05, 06, 08

**Ownership** — Integrator owns final manifests, service worker, deployment scripts, Docker and proxy configuration, Compose and preflight. Include dedicated automated tests.

**References** — [Spec](../spec.md), [brief](../../../INITIAL.md), [architecture](../../../docs/architecture.md), [availability](../../../docs/adr/0002-one-static-client.md), [contract](../../../CONTRACT.md), [preflight](../../../PREFLIGHT.md), [release](../../../stages/15-release-acceptance.md)

## Acceptance and validation

- [x] Build both production components from clean allowlists and locked dependencies. Publish only generated static files as a Pages-compatible artifact. Verify identical web bytes under a project subpath and Compose, relative routes, MIME, source downloads and notices. Exclude prototypes, specimen scripts and secrets. Supply matching sources and instructions for covered native components if distributing images.
- [x] Cache all architecture runtime assets by path and content version. Report readiness only after complete install. Test cold, warm and offline reload including index, puzzles, art, real WASM and notices. Failed upgrades preserve earlier cache. Wait for old clients to close and remove only obsolete caches in scope. Preserve saves. Never cache API or POST traffic.
- [x] Serve static files with API absent. Proxy same-origin endpoints with dynamic upstream resolution, progressive unbuffered NDJSON, no retries, caching, transformation or compression and timeout beyond server deadline. Verify API replacement and disconnect propagation. Use separate stateless API with native Stockfish, runtime model and optional effort, selected exported key only, no persistent volumes and trusted loopback exposure.
- [x] Keep project uniqueness checks. Require both exact web and API loopback TCP mappings (service, target and published port) only for rendered production Compose configurations. Add regression tests preserving preflight before a Compose file exists and for the prototype with zero published ports. Reject missing, extra, swapped, duplicated, conflicting or in-use mappings and project conflicts without printing secrets. Recheck run-specific network availability and rendered configuration before startup per architecture. Tear down only this project's resources.
- [x] Run production builds and Playwright on both hosts with provider disabled. Verify all modes, static and API-down roster only, missing-key error distinct from outage and recovery without rebuild.

## Comments

- 2026-12-21 17:32:22 UTC · 09 · start · build09 assigned integrated deployment after all 01–08 verifications passed.
- 2026-12-21 17:35:39 UTC · 09 · review · check09 independent review started while build09 finishes proxy and offline tests. Both services served actual files with keys unset. Verified roster GET through web on 26221. Initial hash-route offline reload issue identified by worker.
- 2026-12-21 17:37:20 UTC · 09 · fix · check09 found overly wide Docker context rules, credential selection independent of model, offline host guard missing a check inside the deployed API and false offline readiness on partial cache loss. build09 assigned corrections with sentinel-only tests.
- 2026-12-21 17:39:52 UTC · 09 · pass · At 17:39 check09 approved all four corrections and isolated checks. build09 passed 4 distribution tests, real proxy/fixture with IP replacement, 13 readiness, 2 config and 8 Open Board browser checks and removed stack. Coordinator verified provider-only sentinel selection, collision rejection, build and Pages archive, plus 17 local checks (verify-09-final.txt) including partial-cache recovery and false readiness. No provider key used.
- 2026-12-21 17:56:04 UTC · 09 · release · Stage 15, run-261221-02, R9bJIV6m. All four distribution tests and the proxy scenario passed. Compared 79 static files, verified engine downloads, exercised offline reload, missing key and API replacement without rebuilding. Both deployments cleaned up. Public Pages deployment remains unrun.
