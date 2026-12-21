# 02: Discover the stateless API

Status: ready-for-agent

Outcome: integrated

**What to build:** Expose matching Agent information and a local availability signal without spending a turn.

**Blocked by:** None (can start immediately after build approval)

**Ownership** · API worker owns Python dependencies, HTTP application, profiles and readiness tests independently of 01.

[Stories 10–11, 16](../spec.md#user-stories) · [Architecture](../../../docs/architecture.md#agent-play) · [API contract](../../../CONTRACT.md) · [ADR 0001](../../../docs/adr/0001-agent-availability.md) · [Characters](../../../docs/design/agents.html) · [Verified prototype](../../../prototypes/agent-play/README.md)

## Acceptance and validation

- [x] Pin the architecture’s Python 3.13 stack. Load immutable bundled data. GET /agents and individual detail return exact AgentInfo projections including nullable intro. Unknown IDs return 404.
- [x] GET /ready returns 204 only with configured adapter, selected key and executable native engine, otherwise 503. Keep profiles available regardless. Reuse the preflight adapter for OpenAI Responses and Anthropic with configured or omitted effort and no model substitution.
- [x] Run provider-free Python HTTP tests for all twelve IDs, order, fields, ratings and matching art, missing setup and invalid configuration. Assert zero provider requests, private diagnostics and no server-side game state.

## Comments

2026-12-20 22:06:09 UTC · 02 · Started build02. Tickets 01 and 02 overlap.

2026-12-20 22:07:50 UTC · 02 · build02 delivered Python roster, readiness and tests. Independent audit02 started while build01 continues.

2026-12-20 22:08:45 UTC · 02 · Integrated after independent audit02 and primary verification. audit02 found an inaccessible engine could produce a 500. build02 added OSError handling and a regression verifying empty 503 with roster still available. Four tests passed on the final keyless Python 3.13 run with native Stockfish using `docker run --rm --network none -w /app -v "$PWD/backend:/app/backend:ro" -v "$PWD/docs/design:/app/docs/design:ro" chesscape-agent-play-run261220-01-api python -m unittest -v backend.test_discovery`. No paid calls.

2026-12-20 22:58:24 UTC · Stage 15 verification · Readiness and roster discovery passed keyless and through the deployed API. Production readiness returned 204. [Evidence](../../runs/run261220-01/verification/07-final/run.log)
