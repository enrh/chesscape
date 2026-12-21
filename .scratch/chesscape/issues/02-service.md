# 02 Stateless Agent service

Status: ready-for-agent

Outcome: Complete · release accepted in run-261221-03

Blocked by: None after stop 2

## What to build

Request a turn for any opponent over direct HTTP. Let the model choose while exposing only real tool events and a validated move and observation.

**Ownership** — Backend, Python dependency locks, native engine setup and shared language-neutral replay and stream fixtures. Preserve the independent prototype and shared adapter. Supply runtime inputs to 08.

See [stories 11–13, 17](../spec.md#user-stories), [contract](../../../CONTRACT.md), [profiles](../../../docs/design/agents.html), [prototype](../../../prototypes/agent-play/README.md), [service](../../../docs/architecture.md#stateless-agent-service), [operations](../../../docs/architecture.md#operations) and the [verification strategy](../../../docs/architecture.md#verification-strategy).

## Acceptance and validation

- [x] Run pytest without keys through FastAPI with scripted FunctionModel and real native Stockfish. Lock Python 3.14 dependencies per operations and record engine version. Compare both GET routes with all twelve bundled public projections in order, required nullable intro included. No model or engine initialization on GET, no caching or persisted state.
- [x] Test unknown IDs, strict body with no extra fields, sanitized 422, empty history, exact UCI replay from start, null and illegal moves, terminal or post-terminal history and automatic draw policy including mate precedence. Reject invalid history before provider access. Supply parity fixtures for 10.
- [x] Exercise every profile prompt including voice, tactics and weaknesses. Require legal_moves once for all, Stockfish absent for bottom four and once for middle and top four at depths 8/12 with up to 3/5 lines respectively. Verify same root, scores from side to move, tool results returned before final selection and acceptance of a legal choice outside engine suggestions.
- [x] Observe immediate real starts and successful completions, interleaving and exactly one LF-terminated result or safe error over HTTP 200 NDJSON. Reject skipped, early or duplicate tools, illegal output, blank, letterless, overlong or notation-bearing commentary per service policy. Assert no candidates, scores or internal details leak. Cancel on disconnect and close engine with clean environment even on failure.
- [x] Verify both preflight adapters, optional effort absent and set, turn-time configuration checks and no fallback. Simulate every operations error category with sentinel secrets. Check sanitized diagnostics and logs, 300 s deadline, six requests, cumulative 16,384 output tokens with per-request remaining cap and no SDK or validation retries.
- [x] Give 09 a locked backend inventory covering direct and transitive packages and native Stockfish. Verify installed versions against lock or package revisions and include hashes, origins, copyright and license texts.

## Comments

- 2026-12-21 19:41:24 UTC · Started in parallel at 19:41 UTC. build01 owns frontend and build02 owns backend and shared fixtures. No overlapping write paths.

- 2026-12-21 19:45:10 UTC · Independent review by inspect02 began while worker finalized tests. Primary requested detailed allowlisted diagnostics and parity fixture for pinned en passant.

- 2026-12-21 19:47:05 UTC · inspect02 reproduced typed provider errors losing category, a broken pipe propagating through ASGI, and a disclosed engine score. Requested corrections and broader limit and depth checks.

- 2026-12-21 19:49:21 UTC · Integrated. inspect02 verified typed exceptions, UTF-8 rejection, failed-send cancellation, signed score perspective, 35 locked Python packages and all 36 notices. Worker added explicit integer and mate-score disclosure tests. Primary repeated the offline pytest run with real Stockfish 17.1 and scripted PydanticAI. 109 passed, one upstream python-chess asyncio deprecation warning. Runtime and scripted entrypoints in backend/README.md.

- 2026-12-21 20:11:02 UTC · Follow-up by build02 requested to align score filtering with browser and add cross-language stream fixtures.

- 2026-12-21 20:11:25 UTC · Follow-up complete. build02 aligned mate-distance and cp filters and added two shared stream cases. Offline backend tests passed 111. Final combined coverage follows in 10.

- 2026-12-21 20:17:45 UTC · review14 found common mate in 3 and 40cp formats escaped both filters. build02 correcting client, server and shared negative fixtures. Requalify after this change.

- 2026-12-21 20:18:34 UTC · review14 verified rejection of both mate in 3 and 40cp. build02 passed 35 parity cases and 114 offline backend tests. Primary started complete rerun for those changes. A follow-up review found successful Agent replies lacked a screen-reader turn announcement with tool activity disabled. build07 adding a polite live heading and browser checks separately.

- 2026-12-21 20:24:42 UTC · Stage 15. 114 pytest cases passed with one upstream python-chess deprecation. The self-hosted API delivered three legal Rivet results with both required tool pairs. [Release evidence](../../../docs/release-acceptance.md)
