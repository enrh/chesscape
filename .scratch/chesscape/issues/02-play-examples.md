# 02: Verify cross-runtime play examples

Status: complete

**Blocked by:** None (can start after stop 2 approval)

**What to build:** Give both runtimes executable examples of what a player may see and which moves may change a game.

**Ownership:** Contract owner owns shared fixtures and independent Python checks. Use only the standard library and existing python-chess.

**References:** [Stories 4, 11–14](../spec.md#user-stories), [requirements](../../../INITIAL.md), [architecture](../../../docs/architecture.md), [contract](../../../CONTRACT.md), [prototype](../../../prototypes/agent-play/README.md).

## Acceptance and validation

- [x] Supply chronological canonical UCI requests and expected FEN, legality, turn and outcome from standard start. Include null, malformed and illegal moves, special moves, current repetition, insufficient material, stalemate, 100 halfmoves, mate priority and continued play past a terminal position. Use separate position cases where needed.
- [x] Provide roster projections and byte streams with expected public actions, final history, FEN and POST counts per scenario. Include zero tools, interleaving, split Unicode and JSON, bad UTF-8, partial lines, invalid fields and pairing, duplicate or late events, illegal replies, replacement, interruption and explicit retry.
- [x] Run offline unittest to replay cases, check roster parity and validate fixture expectations against the contract. Document consumption by both runtimes. A failed turn keeps the player’s committed move.

## Comments

- 2026-12-20 04:08 UTC · Fresh implementer `implement02` assigned after approval. Independent replay and stream fixtures and executable expectations.

- 2026-12-20 04:10 UTC · `check02` verified all 15 positions with chess.js and passed offline fixture review. Implementer added the requested late error after result case, bringing the total to 21 streams. Primary inspected the unchanged FEN, one POST and absent observation, then reran `.venv/bin/python -m unittest discover -s tests -p test_fixtures.py -v`. All three checks passed, including 12 roster projections. Ticket complete.
