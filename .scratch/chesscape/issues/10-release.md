# 10: Release acceptance and authorized live play

Status: ready-for-agent

**What to build:** Qualify the reviewed production application and provide reproducible operating instructions.

**Blocked by:** [09 Prove integrated play and recovery](09-integration.md). Requires [stop 2](../../../RUNBOOK.md#stop-2-before-implementation) approval.

**Ownership:** Stage 15 only after independent whole-application review. Own release report, self-hosting guide and ticket evidence updates.

See [stories 1–16](../spec.md#user-stories), [architecture](../../../docs/architecture.md#verification-boundaries) and [mockups](../../../docs/design/mockups.html).

## Acceptance and validation

- [x] Follow [release acceptance](../../../stages/15-release-acceptance.md) and [preflight](../../../PREFLIGHT.md). Repeat the full deterministic regression and design review on the integrated build. Record exact commands, full exit status, interrupted steps, separate reruns, limitations and independently reviewed fixes.
- [x] Write docs/self-hosting.md with exact build, configuration, isolated startup, validation and teardown commands for a trusted host. Write docs/release-acceptance.md with browser, static, Compose and provider results. Keep credentials out of artifacts.
- [x] Before any production live call verify separate maintainer authorization, limits and exported credentials. Proposed only, Cipher up to three replies with openai:gpt-6-luna via OpenAIResponsesModel at low effort within documented per-turn limits. If blocked, record and keep acceptance open.
- [x] Use real production browser and Compose without test override across multiple turns. Verify legal replies, continued play and actual streamed tools. The coordinating and release agents reviewed both complete observations.
- [ ] Maintainer follow-up for human review of [the two observations and positions](../../../docs/release-acceptance.md#final-production-game) for accuracy, voice and discretion against [prototype findings](../../../prototypes/agent-play/README.md). No further provider use is needed.
- [x] Update report and tickets with actual outcomes, model, adapter, effort, usage, retries and skipped cases. Keep simulations and prior live checks separate. Any [comparison sampling](../../../RUNBOOK.md#evidence-for-comparison-runs) requires its own approved budget.

## Execution record

- Released for final integration after replacement authorization and successful qualification on the corrected build. See docs/release-acceptance.md and docs/self-hosting.md.
- Release15 and primary checked the release evidence, including pre-reply diagrams, board calculations and complete observations. Audit15fix reviewed the commentary fix. This is agent review. Exact quotations and diagrams are retained for the maintainer's own review.
- Deterministic requalification completed at 15:42 UTC. All 182 tests and isolated deployment verification passed after independent review. The production recheck verified two consecutive legal replies with matching commentary and streamed tools. No separate maintainer commentary assessment is claimed.

## Comments

- 15:25 UTC · Full application review cleared after corrections. Assigned stage 15 release15 with deterministic checks and two operating documents. Primary controls the separately approved live budget.

- 15:33 UTC · Deterministic release checks passed all 171 tests after correcting the local browser path. Production stack verified. First browser checker recorded HTTP success and both tools, then stalled before capturing the reply. No move retry. Multi-turn and commentary acceptance remain open.

- 15:44 UTC · After the first replacement failed qualitative review, fix15 and fix15client corrected fact grounding and language guards. Final clean suite exit 0, 182 passes. Production openai:gpt-6-luna via OpenAIResponsesModel, low, 1.e4 c5 2.Nf3 Nc6. Both replies and commentary verified. 4 model requests, 183 output tokens and 4 tool calls in the successful game. No automatic retries. No comparative sampling.

- 15:45 UTC · Independent audit15 verified the release evidence, usage totals, exact positions and observations. Separated human review from the completed agent review so the tracker records only work performed.
