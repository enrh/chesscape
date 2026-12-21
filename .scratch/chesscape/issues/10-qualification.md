# 10 Integrated qualification

Status: ready-for-agent

Outcome: Complete · release accepted in run-261221-03

Blocked by: [08 Self-hosted operation](08-compose.md), [09 Static and offline distribution](09-offline.md)

## What to build

Prove the same client works with and without the service and that an interrupted player can continue safely. Separate implementation evidence from live release acceptance.

**Ownership** — Integration owner takes shared wiring, cross-language fixture consumption, production browser suite and full acceptance command after upstream owners finish. Stage 15 reviewer owns release evidence and operating instructions.

See [stories 1–17](../spec.md#user-stories), [designs](../../../docs/design/mockups.html), [characters](../../../docs/design/agents.html), [contract](../../../CONTRACT.md), [prototype](../../../prototypes/agent-play/README.md), [operations](../../../docs/architecture.md#operations), [release stage](../../../stages/15-release-acceptance.md) and the [verification strategy](../../../docs/architecture.md#verification-strategy).

## Acceptance and validation

- [x] For stage 14 run one reproducible keyless acceptance command covering clean production builds, type checks, Vitest, pytest and Playwright. Assert shared replay and wire fixture parity including all special moves and draw rules. Record command, exit and failing step, distinguishing any split reruns.
- [x] Compare both deployments with desktop and mobile references down to 320 px. Exercise every mode, keyboard and touch, independent persistence and clear, all art and badges. Wire evaluation to committed standard plies in Open Board, Puzzles and Agents. Verify real offline worker, no puzzle hints and no stale badges.
- [x] Check project-path static hosting and Compose with identical client output. Fetch local notices and matching source downloads on each. Verify offline entry into unvisited modes, no API cache and roster alone on static hosting.
- [x] Exercise all opponents deterministically. Check direct HTTP and streamed proxy with real tool callbacks and scripted model. Delay EOF after result, verify progressive activity and zero appends until clean close. Test both toggles, redirects, two-tab race and named replacement.
- [x] Interrupt a turn by stopping the API. Compare history including player move and board snapshot, verify roster alone and three local modes. Restart without rebuilding. Resume, explicitly Retry, see exactly one legal reply and continue.
- [x] Obtain independent whole-application review and revalidate corrections. Keep stage 15 open for the separate checks below.

## Stage 15 release gate

- [x] After implementation review rerun integrated checks. Record exact build, test, static and browser commands, results, skips and limitations in the release report at `docs/release-acceptance.md`. Write the self-hosting guide at `docs/self-hosting.md` covering trusted hosting, preflight, exported settings, provider failures, build, operation, live checks and teardown. Update tickets with actual outcomes.
- [x] Require separate explicit maintainer authorization and exported credentials. Proposed ceiling is three completed Rivet replies in one production browser game with openai:gpt-6-luna, OpenAIResponsesModel and low effort. Allow at most two explicit retries total, at most five POSTs. Stop at success or limit. Each turn allows 300 seconds, six model requests and 16,384 cumulative output tokens. No automatic retries or comparison sample.
- [x] Record actual calls and settings, legal replay, real tool timing, single appends, continued play, accurate brief in-character observations and absence of spoilers. Keep failures and skips separate from simulations, preflight and prototype evidence. Without authorization or successful validation report the blocker and leave acceptance open. After corrections, review and revalidate within authorization before [handoff](../../../stages/16-final-integration.md).

## Comments

- 2026-12-21 20:07:20 UTC · Started after 08 and 09 integration. build10 owns cross-language fixtures, deployment-level browser tests and one clean keyless acceptance command. Independent whole-app review, release validation and real production game still pending.

- 2026-12-21 20:10:20 UTC · inspect10 began during first integrated run. Primary reviewed the 09 build on desktop, 390 and 320 px. Logged no overflow or missing images. Found that preview inherited dev proxy and requested static isolation. Reviewer requested actual touch, visual comparisons, recovery without a reload and active local play during stop. Worker strengthening checks for delayed EOF.

- 2026-12-21 20:11:02 UTC · Full invocation 1 of tests/deployment/qualify exited 1 at static subpath and scripted Compose qualification. Prior steps passed including 94 Vitest, 109 pytest, 73 main browser tests. Deployment checks 4 passed, 2 failed. Outage status timed out and following opponent test got a 503. inspect10 also found backend acceptance of mate 3 and 40 cp despite client rejection, a simultaneous repetition and 100-halfmove draw reason discrepancy and preflight/isolation gaps.

- 2026-12-21 20:11:58 UTC · Invocation 2 exited 1 at dedicated loopback ports because of recently closed test sockets. Changed port checks to SO_REUSEADDR plus listen and added keyless local preflight. First deployment timeout matched the five-second probe deadline and the next test raced startup. Added explicit readiness, shorter DNS/connect timeout, active outage taps, output views, conditional engine expectation and draw precedence. Invocation 3 underway.

- 2026-12-21 20:13:33 UTC · Invocation 3 exited 1 at static subpath and scripted Compose qualification. All prior checks including 97 Vitest, 112 pytest, 73 main browser tests passed. Five deployment cases passed including twelve streamed opponents with delayed close. Resume assertion inspected an empty DOM before asynchronous Web Lock acquisition. Worker to wait for the board. Primary compared 18 views across both deployments to reviewed boards, art, controls and identity. Layouts matched. Requested settled captures after transitions.

- 2026-12-21 20:14:07 UTC · Invocation 4 exited 1 during local preflight. No listeners, but the original check rejected recently released TCP connections. inspect10 confirmed fixes in parity, delayed EOF, real touch, replay and release gating code. Requested a repeatable preflight socket check in generated preflight.py with a regression for a real listener.

- 2026-12-21 20:15:37 UTC · Integrated after inspect10 recheck. Full invocation 5 exit 0 step complete. All 97 Vitest, 112 pytest, 73 browser and 6 integrated browser cases passed with no skips. Restored board, player move, single append and continued play verified. Primary separately repeated new keyless port regression successfully. Invocation 6 with updated readiness check overlaps whole-application review. Last checkbox remains open until review.

- 2026-12-21 20:17:20 UTC · Invocation 6 exited 0 step complete. Port listener/TIME_WAIT unittest and rendered local preflight passed. 97 frontend and 112 backend tests, 73 Playwright and 6 integration scenarios passed again. Zero skips, one upstream deprecation warning. Received settled captures in views/qualification, verified test stack cleanup.

- 2026-12-21 20:20:01 UTC · Fresh whole-application review14 completed. Score formats fixed and confirmed. Primary full command after score corrections exited 0 at complete (stage14-final.log). 1 port regression, 99 Vitest, 114 pytest, 73 main Playwright and 6 deployment cases passed. Live heading change validated separately on 07 after client built. Rerun the full command with it in stage 15. Production provider game, release report and self-hosting guide remain.

- 2026-12-21 20:24:42 UTC · Stage 15. tests/deployment/qualify exited 0 at complete. One port regression, 99 Vitest, 114 pytest and 79 browser cases passed without skips. Approved real game completed in three POSTs and zero retries. See docs/release-acceptance.md and docs/self-hosting.md for evidence, limitations and commands. [Release evidence](../../../docs/release-acceptance.md)
