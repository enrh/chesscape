# 02: Choose a legal move and speak in character

Status: completed

**What to build:** Produce a verified Agent decision from a supplied profile and replayed board without requiring any frontend or server route.

**Blocked by:** None (can start immediately)

**Ownership** — Python turn runner, observations, shared provider adapter and pinned Python environment. Use the architecture callback interface and own prototype-derived fixtures independently of 01. Include dedicated automated tests.

**References** — [Spec](../spec.md), [brief](../../../INITIAL.md), [architecture](../../../docs/architecture.md), [characters](../../../docs/design/agents.html), [prototype](../../../prototypes/agent-play/README.md), [observations](../../../docs/adr/0004-grounded-observations.md), [contract](../../../CONTRACT.md)

## Acceptance and validation

- [x] Use Python 3.13, pinned PydanticAI slim 2.83.0, python-chess and actual native Stockfish. Run scripted responses offline with provider access disabled for all twelve profiles and both sides. Prompt with profile, target Elo, tactics, strategy, weakness, history, FEN and side.
- [x] Emit real starts and successful completions through the callback. Require legal_moves and stockfish exactly once each. Return full legal choices privately and apply architecture tiers at depths 3, 6, 9 and 12 with mover-relative scores and restricted detail. Start engine with empty environment and close on success, cancellation, timeout and failure.
- [x] Validate typed model move and focus. Reject illegal output and missing or repeated tools without substituting an engine choice. Render 1–240 characters of distinct voice from proven facts after replay with verified fallback. Test both prototype replies, bishops on c8 and f8 and completed castling. Review samples for truth, voice and privacy.
- [x] Reuse lazy OpenAIResponsesModel and AnthropicModel configuration with optional effort, selected exported key only and no fallback. Enforce remaining time and tokens per call, 300 seconds, eight requests and 8,192 output tokens total, no SDK or Agent retries.
- [x] Test configuration, authentication, permission, availability, rate, unsupported parameter/schema, network, timeout, usage, engine, invalid output and application failures. Allowlist safe categories, causes, status, codes and aggregate usage. Assert secrets, headers, prompts, analysis, raw exceptions and tracebacks never escape.

## Comments

- 2026-12-21 17:11:37 UTC · 02 · start · build02 started at 17:11:02, overlapping build01. Owns Python runner, pins, grounded observations and tests.
- 2026-12-21 17:13:45 UTC · 02 · review · check02 independent review started on runner and tests while build02 validates.
- 2026-12-21 17:15:30 UTC · 02 · review · build02 handoff at 17:15:11. Reported 10 offline tests, all opponents and consecutive Juno observations. Asked for more expressive verified facts, implemented.
- 2026-12-21 17:16:06 UTC · 02 · fix · Coordinator reran 10 tests (verify-02.txt). check02 identified errors with no HTTP status collapsing to generic provider failures and coverage using production constants. Requested safe category and independent expected values.
- 2026-12-21 17:17:28 UTC · 02 · review · build02 corrected statusless errors and explicit tier and status assertions. Coordinator passed 12 tests with docker run --rm --network none and the offline spike image, python -B -m unittest discover -s tests -p test_agent_choice.py -v. See verify-02-final.txt. check02 verifying corrections.
- 2026-12-21 17:17:37 UTC · 02 · pass · check02 independent re-review passed 12/12. Verified pinned native environment, truthful sample observations, no provider traffic. Overlapped 01.
- 2026-12-21 17:56:04 UTC · 02 · release · Stage 15, run-261221-02, R9bJIV6m. Twelve decision tests passed with scripted PydanticAI on both sides, native Stockfish, prototype corrections and safe failures. Production Juno chose g8f6, d7d5 and f6h7 legally with factual observations. Target Elo remains uncalibrated.
