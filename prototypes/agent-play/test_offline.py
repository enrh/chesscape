"""Offline fixtures exercise the HTTP contract and real engine without provider access."""

from contextlib import redirect_stdout
from io import StringIO
import json
import os
import unittest
from unittest.mock import patch

from fastapi.testclient import TestClient
from pydantic_ai.messages import ModelResponse, ToolCallPart
from pydantic_ai.models.function import FunctionModel

import api
import smoke


class Spike(unittest.TestCase):
    client = TestClient(api.app)

    def test_roster_independent_of_key_and_invalid_history(self):
        with patch.dict(os.environ, {"CHESSCAPE_MODEL": "openai:test"}, clear=True):
            self.assertEqual(self.client.get("/agents").status_code, 200)
            url = "/agent/pip/move"
            for moves in [["0000"], ["e2e5"], ["f2f3", "e7e5", "g2g4", "d8h4"]]:
                self.assertEqual(self.client.post(url, json={"moves": moves}).status_code, 422)
            self.assertEqual(self.client.post(url, json={"moves": []}).json(),
                             {"event": "error", "category": "missing_provider_key"})

    def exercise(self, agent="pip", tools=("legal_moves", "stockfish"), move="d2d3", about="The center is tense."):
        limits = []

        async def fixture(messages, info):
            limits.append(info.model_settings["max_tokens"])
            self.assertEqual(info.model_settings["max_retries"], 0)
            if len(limits) == 1:
                return ModelResponse(parts=[ToolCallPart(t, {}) for t in tools])
            reply = ToolCallPart(info.output_tools[0].name, dict(move=move, about=about))
            return ModelResponse(parts=[reply])

        with patch.object(api, "model", return_value=FunctionModel(fixture)):
            response = self.client.post(f"/agent/{agent}/move", json={"moves": smoke.HISTORY})
        self.assertEqual(response.headers["content-type"], "application/x-ndjson")
        self.assertEqual(limits[0], 8192)
        self.assertLess(limits[1], limits[0])
        return response.text.splitlines()

    def test_real_engine_and_stream(self):
        for agent in ("pip", "axiom"):
            self.assertEqual(smoke.check(self.exercise(agent))["move"], "d2d3")

    def test_rejected_replies(self):
        for args, reason in [({"tools": ["legal_moves"]}, "missing_stockfish"),
                             ({"tools": ["stockfish"]}, "missing_legal_moves"),
                             ({"move": "e2e5"}, "illegal_move"),
                             ({"about": "  "}, "empty_commentary")]:
            self.assertEqual(json.loads(self.exercise(**args)[-1]), {"event": "error", "category": reason})

    def test_safe_diagnostics(self):
        with redirect_stdout(StringIO()) as output:
            error = api.ai.ModelHTTPError(401, "private", {"key": "private"}, provider_error_code="invalid_api_key")
            error.__cause__ = ValueError("private")
            self.assertEqual(api.diagnostic(error), "authentication")
        self.assertNotIn("private", output.getvalue())
        self.assertIn("invalid_api_key", output.getvalue())
        self.assertIn("ValueError", output.getvalue())
