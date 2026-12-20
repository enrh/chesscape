# 05: Play a streamed model turn

Status: complete

**Blocked by:** [02 Verify cross-runtime play examples](02-play-examples.md), [03 Browse the stateless roster](03-roster-api.md)

**What to build:** Return a legal model-selected reply and brief observation with genuine tool activity.

**Ownership:** API owner extends routes and owns turn orchestration, provider integration, diagnostics and server tests.

**References:** [Stories 11–15](../spec.md#user-stories), [requirements](../../../INITIAL.md), [architecture](../../../docs/architecture.md), [contract](../../../CONTRACT.md), [prototype](../../../prototypes/agent-play/README.md), [agents](../../../docs/design/agents.html).

## Acceptance and validation

- [x] Replay full history with python-chess per POST /agent/{agent_id}/move. Reject malformed bodies before streaming and unknown opponents, invalid or terminal histories before provider use. Keep no game state or transcripts.
- [x] Reuse the validated adapter, profile prompts, side, FEN, six recent plies and tone examples. Require one legal_moves invocation for every Agent and one private top-three Stockfish call only at 1400–1850 (depth 6) or 2000–2400 (depth 10). Remove used tools and gate typed output. Allow any legal model choice.
- [x] Stream real started and successful complete events as they occur, then one result or safe error via NDJSON. Validate exact legal UCI and a letter-bearing observation up to 240 characters, rejecting candidate notation. Exclude private details, cancel on disconnect and close engines.
- [x] Preserve provider selection, optional effort, credential isolation and architecture diagnostics. Cap each turn at 300 seconds, eight requests and 16,384 cumulative output tokens, subtract usage, fail on missing usage and disable SDK and validation retries.
- [x] Run 02 and offline unittest with scripted PydanticAI and provider transports plus real tools. Verify all tiers, browser parity, timing, budgets, invalid outputs, categorized failures, redaction and cleanup. Reserve live calls for release.

## Comments

- 2026-12-20 04:14 UTC · Fresh implementer `implement05` assigned after approval. Streamed turn implementation with native tools and isolated provider fixtures. Reuse the approved adapter and roster config.

- 2026-12-20 04:21 UTC · `check05` found default 422 body reflection, LAN and hyphenated notation escapes and incomplete provider accounting. Implementer fixed all three, added bounded engine cleanup and per-response usage guard. Reviewer confirmed all 12 profiles, actual legal and Stockfish invocations, mocked Juno at low effort with ceilings 16384 → 16284 → 16184, no continuation on missing/zero/partial usage including final request. Primary reran `python -B -m unittest discover -s tests -v` in network-disabled chesscape-agent-play-run-01-api with current source via tar. All 29 passed. Mocked missing usage produces expected warnings. Combined suite also warns about a synchronous event loop, to address during test integration. No live validation here.

- 2026-12-20 04:48 UTC · Whole-app reviewer found that compound candidate routes such as Nc6-b4 could pass the observation guard, as could explicit engine scores. Assigned to implement05 for focused regression tests before integrated validation.

- 2026-12-20 04:49 UTC · Added component-wise notation checks and explicit score guard. Primary verified the updated code and all 32 tests passed using current sources and production runtime in a network-disabled container.

- 2026-12-20 05:08 UTC · Reopened for release accuracy. Fresh `fix15voice` (gpt-6.2-astra medium) assigned verified piece ownership and current square controls from python-chess for recent play, keeping all prompt context private and model choice intact. No additional billable calls authorized yet.

- 2026-12-20 05:09 UTC · `fix15voice` supplied color-labeled inventories, recent piece UCI moves and current square control on recent destinations, asking for a verifiable current fact. `accept15` independently verified both sides, six-ply ordering, inventory, attack facts and unchanged history on 1,600 positions. Primary reviewed changes, rebuilt the production API in isolation and reran `python -B -m unittest discover -s tests -v` in a network-disabled container. 33 tests passed. Live validation of revised commentary still pending.

- 2026-12-20 05:15 UTC · On revision 4e98f24bbc49, both reviewer and primary reproduced a possible source of rejection offline. After e2e4, d5 and f5 are both controlled by the e4 pawn and legal SAN for Black. A truthful description using them can hit the same guard as a proposed move. We cannot identify the actual token from the safe category. Fresh `fix15notation` assigned plain-language prompt guidance and tests, preserving candidate rejection and no retries.

- 2026-12-20 05:18 UTC · `fix15notation` added private descriptive facts about the last move and requested coordinate-free plain language in the prompt and typed output description. Candidate rejection was kept intact. `accept15` checked 1,600 positions and identified conflicting tone examples. Worker omitted these at prompt assembly only. All 12 profiles retain at least one original example. Independent and primary network-disabled backend suites passed 36 tests. Revised production image a7fbe75b4332 matches current turn.py. No new provider calls.

- 2026-12-20 05:22 UTC · Production API a7fbe75b4332 passed at 05:21 UTC with the descriptive, coordinate-free prompt on openai:gpt-6-luna low. Replay 1.e4 c5 2.Nf3 d5. Juno correctly described the center pawn and kingside knight development. Primary, accept15 and review15 verified both FENs, commentary, tone and tools. “Will contest the center” describes the challenge already visible with 2...d5 attacking e4. No further plan or move was given.
