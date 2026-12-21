import asyncio
import json
from pathlib import Path
from unittest.mock import AsyncMock, Mock, patch

import chess
import chess.engine
import pytest
from fastapi.testclient import TestClient
from pydantic_ai import exceptions
from pydantic_ai.messages import ModelResponse, ToolCallPart, ToolReturnPart
from pydantic_ai.models.function import FunctionModel

from backend import api
from backend.protocol import AgentInfo, event_schema, outcome
from backend.tests.scripted import respond

client = TestClient(api.app)
HISTORY = ["e2e4", "e7e5", "g1f3"]
FIXTURES = Path(__file__).resolve().parents[2] / "tests/fixtures"
SENTINEL = "redact-this-value"


def turn(agent="rivet", moves=HISTORY, script=respond):
    with patch.object(api, "configured_model", return_value=FunctionModel(script)):
        response = client.post(f"/agent/{agent}/move", json={"moves": moves})
    assert response.status_code == 200
    assert response.headers["content-type"] == "application/x-ndjson"
    assert response.content.endswith(b"\n")
    events = [
        event_schema.validate_json(line).model_dump()
        for line in response.text.splitlines()
    ]
    assert all(e["event"] == "tool" for e in events[:-1])
    assert events[-1]["event"] in ("error", "result")
    return events


def test_roster():
    with (
        patch.object(api, "configured_model", side_effect=AssertionError),
        patch.object(chess.engine, "popen_uci", side_effect=AssertionError),
    ):
        roster = client.get("/agents")
        expected = [
            {k: p[k] for k in AgentInfo.model_fields} for p in api.PROFILES.values()
        ]
        assert len(expected) == 12 and expected == sorted(
            expected, key=lambda p: p["elo"]
        )
        assert (
            roster.json() == expected and roster.headers["cache-control"] == "no-store"
        )
        for p in expected:
            assert client.get("/agents/" + p["id"]).json() == p
        assert client.get("/agents/unknown").status_code == 404
        assert client.post("/agent/unknown/move", json={"moves": []}).status_code == 404


@pytest.mark.parametrize(
    "body",
    [
        {},
        None,
        [],
        {"moves": SENTINEL},
        {"moves": [None]},
        {"moves": [1]},
        {"moves": [], "prompt": SENTINEL},
    ],
)
def test_invalid_body(body):
    response = client.post("/agent/pip/move", json=body)
    assert response.status_code == 422 and response.json() == {
        "detail": "Invalid request"
    }


@pytest.mark.parametrize("agent", list(api.PROFILES))
def test_profiles(agent):
    profile = api.PROFILES[agent]
    calls = []
    results = {}

    def script(messages, info):
        calls.append(info.model_settings)
        for key in ("name", "elo", "voice", "tactics", "strategy", "commonMistake"):
            assert str(profile[key]) in info.instructions
        if len(calls) == 2:
            results.update(
                {
                    part.tool_name: part.content
                    for part in messages[-1].parts
                    if isinstance(part, ToolReturnPart)
                }
            )
        return respond(messages, info)

    with patch.object(
        chess.engine, "popen_uci", wraps=chess.engine.popen_uci
    ) as launch:
        events = turn(agent, script=script)
    result = events[-1]
    assert result["event"] == "result"
    assert result["move"] in results["legal_moves"]
    assert result["move"] not in [line["move"] for line in results.get("stockfish", [])]
    assert len(calls) == 2 and [c["max_tokens"] for c in calls] == [16384, 16334]
    assert all(c["max_retries"] == 0 and c["timeout"] == 300 for c in calls)
    for tool in results:
        assert [e["status"] for e in events[:-1] if e["tool"] == tool] == [
            "started",
            "complete",
        ]
    if agent in api.BUDGETS:
        assert len(results["stockfish"]) == api.BUDGETS[agent][1]
        launch.assert_awaited_once_with("/usr/games/stockfish", env={})
    else:
        assert set(results) == {"legal_moves"}
        launch.assert_not_awaited()


def final(info, move="b8c6", about="My knight is under pressure."):
    return ToolCallPart(info.output_tools[0].name, {"move": move, "about": about})


@pytest.mark.parametrize(
    "about",
    [
        "",
        "   ",
        "123!",
        "a" * 241,
        "Try O-O.",
        "My knight on e4.",
        "Try b8c6.",
        "Look at Nxc6!",
        "I like Nc6.",
        "Stockfish says +0.64 in my favor.",
        "My evaluation is -123.",
        "Mate score #+3",
    ],
)
def test_commentary(about):
    def script(messages, info):
        if any(isinstance(part, ToolReturnPart) for part in messages[-1].parts):
            return ModelResponse(parts=[final(info, about=about)])
        return respond(messages, info)

    assert turn("pip", script=script)[-1]["category"] == "response_validation"


