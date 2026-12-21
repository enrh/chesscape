# 08: Recover interrupted turns across tabs and outages

Status: completed

**What to build:** Keep the last saved position through outages and resume deliberately when connectivity returns.

**Blocked by:** 07

**Ownership** — Agents recovery and concurrency behavior plus adversarial Node and Playwright tests. Include dedicated automated tests.

**References** — [Spec](../spec.md), [brief](../../../INITIAL.md), [architecture](../../../docs/architecture.md), [wireframes](../../../docs/design/wireframes.html), [mockups](../../../docs/design/mockups.html), [prototype](../../../prototypes/agent-play/README.md), [contract](../../../CONTRACT.md), [availability](../../../docs/adr/0002-one-static-client.md), [commit](../../../docs/adr/0003-agent-turn-commit.md)

## Acceptance and validation

- [x] Reprobe while visible every 30 seconds, on visibility return, network recovery and transport failure. Ignore obsolete probes. Offline or failed checks cancel work and show only the twelve profiles and artwork. Test other available modes independently. Restore Start and Resume on fresh match without rebuild or POST. Explicit Retry alone requests an owed reply.
- [x] Keep the board and offer Retry on reachable provider errors including missing key. Use fixed safe messages, a browser deadline beyond server budget and feedback about potential charges. Invalidate obsolete work on navigation, reset, clear or storage change.
- [x] Split multibyte text and lines across chunks. Test invalid encoding, fragments, blanks, wrong types or extra keys, orphan and unfinished actions, tool error, repeated or missing terminals, trailing bytes, illegal moves, timeout, cancellation and interruption after result. Compare board, last observation and byte-for-byte history against pre-request snapshot on every failure.
- [x] Race Retry in two Playwright pages sharing storage with delayed response. Assert one POST, one append, busy feedback and no competing preference, clear or replacement writes. Verify owner preference changes within lock, cleanup before owner reset or clear, stale actions require fresh input and storage refresh never pays.
- [x] Close owner midstream and verify preserved history, released lock and explicit Retry before another POST. Test unavailable and denied locks with explanatory HTTPS or localhost guidance, roster intact and other modes unaffected.

## Comments

- 2026-12-21 17:25:53 UTC · 08 · start · build08 takes Agents control from build07 after verification. Overlaps 03 and 04.
- 2026-12-21 17:29:37 UTC · 08 · review · check08 reviewing browser recovery. First coordinator run on in-flight sources exposed missing_provider_key expectation and an outage-before-POST test race. Requested verification on fresh build.
- 2026-12-21 17:30:46 UTC · 08 · fix · Rerun passed 19 Node and 15 browser tests. check08 discovered delayed lock could change the opponent and player side after Start, triggering a paid opening. build08 asked to bind the action and test delayed grant.
- 2026-12-21 17:32:22 UTC · 08 · pass · check08 verified delayed-grant repair. Secondary fix separates fixed storage errors and persistent charge warning. Coordinator inspected the changes and reran 19 Node protocol/recovery and 17 browser tests, all passed (verify-08-final.txt).
- 2026-12-21 17:50:24 UTC · 08 · fix · Coordinator full rehearsal 2vZ9E5Wx exited 0 with 58 Node and 87 Python executions. Independent fullreview14 still reproduced a duplicated POST on HTTP 307 via local fixture. Assigned fresh repair14 to prevent redirects and require explicit Retry while preserving pending data.
- 2026-12-21 17:52:19 UTC · 08 · pass · repair14 disabled move and roster redirects. fullreview14 verified local 307 and 308 through Chromium, one POST, preserved pending move, no automatic Resume request. Coordinator reran full recovery and transition tests. No open application review defects.
- 2026-12-21 17:56:04 UTC · 08 · release · Stage 15, run-261221-02, R9bJIV6m. Eight recovery tests passed twice plus redirect and protocol checks. Concurrent Retry produced one POST. The provider-free deployment stopped and replaced the API. Disconnect preserved the save, Resume sent no POST and explicit Retry restored progress after reconnection.
