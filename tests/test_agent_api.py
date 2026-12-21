"""Offline HTTP integration tests for production routes, runner, tools and profile data."""
import asyncio
import json
import os
from pathlib import Path
import unittest
from unittest.mock import patch

import chess
import httpx2
from pydantic_ai.messages import ModelResponse, ToolCallPart, ToolReturnPart
from pydantic_ai.models import override_allow_model_requests
from pydantic_ai.models.function import FunctionModel

from chesscape import api, turn
from chesscape.schemas import AgentInfo

ROOT = Path(__file__).resolve().parents[1]
FIXTURES = json.loads((ROOT / "tests/fixtures/replay.json").read_text())
PROFILES = json.loads((ROOT / "docs/design/assets/agents.json").read_text())


def lines(response):
    return [json.loads(line) for line in response.text.splitlines()]


class Routes(unittest.IsolatedAsyncioTestCase):
    async def asyncSetUp(self):
        self.enterContext(override_allow_model_requests(False))
        self.enterContext(patch.dict(os.environ, {"CHESSCAPE_MODEL": "openai:fixture"}, clear=True))
        self.client = await self.enterAsyncContext(httpx2.AsyncClient(
            transport=httpx2.ASGITransport(app=api.app), base_url="http://local"))

    async def post(self, moves, agent="pip"):
        return await self.client.post(f"/agent/{agent}/move", json={"moves": moves})

    async def test_roster_without_credentials(self):
        fields = "id intro name elo about".split()
        expected = [{k: p[k] for k in fields} for p in PROFILES]
        self.assertIsNone(AgentInfo.model_validate(expected[0] | {"intro": None}).intro)
        with patch.object(turn, "create_model") as factory:
            self.assertEqual((await self.client.get("/agents")).json(), expected)
            for item in expected:
                self.assertEqual((await self.client.get("/agents/" + item["id"])).json(), item)
            self.assertEqual((await self.client.get("/agents/unknown")).status_code, 404)
            self.assertEqual((await self.post([], "unknown")).status_code, 404)
            response = await self.post([])
            self.assertEqual(response.status_code, 200)
            self.assertEqual(lines(response), [{"event": "error", "category": "missing_provider_key"}])
            factory.assert_not_called()

    async def test_history(self):
        with patch.object(turn, "configured_model") as model:
            for case in FIXTURES:
                with self.subTest(case=case["name"]):
                    fen = case["fen"] or chess.STARTING_FEN
                    if case.get("invalid"):
                        with self.assertRaises(ValueError):
                            api.replay(case["moves"], fen)
                    else:
                        board = api.replay(case["moves"], fen)
                        self.assertEqual(api.end_state(board), case["end"])
                        for square, expected in case.get("pieces", {}).items():
                            piece = board.piece_at(chess.parse_square(square))
                            self.assertEqual(piece.symbol() if piece else None, expected)
                        if "san" in case:
                            san = []
                            while board.move_stack:
                                san.append(board.san(board.pop()))
                            self.assertEqual(san[::-1], case["san"])
                    if not case["fen"] and (case.get("invalid") or case.get("end")):
                        self.assertEqual((await self.post(case["moves"])).status_code, 422)
            for body in ({}, {"moves": [], "fen": chess.STARTING_FEN}, {"moves": "e2e4"},
                         {"moves": [123]}, {"moves": ["0000"]}, {"moves": ["e2e4", "e2e3"]}):
                self.assertEqual((await self.client.post("/agent/pip/move", json=body)).status_code, 422)
            model.assert_not_called()

    async def test_castling_alias_and_invalid_json_values(self):
        opening = "e2e4 e7e5 g1f3 b8c6 f1c4 g8f6".split()
        with patch.object(turn, "run_turn") as runner:
            alias = await self.post([*opening, "e1h1"])
            self.assertEqual(alias.status_code, 422)
            self.assertEqual(alias.json(), {"detail": "Invalid move history"})
            for body in (b'{"moves":[1e999]}', b'{"moves":{"private_input":true}}'):
                response = await self.client.post("/agent/pip/move", content=body,
                                                  headers={"content-type": "application/json"})
                self.assertEqual(response.status_code, 422)
                self.assertEqual(response.json(), {"detail": "Invalid move request"})
            runner.assert_not_called()
        self.assertTrue(api.replay([*opening, "e1g1"]).has_castling_rights(chess.BLACK))
        self.assertEqual(api.replay([*opening, "e1g1"]).king(chess.WHITE), chess.G1)

    async def test_all_profiles(self):
        voices = set()
        for i, profile in enumerate(PROFILES):
            with self.subTest(agent=profile["id"]):
                expected_count = (1, 1, 2, 3)[i // 3]
                settings = []
                async def respond(messages, info):
                    settings.append(info.model_settings)
                    if len(settings) == 1:
                        self.assertIn(profile["personality"], messages[0].parts[0].content)
                        return ModelResponse(parts=[ToolCallPart(t, {}) for t in ("legal_moves", "stockfish")])
                    private = {p.tool_name: p.content for msg in messages for p in msg.parts
                               if isinstance(p, ToolReturnPart)}
                    self.assertIn("b1c3", private["legal_moves"])
                    if expected_count == 1:
                        self.assertEqual(set(private["stockfish"]), {"score_cp"})
                    else:
                        self.assertEqual(len(private["stockfish"]["scores_cp"]), expected_count)
                    return ModelResponse(parts=[ToolCallPart(info.output_tools[0].name,
                                                {"move": "b1c3", "focus": "movement"})])
                with patch.dict(os.environ, {"OPENAI_API_KEY": "fixture-only"}), patch.object(
                        turn, "create_model", return_value=FunctionModel(respond)) as factory, self.assertLogs(turn.LOG) as logs:
                    response = await self.post([], profile["id"])
                factory.assert_called_once_with("openai", "fixture", None)
                self.assertEqual(response.status_code, 200)
                self.assertEqual(response.headers["content-type"], "application/x-ndjson")
                self.assertEqual(response.headers["x-accel-buffering"], "no")
                self.assertTrue(response.content.endswith(b"\n"))
                events = lines(response)
                self.assertEqual(events[:-1], [dict(event="tool", tool=t, status=s)
                    for t in ("legal_moves", "stockfish") for s in ("started", "complete")])
                result = events[-1]
                self.assertEqual(set(result), {"event", "move", "about"})
                self.assertEqual((result["event"], result["move"]), ("result", "b1c3"))
                self.assertEqual(result["about"], turn.observe(profile["id"], chess.Board(),
                                                              chess.Move.from_uci("b1c3"), "movement"))
                voices.add(result["about"])
                self.assertEqual(settings[0]["max_tokens"], 8192)
                self.assertLess(settings[1]["max_tokens"], 8192)
                self.assertLessEqual(settings[0]["timeout"], 300)
                self.assertIn("requests=2", str(logs.output))
                for secret in ("fixture-only", "score_cp", "My plan", "g1f3", profile["personality"]):
                    self.assertNotIn(secret, response.text + str(logs.output))
        self.assertEqual(len(voices), 12)

    async def test_stream_preserves_interleaved_actions(self):
        actions = [dict(event="tool", status=status, tool=name)
                   for status in ("started", "complete") for name in ("stockfish", "legal_moves")]
        async def run(profile, board, action):
            for event in actions:
                action(event)
                await asyncio.sleep(0)
            return {"move": "e2e4", "about": "My pawn moved to e4."}

        with patch.object(turn, "run_turn", run):
            events = lines(await self.post([]))
        self.assertEqual(events, [*actions, dict(event="result", move="e2e4", about="My pawn moved to e4.")])

    async def test_failed_tool(self):
        async def respond(messages, info):
            return ModelResponse(parts=[ToolCallPart("stockfish", {})])
        with patch.object(turn, "configured_model", return_value=FunctionModel(respond)), patch.object(
                turn, "analyse", side_effect=RuntimeError("private-engine-data")), self.assertLogs(turn.LOG) as logs:
            response = await self.post([])
        self.assertEqual(lines(response), [dict(event="tool", tool="stockfish", status="started"),
                                          dict(event="error", category="stockfish_execution")])
        self.assertIn("stockfish_execution", str(logs.output))
        self.assertNotIn("private-engine-data", str(logs.output) + response.text)

    async def test_disconnect_during_real_engine_and_independent_turn(self):
        engine_started, first_action = asyncio.Event(), asyncio.Event()
        receive_queue = asyncio.Queue()
        receive_queue.put_nowait(dict(type="http.request", body=b'{"moves":[]}', more_body=False))
        sent = []
        engines = []
        real_analyse = chess.engine.UciProtocol.analyse
        async def hold_engine(engine, board, *args, **kwargs):
            if not board.move_stack:
                engines.append(engine)
                engine_started.set()
                await asyncio.Future()
            return await real_analyse(engine, board, *args, **kwargs)

        async def respond(messages, info):
            if len(messages) == 1:
                return ModelResponse(parts=[ToolCallPart(t, {}) for t in ("stockfish", "legal_moves")])
            return ModelResponse(parts=[ToolCallPart(info.output_tools[0].name,
                                       {"move": "e7e5", "focus": "movement"})])

        async def send(message):
            sent.append(message)
            if message.get("body"):
                first_action.set()

        scope = dict(type="http", asgi={"version": "3.0", "spec_version": "2.4"}, method="POST",
                     scheme="http", path="/agent/pip/move", query_string=b"", http_version="1.1",
                     headers=[(b"content-type", b"application/json")])
        with patch.object(turn, "configured_model", return_value=FunctionModel(respond)), patch.object(
                chess.engine.UciProtocol, "analyse", hold_engine):
            async with asyncio.timeout(10):
                task = asyncio.create_task(api.app(scope, receive_queue.get, send))
                try:
                    await first_action.wait()
                    await engine_started.wait()
                    self.assertEqual(json.loads(sent[-1]["body"]), dict(event="tool", status="started", tool="stockfish"))
                    other = lines(await self.post(["e2e4"], "axiom"))
                    self.assertEqual(other[-1]["move"], "e7e5")
                    self.assertFalse(task.done())
                finally:
                    receive_queue.put_nowait(dict(type="http.disconnect"))
                    await task
                self.assertTrue(engines[0].returncode.done())
                self.assertEqual(len(sent), 2)
