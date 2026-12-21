# 11: Self-host and recover through Compose

Status: ready-for-agent

Outcome: integrated

**What to build:** Serve the same frontend privately with streaming gameplay and recover from real API outages.

**Blocked by:** [03 Restore standard play after free moves](03-free-play.md), [04 Practice Vision](04-vision.md), [05 Solve rated puzzles](05-puzzles.md), [08 Stream a model-selected Agent reply](08-agent-api.md), [09 Play and recover a current Agent game](09-agent-game.md)

**Ownership** · Deployment worker owns Compose, image definitions, proxy and scripted deployment tests. Consume 01 output without editing static build files.

[Stories 10–16](../spec.md#user-stories) · [Architecture](../../../docs/architecture.md#distribution-and-local-operation) · [Preflight](../../../PREFLIGHT.md) · [API contract](../../../CONTRACT.md) · [ADR 0001](../../../docs/adr/0001-agent-availability.md) · [Verified prototype](../../../prototypes/agent-play/README.md)

## Acceptance and validation

- [x] Support classic builder with allowlisted context including profiles and shared adapter. Exclude secrets, caches, prototype and scratch. Bind separate loopback ports. Route only four API paths via runtime Docker DNS. Disable buffering, caching and retries. Set browser and proxy timeouts above backend deadline. Verify development proxy with integrator.
- [x] Validate rendered local preflight before startup with unique run project and assigned ports, stop on conflict. Verify only selected exported key reaches API process, no secrets in output or images. Use one shell and consistent Compose files through teardown. Keep any subnet or DNS mitigation run-local and revalidate.
- [x] Use test-only scripted provider with real HTTP and native engine. Start frontend independently. Check streaming timing, multiple turns, independent toggles, replacement cancellation and explicit retry after a provider error with healthy readiness. Exercise 502/503/504 and immediate readiness probe after ambiguous truncation with no repeated POST.
- [x] Stop API mid-turn. Assert unchanged board and persisted history after player move, only 12 illustrated profiles and no game controls. Play Open Board, Vision and Puzzles during outage. Restart without rebuilding. Confirm selected profile, named resume, unchanged history, explicit retry only and continued play. Verify no automatic replay.

## Comments

2026-12-20 22:27:39 UTC · 11 · Started build11 with build10. Assigned root Compose, nginx, image definitions and scripted deployment tests. One operator uses project chesscape-run261220-01 and ports 26120/26121 at a time. Keyless scripted override only during implementation.

2026-12-20 22:30:58 UTC · 11 · build11 reports classic builds and development/production proxy routes passed. Primary requested fail-closed standalone scripted browser checks, binding and key assertions, replacement cancellation and continued play following retry.

2026-12-20 22:31:58 UTC · 11 · audit11 independently reviewing deployment. build11 added require-scripted and check-isolation. Waiting for expanded suite teardown to rerun.

2026-12-20 22:33:26 UTC · 11 · Primary reran deploy/accept and deploy/check-isolation with scripted-network.yaml. Both rendered preflights, Vite and nginx route checks, 4 deployment tests (28.4 s) and dummy-provider isolation passed. audit11 requested stripping inherited credentials for build, config and preflight, consistent dist and unambiguous immediate reprobe timing. Assigned all to build11.

2026-12-20 22:35:39 UTC · 11 · Integrated after independent audit11 and primary verification. build11 isolated keys in the wrapper, blocked rendering and env file inputs, rejected stale dist configuration and timed the probe from a fresh mount. Primary repeated deploy/test-environment then deploy/accept && deploy/check-isolation (exit 0). Both rendered checks and proxies, all 4 deployment tests (28.6 s), synthetic credentials, image exclusion and startup passed. Actual container stopped mid-stream, restarted without rebuilding, explicit retry and continued play succeeded. 502/503/504 responses separately injected. Project torn down.

2026-12-20 22:58:24 UTC · Stage 15 verification · Five Compose browser checks passed including actual mid-turn stop and restart. Three live replies through nginx passed. Teardown succeeded. [Evidence](../../runs/run261220-01/verification/07-final/run.log)
