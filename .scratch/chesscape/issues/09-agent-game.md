# 09: Play and recover a current Agent game

Status: ready-for-agent

Outcome: integrated

**What to build:** Play as White against any available Agent, keep one resumable game and recover safely from interrupted turns.

**Blocked by:** [07 Browse Agents and track availability](07-roster.md)

**Ownership** · Agents worker owns game panel, transitions, stream client and tests. Use shared HTTP fixtures and an evaluation double.

[Stories 2–4, 7, 11–14](../spec.md#user-stories) · [Architecture](../../../docs/architecture.md#http-boundary) · [API contract](../../../CONTRACT.md) · [ADR 0001](../../../docs/adr/0001-agent-availability.md) · [Verified prototype](../../../prototypes/agent-play/README.md) · [Mockups](../../../docs/design/mockups.html) · [Discovery](../../../docs/brainstorming.md)

## Acceptance and validation

- [x] Test all twelve starts with controlled browser responses. Show portrait, status and outcome. Persist opponent, color, complete UCI moves, observation, display preferences and independent commentary and real activity toggles. Default evaluation off. Confirm replacement including reset. Cancel preserves prior view and game.
- [x] Persist legal player move before one POST unless terminal. Lock input during Agent turn. Require successful NDJSON, fatal incremental UTF-8 decoding, newline framing, exact fields, matching completions and one terminal event. Accept valid zero-tool results. Show only actual tool labels and render observation as plain text.
- [x] Wait for clean EOF, recheck token, opponent, history, side, exact legality and observation. Consume token once and append move and observation atomically. Test split multibyte data, delayed EOF, disconnect after result before EOF, invalid framing, illegal move, bad commentary, mismatched or unfinished tools, errors, duplicate or trailing records and repeated callbacks. Verify exactly one append on success and unchanged board and persisted history on failure.
- [x] Abort and invalidate on navigation, roster return, exit, replacement, clear or outage. Late results cannot overwrite state. Test 502/503/504 loss and immediate readiness re-probe on ambiguous truncation. With healthy readiness offer explicit retry on failure. On recovery retain selection and offer named resume. Reload, focus, reconnect and resume never resend. Verify desktop and mobile browser journeys including saved pending turn and independent toggles.

## Comments

2026-12-20 22:16:12 UTC · 09 · Started build09 following 07. Concurrent with 08 and audit06.

2026-12-20 22:23:44 UTC · 09 · build09 passed 31 unit and 30 browser cases with the final timeout and navigation checks. Independent audit09 started.

2026-12-20 22:24:41 UTC · 09 · Primary repeated 31 Vitest and 30 browser tests. audit09 reproduced client commentary screening gaps, duplicate result members, loss of preferences on reset and stale tool progress on stream error. Changes required.

2026-12-20 22:25:01 UTC · 09 · Assigned findings and missing interrupted-turn explanation to build09.

2026-12-20 22:27:12 UTC · 09 · Integrated after independent audit09 and primary verification. build09 matched backend screening, rejects duplicate fields including escapes, retains preferences on reset and reports interruption without stale progress. Fixed the evaluation test double to intercept only the engine. Primary inspected code, repeated production build, npm test -- agent roster (36) and npm run e2e -- agent roster (32). All provider responses simulated.

2026-12-20 22:42:45 UTC · 09 · Whole application review reproduced delayed EOF in one tab overwriting an Agent replacement made in a second tab. Assigned fix14client to honor current saved game and invalidate stale actions while retaining storage fallback.

2026-12-20 22:43:29 UTC · 09 · fix14privacy owns the observation screen and independent shared fixture tests alongside fix14client. No overlapping edits.

2026-12-20 22:44:49 UTC · 09 · Shared commentary checks passed. whole14 asked to review all revisions again before acceptance.

2026-12-20 22:44:55 UTC · 09 · fix14client now observes external changes and verifies current game revision on actions and delayed completion. Also tested local fallback after failed writes.

2026-12-20 22:49:55 UTC · 09 · release15 found an interrupted status missing the approved error styling and a stretched gray Retry turn. Fresh fix15agent assigned.

2026-12-20 22:50:39 UTC · 09 · Additional scope for fix15agent includes touch cancellation of promotion, status hierarchy and a primary Play or Resume action matching approved design.

2026-12-20 22:52:16 UTC · 09 · fix15agent added wrapped touch cancellation, restored focus without a POST, active primary roster action, status icons and 44px Retry turn. Worker build, 27 Agent unit and 40 browser checks passed. Primary reviewed code and independently reran 70 browser tests for Agents, Puzzles and evaluation with all release fixes. All passed.

2026-12-20 22:58:24 UTC · Stage 15 verification · Live Pip game 1. e4 d5 2. exd5 Nf6 3. Bb5+ Nbd7 passed with both tool labels and accurate commentary. Cross-tab stale results, touch promotion cancellation, recovery and explicit retries passed separately. [Evidence](../../runs/run261220-01/verification/07-final/run.log)
