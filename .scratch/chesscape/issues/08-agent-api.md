# 08: Stream a model-selected Agent reply

Status: ready-for-agent

Outcome: integrated

**What to build:** Let each Agent choose a legal reply and provide grounded commentary with real streamed tool events.

**Blocked by:** [01 Play and resume a standard game](01-standard-game.md), [02 Discover the stateless API](02-api-discovery.md)

**Ownership** · API worker owns turn endpoint, tooling, provider integration and Python tests. Consume shared histories and fixtures from 01.

[Stories 11–12, 14, 16](../spec.md#user-stories) · [Architecture](../../../docs/architecture.md#model-and-tools) · [API contract](../../../CONTRACT.md) · [Verified prototype](../../../prototypes/agent-play/README.md) · [Characters](../../../docs/design/agents.html)

## Acceptance and validation

- [x] Accept only strict JSON chronological history. Replay in python-chess from standard start with shared current-position endings. Test unknown ID 404, malformed, illegal and terminal histories 400, missing setup 503 before streaming. Return typed NDJSON and a single terminal result or safe error. No retained game data.
- [x] Apply the prototype findings without runtime imports. Provide profile voice, style, weaknesses, target Elo and coordinate-free ownership facts for either color. Invoke legal_moves and native Stockfish once each sequentially in requested order. Emit actual starts and successful completions. Isolate engine environment. Enforce tier depths 5/8/11/14 and suggestion caps 1/2/3/4. Allow independent legal choices.
- [x] Validate strict output, commentary length and privacy per architecture. Allow one disclosure correction with fixed move and no further tools. Enforce 300 seconds, eight model requests, two tools and 32,768 cumulative output tokens with remaining allowance per request. Fail closed on missing usage. Disable SDK retries, redirects and HTTP replay.
- [x] Run keyless FunctionModel HTTP tests with native Stockfish across all profiles, both colors, off-list choice, ownership regression, correction failures, missing or duplicate tools, usage overruns and safe categorized failures. Verify started reaches client before blocked tool completes, deadline and disconnect cancel work and close engines. Assert no secrets, prompts, candidates, raw errors or rejected text in public output or logs.

## Comments

2026-12-20 22:13:05 UTC · 08 · Started build08 in parallel with 06 and 07.

2026-12-20 22:17:12 UTC · 08 · build08 finished, audit08 started. Primary reran keyless Docker suite, 14 tests passed, includes real Stockfish on all 12 profiles. Command `docker run --rm --network none -w /app -v "$PWD/backend:/app/backend:ro" -v "$PWD/docs/design:/app/docs/design:ro" -v "$PWD/fixtures:/app/fixtures:ro" chesscape-agent-play-run261220-01-api python -m unittest discover -s backend -v`.

2026-12-20 22:19:27 UTC · 08 · audit08 reproduced conflicting model outputs, a hidden SDK recovery path for Anthropic, disclosure gaps and generic diagnostic mapping. Assigned correction to build08. No actual provider requests.

2026-12-20 22:23:44 UTC · 08 · Integrated after independent audit08 and primary verification. build08 tightened SDK send accounting, rejected premature and conflicting final outputs, filtered private disclosures and mapped safe failure types. Primary inspected fixes and reran all 18 tests without network or credentials, including the hidden send regression.

2026-12-20 22:36:38 UTC · 08 · Additional primary check during 12. Network-disabled PydanticAI FunctionModel provided one raw final_result with two move keys (a7a6 and b8c6) after both real tools. The decoder accepted the latter. Assigned fix08 to reject ambiguous raw output without spending another request. Review this delta again before release.

2026-12-20 22:37:29 UTC · 08 · fix08 moved strict duplicate-key handling to the shared wire layer and applied it to raw typed output. Primary confirmed the original reproduction is rejected and all 19 keyless Python tests passed again.

2026-12-20 22:38:03 UTC · 08 · Fresh review08delta passed the correction, including duplicate escaped fields, two-request bound and private text exclusion.

2026-12-20 22:43:29 UTC · 08 · whole14 reproduced candidate lists and plain-language plans slipping past both screens in a mocked provider and Chromium. Assigned fix14privacy to match both checks with shared tests of correction and repeated disclosure. Mocked SDK usage ceilings and missing usage behaved correctly.

2026-12-20 22:44:49 UTC · 08 · fix14privacy added shared disclosures and clean examples and guarded a single same-move correction. Primary reran all 21 Python tests with network disabled and 9 frontend privacy cases. Screening remains heuristic.

2026-12-20 22:58:24 UTC · Stage 15 verification · Native engine and provider isolation passed. Three live Pip turns each completed both tools and produced a legal result. The one-opponent sample does not calibrate target ratings. [Evidence](../../runs/run261220-01/verification/07-final/run.log)
