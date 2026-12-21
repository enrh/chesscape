"""Offline only. Neither Docker nor a provider is contacted."""

import asyncio
import contextlib
import io
import json
import logging
import os
import unittest
from unittest.mock import patch

from pydantic_ai.exceptions import UsageLimitExceeded
from pydantic_ai.messages import ModelResponse, ToolCallPart
from pydantic_ai.models import override_allow_model_requests
from pydantic_ai.models.function import FunctionModel
from pydantic_ai.usage import RequestUsage

from chesscape.provider import play_model
import preflight as pf


ARGS = "--project unit-test --web-port 12345 --api-port 12346 --model openai:gpt-6-luna --effort low".split()
PORTS = (12345, 12346)
PROTOTYPE = ["--prototype", "--project", "chesscape-agent-play-test", *ARGS[6:]]


class EnvironmentTests(unittest.TestCase):
    @patch("preflight.socket.socket")
    def test_conflicting_ports(self, sock):
        with self.assertRaisesRegex(pf.Failure, "distinct"):
            pf.check_ports((12345, 12345))
        sock.return_value.__enter__.return_value.bind.side_effect = OSError(98, "busy")
        with self.assertRaisesRegex(pf.Failure, "12345"):
            pf.check_ports(PORTS)

    @patch("preflight.command")
    def test_docker_conflicts(self, command):
        command.side_effect = lambda *args: "id" if "network" in args else ""
        with self.assertRaisesRegex(pf.Failure, "unit-test.*network"):
            pf.check_docker("unit-test", PORTS)
        command.side_effect = lambda *args: "[::]:12340-12348->80-88/tcp" if "ps" in args else ""
        with self.assertRaisesRegex(pf.Failure, "12345"):
            pf.check_docker("unit-test", PORTS)

    @patch("preflight.Path.is_file", return_value=True)
    @patch("preflight.command")
    def test_rendered_ports(self, command, _):
        config = {"name": "unit-test", "services": {"api": {"ports": [{"published": "12346", "host_ip": "127.0.0.1", "target": 8000}]}}}
        command.return_value = json.dumps(config)
        pf.check_compose("unit-test", PORTS)
        self.assertEqual(command.call_args.kwargs["env"]["WEB_PORT"], "12345")
        command.return_value = json.dumps(config).replace("12346", "80")
        with self.assertRaisesRegex(pf.Failure, "12346"):
            pf.check_compose("unit-test", PORTS)
        config["services"]["web"] = {"ports": [{"published": 12345, "protocol": "tcp", "host_ip": "127.0.0.1", "target": 80}]}
        command.return_value = json.dumps(config)
        pf.check_compose("unit-test", PORTS)

    @patch("preflight.Path.is_file", return_value=True)
    @patch("preflight.command")
    def test_reject_invalid_service_bindings(self, command, _):
        api = {"published": "12346", "protocol": "tcp", "host_ip": "127.0.0.1", "target": 8000}
        web = {"published": "12345", "protocol": "tcp", "host_ip": "127.0.0.1", "target": 80}
        for bindings in (
            {"api": [web], "web": [api]},
            {"api": [api | {"host_ip": "0.0.0.0"}], "web": [web]},
            {"api": [api], "web": [web | {"host_ip": "::"}]},
            {"api": [api | {"target": 80}], "web": [web]},
            {"api": [api], "web": [web | {"target": 8000}]},
            {"api": [api | {"protocol": "udp"}]},
            {"api": [api], "web": [web | {"protocol": "udp"}]},
            {"api": [api], "web": []},
            {"api": []},
            {"backend": [api]},
            {"api": [api], "other": [web]},
            {"api": [api, web]},
            {"api": [api, api]},
            {"api": [api], "other": [{"published": "8080"}]},
        ):
            services = {name: {"ports": ports} for name, ports in bindings.items()}
            command.return_value = json.dumps({"name": "unit-test", "services": services})
            with self.subTest(bindings=bindings), self.assertRaises(pf.Failure):
                pf.check_compose("unit-test", PORTS)

    @patch("preflight.Path.is_file", return_value=True)
    @patch("preflight.command")
    @patch("preflight.check_ports")
    @patch("preflight.check_docker")
    def test_local_compares_optional_effort(self, _docker, _ports, command, _file):
        for requested, configured, valid in (
            (None, None, True), (None, "", True), ("low", "low", True),
            (None, "low", False), ("low", None, False), ("low", "", False),
            ("low", "high", False), (None, "none", False), ("none", "none", True),
        ):
            with self.subTest(requested=requested, configured=configured):
                args = pf.parse(ARGS[:-2] + (["--effort", requested] if requested else []))
                env = {"CHESSCAPE_MODEL": "openai:gpt-6-luna"}
                if configured is not None:
                    env["CHESSCAPE_EFFORT"] = configured
                api = {"environment": env, "ports": [
                    {"published": "12346", "host_ip": "127.0.0.1", "target": 8000}
                ]}
                command.return_value = json.dumps({"name": args.project, "services": {"api": api}})
                if valid:
                    self.assertEqual(pf.local(args), "Compose config validated")
                else:
                    with self.assertRaisesRegex(pf.Failure, "rendered API effort"):
                        pf.local(args)

    @patch("preflight.Path.is_file", return_value=True)
    @patch("preflight.command")
    def test_provider_isolation(self, command, _):
        for selected, other in [("openai", "anthropic"), ("anthropic", "openai")]:
            model = selected + ":unit"
            api = {"CHESSCAPE_MODEL": model}
            web = {}
            services = {"api": {"environment": api, "ports": [{"published": "12346", "host_ip": "127.0.0.1", "target": 8000}]},
                        "web": {"environment": web, "ports": [{"published": "12345", "host_ip": "127.0.0.1", "target": 80}]}}
            def check():
                command.return_value = json.dumps({"name": "unit-test", "services": services})
                pf.check_compose("unit-test", PORTS, model)
            check()
            api[selected.upper() + "_API_KEY"] = "fake-key"
            check()
            with patch.dict(api, {other.upper() + "_API_KEY": "fake-key"}):
                with self.assertRaisesRegex(pf.Failure, "^unset the unselected provider credential before startup$"):
                    check()
            for value in ["fake-key", ""]:
                with patch.dict(web, {selected.upper() + "_API_KEY": value}):
                    with self.assertRaisesRegex(pf.Failure, "^provider credentials must be confined to the API$"):
                        check()


