"""Discovery must work offline and must never submit a provider request."""

import json
import os
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

import httpx2
from aiohttp.test_utils import TestClient, TestServer
from pydantic_ai.models.anthropic import AnthropicModel
from pydantic_ai.models.openai import OpenAIResponsesModel

from backend import api
from backend.profiles import AgentInfo, DESIGN

IDS = "pip patch kite mica rivet juno flint nyx sable cipher vesper axiom".split()


class Discovery(unittest.IsolatedAsyncioTestCase):
    async def asyncSetUp(self):
        self.enterContext(patch.dict(os.environ, {}, clear=True))
        self.transport = self.enterContext(patch.object(httpx2.AsyncClient, "send", autospec=True))
        self.sync_transport = self.enterContext(patch.object(httpx2.Client, "send", autospec=True))

    async def asyncTearDown(self):
        self.transport.assert_not_called()
        self.sync_transport.assert_not_called()

    async def client(self):
        client = TestClient(TestServer(api.application()))
        await client.start_server()
        self.addAsyncCleanup(client.close)
        return client

    async def test_profiles(self):
        client = await self.client()
        original = json.loads((DESIGN / "agents.json").read_bytes())
        fields = ("id", "intro", "name", "elo", "about")
        expected = [{key: profile[key] for key in fields} for profile in original]
        response = await client.get("/agents")
        self.assertEqual(await response.json(), expected)
        self.assertEqual([p["id"] for p in expected], IDS)
        self.assertEqual([p["elo"] for p in expected], list(range(800, 2301, 150)) + [2400])
        for full, public in zip(original, expected, strict=True):
            agent_id = public["id"]
            response = await client.get(f"/agents/{agent_id}")
            self.assertEqual(await response.json(), public)
            self.assertFalse(response.cookies)
            for kind in ("portrait", "figure"):
                artwork = f"assets/agents/{agent_id}-{kind}.svg"
                self.assertEqual(full["artwork"][kind], artwork)
                self.assertTrue((DESIGN / artwork).is_file())
        self.assertIsNone(AgentInfo(**(expected[0] | {"intro": None})).intro)
        self.assertEqual((await client.get("/agents/missing")).status, 404)
        self.assertEqual(set(client.server.app), {api.MODEL})

    async def check_ready(self, client, status):
        response = await client.get("/ready")
        self.assertEqual(response.status, status)
        self.assertEqual(await response.read(), b"")
        self.assertEqual(response.headers["Cache-Control"], "no-store")
        self.assertFalse(response.cookies)

    async def test_configured_adapters(self):
        for provider, adapter, setting in (
            ("openai", OpenAIResponsesModel, "openai_reasoning_effort"),
            ("anthropic", AnthropicModel, "anthropic_effort"),
        ):
            for effort in ("low", ""):
                with self.subTest(provider=provider, effort=effort), patch.dict(os.environ, {
                    "CHESSCAPE_MODEL": provider + ":example-model",
                    provider.upper() + "_API_KEY": "fixture",
                    "CHESSCAPE_EFFORT": effort,
                }):
                    client = await self.client()
                    await self.check_ready(client, 204)
                    model = client.server.app[api.MODEL]
                    self.assertIsInstance(model, adapter)
                    self.assertEqual(model.client.max_retries, 0)
                    self.assertFalse(model.client._client.follow_redirects)
                    self.assertEqual(model.model_name, "example-model")
                    self.assertEqual(model.settings, {setting: effort} if effort else {})

    async def test_invalid_setup(self):
        for config in (
            {}, {"CHESSCAPE_MODEL": "unknown:name"}, {"CHESSCAPE_MODEL": "openai:"},
            {"CHESSCAPE_MODEL": "openai:bad name"}, {"CHESSCAPE_EFFORT": "bad effort"},
            {"OPENAI_API_KEY": " ", "ANTHROPIC_API_KEY": "fixture"},
        ):
            env = {"CHESSCAPE_MODEL": "openai:name", "OPENAI_API_KEY": "fixture"} if config else {}
            with self.subTest(config=list(config)), patch.dict(os.environ, env | config):
                client = await self.client()
                await self.check_ready(client, 503)
                self.assertEqual((await client.get("/agents/pip")).status, 200)

    async def test_engine_and_adapter_failure(self):
        self.enterContext(patch.dict(os.environ, {
            "CHESSCAPE_MODEL": "openai:name", "OPENAI_API_KEY": "fixture",
        }))
        client = await self.client()
        with patch.object(Path, "is_file", side_effect=PermissionError("private path")):
            await self.check_ready(client, 503)
            self.assertEqual((await client.get("/agents")).status, 200)
        with tempfile.TemporaryDirectory() as directory:
            engine = Path(directory) / "stockfish"
            with patch.object(api, "ENGINE", engine):
                await self.check_ready(client, 503)
                engine.touch(mode=0o644)
                await self.check_ready(client, 503)
        with patch.object(api, "agent_model", side_effect=RuntimeError("private diagnostic")):
            failed = await self.client()
            await self.check_ready(failed, 503)
            self.assertEqual((await failed.get("/agents")).status, 200)
