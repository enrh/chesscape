# 03: Browse the stateless roster

Status: complete

**Blocked by:** [01 Remember mode and activity](01-shell.md)

**What to build:** Expose a compatible roster and indicate missing local requirements without spending a model request.

**Ownership:** API owner owns FastAPI routes, readiness and API tests. Ticket 01 supplies Python manifests and lock.

**References:** [Stories 10, 15](../spec.md#user-stories), [requirements](../../../INITIAL.md), [architecture](../../../docs/architecture.md), [contract](../../../CONTRACT.md), [agents](../../../docs/design/agents.html), [prototype](../../../prototypes/agent-play/README.md).

## Acceptance and validation

- [x] Project only id, intro, name, elo and about from the same bundled profiles for GET /agents and GET /agents/{agent_id}. Return 404 for unknown IDs.
- [x] Set X-Chesscape-Play to unavailable on invalid local settings, missing or blank selected key or missing native engine. Keep profiles readable. Never test provider acceptance here.
- [x] Use offline HTTP unittest for exact list and detail parity across twelve IDs, nullable intro, bad IDs and every readiness state. Assert zero model calls and no configuration or credential leakage.

## Comments

- 2026-12-20 04:12 UTC · Fresh implementer `implement03` assigned after approval. Read-only Agent profile API and readiness.

- 2026-12-20 04:14 UTC · `check03` passed. All twelve list/detail projections match the fixture, zero provider contacts, no credential disclosure. Primary reran `.scratch/runs/run-01/venv/bin/python -m unittest discover -s tests -q`, 16 checks passed including 4 roster cases. Extra provider effort regressions carried into 05.
