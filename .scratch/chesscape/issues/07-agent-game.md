# 07 Play and recover one saved Agent game

Status: ready-for-agent

Outcome: Complete · release accepted in run-261221-03

Blocked by: [06 Browse Agents and discover availability](06-roster.md)

## What to build

Start, play and resume against any available Agent. Preserve a completed player move through outages and allow one explicit retry at a time.

**Ownership** — Agents game, roster actions, Web Lock, stream transport and browser tests. Exercise controlled contract responses without a running provider.

See [stories 1–3, 12–16](../spec.md#user-stories), [mockups](../../../docs/design/mockups.html), [contract](../../../CONTRACT.md), [prototype](../../../prototypes/agent-play/README.md), [locking](../../../docs/architecture.md#one-active-agent-game-across-tabs), [stream](../../../docs/architecture.md#stream-and-commit), [ADR 0001](../../../docs/adr/0001-resume-agent-games.md), [ADR 0005](../../../docs/adr/0005-commit-agent-replies-after-eof.md) and the [verification strategy](../../../docs/architecture.md#verification-strategy).

## Acceptance and validation

- [x] Use Playwright for all twelve opponents. Start as White, name the saved opponent on replacement, test cancel and confirm. Start, Resume and reload issue no POST. Persist each legal player move before sending only complete UCI history to the selected route. Lock input while pending or finished. Test terminal play and failed storage.
- [x] Keep one exclusive nonqueued lock for the game or standalone action. Race two tabs at Resume and Retry with a held stream. Observe one POST, no competing write, Clear or replacement. Close owner, resume elsewhere, verify unchanged history and one append after explicit Retry. Test unsupported locks, page hide, stale empty slot and stale confirmation by rereading ID, revision and history under lock.
- [x] Split UTF-8 and lines, coalesce events, allow zero or paired tools and interleaving. Show real statuses progressively. Toggle plain text commentary and tool activity independently without revealing lines. Hold result until clean EOF, recheck ownership, request, save, observation and legality. Persist one reply and observation before publishing. Verify no double append.
- [x] Compare board and saved history with the pre-request snapshot on bad status, type, schema, notation, unmatched tools, missing or duplicate terminals, trailing data, illegal or multiple moves, interrupted result, timeout, failed write and late callbacks. Test 307 and 308 separately, each with one original POST, zero redirect target requests and no automatic retry.
- [x] Keep board and safe Retry on error event. Reprobe on invalid or broken responses. Continue routine checks during play without displacing a healthy game. On outage abort before releasing ownership, hide all game controls and preserve history. Restore API, Resume then Retry explicitly. Test navigation, Clear and replacement reject stale callbacks.

## Comments

- 2026-12-21 19:51:26 UTC · Started 19:51 UTC after 06 review. build07 owns Agent game, stream, Web Locks, roster wiring and tests. Overlaps end of 04 and review of 03.

- 2026-12-21 19:57:40 UTC · build07 fixed a roster selection reset on API recovery, matched server score filtering and integrated named badges. Initial type check and production build passed, 17 observation unit cases and 35 controlled browser cases passed.

- 2026-12-21 19:58:27 UTC · Primary reran all 35 controlled browser tests with 2 workers on dist07. All passed. inspect07 reviewing.

- 2026-12-21 19:59:11 UTC · inspect07 reproduced duplicate JSON move members silently accepted and stale unfinished tool activity after a failed turn. Request corrections alongside presentation-only change handling.

- 2026-12-21 19:59:42 UTC · Reviewer also reproduced a stale Axiom replacement after selecting Rivet. build07 correcting all three and preserving the displayed evaluation on preference changes.

- 2026-12-21 20:01:30 UTC · Integrated. inspect07 verified each fix including escaped duplicate fields and long history. Check, build and 17 unit tests passed. Primary repeated all 40 browser cases covering 12 opponents, timing, storage, lock ownership, outages, disconnect and redirects. Scripted tests only.

- 2026-12-21 20:17:45 UTC · review14 found common mate in 3 and 40cp formats escaped both filters. build02 correcting client, server and shared negative fixtures. Requalify after this change.

- 2026-12-21 20:18:34 UTC · review14 verified rejection of both mate in 3 and 40cp. build02 passed 35 parity cases and 114 offline backend tests. Primary started complete rerun for those changes. A follow-up review found successful Agent replies lacked a screen-reader turn announcement with tool activity disabled. build07 adding a polite live heading and browser checks separately.

- 2026-12-21 20:20:01 UTC · build07 made turn/result a persistent polite atomic heading. TypeScript and isolated production build and 40 cases passed. Primary inspected revised DOM, reran successful and terminal cases and verified the two accessibility assertions. No screen reader hardware test.

- 2026-12-21 20:24:42 UTC · Stage 15. Twelve scripted opponents passed. Stopping the service preserved the board and player move. Explicit retry committed one reply and play continued. Three real Rivet replies persisted through reload. The second observation described the pre-reply position. [Release evidence](../../../docs/release-acceptance.md)