@pytest.mark.parametrize("mode", ["skipped", "early", "duplicate", "illegal"])
def test_tool_policy(mode):
    def script(messages, info):
        if mode == "skipped":
            return ModelResponse(parts=[final(info)])
        if mode == "early":
            return ModelResponse(parts=[ToolCallPart("legal_moves", {}), final(info)])
        if any(isinstance(p, ToolReturnPart) for p in messages[-1].parts):
            part = (
                ToolCallPart("legal_moves", {})
                if mode == "duplicate"
                else final(info, "0000")
            )
            return ModelResponse(parts=[part])
        return respond(messages, info)

    assert turn("pip", script=script)[-1]["category"] == (
        "tool_execution" if mode == "duplicate" else "response_validation"
    )


def test_empty_history():
    assert turn("pip", moves=[])[-1]["event"] == "result"


@pytest.mark.parametrize("moves", [["0000"], ["E2E4"], [" e2e4"], ["e2e5"], ["e2e4\n"]])
def test_history_before_provider(moves):
    with patch.object(api, "configured_model") as factory:
        assert (
            client.post("/agent/pip/move", json={"moves": moves}).json()["category"]
            == "invalid_history"
        )
        factory.assert_not_called()


@pytest.mark.parametrize(
    "case", json.loads((FIXTURES / "replay.json").read_text()), ids=lambda x: x["name"]
)
def test_replay(case):
    board = chess.Board(case["start"])
    for uci in case["moves"]:
        assert outcome(board) is None
        board.push(board.parse_uci(uci))
    assert board.fen() == case["fen"]
    assert board.is_check() == case["check"]
    assert outcome(board) == case["outcome"]
    if case["start"] == chess.STARTING_FEN and case["outcome"]:
        with patch.object(api, "configured_model") as factory:
            for extension in ([], ["a2a3"]):
                response = client.post(
                    "/agent/pip/move", json={"moves": case["moves"] + extension}
                )
                assert response.json() == {
                    "event": "error",
                    "category": "invalid_history",
                }
            factory.assert_not_called()


def stream_outcome(case):
    from backend.protocol import position, validate_choice

    wire = case["wire"]
    board = position(case["moves"])
    open_tools = set()
    terminal = None
    try:
        if not wire.endswith("\n"):
            return "invalid"
        for line in wire.splitlines():
            event = event_schema.validate_json(line)
            if terminal:
                return "invalid"
            if event.event == "tool":
                if event.status == "started":
                    if event.tool in open_tools:
                        return "invalid"
                    open_tools.add(event.tool)
                else:
                    open_tools.remove(event.tool)
            else:
                if event.event == "result":
                    if open_tools:
                        return "invalid"
                    validate_choice(board, event)
                terminal = event.event
    except (ValueError, KeyError):
        return "invalid"
    return terminal or "invalid"


@pytest.mark.parametrize(
    "case", json.loads((FIXTURES / "stream.json").read_text()), ids=lambda x: x["name"]
)
def test_wire_parity(case):
    assert stream_outcome(case) == case["expected"]


@pytest.mark.parametrize(
    "provider,model_class",
    [("openai", "OpenAIResponsesModel"), ("anthropic", "AnthropicModel")],
)
@pytest.mark.parametrize("effort", [None, "low"])
def test_adapter_selection(monkeypatch, provider, model_class, effort):
    monkeypatch.setenv("CHESSCAPE_MODEL", f"{provider}:example-model")
    monkeypatch.setenv(provider.upper() + "_API_KEY", SENTINEL)
    monkeypatch.delenv("CHESSCAPE_EFFORT", raising=False)
    if effort:
        monkeypatch.setenv("CHESSCAPE_EFFORT", effort)
    model = api.configured_model()
    assert type(model).__name__ == model_class and model.model_name == "example-model"
    expected = (
        {}
        if not effort
        else (
            {"openai_reasoning_effort": effort}
            if provider == "openai"
            else {
                "anthropic_effort": effort,
                "anthropic_thinking": {"type": "adaptive"},
            }
        )
    )
    assert model.settings == expected


@pytest.mark.parametrize(
    "model,key",
    [
        ("invalid:model", "unused"),
        ("openai:", "unused"),
        ("anthropic:model", " "),
        ("", ""),
    ],
)
def test_configuration_before_adapter(monkeypatch, model, key):
    monkeypatch.setenv("CHESSCAPE_MODEL", model)
    monkeypatch.setenv("ANTHROPIC_API_KEY", key)
    with patch.object(api, "agent_model") as adapter:
        assert (
            client.post("/agent/rivet/move", json={"moves": []}).json()["category"]
            == "configuration"
        )
        adapter.assert_not_called()


