"""Offline checks only. No Docker access or model-provider traffic."""

import asyncio
from contextlib import redirect_stdout
from io import StringIO
import json
import os
from unittest import TestCase
from unittest.mock import patch

from pydantic_ai.exceptions import ModelHTTPError
from pydantic_ai.messages import ModelResponse, ToolCallPart
from pydantic_ai.models.function import FunctionModel

from chesscape import preflight
from chesscape.providers import agent_model


class TurnTests(TestCase):
    def setUp(self):
        loop = asyncio.new_event_loop()
        asyncio.set_event_loop(loop)
        self.addCleanup(asyncio.set_event_loop, None)
        self.addCleanup(loop.close)

    def turn(self, case):
        def respond(messages, info):
            if len(messages) == 1 and case != "skip":
                return ModelResponse(parts=[ToolCallPart("legal_moves", {})])
            if case == "repeat":
                return ModelResponse(parts=[ToolCallPart("legal_moves", {})])
            receipt = "guess"
            if case != "skip":
                result = messages[-1].parts[0].content
                self.assertIn("e2e4", result["moves"])
                self.assertNotIn(result["receipt"], messages[0].parts[0].content)
                if case != "wrong":
                    receipt = result["receipt"]
            reply = {"receipt": receipt, "move": "e2e5" if case == "illegal" else "e2e4"}
            parts = [ToolCallPart(info.output_tools[0].name, reply)]
            if case == "extra":
                parts.append(ToolCallPart("legal_moves", {}))
            return ModelResponse(parts=parts)

        preflight.check_turn(FunctionModel(respond), 10, 3, 4096)

    def test_verified_tool_result(self):
        self.turn("valid")

    def test_invalid_turns(self):
        for case in ("skip", "wrong", "illegal", "repeat", "extra"):
            with self.subTest(case=case), self.assertRaises(preflight.CheckFailed):
                self.turn(case)

    @patch.dict(os.environ, OPENAI_API_KEY="fixture", ANTHROPIC_API_KEY="fixture")
    def test_adapter_settings(self):
        model = agent_model("openai", "gpt-6-luna", "low")
        self.assertEqual(type(model).__name__, "OpenAIResponsesModel")
        self.assertEqual(model.model_name, "gpt-6-luna")
        self.assertEqual(model.settings["openai_reasoning_effort"], "low")
        claude = agent_model("anthropic", "claude")
        self.assertEqual(type(claude).__name__, "AnthropicModel")
        self.assertNotIn("anthropic_effort", claude.settings or {})


