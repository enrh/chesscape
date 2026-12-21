# 02: Serve all Agent profiles and model turns

Status: ready-for-agent

**What to build:** Make every opponent available through the real stateless routes with streamed progress and one model-selected reply.

**Blocked by:** None. Requires [stop 2](../../../RUNBOOK.md#stop-2-before-implementation) approval.

**Ownership:** Python service, pinned dependencies, non-root API image and root .dockerignore through API build validation (preserve the prototype allowlist, allow only required API inputs and exclude the test harness from production), shared history and stream fixtures, Python tests and test-only provider harness.

See [stories 11–14, 16](../spec.md#user-stories), [architecture](../../../docs/architecture.md#stateless-api) and [mockups](../../../docs/design/mockups.html).

## Acceptance and validation

- [x] Extend the [prototype](../../../prototypes/agent-play/README.md) to the [contract](../../../CONTRACT.md). Project all twelve [profiles](../../../docs/design/agents.html) exactly without model access. Return 404 for unknown IDs. Replay full legal UCI histories with python-chess and matching game-end rules before provider access.
- [x] Apply profile voice and strategy, completed legal_moves and required tiered native Stockfish calls. Use empty engine environment, timeout and cleanup. The model chooses from all legal moves. Validate reply and brief grounded prose without plans, notation or tool data.
- [x] Stream only real tool lifecycles and a single terminal event via the request queue. Cancel on disconnect. Reuse both configured adapters, optional effort, 180 seconds, six requests, 16,384 output tokens total with remaining allowance per request and no retries. Categorize errors safely and redact diagnostics.
- [x] Provide a test-only FunctionModel harness for 07 and 09 with external model traffic disabled, controllable failure, delay and recovery. Exclude it from production.
- [x] Run routes offline in the network-disabled image for all profiles, mandatory tool policies, model choice outside suggestions, malformed histories, terminal games, bad output, missing configuration, cancellation, budgets and redaction. Require real native Stockfish with no skip. Publish shared fixtures per [verification boundaries](../../../docs/architecture.md#verification-boundaries).

## Execution record

- Resolved by build02. The controlled provider and shared fixtures are available to downstream tests.
- Independent review by audit02 caught acceptance of a result sent alongside unfinished tool use. The API now checks completed tools at the start of the final request.
- Rebuilt the non-root API image and ran 15 tests with Docker networking disabled, including all twelve profiles, real Stockfish and both sequencing regressions. No paid calls.

## Comments

- 2026-12-21 14:50 UTC · Assigned to build02 after Stop 2 approval. Parallel with 01.

- 15:07 UTC · Audit07 also found numbered pawn variations passed the server filter. Build02 fixed this and adjacent pawn move disclosure while preserving ordinary positional references. Rebuilt API, 15 offline tests passed in a network-disabled container.

- 15:25 UTC · Whole-application review by audit14. Build02 enforced JSON request media type before model access and extended commentary protection. Verified 16 offline API tests.

- Stage 15 · Cipher's production observation after 1.e4 suggested support that was absent and hinted at its reply. Assigned fix15 board facts and stricter commentary scope.

- 15:42 UTC · Fresh fix15 supplied direct attackers, defenders, piece arrival and central control as board facts while retaining model-authored responses. Reviewer audit15fix cleared the correction. All 18 offline API tests passed.