class PrototypeTests(unittest.TestCase):
    def setUp(self):
        self.enterContext(patch.dict(os.environ, {}, clear=True))
        self.args = pf.parse(PROTOTYPE)
        self.api = {"CHESSCAPE_MODEL": "openai:gpt-6-luna", "CHESSCAPE_EFFORT": "low",
                    "OPENAI_API_KEY": "fake-key", "ANTHROPIC_API_KEY": ""}
        self.services = {"api": {"networks": {"default": None}, "environment": self.api},
                         "smoke": {"networks": {"default": None}}}
        self.config = {"name": self.args.project, "services": self.services,
                       "networks": {"default": {"name": self.args.project + "_default"}}}
        self.command = self.enterContext(patch("preflight.command"))
        self.command.side_effect = lambda *args, **kw: json.dumps(self.config) if "config" in args else ""

    def test_cli_boundaries(self):
        for args in (PROTOTYPE + ["--live"], PROTOTYPE + ARGS[2:6],
                     ["--prototype", *ARGS[:2], *ARGS[6:]], PROTOTYPE[1:]):
            with self.subTest(args=args), contextlib.redirect_stderr(io.StringIO()), self.assertRaises(SystemExit):
                pf.parse(args)

    @patch("preflight.check_ports")
    def test_local_render(self, ports):
        pf.local(self.args)
        ports.assert_not_called()
        render = self.command.call_args
        self.assertIn("prototypes/agent-play/compose.yaml", render.args)
        self.assertIn("live", render.args)
        env = render.kwargs["env"]
        self.assertEqual(env["COMPOSE_PROJECT_NAME"], self.args.project)
        self.assertEqual(env["CHESSCAPE_MODEL"], "openai:gpt-6-luna")
        self.assertEqual(env["CHESSCAPE_EFFORT"], "low")
        self.args.effort = None
        pf.check_prototype(self.args)
        self.assertNotIn("CHESSCAPE_EFFORT", self.command.call_args.kwargs["env"])

    def test_compose_file_overlay(self):
        files = "prototypes/agent-play/compose.yaml:prototype-subnet.yaml"
        os.environ["COMPOSE_FILE"] = files
        pf.check_prototype(self.args)
        render = self.command.call_args
        self.assertNotIn("-f", render.args)
        self.assertEqual(render.kwargs["env"]["COMPOSE_FILE"], files)

    def test_invalid_config(self):
        for section, change in (
            (self.config, {"name": "wrong"}),
            (self.services, {"web": {}}),
            (self.services["api"], {"ports": [{"published": "8000"}]}),
            (self.services["smoke"], {"network_mode": "host"}),
            (self.services["smoke"], {"networks": {"other": None}}),
            (self.config["networks"]["default"], {"internal": True}),
            (self.config["networks"]["default"], {"driver": "overlay"}),
            (self.api, {"CHESSCAPE_MODEL": "wrong"}),
            (self.api, {"CHESSCAPE_EFFORT": "high"}),
            (self.api, {"OPENAI_API_KEY": " "}),
            (self.services["smoke"], {"environment": {"ANTHROPIC_API_KEY": "fake-key"}}),
            (self.services["smoke"], {"environment": {"OTHER": "fake-key"}}),
        ):
            with self.subTest(change=change), patch.dict(section, change):
                with self.assertRaises(pf.Failure) as err:
                    pf.check_prototype(self.args)
                self.assertNotIn("fake-key", str(err.exception))


