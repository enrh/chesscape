# Shared play examples

Load the JSON directly in browser tests (import or fetch) or in Python
with `json.loads`. These are offline examples. The HTTP transport and
the UI can consume them independently.

- **positions.json** supplies a complete chronological request. Replay from
  standard start unless a rules-only case supplies `startFen`. Match the
  accepted prefix to the expected FEN (legal en passant targets only),
  side to move and outcome. A null `rejectAt` accepts every ply. An index
  identifies the first rejected ply, counting from zero. A terminal board
  is a valid game history but cannot request another Agent turn.
- **roster.json** is the expected GET /agents payload in bundled order.
  Each object also supplies the expected GET /agents/{id} response.
- **streams.json** starts each scenario just after the player commits
  `initialHistory` and sends the first POST. For each chunk name, decode
  pairs of hex digits from `chunksHex` into one byte array and deliver it
  as one read. EOF closes the current response. INTERRUPT abandons it;
  RESUME opens the saved game; RETRY explicitly starts a fresh response
  for the saved history. REPLACE creates a new, empty local game while
  the prior response can still deliver bytes. Assert the ordered sequence
  of visible tool/status pairs, retained observation, final state, UCI
  history, FEN and cumulative move POST count against `expected`. Display
  switches are enabled. A pending result receives no board commit until EOF.

Run the reference checks from the repository root with
`PYTHONDONTWRITEBYTECODE=1 .venv/bin/python -m unittest discover -s tests -p test_fixtures.py -v`.
