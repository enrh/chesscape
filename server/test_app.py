import json
from fastapi.testclient import TestClient
from pydantic_ai.models.function import FunctionModel
from pydantic_ai.messages import ModelResponse, TextPart
from server.app import create_app

PAYLOAD = {"agent_id":"pip", "agent_color":"black", "history":["e2e4"]}

def client(*choices):
    script = iter(choices)
    def respond(messages, info):
        return ModelResponse(parts=[TextPart(next(script))])
    return TestClient(create_app(True, FunctionModel(respond)))

def test_model_selects_reply():
    response = client("c7c5").post("/api/v1/agent-move", json=PAYLOAD)
    assert response.headers["content-type"].startswith("application/x-ndjson")
    assert json.loads(response.text) == {"type":"move","uci":"c7c5"}


def test_model_retries_once_then_returns_typed_failure():
    for script, expected in [
        (["e8e1","b8c6"], {"type":"move","uci":"b8c6"}),
        (["bad","e2e4"], {"type":"failure","code":"invalid_choice"}),
    ]:
        assert client(*script).post("/api/v1/agent-move",json=PAYLOAD).json() == expected


def test_provider_error_is_diagnosable_without_logging_provider_body(caplog):
    from pydantic_ai.exceptions import ModelHTTPError

    def rejected(messages, info):
        raise ModelHTTPError(401, "test-model", "sensitive provider detail")

    response = TestClient(create_app(True, FunctionModel(rejected))).post(
        "/api/v1/agent-move", json=PAYLOAD
    )
    assert response.json() == {"type": "failure", "code": "provider_auth"}
    assert "ModelHTTPError" in caplog.text and "401" in caplog.text
    assert "sensitive provider detail" not in caplog.text


def test_bad_request_logs_provider_fields(caplog):
    from pydantic_ai.exceptions import ModelHTTPError

    def rejected(messages, info):
        raise ModelHTTPError(400, "test-model", {"error": {
            "code": "unsupported_parameter", "param": "tools",
            "type": "invalid_request_error", "message": "private detail",
        }})

    TestClient(create_app(True, FunctionModel(rejected))).post("/api/v1/agent-move", json=PAYLOAD)
    assert "code=unsupported_parameter, param=tools, type=invalid_request_error" in caplog.text
    assert "private detail" not in caplog.text


def test_invalid_requests():
    for changes in [
        {"agent_id":"unknown"}, {"agent_color":"green"}, {"agent_color":"white"},
        {"history":["e2e5"]}, {"history":["0000"]},
        {"history":["f2f3","e7e5","g2g4","d8h4"]},
        {"history":["g1f3","g8f6","f3g1","f6g8"]*2 + ["e2e4"]},
    ]:
        assert client().post("/api/v1/agent-move",json=PAYLOAD | changes).status_code == 422
    assert TestClient(create_app()).post("/api/v1/agent-move",json=PAYLOAD).status_code == 403


def test_shared_positions():
    import chess
    from pathlib import Path
    for fixture in json.loads((Path(__file__).parents[1]/"shared/positions.json").read_text()):
        board = chess.Board(fixture.get("fen",chess.STARTING_FEN))
        for uci in fixture["moves"]:
            move = board.parse_uci(uci)
            san = board.san(move)
            board.push(move)
        if "last" in fixture:
            assert san == fixture["last"]
        expected = fixture.get("outcome")
        if expected:
            checks = {
                "Checkmate · Black wins": board.is_checkmate() and board.turn == chess.WHITE,
                "Draw · Stalemate": board.is_stalemate(),
                "Draw · Threefold repetition": board.is_repetition(3),
                "Draw · Insufficient material": board.is_insufficient_material(),
            }
            assert checks[expected]


def test_noncanonical_castle_history_rejected():
    history = ["g1f3","g8f6","g2g3","g7g6","f1g2","f8g7","e1h1"]
    assert client("a7a6").post("/api/v1/agent-move",json=PAYLOAD | {"history":history}).status_code == 422


def test_empty_text_retries():
    assert client("", "b8c6").post("/api/v1/agent-move",json=PAYLOAD).json() == {"type":"move","uci":"b8c6"}


def test_tool_budget_stops_the_model():
    from pydantic_ai.messages import ToolCallPart
    calls = []
    def respond(messages, info):
        calls.append(len(messages))
        return ModelResponse(parts=[ToolCallPart("move_options",{})])
    app = TestClient(create_app(True,FunctionModel(respond)))
    records = app.post("/api/v1/agent-move",json=PAYLOAD).text.splitlines()
    assert json.loads(records[-1])["type"] == "failure"
    assert len(calls) == 3


def test_hosted_index_html_uses_deployment_setting(tmp_path):
    (tmp_path/"index.html").write_text("<html><head></head></html>")
    client = TestClient(create_app(True, "test", dist=tmp_path))
    assert 'name="chesscape-agent-play"' in client.get("/index.html").text


def test_actual_validation_reports_only_public_activity():
    from pydantic_ai.messages import ToolCallPart
    steps = iter([ToolCallPart("is_legal", {"uci":"a7a5"}), TextPart("c7c5")])

    def respond(messages, info):
        return ModelResponse(parts=[next(steps)])

    response = TestClient(create_app(True, FunctionModel(respond))).post("/api/v1/agent-move", json=PAYLOAD)
    assert [json.loads(line) for line in response.text.splitlines()] == [
        {"type":"activity","tool":"Move validation","phase":"started"},
        {"type":"activity","tool":"Move validation","phase":"complete"},
        {"type":"move","uci":"c7c5"},
    ]


def test_missing_model_disables_hosted_play(tmp_path):
    (tmp_path/"index.html").write_text("<html><head></head></html>")
    client = TestClient(create_app(True, dist=tmp_path))
    assert "chesscape-agent-play" not in client.get("/").text
    assert client.post("/api/v1/agent-move",json=PAYLOAD).status_code == 403


def test_reasoning_effort_reaches_chat_request(monkeypatch):
    import httpx
    from openai import AsyncOpenAI
    from pydantic_ai.models.openai import OpenAIChatModel
    from pydantic_ai.providers.openai import OpenAIProvider

    sent = []
    def answer(request):
        sent.append(json.loads(request.content))
        return httpx.Response(200, json={
            "id": "chat-test", "object": "chat.completion", "created": 1,
            "model": "gpt-6-luna", "choices": [{"index": 0, "finish_reason": "stop",
                "message": {"role": "assistant", "content": "e7e5"}}],
        })

    http = httpx.AsyncClient(transport=httpx.MockTransport(answer))
    sdk = AsyncOpenAI(api_key="test", http_client=http)
    model = OpenAIChatModel("gpt-6-luna", provider=OpenAIProvider(openai_client=sdk))
    client = TestClient(create_app(True, model))
    monkeypatch.delenv("CHESSCAPE_REASONING_EFFORT", raising=False)
    assert client.post("/api/v1/agent-move", json=PAYLOAD).json()["uci"] == "e7e5"
    assert "reasoning_effort" not in sent[-1]
    monkeypatch.setenv("CHESSCAPE_REASONING_EFFORT", "low")
    assert client.post("/api/v1/agent-move", json=PAYLOAD).json()["uci"] == "e7e5"
    assert sent[-1]["reasoning_effort"] == "low"
