import json
import os
from pathlib import Path
import tempfile
import unittest
from unittest.mock import patch

from fastapi.testclient import TestClient

from chesscape import api


class RosterTests(unittest.TestCase):
    def setUp(self):
        self.client = self.enterContext(TestClient(api.app))
        self.expected = json.loads((Path(__file__).parent / "fixtures/roster.json").read_text())
        self.env = self.enterContext(patch.dict(os.environ, {
            "CHESSCAPE_MODEL": "openai:private-model",
            "OPENAI_API_KEY": "dummy-credential",
        }, clear=True))
        folder = self.enterContext(tempfile.TemporaryDirectory())
        self.engine = Path(folder) / "stockfish"
        self.engine.touch(mode=0o700)
        self.enterContext(patch("chesscape.config.STOCKFISH", str(self.engine)))
        self.connect = self.enterContext(patch("socket.socket.connect", side_effect=AssertionError))
        self.addCleanup(self.connect.assert_not_called)
        model = self.enterContext(patch("chesscape.providers.agent_model", side_effect=AssertionError))
        self.addCleanup(model.assert_not_called)

    def check_profiles(self, unavailable):
        for url, expected in [("/agents", self.expected)] + [
            ("/agents/" + p["id"], p) for p in self.expected
        ]:
            response = self.client.get(url)
            self.assertEqual(response.status_code, 200)
            self.assertEqual(response.json(), expected)
            self.assertEqual(response.headers.get("X-Chesscape-Play"), unavailable)
            self.assertEqual(response.headers["Cache-Control"], "no-store")
            self.assertNotIn("private-model", str(response.headers))
            self.assertNotIn("dummy-credential", str(response.headers))

    def test_ready(self):
        self.assertEqual(len(self.expected), 12)
        self.check_profiles(None)
        self.env.update(CHESSCAPE_MODEL="anthropic:private-model",
                        ANTHROPIC_API_KEY="dummy-credential", CHESSCAPE_EFFORT="low")
        del self.env["OPENAI_API_KEY"]
        self.check_profiles(None)

    def test_unavailable(self):
        for overrides in [
            {"CHESSCAPE_MODEL": ""}, {"CHESSCAPE_MODEL": "unknown:private-model"},
            {"CHESSCAPE_MODEL": "openai:"}, {"CHESSCAPE_MODEL": "openai:bad/model"},
            {"CHESSCAPE_EFFORT": "invalid"}, {"OPENAI_API_KEY": "  "},
            {"CHESSCAPE_MODEL": "anthropic:private-model"},
            {"OPENAI_API_KEY": "", "ANTHROPIC_API_KEY": "dummy-credential"},
        ]:
            with self.subTest(fields=list(overrides)), patch.dict(self.env, overrides):
                self.check_profiles("unavailable")
        self.engine.chmod(0o600)
        self.check_profiles("unavailable")
        self.engine.unlink()
        self.check_profiles("unavailable")

    def test_nullable_intro(self):
        with patch.dict(api.PROFILES["pip"], intro=None):
            self.assertIsNone(self.client.get("/agents/pip").json()["intro"])
            self.assertIsNone(self.client.get("/agents").json()[0]["intro"])

    def test_unknown(self):
        for agent_id in ("unknown", "Pip"):
            self.assertEqual(self.client.get("/agents/" + agent_id).status_code, 404)

    def test_provider_specific_effort(self):
        self.env["ANTHROPIC_API_KEY"] = "dummy-credential"
        for provider, effort, available in [
            ("openai", "none", True), ("openai", "minimal", True),
            ("anthropic", "none", False), ("anthropic", "minimal", False),
            ("anthropic", "", True), ("anthropic", "max", True),
        ]:
            with self.subTest(provider=provider, effort=effort), patch.dict(self.env, {
                "CHESSCAPE_MODEL": f"{provider}:private-model", "CHESSCAPE_EFFORT": effort,
            }):
                self.check_profiles(None if available else "unavailable")