@pytest.mark.parametrize(
    "status,category",
    [
        (400, "parameters_or_tool_schema"),
        (401, "authentication"),
        (403, "authorization"),
        (404, "model_unavailable"),
        (408, "timeout"),
        (422, "parameters_or_tool_schema"),
        (429, "rate_limit"),
        (502, "provider"),
    ],
)
def test_http_errors(status, category, caplog):
    exc = RuntimeError(SENTINEL)
    exc.status_code = status
    exc.code = "unsupported_parameter"
    with patch.object(api, "configured_model", side_effect=exc) as adapter:
        response = client.post("/agent/rivet/move", json={"moves": []})
        assert response.json() == {"event": "error", "category": category}
        adapter.assert_called_once()
    assert SENTINEL not in caplog.text and "unsupported_parameter" in caplog.text


@pytest.mark.parametrize(
    "exc,category",
    [
        (TimeoutError(SENTINEL), "timeout"),
        (
            exceptions.ModelConnectionError(model_name=SENTINEL, message=SENTINEL),
            "connectivity",
        ),
        (exceptions.UsageLimitExceeded(SENTINEL), "usage_limit"),
        (exceptions.UnexpectedModelBehavior(SENTINEL), "response_validation"),
        (exceptions.UserError(SENTINEL), "configuration"),
        (RuntimeError(SENTINEL), "application"),
    ],
)
def test_safe_diagnostics(exc, category, caplog):
    with patch.object(api, "configured_model", side_effect=exc):
        response = client.post("/agent/rivet/move", json={"moves": []})
        assert response.json() == {"event": "error", "category": category}
    assert SENTINEL not in caplog.text


def test_output_budget_and_no_validation_retry():
    from pydantic_ai.usage import RequestUsage

    calls = []

    def spend(messages, info):
        calls.append(info.model_settings)
        return ModelResponse(
            parts=[ToolCallPart("legal_moves", {})],
            usage=RequestUsage(output_tokens=16384),
        )

    assert turn("pip", script=spend)[-1]["category"] == "usage_limit"
    assert len(calls) == 1

    def malformed(messages, info):
        calls.append(info.model_settings)
        return ModelResponse(
            parts=[ToolCallPart(info.output_tools[0].name, {"wrong": SENTINEL})]
        )

    assert turn("pip", script=malformed)[-1]["category"] == "response_validation"
    assert len(calls) == 2


def test_engine_failure_cleanup(caplog):
    transport = Mock()
    engine = Mock(analyse=AsyncMock(side_effect=RuntimeError(SENTINEL)))
    with patch.object(
        chess.engine, "popen_uci", new=AsyncMock(return_value=(transport, engine))
    ):
        events = turn()
    transport.close.assert_called_once()
    assert [e["status"] for e in events[:-1] if e["tool"] == "stockfish"] == ["started"]
    assert events[-1]["category"] == "tool_execution"
    assert SENTINEL not in caplog.text


@pytest.mark.parametrize("broken_send", [False, True])
def test_asgi_disconnect_while_engine_running(broken_send):
    async def scenario():
        receive_queue = asyncio.Queue()
        waiting = asyncio.Event()
        started = asyncio.Event()
        transport = Mock()

        async def analyse(board, limit, multipv):
            assert board == api.position(HISTORY) and limit.depth == 8 and multipv == 3
            waiting.set()
            await asyncio.Future()

        app = __import__("backend.tests.scripted", fromlist=["app"]).app
        scope = {
            "type": "http",
            "asgi": {"version": "3.0", "spec_version": "2.4"},
            "http_version": "1.1",
            "method": "POST",
            "scheme": "http",
            "path": "/agent/rivet/move",
            "query_string": b"",
            "headers": [(b"content-type", b"application/json")],
        }
        await receive_queue.put(
            {"type": "http.request", "body": json.dumps({"moves": HISTORY}).encode()}
        )
        emitted = []

        async def send(message):
            if message["type"] == "http.response.body":
                event = json.loads(message["body"])
                emitted.append(event)
                if event == {"event": "tool", "tool": "stockfish", "status": "started"}:
                    started.set()
                    if broken_send:
                        raise BrokenPipeError(SENTINEL)

        with patch.object(
            chess.engine,
            "popen_uci",
            new=AsyncMock(return_value=(transport, Mock(analyse=analyse))),
        ):
            async with asyncio.timeout(3):
                request = asyncio.create_task(app(scope, receive_queue.get, send))
                await waiting.wait()
                await started.wait()
                if not broken_send:
                    await receive_queue.put({"type": "http.disconnect"})
                await request
        transport.close.assert_called_once()
        assert all(e["event"] == "tool" for e in emitted)

    asyncio.run(scenario())


