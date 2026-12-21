# 09: Prove integrated play and recovery

Status: ready-for-agent

**What to build:** Exercise all four modes through both production deployments in one repeatable deterministic acceptance command.

**Blocked by:** [08 Install and deploy one offline-capable build](08-distribution.md). Requires [stop 2](../../../RUNBOOK.md#stop-2-before-implementation) approval.

**Ownership:** Cross-mode Playwright suite, test-only Compose override using 02’s harness, acceptance runner and integration evidence.

See [stories 1–16](../spec.md#user-stories), [architecture](../../../docs/architecture.md#verification-boundaries) and [mockups](../../../docs/design/mockups.html).

## Acceptance and validation

- [x] Run clean builds, dataset checks, Vitest, shared fixtures and offline Python tests with native engine required. Use no live provider. Verify [prototype](../../../prototypes/agent-play/README.md) behavior through the production proxy including progress before EOF.
- [x] Compare desktop and mobile against [identity](../../../docs/design/identity.html), [layouts](../../../docs/design/wireframes.html), mockups and all [characters](../../../docs/design/agents.html). Check keyboard, touch, navigation, persistence, clear, special moves, endings, real WASM and badges, Vision and puzzles.
- [x] Serve the same build under a Pages subpath and isolated Compose. Verify offline reload, roster-only static access and connected play with independent commentary and tools.
- [x] Fail controlled provider with roster healthy. Verify panel error and unchanged pending save and board. Restore provider, click Retry and assert one identical POST and exactly one legal append.
- [x] Stop API mid-turn. Assert unchanged history and placement, only bundled roster with no controls and all local modes usable. Restore without rebuilding. Assert zero automatic POSTs and one legal reply after Resume.
- [x] Record full command, exit status, failing step and separate reruns.

Close this ticket after its own independent review and successful validation. The separate [stage 14](../../../stages/14-orchestrated-implementation.md) whole-application review, resolution of consequential findings and revalidation still gate ticket 10.

## Execution record

- Resolved by build09. bash tests/acceptance.sh runs the clean deterministic suite and separate production proxy checks with controlled API. Desktop and mobile captures verified.
- Audit09 identified early Compose cleanup ownership risk and missing endpoint checks. Worker corrected both, isolated credential sources and verified controlled image identity. Capture waits for board motion and fonts.
- First worker run exit 1 at final JSON import discovery, second exit 0. First primary run stopped at preflight with TIME_WAIT on 26131, exit 1. Same full command after expiry exited 0. Passed 14 preflight, 86 Vitest, 46 static browser, 15 offline API and 4 controlled browser tests. No split reruns.

## Comments

- 15:14 UTC · Assigned build09 after distribution checks. Production browser paths, controlled API, no external model calls.

- 15:25 UTC · Whole-application review by audit14. Post-review complete rerun passed 171 tests plus distribution checks, exit 0.

- 15:42 UTC · After release corrections, the complete command passed 182 tests and deployment checks, exit 0. Evidence in 15-reviewed-full.txt.
