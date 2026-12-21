# 06: Serve the roster and stream stateless Agent turns

Status: completed

**What to build:** Retrieve matching profiles and observe real tool actions as a legal response is prepared.

**Blocked by:** 01 shared fixtures, 02 Agent choice

**Ownership** — FastAPI application, schemas, profile projection, replay and route tests. Use the existing runner and frozen fixtures. Include dedicated automated tests.

**References** — [Spec](../spec.md), [brief](../../../INITIAL.md), [architecture](../../../docs/architecture.md), [characters](../../../docs/design/agents.html), [contract](../../../CONTRACT.md), [prototype](../../../prototypes/agent-play/README.md), [commit](../../../docs/adr/0003-agent-turn-commit.md), [observations](../../../docs/adr/0004-grounded-observations.md)

## Acceptance and validation

- [x] Serve both provider-free GETs with exact required public fields including nullable intro from the same twelve records as the client. Test unknown IDs and missing key. Keep credentials and model creation out of roster requests.
- [x] Accept only the contract POST with complete chronological UCI history. Return 404 for unknown IDs and 422 for invalid shape, illegal or terminal histories before inference. Run 01 parity fixtures against python-chess including current draw policy and post-terminal rejection.
- [x] Stream HTTP 200 NDJSON from request-local work with real tool events as they occur and exactly one terminal result or safe error. Test first action before completion, interleaving, disconnect cancellation, engine cleanup and concurrent game isolation. No server storage.
- [x] Exercise all profiles through HTTP with scripted PydanticAI, real Stockfish and provider access disabled. Verify model choice, tier limits, grounded observations, budgets, diagnostics and privacy including failed tools and reachable API without key. Confirm no candidate moves, scores, plans or private output leak.

## Comments

- 2026-12-21 17:19:08 UTC · 06 · start · build06 assigned API, strict replay, streaming and profile projection. Overlaps 05, 06 and 07 after reviews of 01 and 02. Isolated outputs.
- 2026-12-21 17:21:19 UTC · 06 · review · build06 finished route layer and six HTTP tests. check06 independent review started.
- 2026-12-21 17:22:38 UTC · 06 · fix · All 18 tests passed. Extra review found a noncanonical castling alias accepted before inference and malformed body validation could reflect input or cause a 500. build06 correcting.
- 2026-12-21 17:23:32 UTC · 06 · pass · build06 fixed canonical castling and the validation handler. Coordinator inspected generated legal UCI matching, fixed 422 and reran 19 API/runner tests with networking disabled via test_agent_*.py, including both review regressions. See verify-06-final.txt.
- 2026-12-21 17:56:04 UTC · 06 · release · Stage 15, run-261221-02, R9bJIV6m. Seven API cases and twelve decision cases passed. Matched all profiles and verified strict replay, event privacy, safe errors, isolation and cancellation. Production browser received six paired tool calls and three legal results for Juno through Nginx.
