# 12: Integrate release verification

Status: ready-for-agent

Outcome: integrated

**What to build:** Verify the complete build and provide a repeatable procedure for qualifying it with a real provider.

**Blocked by:** [10 Install the static application offline](10-offline.md), [11 Self-host and recover through Compose](11-compose.md)

**Ownership** · Integrator owns cross-deployment tests, reproducible command and handoff to independent review and release acceptance.

[Stories 1–16](../spec.md#user-stories) · [Architecture](../../../docs/architecture.md#verification-boundaries) · [Release acceptance](../../../stages/15-release-acceptance.md) · [Preflight](../../../PREFLIGHT.md) · [Verified prototype](../../../prototypes/agent-play/README.md) · [Mockups](../../../docs/design/mockups.html)

## Acceptance and validation

- [x] Run a clean locked production build and one full deterministic acceptance command covering type checks, Vitest, Python, shared fixtures and both complete browser deployment suites. Compare served asset digests, verify real WASM through proxy and repeat outage and offline checks. Capture versions, commands, screenshots, failing step and exit status. Distinguish split reruns.
- [x] Provide reproducible static and private build, run, verification and teardown steps for stage 15. Include configuration, safe error diagnosis, distribution obligations, limits and known risks. Preserve per-ticket review and test outcomes. Hand integrated application to independent review and rerun after corrections.
- [x] Prepare the stage 15 procedure for separately authorized production browser turns across multiple replies. Verify provider, adapter, effort and approved total and per-turn limits first. Check both real tools, legal progression, observation accuracy, voice and privacy. Record sanitized usage and failures separately from simulations, preflight and prototype. No live calls to close this ticket.
- [x] Identify stage 15 deliverables [release report](../../../stages/15-release-acceptance.md) at `docs/release-acceptance.md` and operating guide at `docs/self-hosting.md`. Require actual results, limitations, unresolved checks and post-live update during release acceptance. Keep release open pending required authorization and evidence.

## Comments

2026-12-20 22:35:39 UTC · 12 · Started build12 after 10 and 11 integrated. Exclusive frontend dependencies and deployment runner. No live calls.

2026-12-20 22:36:55 UTC · 12 · build12 launched deploy/verify at 22:36:38 UTC with corrections to 08 still in progress. Preserve this initial result separately from final-build acceptance.

2026-12-20 22:37:05 UTC · 12 · Initial command exited 226 at dependencies (22:36:41 UTC), npm default cache under home is read-only. Use a writable temporary cache and repeat the entire command.

2026-12-20 22:38:16 UTC · 12 · build12 second full run from 22:36:56 UTC with temporary writable npm cache. Generated assets moved to a dedicated disposable Vite directory to avoid deleting other public files. audit12 started. Fresh command still required after staging changes.

2026-12-20 22:38:55 UTC · 12 · Second worker command exited 0 at 22:38:44 UTC. 77 Vitest, 98 static browser, 63 asset matches, 5 deployment browser and 19 Python tests passed. Isolation and teardown passed. Primary launched clean deploy/verify for revised asset staging.

2026-12-20 22:39:27 UTC · 12 · audit12 identified an operator procedure continuing after failed preflight, no bounded readiness wait on cold startup and an unnecessary unit-test dependency on generated files. Delegated to build12. Initial worker logs preserved under verification/01-worker and 02-worker.

2026-12-20 22:40:48 UTC · 12 · Integrated after independent audit12 and primary verification. audit12 also requested teardown immediately after preflight/build and conditional static serving. build12 addressed all findings. Primary checked Bash syntax and startup gates and reran 77 unit tests after source fixture change. Primary full deploy/verify from 22:38:54 to 22:40:40 UTC exited 0. All 77 Vitest, 98 static and 5 Compose browser tests, 19 backend tests, 63 digests and isolation checks passed. See verification/03-primary. No live acceptance yet. Repeat full command on final reviewed build.

2026-12-20 22:58:24 UTC · Stage 15 verification · Final deploy/verify exited 0 with 87 Vitest, 114 static browser, 5 deployment browser and 21 Python cases. Production passed on 3 of 6 authorized POSTs without retry. See docs/release-acceptance.md and docs/self-hosting.md. [Evidence](../../runs/run261220-01/verification/07-final/run.log)