class CommandTests(TestCase):
    live = ["live", "--provider", "openai", "--model", "gpt-6-luna", "--effort", "low"]

    @patch.dict(os.environ, OPENAI_API_KEY="")
    @patch("chesscape.providers.agent_model")
    def test_missing_key(self, model):
        with redirect_stdout(StringIO()) as out:
            self.assertEqual(preflight.main(self.live), 2)
        model.assert_not_called()
        self.assertIn("not run (OPENAI_API_KEY is missing)", out.getvalue())

    @patch.dict(os.environ, OPENAI_API_KEY="fixture")
    @patch("chesscape.providers.agent_model", side_effect=RuntimeError("fixture"))
    def test_provider_error_is_private(self, model):
        with redirect_stdout(StringIO()) as out:
            self.assertEqual(preflight.main(self.live), 1)
        self.assertNotIn("fixture", out.getvalue())
        self.assertIn("RuntimeError", out.getvalue())

    @patch.dict(os.environ, OPENAI_API_KEY="fixture")
    @patch("chesscape.providers.agent_model")
    def test_http_diagnostics(self, model):
        for code in ("model_not_found", "fixture"):
            model.side_effect = ModelHTTPError(
                404, "gpt-6-luna", body={"message": "fixture"}, provider_error_code=code
            )
            with redirect_stdout(StringIO()) as out:
                self.assertEqual(preflight.main(self.live), 1)
            self.assertNotIn("fixture", out.getvalue())
            self.assertIn("HTTP 404", out.getvalue())
            if code == "model_not_found":
                self.assertIn(code, out.getvalue())

    @patch("chesscape.preflight.command", return_value='[{"Name":"chesscape-run-01"}]')
    def test_project_conflict(self, command):
        with self.assertRaisesRegex(preflight.CheckFailed, "already in use"):
            preflight.check_local("chesscape-run-01", (18101, 15101))

    @patch("chesscape.preflight.command", return_value="0.0.0.0:18100-18102->80-82/tcp")
    def test_port_conflicts(self, command):
        for ports in ((18101, 18101), (18101, 15101)):
            with self.assertRaisesRegex(preflight.CheckFailed, "18101"):
                preflight.check_ports(ports)

    @patch.dict(os.environ, COMPOSE_FILE="compose.yaml")
    @patch("chesscape.preflight.command")
    def test_rendered_compose(self, command):
        for port, issue in (("18101", "repeats"), ("80", "outside")):
            command.return_value = json.dumps({"services": {
                "api": {"ports": [{"published": "18101"}]},
                "frontend": {"ports": [{"published": port}]},
            }})
            with self.assertRaisesRegex(preflight.CheckFailed, issue):
                preflight.check_compose("chesscape-run-01", (18101, 15101))

    @patch.dict(os.environ, COMPOSE_FILE="compose.yaml")
    @patch("chesscape.preflight.command")
    def test_private_mappings_and_credentials(self, command):
        def mapping(target, published):
            return {"host_ip": "127.0.0.1", "target": target, "published": published}

        for case in ("valid", "public", "wrong_service", "missing", "frontend_key", "build_key"):
            with self.subTest(case=case):
                api = {"ports": [mapping(8000, "18101")]}
                frontend = {"ports": [mapping(80, "15101")]}
                if case == "public":
                    frontend["ports"][0]["host_ip"] = "0.0.0.0"
                elif case == "wrong_service":
                    api["ports"], frontend["ports"] = frontend["ports"], api["ports"]
                elif case == "missing":
                    api["ports"] = []
                elif case == "frontend_key":
                    frontend["environment"] = {"OPENAI_API_KEY": "fixture"}
                elif case == "build_key":
                    api["build"] = {"args": {"ANTHROPIC_API_KEY": "fixture"}}
                command.return_value = json.dumps({"services": {"api": api, "frontend": frontend}})
                with redirect_stdout(StringIO()):
                    if case == "valid":
                        preflight.check_compose("chesscape-run-01", (18101, 15101))
                    else:
                        with self.assertRaises(preflight.CheckFailed):
                            preflight.check_compose("chesscape-run-01", (18101, 15101))

    @patch("chesscape.preflight.command")
    def test_prototype_exception(self, command):
        prototype = "prototypes/agent-play/compose.yaml"
        for file, services, valid in [
            (prototype, {"api": {}, "smoke": {}}, True),
            ("compose.yaml", {"api": {}, "smoke": {}}, False),
            (prototype + ":compose.yaml", {"api": {}, "smoke": {}}, False),
            (prototype, {"api": {}, "frontend": {}}, False),
            (prototype, {"api": {}, "smoke": {}, "frontend": {}}, False),
            (prototype, {"api": {"ports": [{"published": "18101"}]}, "smoke": {}}, False),
            (prototype, {"api": {}, "smoke": {"environment": {"OPENAI_API_KEY": "fixture"}}}, False),
        ]:
            with self.subTest(file=file, services=services), patch.dict(os.environ, COMPOSE_FILE=file):
                command.return_value = json.dumps({"services": services})
                if valid:
                    with redirect_stdout(StringIO()):
                        preflight.check_compose("chesscape-run-01", (18101, 15101))
                else:
                    with self.assertRaises(preflight.CheckFailed):
                        preflight.check_compose("chesscape-run-01", (18101, 15101))
