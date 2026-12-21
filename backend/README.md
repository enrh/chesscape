# Stateless Agent service

Run from the repository root on Python 3.14 with Debian trixie's native Stockfish package revision `17-1` installed at `/usr/games/stockfish`. The engine reports Stockfish 17.1. The production ASGI application loads the authored roster from `docs/design/agents.json` at startup. It reads the selected provider credentials only after accepting and replaying a turn.

Install the production dependencies into an isolated environment and start the service on loopback.

```sh
python3.14 -m venv /tmp/chesscape-service
/tmp/chesscape-service/bin/pip install --require-hashes -r backend/requirements.lock
/tmp/chesscape-service/bin/python -m uvicorn backend.api:app --host 127.0.0.1 --no-access-log
```

For keyless tests, use the test lock and the same engine.

```sh
unset OPENAI_API_KEY ANTHROPIC_API_KEY
/tmp/chesscape-service/bin/pip install --require-hashes -r backend/requirements-test.lock
/tmp/chesscape-service/bin/python -m pytest -q backend/tests
```

For HTTP integration tests, start `backend.tests.scripted:app` with Uvicorn. This test application injects a fresh PydanticAI FunctionModel per turn and uses the production HTTP handlers, replay, tools, native engine and validators. Exclude the tests directory from the production image. Production build inputs are the runtime lock, `backend/api.py`, `backend/protocol.py`, `backend/agent_model.py` and the authored roster.

The release inventory lists locked Python releases and the native engine with origins, hashes and accompanying notices. [Backend inventory](notices/inventory.json)

Cross-language fixtures contain canonical legal-en-passant FENs, check and outcome after replay, and stream bytes expressed as UTF-8 strings with expected terminal outcomes. [Replay fixtures](../tests/fixtures/replay.json) and [stream fixtures](../tests/fixtures/stream.json).