@patch.dict(os.environ, {"OPENAI_API_KEY": "fake-key"}, clear=True)
@patch("preflight.local", return_value="ok")
@patch("preflight.live")
class CommandTests(unittest.TestCase):
    def invoke(self, *options):
        output = io.StringIO()
        with contextlib.redirect_stdout(output), contextlib.redirect_stderr(output):
            code = pf.main(ARGS + list(options))
        self.assertNotIn("fake-key", output.getvalue())
        return code, output.getvalue()

    def test_requires_opt_in_local_and_key(self, live, local):
        self.assertEqual(self.invoke()[0], 0)
        del os.environ["OPENAI_API_KEY"]
        self.assertIn("not run — missing", self.invoke("--live")[1])
        os.environ["OPENAI_API_KEY"] = "fake-key"
        local.side_effect = pf.Failure("port conflict")
        self.assertIn("local prerequisites failed", self.invoke("--live")[1])
        live.assert_not_called()

    def test_exception_redaction(self, live, local):
        async def fail(args):
            print("fake-key")
            logging.getLogger(__name__).error("fake-key")
            raise ValueError("fake-key")
        live.side_effect = fail
        code, output = self.invoke("--live")
        self.assertEqual(code, 1)
        self.assertIn("OpenAIResponsesModel, effort=low) failed", output)


class ProbeTests(unittest.IsolatedAsyncioTestCase):
    async def asyncSetUp(self):
        asyncio.get_running_loop().slow_callback_duration = 2
        self.enterContext(patch.dict(os.environ, {"PYDANTIC_AI_NO_BANNER": "1"}))
        self.enterContext(override_allow_model_requests(False))
        self.args = pf.parse(ARGS)

    @patch.dict(os.environ, {"OPENAI_API_KEY": "fake", "ANTHROPIC_API_KEY": "fake"}, clear=True)
    async def test_adapter_and_effort(self):
        async with play_model("openai", "gpt-6-luna", "low") as model:
            self.assertEqual(type(model).__name__, "OpenAIResponsesModel")
            self.assertEqual(model.model_name, "gpt-6-luna")
            self.assertEqual(model.settings["openai_reasoning_effort"], "low")
        async with play_model("anthropic", "claude-test") as model:
            self.assertEqual(type(model).__name__, "AnthropicModel")
            self.assertNotIn("anthropic_effort", model.settings or {})

    async def run_model(self, *, move="e2e4", receipt=None, calls=1):
        self.budgets = []

        async def respond(messages, info):
            self.budgets.append(info.model_settings["max_tokens"])
            if len(messages) == 1 and calls:
                parts = [ToolCallPart("legal_moves", {}) for _ in range(calls)]
            else:
                data = messages[-1].parts[0].content
                if calls:
                    self.assertIn("e2e4", data["moves"])
                reply = {"receipt": receipt or data["receipt"], "move": move}
                parts = [ToolCallPart(info.output_tools[0].name, reply)]
            return ModelResponse(parts=parts, usage=RequestUsage(output_tokens=10))

        return await pf.probe(FunctionModel(respond), self.args)

    async def test_success_and_budget(self):
        usage = await self.run_model()
        self.assertEqual(usage.requests, 2)
        self.assertEqual(self.budgets, [16384, 16374])
        self.args.requests = 1
        with self.assertRaises(UsageLimitExceeded):
            await self.run_model()
        self.args.requests = 2
        self.args.output_tokens = 15
        with self.assertRaises(UsageLimitExceeded):
            await self.run_model()

    async def test_tool_and_reply_are_required(self):
        for options in (dict(move="e2e5"), dict(receipt="forged"), dict(calls=0, receipt="x"), dict(calls=2)):
            with self.subTest(options=options), self.assertRaises(pf.Failure):
                await self.run_model(**options)