@pytest.mark.parametrize(
    "exc,category",
    [
        (exceptions.ModelAuthenticationError(SENTINEL, SENTINEL), "authentication"),
        (exceptions.ModelRateLimitError(SENTINEL, SENTINEL), "rate_limit"),
        (exceptions.ModelNotFoundError(SENTINEL, SENTINEL), "model_unavailable"),
        (exceptions.ModelUnavailableError(SENTINEL, SENTINEL), "model_unavailable"),
        (
            exceptions.ModelFeatureUnsupportedError(SENTINEL, "tools", SENTINEL),
            "parameters_or_tool_schema",
        ),
        (exceptions.ModelRequestTimeout(SENTINEL, 30), "timeout"),
    ],
)
def test_typed_provider_failure(exc, category, caplog):
    with patch.object(api, "configured_model", side_effect=exc):
        response = client.post("/agent/pip/move", json={"moves": []})
    assert response.json() == {"event": "error", "category": category}
    assert SENTINEL not in caplog.text


def test_invalid_encoding():
    response = client.post(
        "/agent/pip/move",
        headers={"content-type": "application/json"},
        content=b'{"moves":["\xff"]}',
    )
    assert response.status_code == 422 and response.json() == {
        "detail": "Invalid request"
    }


@pytest.mark.parametrize("agent,depth,lines", [("rivet", 8, 3), ("axiom", 12, 5)])
def test_same_root_and_side_to_move_scores(agent, depth, lines):
    board = api.position(HISTORY)
    transport = Mock()

    async def analyse(root, limit, multipv):
        assert root == board and root.move_stack == board.move_stack
        assert (limit.depth, multipv) == (depth, lines)
        return [
            {
                "pv": [chess.Move.from_uci("b8c6")],
                "score": chess.engine.PovScore(chess.engine.Cp(123), chess.WHITE),
            }
        ]

    def script(messages, info):
        if any(isinstance(part, ToolReturnPart) for part in messages[-1].parts):
            tools = {
                p.tool_name: p.content
                for p in messages[-1].parts
                if isinstance(p, ToolReturnPart)
            }
            assert set(tools["legal_moves"]) == {
                move.uci() for move in board.legal_moves
            }
            assert tools["stockfish"] == [{"move": "b8c6", "score": "-123"}]
            return respond(messages, info)
        return ModelResponse(
            parts=[ToolCallPart(name, {}) for name in ("stockfish", "legal_moves")]
        )

    with patch.object(
        chess.engine,
        "popen_uci",
        new=AsyncMock(return_value=(transport, Mock(analyse=analyse))),
    ):
        assert turn(agent, script=script)[-1]["event"] == "result"
    transport.close.assert_called_once()


def test_deadline_and_request_count():
    assert api.TIMEOUT == 300

    async def stall(messages, info):
        await asyncio.Future()

    with (
        patch.object(api, "TIMEOUT", 0.1),
        patch.object(api, "UsageLimits", wraps=api.UsageLimits) as limits,
    ):
        assert turn("pip", script=stall)[-1]["category"] == "timeout"
    limits.assert_called_once_with(request_limit=6, output_tokens_limit=16384)


def test_under_test_inventory():
    import re
    import subprocess
    from hashlib import sha256
    from importlib.metadata import distribution

    backend = Path(api.__file__).parent
    inventory = json.loads((backend / "notices/inventory.json").read_text())
    lock = (backend / "requirements.lock").read_text()
    pinned = {
        name: version
        for name, version in re.findall(r"^([\w.-]+)(?:\[.*?\])?==([^ ]+)", lock, re.MULTILINE)
    }
    assert len(pinned) == len(inventory) - 1
    for component in inventory[:-1]:
        name = component["name"]
        installed = distribution(name)
        assert installed.version == pinned[name] == component["version"]
        assert (backend / "notices" / component["license_text"]).stat().st_size > 0
        assert all(
            "--hash=sha256:" + digest in lock
            for digest in component["release_artifacts_sha256"].values()
        )
    engine = inventory[-1]
    assert (
        subprocess.check_output(
            ["dpkg-query", "-W", "-f=${Version}", "stockfish"], text=True
        )
        == engine["version"]
    )
    binary = Path("/usr/games/stockfish")
    assert subprocess.check_output([binary, "--help"], text=True).startswith(
        engine["engine_version"]
    )
    import platform

    if platform.machine() == "x86_64":
        assert sha256(binary.read_bytes()).hexdigest() == engine["binary_sha256"]
