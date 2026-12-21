"""Offline tests. Never run the provider smoke test here."""

from contextlib import asynccontextmanager
import io
import json
import os
from pathlib import Path
import unittest
from unittest.mock import Mock, patch

from pydantic_ai.exceptions import ModelFeatureUnsupportedError, ModelHTTPError
from pydantic_ai.messages import ModelResponse, ToolCallPart
from pydantic_ai.models import override_allow_model_requests
from pydantic_ai.models.function import FunctionModel
from pydantic_ai.usage import RequestUsage
from starlette.testclient import TestClient

import api
import smoke


PATH = "/agent/cipher/move"
PENDING = ["e2e4", "e7e5", "g1f3"]
ABOUT = "The white knight puts pressure on the central black pawn."


class SpikeTests(unittest.TestCase):
    def setUp(self):
        self.enterContext(override_allow_model_requests(False))
        self.enterContext(patch.dict(os.environ, {"CHESSCAPE_MODEL": "openai:gpt-6-luna",
                                                 "CHESSCAPE_EFFORT": "low",
                                                 "OPENAI_API_KEY": "test-only"}, clear=True))
        self.logs = self.enterContext(patch("sys.stdout", new_callable=io.StringIO))
        self.client = self.enterContext(TestClient(api.app))
        self.calls = ["legal_moves", "stockfish"]
        self.output = dict(move="b8c6", about=ABOUT)
        self.budgets = []

        async def respond(messages, info):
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

        self.enterContext(patch("api.play_model", model))

    def post(self, moves=PENDING):
        response = self.client.post(PATH, json={"moves": moves})
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.headers["content-type"], "application/x-ndjson")
        return response.content.splitlines(keepends=True)

    def test_configuration_and_history(self):
        for history in (["0000"], ["g1g4"], ["e2e4", "e2e4"], ["f2f3", "e7e5", "g2g4", "d8h4"]):
            self.assertEqual(json.loads(self.post(history)[0])["category"], "history")
        del os.environ["OPENAI_API_KEY"]
        self.assertEqual(json.loads(self.post()[0])["category"], "configuration")
        self.assertEqual(self.client.get("/agents/cipher").json(), self.client.get("/agents").json()[0])
        self.assertFalse(self.budgets)

    @unittest.skipUnless(Path("/usr/games/stockfish").exists(), "requires Docker image")
    def test_real_engine_offline_and_usage(self):
        lines = self.post()
        result = smoke.accept(PENDING.copy(), lines)
        self.assertEqual(result, dict(self.output, legal_moves=1, stockfish=1))
        self.assertEqual(self.budgets, [16384, 16374])
        self.assertIn("b8c6", self.results["legal_moves"])
        self.assertIn(self.results["stockfish"][0]["uci"], self.results["legal_moves"])
        self.assertEqual(json.loads(self.logs.getvalue())["requests"], 2)

    @patch("api.analyse", return_value=[{"uci": "g8f6"}])
    def test_failed_and_interrupted_then_successful_retry(self, analyse):
        pending = PENDING.copy()
        lines = self.post()
        self.assertEqual(len(lines), 5)
        self.assertNotIn(b"g8f6", b"".join(lines))
        bad = dict(event="result", move="a1a8", about=ABOUT)
        for invalid in (lines[:-1], lines + lines[-1:], lines[1:], lines[:-1] + [lines[-1].rstrip()],
                        lines[:-1] + [json.dumps(bad).encode() + b"\n"]):
            with self.assertRaises(ValueError):
                smoke.accept(pending, invalid)
            self.assertEqual(pending, PENDING)
        with self.assertRaises(ConnectionError):
            smoke.run(Mock(**{"request.side_effect": ConnectionError}), pending)
        self.assertEqual(pending, PENDING)
        smoke.accept(pending, self.post())
        self.assertEqual(pending, PENDING + ["b8c6"])

    def test_provider_failure_while_roster_works(self):
        exc = ModelHTTPError(401, "test-only", {"body": "test-only"}, provider_error_code="invalid_api_key")
        exc.__cause__ = RuntimeError("test-only")
        with patch("api.choose", side_effect=exc):
            lines = self.post()
        self.assertEqual(self.client.get("/agents").status_code, 200)
        self.assertEqual(json.loads(lines[0]), dict(event="error", category="authentication"))
        details = json.loads(self.logs.getvalue())
        self.assertEqual(details["causes"], ["ModelHTTPError", "RuntimeError"])
        self.assertEqual(details["http"], 401)
        self.assertEqual(details["provider_code"], "invalid_api_key")
        self.assertNotIn("test-only", self.logs.getvalue())
        pending = PENDING.copy()
        with self.assertRaises(ValueError):
            smoke.accept(pending, lines)
        self.assertEqual(pending, PENDING)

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

    @patch("api.analyse", return_value=[{"uci": "g8f6"}])
    def test_validation(self, analyse):
        for self.calls in ([], ["legal_moves"], ["stockfish"]):
            self.assertEqual(json.loads(self.post()[-1])["category"], "validation")
        self.calls = ["legal_moves", "stockfish"]
        for self.output in (dict(move="0000", about=ABOUT), dict(move="a1a2", about=ABOUT),
                            dict(move="b8c6", about=" "), dict(move="b8c6", about="Nc6 or g8f6"),
                            dict(move="b8c6", about="a" * 241), dict(move="b8c6")):
            self.assertEqual(json.loads(self.post()[-1])["category"], "validation")

    @patch("api.analyse", side_effect=RuntimeError("test-only"))
    def test_engine_error_has_no_false_completion(self, analyse):
        events = [json.loads(line) for line in self.post()]
        self.assertEqual(events[-1], dict(event="error", category="tool"))
        self.assertEqual([e["status"] for e in events if e.get("tool") == "stockfish"], ["started"])
        self.assertNotIn("test-only", self.logs.getvalue())

    @patch("api.analyse", return_value=[{"uci": "g8f6"}])
    def test_budget(self, analyse):
        with patch("api.REQUESTS", 1):
            self.assertEqual(json.loads(self.post()[-1])["category"], "budget")
        self.assertEqual(self.budgets, [16384])
        with patch("api.TOKENS", 10):
            self.assertEqual(json.loads(self.post()[-1])["category"], "budget")
        self.assertEqual(self.budgets, [16384, 10])


if __name__ == "__main__":
    unittest.main()
