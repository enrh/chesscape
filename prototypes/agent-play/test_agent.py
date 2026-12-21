"""Offline only. Exercise PydanticAI with a scripted model and real Stockfish."""

import asyncio
import contextlib
import io
import os
import unittest
from unittest.mock import patch

from aiohttp.test_utils import TestClient, TestServer
from pydantic_ai.exceptions import ModelHTTPError
from pydantic_ai.messages import ModelResponse, ToolCallPart
from pydantic_ai.models.function import FunctionModel
from pydantic_ai.usage import RequestUsage

import api
from smoke import OPENING, accept
from wire import Choice, History, Rejected


OBSERVATION = "Whoa, you're already fighting for the center!"
MOVE = {"move": "b8c6", "about": OBSERVATION}


def script(*steps, seen=None, tokens=20):
    responses = iter(steps)

    async def respond(messages, info):
        if seen is not None:
            seen.append(info.model_settings)
        step = next(responses)
        parts = ([ToolCallPart(info.output_tools[0].name, step)] if isinstance(step, dict)
                 else [ToolCallPart(name, {}) for name in step])
        return ModelResponse(parts=parts, usage=RequestUsage(output_tokens=tokens))

    return FunctionModel(respond)


BOTH = ("legal_moves", "stockfish")


class Tests(unittest.IsolatedAsyncioTestCase):
    def setUp(self):
        self.game = History(moves=OPENING)
        self.left = asyncio.Event()
        self.actions = []

    async def run_turn(self, model):
        async with TestClient(TestServer(api.application(model))) as client:
            self.assertEqual((await client.get("/ready")).status, 204)
            async with client.post("/agent/pip/move", json=self.game.model_dump()) as r:
                self.assertEqual(r.content_type, "application/x-ndjson")
                return await accept(r.content, self.game, self.left, self.actions.append)

    async def test_http_stockfish_and_caps(self):
        seen = []
        result = await self.run_turn(script(BOTH, MOVE, seen=seen))
        self.assertEqual(result.about, OBSERVATION)
        self.assertEqual(self.game.moves, OPENING + ["b8c6"])
        self.assertEqual(len(self.actions), 4)
        self.assertEqual([s["max_tokens"] for s in seen], [32768, 32748])
        self.assertTrue(all(s["max_retries"] == 0 for s in seen))

    def test_commentary_ownership_before_reply(self):
        facts = api.commentary_facts(self.game.replay())
        self.assertIn("'my' means Black", facts)
        self.assertIn("'your' means White", facts)
        self.assertIn("White knight that just moved directly attacks Pip's Black pawn", facts)
        self.assertNotRegex(facts, r"[a-h][1-8]")
        reverse = History(moves=["e2e4", "g8f6"]).replay()
        self.assertIn("Black knight that just moved directly attacks Pip's White pawn",
                      api.commentary_facts(reverse))

    async def test_correct_disclosure_once(self):
        seen = []
        bad = dict(MOVE, about="Look at that knight on f3!")
        result = await self.run_turn(script(BOTH, bad, MOVE, seen=seen))
        self.assertEqual(result.about, OBSERVATION)
        self.assertEqual(len(self.actions), 4)
        self.assertEqual([s["max_tokens"] for s in seen], [32768, 32748, 32728])

    async def test_only_one_disclosure_retry(self):
        bad = dict(MOVE, about="Look at that knight on f3!")
        for attempts in ((bad, bad), (bad, dict(MOVE, move="g8f6")),
                         (dict(MOVE, about=""),), (dict(MOVE, move="0000"),),
                         ({"move": "b8c6"},)):
            self.actions.clear()
            seen = []
            with self.assertRaisesRegex(Rejected, "turn_failed"):
                await self.run_turn(script(BOTH, *attempts, MOVE, seen=seen))
            self.assertEqual(len(seen), 1 + len(attempts))
            self.assertEqual(len(self.actions), 4)
            self.assertEqual(self.game.moves, OPENING)

    async def test_duplicate_and_missing_tools(self):
        for steps in ((("legal_moves", "legal_moves"), MOVE),
                      (("stockfish",), ("stockfish",), MOVE), (MOVE,)):
            self.actions.clear()
            with self.assertRaisesRegex(Rejected, "turn_failed"):
                await self.run_turn(script(*steps))
            self.assertLessEqual(len(self.actions), 2)
            self.assertEqual(self.game.moves, OPENING)

    async def test_no_request_past_limit(self):
        for limit, tokens in ((1, 20), (8, 32768), (8, 32769)):
            seen = []
            with patch.object(api, "REQUESTS", limit), self.assertRaisesRegex(Rejected, "turn_failed"):
                await self.run_turn(script(("legal_moves",), MOVE, seen=seen, tokens=tokens))
            self.assertEqual(len(seen), 1)

    async def test_interrupted_or_late(self):
        for case in ("partial", "late", "extra"):
            async def lines():
                for tool in BOTH:
                    for status in ("started", "complete"):
                        yield (f'{{"event":"tool","tool":"{tool}","status":"{status}"}}\n').encode()
                if case == "late":
                    self.left.set()
                if case != "partial":
                    yield b'{"event":"result","move":"b8c6","about":"A sharp center!"}\n'
                if case == "extra":
                    yield b'{}\n'

            self.left.clear()
            with self.assertRaises(Rejected):
                await accept(lines(), self.game, self.left, self.actions.append)
            self.assertEqual(self.game.moves, OPENING)

    async def test_disconnect_during_tool(self):
        stopped = asyncio.Event()

        async def blocked(board):
            try:
                await asyncio.Event().wait()
            finally:
                stopped.set()

        server = TestServer(api.application(script(("stockfish",), MOVE)))
        async with asyncio.timeout(5), TestClient(server) as client:
            with patch.object(api, "analyse", blocked):
                async with client.post("/agent/pip/move", json=self.game.model_dump()) as r:
                    first = await r.content.readline()
                    self.assertEqual(first, b'{"event":"tool","tool":"stockfish","status":"started"}\n')
                    r.close()
                await stopped.wait()

    async def test_timeout(self):
        async def blocked(board):
            await asyncio.Event().wait()

        with patch.object(api, "TIMEOUT", 0.1), patch.object(api, "analyse", blocked):
            with self.assertRaisesRegex(Rejected, "turn_failed"):
                await self.run_turn(script(("stockfish",), MOVE))
        self.assertEqual(len(self.actions), 1)
        self.assertEqual(self.game.moves, OPENING)

    async def test_reachability_without_provider(self):
        for configured, status in ((None, 503), (script(), 204)):
            async with TestClient(TestServer(api.application(configured))) as client:
                self.assertEqual((await client.get("/ready")).status, status)

    def test_invalid_history_and_choice(self):
        for history in (["0000"], ["e2e5"], ["f2f3", "e7e5", "g2g4", "d8h4"]):
            with self.assertRaises(Rejected):
                History(moves=history).replay()
        for about in (" ", "a" * 181, "Maybe Nc6", "I'll take your pawn", "Try O-O"):
            with self.assertRaises(Rejected):
                Choice(move="b8c6", about=about).check(self.game.replay())
        with self.assertRaises(Rejected):
            Choice(move="e2e4", about=OBSERVATION).check(self.game.replay())

    def test_redaction(self):
        with patch.dict(os.environ, {"CHESSCAPE_MODEL": "openai:test"}, clear=True):
            with self.assertRaisesRegex(Rejected, "missing_key"):
                api.configured_model()
        exc = ModelHTTPError(400, "private", {"message": "private"},
                             provider_error_code="invalid_function_parameters")
        exc.__cause__ = ValueError("private")
        with contextlib.redirect_stdout(io.StringIO()) as out:
            self.assertEqual(api.diagnose(exc), "tool_schema")
        self.assertNotIn("private", out.getvalue())
        self.assertIn("ValueError", out.getvalue())
        try:
            Choice.model_validate({"move": 123, "private": "private"})
        except api.ValidationError as exc:
            with contextlib.redirect_stdout(io.StringIO()) as out:
                api.diagnose(exc)
            self.assertIn("move.string_type", out.getvalue())
            self.assertIn("about.missing", out.getvalue())
            self.assertNotIn("private", out.getvalue())
