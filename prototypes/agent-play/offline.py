"""Offline protocol check with a scripted PydanticAI model and real Stockfish."""

from unittest.mock import patch

from fastapi.testclient import TestClient
from pydantic_ai.messages import ModelResponse, ToolCallPart, ToolReturnPart
from pydantic_ai.models.function import FunctionModel
from pydantic_ai.usage import RequestUsage

import api
from protocol import event_schema
from smoke import verify


def test():
    moves = ["e2e4", "e7e5", "g1f3"]
    calls = []

    def respond(messages, info):
        calls.append(info.model_settings)
        if len(calls) == 1:
            return ModelResponse(
                parts=[ToolCallPart("legal_moves", {}), ToolCallPart("stockfish", {})],
                usage=RequestUsage(output_tokens=50),
            )
        tools = {p.tool_name: p.content for p in messages[-1].parts if isinstance(p, ToolReturnPart)}
        assert "b8c6" in tools["legal_moves"] and tools["stockfish"][0]["score"]
        return finish(messages, info)

    def finish(messages, info):
        return ModelResponse(parts=[ToolCallPart(info.output_tools[0].name, {
            "move": "b8c6", "about": "That knight is eyeing my pawn.",
        })])

    def turn(model, history):
        with patch.object(api, "configured_model", return_value=FunctionModel(model)):
            response = TestClient(api.app).post("/agent/rivet/move", json={"moves": history})
            assert response.status_code == 200
            assert response.headers["content-type"] == "application/x-ndjson"
            return response.text.splitlines()

    lines = turn(respond, moves)
    assert calls[0]["max_tokens"] == api.BUDGET and calls[1]["max_tokens"] == api.BUDGET - 50
    assert all(c["max_retries"] == 0 for c in calls)
    for invalid in (lines[:-1], lines + lines[-1:], lines[1:],
                    lines[:-1] + [lines[-1].replace("b8c6", "b8b6")]):
        try:
            verify(invalid, moves)
        except ValueError:
            continue
        raise AssertionError("invalid stream accepted")
    reply = verify(lines, moves)
    assert moves == ["e2e4", "e7e5", "g1f3"] and reply.move == "b8c6"
    assert event_schema.validate_json((turn(finish, moves))[-1]).category == "response_validation"
    assert event_schema.validate_json((turn(finish, ["0000"]))[-1]).category == "invalid_history"
    print("Offline checks passed")


test()
