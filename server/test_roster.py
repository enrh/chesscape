import json
from pathlib import Path

from fastapi.testclient import TestClient
from pydantic_ai.messages import ModelResponse, TextPart
from pydantic_ai.models.function import FunctionModel

from server.app import create_app

roster = json.loads((Path(__file__).parents[1] / "shared/agents.json").read_text())


def test_each_opponent_policy_and_final_choice():
    for opponent in roster:
        seen = []
        def respond(messages, info):
            seen.append((info.instructions, {tool.name for tool in info.function_tools}))
            return ModelResponse(parts=[TextPart("c7c5")])
        client = TestClient(create_app(True, FunctionModel(respond)))
        response = client.post("/api/v1/agent-move", json={
            "agent_id": opponent["id"], "agent_color": "black", "history": ["e2e4"],
        })
        assert json.loads(response.text.splitlines()[-1]) == {"type":"move","uci":"c7c5"}
        prompt, tools = seen[0]
        for field in ("name", "elo", "personality", "tactics", "weakness"):
            assert str(opponent[field]) in prompt
        expected = {"move_options", "is_legal"}
        if opponent["elo"] >= 1700:
            expected.add("analyze_position")
        assert tools == expected


def test_packaged_engine_candidates_leave_final_choice_to_model():
    from pydantic_ai.messages import ToolCallPart
    import chess
    suggestions = []
    def respond(messages, info):
        if len(messages) == 1:
            return ModelResponse(parts=[ToolCallPart("analyze_position", {})])
        suggestions.extend(messages[-1].parts[-1].content)
        return ModelResponse(parts=[TextPart("a2a3")])
    client = TestClient(create_app(True, FunctionModel(respond)))
    response = client.post("/api/v1/agent-move", json={
        "agent_id": "axiom", "agent_color": "white", "history": [],
    })
    assert json.loads(response.text.splitlines()[-1]) == {"type":"move","uci":"a2a3"}
    assert 1 <= len(suggestions) <= 3
    assert all(chess.Board().parse_uci(move) for move in suggestions)


def test_move_option_counts_follow_target_difficulty():
    for agent_id, limit in [("pip", 4), ("juno", 6), ("axiom", 8)]:
        from pydantic_ai.messages import ToolCallPart
        options = []
        def respond(messages, info):
            if len(messages) == 1:
                return ModelResponse(parts=[ToolCallPart("move_options", {})])
            options.extend(messages[-1].parts[-1].content)
            return ModelResponse(parts=[TextPart("e2e4")])
        client = TestClient(create_app(True, FunctionModel(respond)))
        response = client.post("/api/v1/agent-move", json={
            "agent_id": agent_id, "agent_color": "white", "history": [],
        })
        assert json.loads(response.text.splitlines()[-1])["uci"] == "e2e4"
        assert len(set(options)) == limit


def test_invalid_choice_retry_shares_the_turn_budget():
    from pydantic_ai.messages import ToolCallPart
    for initial_calls in (1, 2):
        replies = iter([
            [ToolCallPart("move_options", {}) for _ in range(initial_calls)],
            [TextPart("invalid")],
            [ToolCallPart("move_options", {})],
            [TextPart("e2e4")],
        ])
        calls = []
        def respond(messages, info):
            calls.append(len(messages))
            return ModelResponse(parts=next(replies))
        client = TestClient(create_app(True, FunctionModel(respond)))
        response = client.post("/api/v1/agent-move", json={
            "agent_id": "pip", "agent_color": "white", "history": [],
        })
        assert json.loads(response.text.splitlines()[-1])["type"] == "failure"
        assert len(calls) == 3
        activity = [json.loads(line) for line in response.text.splitlines()[:-1]]
        assert sum(event.get("phase") == "started" for event in activity) <= 2
