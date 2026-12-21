# 10: Rehearse release checks and prepare live validation

Status: completed

**What to build:** Give operators repeatable evidence that the integrated application works and an explicit procedure for qualifying a real provider.

**Blocked by:** 09

**Ownership** — Integration harness, release commands and operating procedure inputs. Stage 15 owns final reports and execution of live checks. Include dedicated automated tests.

**References** — [Spec](../spec.md), [brief](../../../INITIAL.md), [architecture](../../../docs/architecture.md), [runbook](../../../RUNBOOK.md), [release](../../../stages/15-release-acceptance.md), [preflight](../../../PREFLIGHT.md), [prototype](../../../prototypes/agent-play/README.md), [contract](../../../CONTRACT.md), [mockups](../../../docs/design/mockups.html), [characters](../../../docs/design/agents.html)

## Acceptance and validation

- [x] Provide one repeatable full acceptance command covering production builds, Node, Python, corpus replay and hashes, real engines, browser and deployment suites. Run with external provider access disabled. Preserve full exit status, failing step, skipped checks and separate reruns. Document exact build, static, Compose, preflight, validation and cleanup commands.
- [x] Compare desktop and mobile against all design views, all pieces, grades, twelve portraits and bodies. Check keyboard, touch, transitions, storage and offline use. Exercise the same bytes on both hosts and all four modes. Verify source downloads and checksums.
- [x] Use a test-only scripted model through real production routes, native tools and proxy. Play multiple replies, verify progressive actions and commentary. Interrupt a pending turn, remove API, compare saved board and history, check twelve bundled profiles only and other modes, restore API and Resume then Retry without rebuild or automatic POST. Repeat two-tab tests. Check reachable missing-key deployment separately.
- [x] Prepare and dry-run safeguards for a separate opt-in host-driven production browser check. Require explicit stage 15 authorization and approved limits before real calls. Plan openai:gpt-6-luna via OpenAIResponsesModel at low effort, exported key only, per-turn defaults of 300 seconds, eight requests and 8,192 output tokens subject to authorization. Stop at limits. No live calls in implementation.
- [x] Stage 15 must independently rerun integrated checks, follow the self-hosting guide and verify multiple consecutive real replies in one game, legal history, tool timing, factual voice, privacy, usage and retries. Only sample three opponents for five replies each with separately approved comparison budget. Record actual outcomes, limitations and unrun cases in release report and tickets. Keep live acceptance open without authority or evidence. Neither rehearsal nor prototype qualifies.

## Comments

- 2026-12-21 17:39:52 UTC · 10 · start · build10 assigned offline acceptance and opt-in browser rehearsal. Stage 15 owns production check, documents and final validation.
- 2026-12-21 17:42:03 UTC · 10 · review · check10 reviewing acceptance commands, realistic provider-free simulation, safety limits and test coverage. Offline rehearsal started by build10.
- 2026-12-21 17:42:31 UTC · 10 · fix · Offline attempt A07Fibsg exited 1 at python-native, production container user could not traverse mounted tests. check10 flagged abbreviated paid flag and nested sync_playwright. Also requested prompt handling of provider errors before first tool, legal history and timing output. Assigned to build10.
- 2026-12-21 17:43:19 UTC · 10 · fix · JPNIKpoo exited 1 in host-tests. Two Agents browser assertions matched both the offline indicator and the game status. Scoped status selectors to the game and corrected review findings including stale tool timings, optimized mode and verification of deployed limits.
- 2026-12-21 17:45:02 UTC · 10 · fix · pc2r0Lpm exited 1 in host-tests at the second API outage, probe deadline equaled assertion timeout. Playwright assertion now allows 12 s. Independent in-progress layout checks found detached boards after route changes. Coordinator reran test_release_design and test_release_guard on isolated build, 3/3 passed after correction. Also verified explicit CLI rejects --a, --authorize and optimized Python (verify-10-guard.txt).
- 2026-12-21 17:46:42 UTC · 10 · review · check10 cleared code after Playwright desktop/mobile and authorization reruns and proxy10-rerun4 (exit 0). Three previous isolated attempts exited 1 reading the public response via CDP, uninitialized observer and canceled clone. Observer now inspects the application's reader bytes. Inspected timing, history, board and event assertions, run-only ticket10-validation.md and offline10.sh. No real provider traffic.
- 2026-12-21 17:48:16 UTC · 10 · handoff · build10 full command bash .scratch/runs/run-261221-02/offline10.sh, attempt ZyUaXS5w, exit 0 step=complete, no skips. Independently counted 58 Node, 79 Python plus 8 deliberate recovery repeats. Three scripted Juno replies. check10 approved. Remaining last item is independent stage 15 acceptance including the real production game.
- 2026-12-21 17:55:53 UTC · 10 · release · Stage 15 independent full acceptance R9bJIV6m exit 0, 60 Node and 82 Python tests + 8 repeats. Real production game 1.Nh3 Nf6 2.Ng5 d5 3.Nxh7 Nxh7. Three legal Juno replies, factual commentary, all actions before results, no private data or paid retries. Browser and command exit 0. Independent python-chess replay verified. Aggregate 6 requests, 2579 input tokens, 0 cached, 305 output. No separately approved 3×5 comparison.
