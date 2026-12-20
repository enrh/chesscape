import asyncio
from contextlib import redirect_stderr
import io
import json
from pathlib import Path
import unittest
from unittest.mock import AsyncMock, Mock, patch

from fastapi.testclient import TestClient
import httpx2 as httpx
from pydantic_ai.messages import ModelResponse, ToolCallPart
from pydantic_ai.models.function import FunctionModel
from pydantic_ai.models.openai import OpenAIResponsesModel
from pydantic_ai.providers.openai import OpenAIProvider
from pydantic_ai.usage import RequestUsage

from chesscape import api, turn


class TurnTests(unittest.IsolatedAsyncioTestCase):
    def test_http_boundary(self):
        with TestClient(api.app) as client, patch.object(api, "configured_model") as model:
            for body in [{}, {"moves": [12]}, {"moves": [], "extra": 1}]:
                response = client.post("/agent/pip/move", json=body)
                self.assertEqual(response.status_code, 422)
                self.assertEqual(response.json(), {"detail": "Invalid request body"})
            self.assertEqual(client.post("/agent/missing/move", json={"moves": []}).json(),
                             {"event": "error", "category": "unknown_agent"})
            cases = json.loads((Path(__file__).parent / "fixtures/positions.json").read_text())
            for case in cases:
                if "startFen" in case:
                    continue
                expected = case["expected"]
                with self.subTest(case=case["id"]):
                    if expected["rejectAt"] is None and expected["outcome"] is None:
                        self.assertEqual(turn.position(case["request"]["moves"]).fen(), expected["fen"])
                    else:
                        response = client.post("/agent/pip/move", json=case["request"])
                        self.assertEqual(response.headers["content-type"], "application/x-ndjson")
                        self.assertEqual(response.json()["event"], "error")
            model.assert_not_called()

    async def collect(self, agent, model):
        with patch.object(api, "configured_model", return_value=model):
            return [json.loads(line) async for line in api.stream(agent, [])]

    async def test_tiers(self):
        for agent, depth in [("pip", None), ("juno", 6), ("axiom", 10)]:
            limits = []

            async def script(messages, info):
                limits.append(info.model_settings["max_tokens"])
                self.assertEqual(info.model_settings["max_retries"], 0)
                if info.function_tools:
                    self.assertFalse(info.output_tools)
                    call = ToolCallPart(info.function_tools[0].name, {})
                else:
                    call = ToolCallPart(info.output_tools[0].name,
                                        {"move": "a2a3", "about": "My pieces crowd the back rank."})
                return ModelResponse(parts=[call], usage=RequestUsage(output_tokens=100))

            with self.subTest(agent=agent), patch.object(turn, "analyse", wraps=turn.analyse) as engine:
                events = await self.collect(agent, FunctionModel(script))
                required = ["legal_moves", "stockfish"] if depth else ["legal_moves"]
                self.assertEqual(events[:-1], [
                    {"event": "tool", "tool": tool, "status": status}
                    for tool in required for status in ("started", "complete")
                ])
                self.assertEqual(events[-1]["move"], "a2a3")
                self.assertEqual(limits, [16384 - 100 * i for i in range(1 + len(required))])
                if depth:
                    self.assertEqual(engine.await_args.args[1], depth)
                else:
                    engine.assert_not_awaited()

    async def test_model_request_grounds_observation_for_both_sides(self):
        moves = ["e2e4", "c7c5", "g1f3"]
        for history, side, opponent, reply in [
            (moves, "Black", "White", "b8c6"),
            (moves[:2], "White", "Black", "g1f3"),
        ]:
            prompts = []

            def script(messages, info):
                if not prompts:
                    prompts.append(messages[0].parts[0].content)
                if info.function_tools:
                    call = ToolCallPart(info.function_tools[0].name, {})
                else:
                    call = ToolCallPart(info.output_tools[0].name,
                                        {"move": reply, "about": "The center is crowded."})
                return ModelResponse(parts=[call], usage=RequestUsage(output_tokens=10))

            with self.subTest(side=side), patch.object(api, "configured_model",
                                                       return_value=FunctionModel(script)):
                events = [json.loads(line) async for line in api.stream("juno", history)]
                self.assertEqual(events[-1]["move"], reply)
                prompt, = prompts
                self.assertIn("Never use square coordinates or chess notation", prompt)
                self.assertIn("No square coordinates", turn.Reply.model_fields["about"].description)
                self.assertIn(f"Your pieces are {side}. Your opponent's pieces are {opponent}", prompt)
                self.assertIn("White pawn e2e4, Black pawn c7c5", prompt)
                self.assertIn("Black pawn on c5 controls: b4, d4", prompt)
                self.assertRegex(prompt, r"White pieces now: [^\n]*pawn c2")
                if side == "Black":
                    self.assertIn("White knight g1f3", prompt)
                    self.assertIn("White knight on f3 controls: e1, g1, d2, h2, d4, h4, e5, g5", prompt)

    async def test_all_profiles_supply_coordinate_free_tone_examples(self):
        self.assertEqual(len(api.PROFILES), 12)
        for profile in api.PROFILES.values():
            with self.subTest(agent=profile["id"]), patch.object(turn.Agent, "run", new_callable=AsyncMock) as run:
                run.side_effect = turn.Failure("prompt_captured")
                with self.assertRaisesRegex(turn.Failure, "prompt_captured"):
                    await turn.choose(turn.position([]), profile, FunctionModel(lambda *_: None), Mock())
                prompt = run.await_args.args[0]
                examples, _ = json.JSONDecoder().raw_decode(prompt.split("Tone examples only: ", 1)[1])
                self.assertTrue(examples)
                for example in examples:
                    self.assertIn(example, profile["observations"])
                    self.assertNotRegex(example.lower(), r"[a-h][1-8]")

    def test_latest_move_descriptions(self):
        for moves, expected in [
            ("e2e4", "mover: opponent, piece moved: pawn, now occupies the center"),
            ("a2a3 d7d5", "mover: opponent, piece moved: pawn, now occupies the center"),
            ("g1f3", "piece moved: knight, left the back rank"),
            ("e2e4 d7d5 e4d5", "captured your pawn, now occupies the center"),
            ("e2e4 a7a6 e4e5 d7d5 e5d6", "captured your pawn"),
            ("e2e4 d7d5 f1b5", "left the back rank, your king is in check"),
            ("g1f3 g8f6 g2g3 g7g6 f1g2 f8g7 e1g1", "castled kingside"),
            ("a2a4 h7h5 a4a5 h5h4 a5a6 h4h3 a6b7 h3g2 b7a8q",
             "captured your rook, promoted to queen"),
        ]:
            with self.subTest(moves=moves):
                description = turn.observation_facts(turn.position(moves.split())).splitlines()[-1]
                self.assertIn(expected, description)
                self.assertNotRegex(description, r"[a-h][1-8]")

    def test_true_control_observation_can_disclose_a_candidate(self):
        board = turn.position(["e2e4"])
        about = "Your pawn on e4 controls d5 and f5."
        with self.assertRaisesRegex(turn.Failure, "move_in_observation"):
            turn.result(board, turn.Reply(move="e7e5", about=about))
        about = " Your pawn has taken a place in the center. "
        self.assertEqual(turn.result(board, turn.Reply(move="e7e5", about=about))["about"], about)

    async def test_provider_transport(self):
        requests = []

        def handler(request):
            requests.append(request)
            return httpx.Response(429, json={"error": {"code": "insufficient_quota", "message": "PRIVATE"}})

        async with httpx.AsyncClient(transport=httpx.MockTransport(handler)) as client:
            provider = OpenAIProvider(api_key="PRIVATE", http_client=client)
            with redirect_stderr(io.StringIO()) as log:
                events = await self.collect("pip", OpenAIResponsesModel("gpt-4o", provider=provider))
        self.assertEqual(len(requests), 1)
        self.assertEqual(events, [{"event": "error", "category": "quota"}])
        self.assertNotIn("PRIVATE", log.getvalue())
        self.assertIn('"status": 429', log.getvalue())

    async def test_budget_errors(self):
        for usage, category in [(RequestUsage(unmeasured_requests=1), "missing_usage"),
                                (RequestUsage(output_tokens=16385), "usage_limit")]:
            calls = []

            def reply(messages, info):
                calls.append(1)
                return ModelResponse(parts=[ToolCallPart("legal_moves", {})], usage=usage)

            events = await self.collect("pip", FunctionModel(reply))
            self.assertEqual(events[-1], {"event": "error", "category": category})
            self.assertEqual(len(calls), 1)

    def test_output_validation(self):
        for move, about in [("0000", "Hello"), ("e2e5", "Hello"), ("e2e4", "!?"),
                            ("e2e4", "x" * 241), ("e2e4", "I like e2e4!"),
                            ("e2e4", "My pick is Ng1f3!"), ("e2e4", "I like e2-e4."),
                            ("e2e4", "I prefer g1f3-e2e4"), ("e2e4", "1.Nf3-then attack"),
                            ("e2e4", "Ng1-f3."), ("e2e4", "Maybe Nf3."), ("e2e4", "Maybe e4.")]:
            with self.subTest(move=move, about=about), self.assertRaises(turn.Failure):
                turn.result(turn.position([]), turn.Reply(move=move, about=about))

    def test_candidate_fragments_and_engine_scores(self):
        board = turn.position(["e2e4"])
        for about in ["I can use Nc6-b4 or Nf6-g4.", "Nc6-b4", "Nf6-e4",
                      "Stockfish: +36 cp.", "A 36 centipawn advantage.", "Engine eval: -0.42"]:
            with self.subTest(about=about), self.assertRaises(turn.Failure):
                turn.result(board, turn.Reply(move="e7e5", about=about))
        about = "Your pawn on e4 faces my crowded back rank."
        self.assertEqual(turn.result(board, turn.Reply(move="e7e5", about=about))["about"], about)

    def test_occupied_square_observation(self):
        about = "My knight is still on g1."
        self.assertEqual(turn.result(turn.position([]), turn.Reply(move="a2a3", about=about))["about"], about)

    async def test_interrupt_engine(self):
        engine_started = asyncio.Event()
        transport = Mock()

        async def wait(*args, **kwargs):
            engine_started.set()
            await asyncio.Future()

        engine = Mock(analyse=wait, quit=AsyncMock())
        def script(messages, info):
            return ModelResponse(parts=[ToolCallPart("stockfish", {})])

        with patch.object(turn.chess.engine, "popen_uci", AsyncMock(return_value=(transport, engine))), patch.object(
            api, "configured_model", return_value=FunctionModel(script)
        ):
            stream = api.stream("juno", [])
            self.assertEqual(json.loads(await anext(stream))["status"], "started")
            await asyncio.wait_for(engine_started.wait(), 2)
            await stream.aclose()
            transport.close.assert_called_once()

    async def test_http_disconnect_while_waiting(self):
        called, stopped = asyncio.Event(), asyncio.Event()

        async def slow_model(messages, info):
            called.set()
            try:
                await asyncio.Future()
            finally:
                stopped.set()

        async def disconnect():
            await called.wait()
            return {"type": "http.disconnect"}

        with patch.object(api, "configured_model", return_value=FunctionModel(slow_model)):
            response = await api.move("pip", api.AgentMoveRequest(moves=[]))
            send = AsyncMock()
            await asyncio.wait_for(response({"type": "http"}, disconnect, send), 2)
            self.assertTrue(stopped.is_set())
            self.assertEqual(send.await_count, 1)

    async def test_timeout_and_tool_failure(self):
        async def stall(messages, info):
            await asyncio.Future()

        with patch.object(api, "TIMEOUT", 0.02):
            self.assertEqual(await self.collect("pip", FunctionModel(stall)),
                             [{"event": "error", "category": "timeout"}])

        def invoke_engine(messages, info):
            return ModelResponse(parts=[ToolCallPart("stockfish", {})])

        with patch.object(turn, "analyse", side_effect=RuntimeError("private engine output")):
            with redirect_stderr(io.StringIO()) as log:
                events = await self.collect("juno", FunctionModel(invoke_engine))
        self.assertEqual(events, [{"event": "tool", "tool": "stockfish", "status": "started"},
                                  {"event": "error", "category": "tool_execution"}])
        self.assertNotIn("private engine output", log.getvalue())

    async def test_no_validation_retry(self):
        requests = []

        def invalid(messages, info):
            requests.append(1)
            if info.function_tools:
                call = ToolCallPart("legal_moves", {})
            else:
                call = ToolCallPart(info.output_tools[0].name, {"move": "private input"})
            return ModelResponse(parts=[call], usage=RequestUsage(output_tokens=1))

        with redirect_stderr(io.StringIO()) as log:
            events = await self.collect("pip", FunctionModel(invalid))
        self.assertEqual(len(requests), 2)
        self.assertEqual(events[-1], {"event": "error", "category": "response_validation"})
        self.assertNotIn("private input", log.getvalue())

    async def test_anthropic_transport(self):
        from pydantic_ai.models.anthropic import AnthropicModel
        from pydantic_ai.providers.anthropic import AnthropicProvider

        requests = []

        def handler(request):
            requests.append(request)
            return httpx.Response(401, json={"type": "error", "error": {
                "type": "authentication_error", "message": "PRIVATE",
            }})

        async with httpx.AsyncClient(transport=httpx.MockTransport(handler)) as client:
            provider = AnthropicProvider(api_key="PRIVATE", http_client=client)
            with redirect_stderr(io.StringIO()) as log:
                events = await self.collect("pip", AnthropicModel("claude-sonnet-4-5", provider=provider))
        self.assertEqual(len(requests), 1)
        self.assertEqual(events, [{"event": "error", "category": "authentication"}])
        self.assertNotIn("PRIVATE", log.getvalue())

    async def test_openai_incomplete_usage(self):
        measured = {"input_tokens": 20, "output_tokens": 5, "total_tokens": 25}
        for incomplete in [None, {}, {"input_tokens": 20}, dict(measured, output_tokens=0)]:
            for bad_request in [1, 2]:
                calls = []
                def handler(request):
                    calls.append(1)
                    tools = json.loads(request.content)["tools"]
                    name = tools[0]["name"]
                    arguments = {} if name == "legal_moves" else {"move": "e2e4", "about": "Hello"}
                    response = {
                        "id": f"resp_{len(calls)}", "model": "gpt-4o", "object": "response",
                        "created_at": 1, "status": "completed",
                        "output": [{"type": "function_call", "name": name, "call_id": f"c{len(calls)}",
                                    "id": f"f{len(calls)}", "arguments": json.dumps(arguments)}],
                    }
                    usage = incomplete if len(calls) == bad_request else measured
                    if usage is not None:
                        response["usage"] = usage
                    return httpx.Response(200, json=response)

                with self.subTest(incomplete=incomplete, bad_request=bad_request):
                    async with httpx.AsyncClient(transport=httpx.MockTransport(handler)) as client:
                        provider = OpenAIProvider(api_key="fixture", http_client=client)
                        events = await self.collect("pip", OpenAIResponsesModel("gpt-4o", provider=provider))
                    self.assertEqual(len(calls), bad_request)
                    self.assertEqual(events[-1], {"event": "error", "category": "missing_usage"})
                    self.assertEqual(len(events), 1 if bad_request == 1 else 3)
