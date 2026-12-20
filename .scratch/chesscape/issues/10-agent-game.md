# 10: Play and recover Agent games

Status: complete

**Blocked by:** [02 Verify cross-runtime play examples](02-play-examples.md), [04 Play local chess and edit](04-open-board.md), [09 Browse and rediscover Agent play](09-roster.md)

**What to build:** Play White against any available Agent and keep the game through navigation, interruptions and recovery.

**Ownership:** Agents owner extends roster callbacks and owns game view, persistent controller, HTTP reader and tests. Use 01 evaluation fixtures.

**References:** [Stories 2–4, 6, 10–14](../spec.md#user-stories), [requirements](../../../INITIAL.md), [architecture](../../../docs/architecture.md), [agents](../../../docs/design/agents.html), [mockups](../../../docs/design/mockups.html), [contract](../../../CONTRACT.md), [prototype](../../../prototypes/agent-play/README.md), [discovery](../../../docs/adr/0002-same-origin-agent-play.md), [pending](../../../docs/adr/0001-pending-agent-turns.md).

## Acceptance and validation

- [x] Start or reset with fresh game ID, confirm active replacement and disable reset while thinking. Support legal play through game end, board controls, injected quality, separate commentary and activity preferences, saved observation and public status.
- [x] Commit a legal nonterminal player move and pending attempt before one POST of complete chronological history. Lock move input. Only this action or explicit Retry can send a request. Keep the controller running across mode switches.
- [x] Require HTTP 200 NDJSON, strict incremental UTF-8 and contract-valid terminated lines. Display only real tool labels and statuses progressively. Require one terminal event and clean EOF, rejecting duplicates, trailing bytes and unmatched activity on success. Display the nonblank observation of at most 240 characters as plain text.
- [x] Atomically check exact legal UCI, attempt, game, opponent, history and FEN before appending once and retiring the attempt. Ignore stale callbacks after Clear or replacement. On error, invalid reply, cancellation, 330-second timeout or orphaned reload preserve the player move and mark interrupted.
- [x] Offer Retry on reachable provider failure with a repeat-charge warning. On API loss hide play, retain history and offer Resume game on recovery without changing selection or resending.
- [x] Run 02 streams in Vitest and scripted browser play. Count POSTs across navigation, reload, terminal moves and explicit Retry. Assert unchanged FEN and history on failures, one append on success, independent switches and no stale writes.

## Comments

- 2026-12-20 04:19 UTC · Fresh implementer `implement10` assigned after approval. Agent game controller, views, strict stream reader, tests and roster integration.

- 2026-12-20 04:25 UTC · `check10` found stale Running status, controls still actionable on transport loss, ambiguous duplicate JSON fields and overflow with long commentary. Assigned corrections and requested capped scrolling history and mobile board visibility.

- 2026-12-20 04:27 UTC · Worker paired visible tool statuses, gated play on transport loss, bounded history and commentary, and rejected ambiguous duplicate fields. Primary requested HTTP 502/504 handling too. Chromium tests include held probes after 502 and disconnect, navigation, reload, retry, terminal moves, stale writes and long mobile text. Primary `npm test` (71 across the app), build and all 19 Playwright tests passed with temporary Vite injection of the real evaluator. First temporary harness attempt also discovered a Vitest file by mistake. Restricting the temporary config to *.spec.ts as in the project resolved that discovery issue. 11 handles permanent wiring.

- 2026-12-20 04:47 UTC · Whole-application reviewer `review14` reproduced a pending reply recreating a cleared game across tabs. A second tab treated an active request as orphaned and offered another billable Retry. Reopened for cross-tab state guards, tab ownership and two-page regressions. Delegated to implement10, authorized minimal Activity refresh support.

- 2026-12-20 04:48 UTC · Whole-app review also reproduced cancellation of a healthy move stream by one failed roster GET. Implementer is separating UI availability from turn transport, with recovery via Resume and no second POST.

- 2026-12-20 04:49 UTC · Implemented ownership via Web Locks, per-game storage refresh on cross-tab changes and before committing, and no cancellation of paid work solely on roster unavailability. `review14` independently verified six Chromium cases including alias/base path, clear, replacement, shared completion, reload and probe failure. Worker 72 Vitest, 13 scoped Chromium tests and TypeScript passed. Without Web Locks after an unclean owner exit Retry can wait until the 330s deadline.
