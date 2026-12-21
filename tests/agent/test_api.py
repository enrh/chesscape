"""Offline tests. Never run the provider smoke test here."""

import asyncio
from contextlib import asynccontextmanager
import io
import json
import os
from pathlib import Path
from tempfile import TemporaryDirectory
import unittest
from unittest.mock import patch

from pydantic_ai.exceptions import ModelFeatureUnsupportedError, ModelHTTPError
from pydantic_ai.messages import ModelResponse, ToolCallPart
from pydantic_ai.models import override_allow_model_requests
from pydantic_ai.models.function import FunctionModel
from pydantic_ai.usage import RequestUsage
from starlette.testclient import TestClient

import chesscape.api as api
import controlled
import chess


PATH = "/agent/cipher/move"
PENDING = ["e2e4", "e7e5", "g1f3"]
ABOUT = "The white knight puts pressure on the central black pawn."


class AgentTests(unittest.TestCase):
    def setUp(self):
        self.enterContext(override_allow_model_requests(False))
        self.enterContext(patch.dict(os.environ, {}, clear=True))
        self.logs = self.enterContext(patch("sys.stdout", new_callable=io.StringIO))
        self.calls = ["legal_moves", "stockfish"]
        self.output = dict(move="b8c6", about=ABOUT)
        self.budgets = []

        async def respond(messages, info):
            self.instructions = info.instructions
            self.budgets.append(info.model_settings["max_tokens"])
            if len(messages) == 1 and self.calls:
                parts = [ToolCallPart(name, {}) for name in self.calls]
            else:
                if self.calls:
                    self.results = {part.tool_name: part.content for part in messages[-1].parts}
                parts = [ToolCallPart(info.output_tools[0].name, self.output)]
            return ModelResponse(parts=parts, usage=RequestUsage(output_tokens=10))

        @asynccontextmanager
        async def model(*args):
            yield FunctionModel(respond)

        self.client = self.enterContext(TestClient(api.create_app(model)))

    def post(self, moves=PENDING):
        response = self.client.post(PATH, json={"moves": moves})
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.headers["content-type"], "application/x-ndjson")
        return response.content.splitlines(keepends=True)

    def test_configuration_and_history(self):
        for history in (["0000"], ["g1g4"], ["e2e4", "e2e4"], ["f2f3", "e7e5", "g2g4", "d8h4"]):
            self.assertEqual(json.loads(self.post(history)[0])["category"], "history")
        self.client = self.enterContext(TestClient(api.app))
        self.assertEqual(json.loads(self.post()[0])["category"], "configuration")
        self.assertEqual(self.client.get("/agents/cipher").json(), next(p for p in self.client.get("/agents").json() if p["id"] == "cipher"))
        self.assertFalse(self.budgets)

    def test_move_requires_json_before_model_access(self):
        raw = json.dumps({"moves": PENDING}).encode()
        with patch.object(self.client.app.state, "model_factory") as factory:
            for headers in ({}, {"Content-Type": "text/plain"},
                            {"Content-Type": "application/x-www-form-urlencoded"}):
                with self.subTest(headers=headers):
                    self.assertEqual(self.client.post(PATH, content=raw, headers=headers).status_code, 415)
            factory.assert_not_called()
        response = self.client.post(PATH, content=raw,
                                    headers={"Content-Type": "Application/JSON; charset=utf-8"})
        self.assertEqual(response.status_code, 200)
        self.assertEqual(json.loads(response.content.splitlines()[-1])["event"], "result")

    def test_real_engine_offline_and_usage(self):
        lines = self.post()
        self.assertEqual(json.loads(lines[-1]), dict(event="result", **self.output))
        self.output["about"] = "White’s knight has developed to f3."
        self.assertEqual(json.loads(self.post()[-1]), dict(event="result", **self.output))
        self.assertEqual(self.budgets, [16384, 16374] * 2)
        self.assertIn("b8c6", self.results["legal_moves"])
        self.assertIn(self.results["stockfish"][0]["uci"], self.results["legal_moves"])
        self.assertEqual(json.loads(self.logs.getvalue().splitlines()[0])["requests"], 2)

    def test_pre_reply_facts(self):
        self.assertIsNone(api.board_facts(api.replay([]))["last_move"])
        board = api.replay(["e2e4"])
        facts = api.board_facts(board)
        self.assertEqual(facts, {
            "last_move": {"color": "white", "from": "e2", "to": "e4", "piece_now": "pawn"},
            "direct_defenders_of_arrival": [],
            "direct_attackers_of_arrival": [],
            "central_squares_attacked_by_moved_piece": ["d5"],
        })
        self.calls = ["legal_moves"]
        self.output = dict(move="c7c5", about="Your pawn watches d5.")
        response = self.client.post("/agent/pip/move", json={"moves": ["e2e4"]})
        self.assertEqual(json.loads(response.content.splitlines()[-1])["event"], "result")
        self.assertIn("Pre-reply board facts: " + json.dumps(facts), self.instructions)

        contested = api.board_facts(api.replay(["e2e4", "d7d5", "b1c3", "d5e4"]))
        self.assertEqual(contested["last_move"]["color"], "black")
        self.assertEqual(contested["direct_attackers_of_arrival"], ["knight on c3"])
        defended = api.board_facts(api.replay(["e2e4", "e7e5", "g1f3"]))
        self.assertIn("queen on d1", defended["direct_defenders_of_arrival"])

    @patch("chesscape.api.analyse", return_value=[{"uci": "c7c5"}])
    def test_commentary_rejects_indirect_support_and_future_suggestions(self, analyse):
        for about in (
            "White has claimed the center with a pawn on e4; the d- and f-pawns still support it "
            "indirectly. Black’s c-pawn can contest that central foothold at once.",
            "The pawns still support it indirectly.",
            "The f-pawn indirectly supports that central pawn.",
            "The f-pawn supplies indirect defense.",
            "Black’s c-pawn can contest that central foothold at once.",
            "A knight could now challenge the center.",
            "I’ll advance my c-pawn.",
            "I'll advance my c-pawn.",
        ):
            with self.subTest(about=about):
                self.output = dict(move="c7c5", about=about)
                self.assertEqual(json.loads(self.post(["e2e4"])[-1])["category"], "validation")

    def test_provider_failure_while_roster_works(self):
        exc = ModelHTTPError(401, "test-only", {"body": "test-only"}, provider_error_code="invalid_api_key")
        exc.__cause__ = RuntimeError("test-only")
        with patch("chesscape.api.choose", side_effect=exc):
            lines = self.post()
        self.assertEqual(self.client.get("/agents").status_code, 200)
        self.assertEqual(json.loads(lines[0]), dict(event="error", category="authentication"))
        details = json.loads(self.logs.getvalue())
        self.assertEqual(details["causes"], ["ModelHTTPError", "RuntimeError"])
        self.assertEqual(details["http"], 401)
        self.assertEqual(details["provider_code"], "invalid_api_key")
        self.assertNotIn("test-only", self.logs.getvalue())
    def test_diagnostics(self):
        for error, category in (
            (ModelFeatureUnsupportedError("test-only", "reasoning", "test-only"), "parameter"),
            (ModelHTTPError(400, "test-only", provider_error_code="invalid_function_parameters"), "tool_schema"),
            (ModelHTTPError(403, "test-only"), "authorization"),
            (ModelHTTPError(404, "test-only"), "model_unavailable"),
            (ModelHTTPError(429, "test-only", provider_error_code="test-only"), "rate_limit"),
            (TimeoutError("test-only"), "timeout"),
            (RuntimeError("test-only"), "application"),
        ):
            details = api.diagnose(error)
            self.assertEqual(details["category"], category)
            self.assertNotIn("test-only", str(details))

    @patch("chesscape.api.analyse", return_value=[{"uci": "g8f6"}])
    def test_validation(self, analyse):
        for self.calls in ([], ["legal_moves"], ["stockfish"], ["legal_moves", "legal_moves", "stockfish"]):
            self.assertEqual(json.loads(self.post()[-1])["category"], "validation")
        self.calls = ["legal_moves", "stockfish"]
        for self.output in (dict(move="0000", about=ABOUT), dict(move="a1a2", about=ABOUT),
                            dict(move="b8c6", about=" "), dict(move="b8c6", about="Nc6 or g8f6"),
                            dict(move="b8c6", about="1... e5 2. d4 d5"),
                            dict(move="b8c6", about="1.e4"),
                            dict(move="b8c6", about="e4 e5"),
                            dict(move="b8c6", about="I prefer ...e5 or ...c5."),
                            dict(move="b8c6", about="I prefer …e5."),
                            dict(move="b8c6", about="I prefer 0-0."),
                            dict(move="b8c6", about="0-0-0 is possible."),
                            dict(move="b8c6", about="I plan to take the pawn."),
                            dict(move="b8c6", about="Stockfish likes this position."),
                            dict(move="b8c6", about="a" * 241), dict(move="b8c6")):
            self.assertEqual(json.loads(self.post()[-1])["category"], "validation")

        self.output = dict(move="b8c6", about="Your knight sits on f3.")
        self.assertEqual(json.loads(self.post()[-1]), dict(event="result", **self.output))

    @patch("chesscape.api.analyse", side_effect=RuntimeError("test-only"))
    def test_engine_error_has_no_false_completion(self, analyse):
        events = [json.loads(line) for line in self.post()]
        self.assertEqual(events[-1], dict(event="error", category="tool"))
        self.assertEqual([e["status"] for e in events if e.get("tool") == "stockfish"], ["started"])
        self.assertNotIn("test-only", self.logs.getvalue())

    @patch("chesscape.api.analyse", return_value=[{"uci": "g8f6"}])
    def test_budget(self, analyse):
        with patch("chesscape.api.REQUESTS", 1):
            self.assertEqual(json.loads(self.post()[-1])["category"], "budget")
        self.assertEqual(self.budgets, [16384])
        with patch("chesscape.api.TOKENS", 10):
            self.assertEqual(json.loads(self.post()[-1])["category"], "budget")
        self.assertEqual(self.budgets, [16384, 10])


    def test_every_profile_and_actual_engine_tiers(self):
        client = self.enterContext(TestClient(controlled.app))
        roster = client.get("/agents").json()
        expected = json.loads(api.PROFILE_PATH.read_text())
        self.assertEqual(roster, [{k: p[k] for k in ("id", "name", "intro", "about", "elo")}
                                  for p in expected])
        self.assertEqual(len(roster), 12)
        for index, p in enumerate(roster):
            with self.subTest(agent=p["id"]), patch.object(api, "analyse", wraps=api.analyse) as engine:
                self.assertEqual(client.get("/agents/" + p["id"]).json(), p)
                response = client.post("/agent/" + p["id"] + "/move", json={"moves": PENDING})
                events = [json.loads(line) for line in response.text.splitlines()]
                self.assertEqual(events[-1]["event"], "result", events)
                board = api.replay(PENDING)
                self.assertIn(events[-1]["move"], [m.uci() for m in board.legal_moves])
                tools = ["legal_moves"] if index < 4 else ["legal_moves", "stockfish"]
                self.assertCountEqual([(e["tool"], e["status"]) for e in events[:-1]],
                                      [(t, status) for t in tools for status in ("started", "complete")])
                if index >= 4:
                    self.assertEqual(engine.await_args.args[1:], (6, 2) if index < 8 else
                                     (10, 3) if index < 10 else (14, 3))
                else:
                    engine.assert_not_awaited()
        self.assertEqual(client.get("/agents/absent").status_code, 404)
        self.assertEqual(client.post("/agent/absent/move", json={"moves": []}).status_code, 404)

    def test_history_fixtures_and_thresholds(self):
        cases = json.loads((Path(__file__).parents[1] / "fixtures/agent-turns.json").read_text())
        for case in cases["histories"]:
            with self.subTest(case=case["name"]):
                if case["accepted"]:
                    api.replay(case["moves"])
                else:
                    self.assertEqual(json.loads(self.post(case["moves"])[0])["category"], "history")
        board = chess.Board()
        board.halfmove_clock = 99
        self.assertFalse(api.finished(board))
        board.halfmove_clock = 100
        self.assertTrue(api.finished(board))
        for raw in (b"{", b'{"moves":"e2e4"}', b'{"moves":[],"extra":true}', b'{"moves":[1]}'):
            event = self.client.post(PATH, content=raw, headers={"Content-Type": "application/json"}).json()
            self.assertEqual(event, dict(event="error", category="history"))

    def test_wire_matches_shared_stream_fixture(self):
        fixtures = json.loads((Path(__file__).parents[1] / "fixtures/agent-turns.json").read_text())
        expected = next(case for case in fixtures["streams"] if case["name"] == "split UTF-8")
        events = [json.loads(line) for line in expected["ndjson"].splitlines()]
        self.calls = ["legal_moves"]
        self.output = {key: events[-1][key] for key in ("move", "about")}
        response = self.client.post("/agent/pip/move", json={"moves": fixtures["pending"]})
        self.assertTrue(response.content.endswith(b"\n"))
        self.assertEqual([json.loads(line) for line in response.content.splitlines()], events)

    def test_deadline_fails_without_retry(self):
        async def slow(*args):
            await asyncio.sleep(60)
        with patch.object(api, "TIMEOUT", 0.2), patch.object(api, "analyse", slow):
            lines = self.post()
        self.assertEqual(json.loads(lines[-1]), dict(event="error", category="timeout"))
        self.assertEqual(self.budgets, [16384])

    def test_result_must_follow_delivery_of_all_required_tool_outputs(self):
        for partial in (False, True):
            with self.subTest(partial=partial):
                async def respond(messages, info):
                    if partial and len(messages) == 1:
                        return ModelResponse(parts=[ToolCallPart("legal_moves", {})])
                    names = ["stockfish"] if partial else ["legal_moves", "stockfish"]
                    parts = [ToolCallPart(name, {}) for name in names]
                    parts.append(ToolCallPart(info.output_tools[0].name, self.output))
                    return ModelResponse(parts=parts)

                @asynccontextmanager
                async def model():
                    yield FunctionModel(respond)

                with TestClient(api.create_app(model)) as client:
                    response = client.post(PATH, json={"moves": PENDING})
                events = [json.loads(line) for line in response.content.splitlines()]
                self.assertEqual(events[-1], dict(event="error", category="validation"))
                self.assertFalse(any(e["event"] == "result" for e in events))

    def test_model_can_choose_outside_suggestions(self):
        with patch.object(api, "analyse", return_value=[{"uci": "g8f6", "score":"10"}]):
            self.assertEqual(json.loads(self.post()[-1])["move"], "b8c6")

    def test_held_provider_failure_and_recovery(self):
        async def check(control):
            control.write_text("hold")
            stream = api.stream(json.dumps({"moves": PENDING}), api.PROFILES["pip"], controlled.model)
            async with asyncio.timeout(3):
                for status in ("started", "complete"):
                    event = json.loads(await anext(stream))
                    self.assertEqual(event, dict(tool="legal_moves", status=status, event="tool"))
                pending = asyncio.create_task(anext(stream))
                await asyncio.sleep(0.15)
                self.assertFalse(pending.done())
                control.write_text("fail")
                self.assertEqual(json.loads(await pending), dict(event="error", category="model_unavailable"))
                with self.assertRaises(StopAsyncIteration):
                    await anext(stream)
        with TemporaryDirectory() as tmp:
            control = Path(tmp) / "mode"
            with patch.dict(os.environ, {"CHESSCAPE_TEST_CONTROL": str(control)}):
                asyncio.run(check(control))
                client = self.enterContext(TestClient(controlled.app))
                self.assertEqual(client.get("/agents").status_code, 200)
                control.write_text("success")
                response = client.post("/agent/pip/move", json={"moves": PENDING})
                self.assertEqual(json.loads(response.text.splitlines()[-1])["event"], "result")

    def test_disconnect_cancels_active_turn(self):
        async def check():
            stopped = asyncio.Event()
            started = asyncio.Event()
            async def delayed(*args):
                started.set()
                try:
                    await asyncio.Event().wait()
                finally:
                    stopped.set()
            async def receive():
                await started.wait()
                return {"type":"http.disconnect"}
            async def send(message):
                pass
            with patch.object(api, "analyse", delayed):
                stream = api.stream(b'{"moves":[]}', api.PROFILES["cipher"],
                                    self.client.app.state.model_factory)
                response = api.StreamingResponse(stream)
                await asyncio.wait_for(response({"type":"http", "asgi":{"spec_version":"2.3"}},
                                                receive, send), 3)
                await asyncio.wait_for(stopped.wait(), 3)
        asyncio.run(check())


if __name__ == "__main__":
    unittest.main()
