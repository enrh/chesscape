"""Offline preflight tests. No external provider requests."""

import io
import os
import unittest
from contextlib import redirect_stdout
from unittest.mock import patch

from pydantic_ai.messages import ModelResponse, ToolCallPart
from pydantic_ai.models import override_allow_model_requests
from pydantic_ai.models.anthropic import AnthropicModel
from pydantic_ai.models.function import FunctionModel
from pydantic_ai.models.openai import OpenAIResponsesModel
from pydantic_ai.exceptions import UsageLimitExceeded

from chesscape.provider import create_model
import preflight


class ProviderTests(unittest.TestCase):
    @patch.dict(os.environ, OPENAI_API_KEY="test", ANTHROPIC_API_KEY="test")
    def test_adapter_and_optional_effort(self):
        with override_allow_model_requests(False):
            for provider, model, adapter, field in [
                ("openai", "gpt-6-luna", OpenAIResponsesModel, "openai_reasoning_effort"),
                ("anthropic", "claude-sonnet-4-6", AnthropicModel, "anthropic_effort"),
            ]:
                selected = create_model(provider, model, "low")
                self.assertIsInstance(selected, adapter)
                self.assertEqual(selected.model_name, model)
                self.assertEqual(selected.settings[field], "low")
                self.assertNotIn(field, create_model(provider, model).settings or {})


class TurnTests(unittest.IsolatedAsyncioTestCase):
    async def turn(self, *, calls=1, move="e2e4", receipt=None, max_requests=3):
        results = []

        async def respond(messages, info):
            if len(results) < calls:
                results.append(None)
                return ModelResponse(parts=[ToolCallPart("legal_moves", {})])
            if results:
                results[-1] = messages[-1].parts[0].content
            reply = {"move": move, "receipt": receipt or results[-1]["receipt"]}
            return ModelResponse(parts=[ToolCallPart(info.output_tools[0].name, reply)])

        with override_allow_model_requests(False):
            await preflight.verify_turn(FunctionModel(respond), 10, max_requests, 4096)
        return results[0]

    async def test_tool_proof(self):
        first = await self.turn()
        self.assertEqual(len(first["moves"]), 20)
        self.assertNotEqual(first["receipt"], (await self.turn())["receipt"])

    async def test_invalid_turns(self):
        for kwargs, message in [
            (dict(calls=0, receipt="guess"), "not called"),
            (dict(calls=2), "more than once"),
            (dict(receipt="guess"), "receipt mismatch"),
            (dict(move="e2e5"), "move was not"),
        ]:
            with self.subTest(kwargs=kwargs), self.assertRaisesRegex(preflight.CheckFailed, message):
                await self.turn(**kwargs)

    async def test_request_budget(self):
        with self.assertRaises(UsageLimitExceeded):
            await self.turn(max_requests=1)


class LocalTests(unittest.TestCase):
    def test_duplicate_ports(self):
        with self.assertRaisesRegex(preflight.CheckFailed, "distinct"):
            preflight.check_compose("test", 12222, 12222)

    @patch("preflight.command", side_effect=["version", "version", '[{"Name":"test"}]'])
    def test_project_collision(self, command):
        with self.assertRaisesRegex(preflight.CheckFailed, "project test in use"):
            preflight.check_compose("test", 12222, 12223)

    @patch("preflight.command", side_effect=[
        "version", "version", "[]", "", "", "0.0.0.0:12221-12223->80-82/tcp"
    ])
    def test_docker_port_collision(self, command):
        with self.assertRaisesRegex(preflight.CheckFailed, "port 12222 already published"):
            preflight.check_compose("test", 12222, 12223)

    @patch.dict(os.environ, COMPOSE_FILE="custom.yaml")
    @patch("preflight.check_port")
    @patch("preflight.command", side_effect=[
        "version", "version", "[]", "", "", "",
        '{"name":"test","services":{"api":{"ports":[{"published":"9000"}]}}}'
    ])
    def test_unexpected_rendered_port(self, command, check_port):
        with redirect_stdout(io.StringIO()), self.assertRaisesRegex(preflight.CheckFailed, "rendered"):
            preflight.check_compose("test", 12222, 12223)

    @patch("preflight.check_local")
    @patch("chesscape.provider.create_model")
    def test_opt_in_and_credentials(self, create, local):
        args = "--project test --web-port 12222 --api-port 12223 --model openai:test".split()
        output = io.StringIO()
        with patch.dict(os.environ, OPENAI_API_KEY=""), redirect_stdout(output):
            self.assertEqual(preflight.main(args), 0)
            self.assertEqual(preflight.main(args + ["--live"]), 1)
        create.assert_not_called()
        self.assertIn("--live not requested", output.getvalue())
        self.assertIn("OPENAI_API_KEY missing", output.getvalue())

    def test_provider_error_redaction(self):
        self.assertEqual(preflight.diagnostic(ValueError("private")), "ValueError")
