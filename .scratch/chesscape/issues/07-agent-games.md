# 07: Browse and play Agents

Status: ready-for-agent

**What to build:** Play White against any Agent when connected and recover the same game after a failed turn or outage.

**Blocked by:** [01 Play and restore standard Open Board](01-standard-board.md), [02 Serve all Agent profiles and model turns](02-agent-service.md). Requires [stop 2](../../../RUNBOOK.md#stop-2-before-implementation) approval.

**Ownership:** Agents mode, browser API client, roster asset validation and related tests using 02’s harness and fixtures.

See [stories 2–3, 6, 11–15](../spec.md#user-stories), [architecture](../../../docs/architecture.md#agent-availability-and-turn-protocol) and [mockups](../../../docs/design/mockups.html).

## Acceptance and validation

- [x] Use the [prototype](../../../prototypes/agent-play/README.md), [contract](../../../CONTRACT.md) and [commit decision](../../../docs/adr/0002-agent-turns.md). Validate twelve bundled [characters](../../../docs/design/agents.html), ratings and 24 images. Show only the browsable roster while checking or unavailable. Require exact uncached roster probes on entry, focus, recovery and every 15 seconds while visible. Coalesce and ignore stale responses.
- [x] On access offer Play and named Resume. Preserve one game through browsing and replacement cancellation. Confirm replacement. Save player moves first, lock input while pending and stop requests at game end. Persist accepted observation and independent commentary and tool switches. Show only safe text and actual tool statuses.
- [x] POST complete history once. Validate status, media type, strict incremental UTF-8 and NDJSON, matching tool counts and one newline-terminated final event. Allow generic zero-tool success while 02 enforces server policy. Commit legal move and checked prose once after clean EOF on the same active attempt and history.
- [x] Cancel on exit, replacement, clear, timeout or loss. Reprobe on failure. Healthy roster keeps game and Retry. Outage hides board and controls. Recovery waits for Resume. Never retry automatically.
- [x] Run shared Vitest fixtures including split bytes, malformed, unmatched, unfinished, duplicate, trailing, truncated, illegal and stale replies plus disconnect after result. Browser-test all opponents with 02, replacement and both failures. Assert unchanged pending save, identical history on explicit retry or resume and one legal append.

## Execution record

- Resolved by build07 with API filter alignment from build02. Roster availability, game persistence, tool activity, stream validation, recovery and clear are implemented.
- Audit07 found stale tab writes, 307/308 POST forwarding, numbered pawn disclosures, off-screen confirmation and incomplete retry/tool assertions. Worker corrections covered all five.
- Controlled offline Docker API and real Stockfish. All twelve opponents, 16 desktop/mobile cases with 28 successful controlled replies and six injected provider failures, 42 Agent unit checks and 15 offline API tests passed. Production proxy verification belongs to 09.

## Comments

- 15:02 UTC · Assigned build07 with 01 and 02 verified. Test using offline FunctionModel and native Stockfish.

- 15:25 UTC · Whole-application review by audit14. Build07 aligned the browser filter with server checks on ellipsis-prefixed pawn moves and zero-form castling. All 90 web tests passed.

- 15:42 UTC · Stage 15 fix15client matched the new API guards against hypothetical answers and indirect support including contractions. Independent audit15fix and the final 99 web unit tests cleared corrections.
