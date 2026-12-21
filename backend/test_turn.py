"""HTTP turn acceptance using scripted model responses and a native engine."""

import asyncio
from contextlib import redirect_stdout
from io import StringIO
import json
import os
import unittest
from pathlib import Path
from unittest.mock import AsyncMock, Mock, patch

import chess
import httpx2
from pydantic import ValidationError
from aiohttp.test_utils import TestClient, TestServer
from pydantic_ai.exceptions import ModelHTTPError, ModelOverloadedError, ModelQuotaExceededError
from pydantic_ai.messages import ModelResponse, ToolCallPart, ToolReturnPart
from pydantic_ai.models.function import FunctionModel
from pydantic_ai.usage import RequestUsage

from backend import api, turn
from backend.profiles import PROFILES
from backend.scripted_server import respond as acceptance_model
from backend.wire import Choice, History, Rejected, finished

FIXTURES = Path(__file__).resolve().parents[1] / "fixtures"
REPLAY = json.loads((FIXTURES / "replay.json").read_bytes())
STREAMS = json.loads((FIXTURES / "streams.json").read_bytes())
COMMENTARY = json.loads((FIXTURES / "commentary.json").read_bytes())
OPENING = REPLAY[0]["moves"]
TOOLS = ("legal_moves", "stockfish")
MOVE = {"move": "b8c6", "about": "Your knight is eyeing my pawn!"}


def script(*steps, seen=None, usage=None):
    replies = iter(steps)

    async def respond(messages, info):
        if seen is not None:
            seen.append(info.model_settings)
        step = next(replies)
        if isinstance(step, Exception):
            raise step
        parts = ([ToolCallPart(info.output_tools[0].name, step)] if isinstance(step, (str, dict))
                 else [ToolCallPart(name, {}) for name in step])
        return ModelResponse(parts=parts, usage=usage or RequestUsage(output_tokens=20))

    return FunctionModel(respond)


class Turns(unittest.IsolatedAsyncioTestCase):
    async def asyncSetUp(self):
        self.enterContext(patch.dict(os.environ, {}, clear=True))

    async def client(self, model):
        app = api.application()
        app[api.MODEL] = model
        client = TestClient(TestServer(app))
        await client.start_server()
        self.addAsyncCleanup(client.close)
        return client

    async def events(self, model, moves=OPENING, agent="pip"):
        client = await self.client(model)
        async with client.post(f"/agent/{agent}/move", json={"moves": moves}) as response:
            self.assertEqual(response.status, 200)
            self.assertEqual(response.content_type, "application/x-ndjson")
            raw = await response.read()
            self.assertTrue(raw.endswith(b"\n"))
            events = [json.loads(line) for line in raw.splitlines()]
            self.assertTrue(all(e["event"] == "tool" for e in events[:-1]))
            self.assertIn(events[-1]["event"], ("result", "error"))
            return events

    async def test_roster_native_engine_independent_choice(self):
        for i, profile in enumerate(PROFILES.values()):
            moves = OPENING if i % 2 else []
            board = History(moves=moves).replay()
            order = TOOLS if i % 2 else TOOLS[::-1]
            async def respond(messages, info):
                if len(messages) == 1:
                    prompt = messages[0].parts[0].content
                    for detail in (profile.voice, profile.tactics, profile.strategy, profile.weakness,
                                   str(profile.elo), board.fen()):
                        self.assertIn(detail, prompt)
                    parts = [ToolCallPart(tool, {}) for tool in order]
                else:
                    returned = {p.tool_name: p.content for p in messages[-1].parts
                                if isinstance(p, ToolReturnPart)}
                    self.assertEqual(set(returned["legal_moves"]), {m.uci() for m in board.legal_moves})
                    suggestions = {line["move"] for line in returned["stockfish"]}
                    self.assertEqual(len(suggestions), i // 3 + 1)
                    independent = next(m for m in returned["legal_moves"] if m not in suggestions)
                    parts = [ToolCallPart(info.output_tools[0].name, dict(MOVE, move=independent))]
                return ModelResponse(parts=parts, usage=RequestUsage(output_tokens=5))
            with self.subTest(agent=profile.id), patch.object(turn, "analyse", wraps=turn.analyse) as native:
                events = await self.events(FunctionModel(respond), moves, profile.id)
                self.assertEqual(events[-1]["event"], "result")
                self.assertEqual(native.await_args.kwargs["depth"], 5 + 3 * (i // 3))
                self.assertEqual(events[:-1], [{"event":"tool", "tool":name, "status":status}
                                 for name in order for status in ("started", "complete")])

    async def test_pre_stream_errors(self):
        client = await self.client(None)
        url = "/agent/pip/move"
        self.assertEqual((await client.post("/agent/missing/move")).status, 404)
        self.assertEqual((await client.post(url, json={"moves":[]})).status, 503)
        self.assertEqual((await client.post(url, data='{"moves":[]}')).status, 400)
        for data in ('null', '{', '{"moves":false}', '{"moves":[1]}', '{"moves":[],"fen":""}',
                     '{"moves":["0000"]}', '{"moves":["e2e5"]}', '{"moves":[],"moves":[]}'):
            response = await client.post(url, data=data, headers={"Content-Type":"application/json"})
            self.assertEqual(response.status, 400)
        for fixture in REPLAY:
            board = chess.Board(fixture.get("fen", chess.STARTING_FEN))
            for move in fixture["moves"]:
                board.push_uci(move)
            self.assertEqual(finished(board), bool(fixture["outcome"]))
            if fixture["outcome"] and "fen" not in fixture:
                for suffix in ([], ["a2a3"]):
                    response = await client.post(url, json={"moves":fixture["moves"] + suffix})
                    self.assertEqual(response.status, 400)

    def test_ownership(self):
        for moves, own, other in ((OPENING, "Black", "White"), (["e2e4","g8f6"], "White","Black")):
            facts = turn.commentary_facts(History(moves=moves).replay(), "Pip")
            self.assertIn(f"'my' means {own}", facts)
            self.assertIn(f"'your' means {other}", facts)
            self.assertIn(f"{other} knight that just moved directly attacks Pip's {own} pawn", facts)
            self.assertNotRegex(facts, r"[a-h][1-8]")

    def test_shared_commentary(self):
        board = History(moves=OPENING).replay()
        for about in COMMENTARY["disclosures"]:
            with self.subTest(about=about), self.assertRaisesRegex(Rejected, "possible_disclosure"):
                Choice(**dict(MOVE, about=about)).check(board)
        for about in COMMENTARY["observations"]:
            with self.subTest(about=about):
                Choice(**dict(MOVE, about=about)).check(board)

    async def test_plain_language_disclosure_correction(self):
        first, second = [dict(MOVE, about=text) for text in COMMENTARY["disclosures"][:2]]
        for correction, success in ((MOVE, True), (second, False)):
            seen = []
            events = await self.events(script(TOOLS, first, correction, seen=seen))
            self.assertEqual(len(seen), 3)
            self.assertEqual(len(events), 5)
            if success:
                self.assertEqual(events[-1], dict(MOVE, event="result"))
            else:
                self.assertEqual(events[-1]["event"], "error")
            for rejected in (first, second):
                self.assertNotIn(rejected["about"], str(events))

    async def test_one_correction(self):
        bad = dict(MOVE, about="private rejected knight on f3!")
        for steps, success in (((bad, MOVE), True), ((bad,bad),False),
                               ((bad,dict(MOVE,move="g8f6")),False), ((bad,TOOLS),False),
                               ((dict(MOVE,about=""),),False), ((dict(MOVE,move="0000"),),False),
                               ((dict(MOVE,about="x"*181),),False), (({"move":"b8c6"},),False),
                               ((dict(MOVE, extra="private"),),False)):
            seen = []
            events = await self.events(script(TOOLS,*steps,seen=seen))
            self.assertEqual(events[-1]["event"], "result" if success else "error")
            self.assertNotIn("private", str(events))
            self.assertEqual(len(events), 5)
            self.assertEqual([s["max_tokens"] for s in seen], [32768,32748,32728][:1+len(steps)])
            self.assertTrue(all(s["max_retries"] == 0 for s in seen))

    async def test_missing_duplicate_and_budgets(self):
        for fixture in STREAMS[:2]:
            output = json.loads(fixture["body"].splitlines()[-1])
            result = {k: output[k] for k in ("move","about")}
            steps = [("legal_moves",), result] if fixture["name"] == "tool pair" else [result]
            self.assertEqual((await self.events(script(*steps), fixture["moves"]))[-1]["event"],"error")
        for steps in ((("legal_moves","legal_moves"),), (("stockfish",),("stockfish",))):
            events = await self.events(script(*steps))
            self.assertLessEqual(len(events),3)
            self.assertEqual(events[-1]["event"],"error")
        for limit, usage in ((1, RequestUsage(output_tokens=1)), (8, RequestUsage(output_tokens=32768)),
                             (8, RequestUsage(output_tokens=32769)), (8, RequestUsage(unmeasured_requests=1))):
            seen = []
            with patch.object(turn, "REQUESTS", limit):
                events = await self.events(script(TOOLS, MOVE, seen=seen, usage=usage))
            self.assertEqual(events[-1]["event"],"error")
            self.assertEqual(len(seen),1)

    async def test_redaction(self):
        for code, status, category in (("invalid_function_parameters",400,"tool_schema"),
                                       ("insufficient_quota",429,"quota"), (None,401,"authentication")):
            error = ModelHTTPError(status, "private model", {"message":"private body"}, provider_error_code=code)
            with self.assertNoLogs("backend",level="WARNING"), redirect_stdout(StringIO()) as logs:
                events = await self.events(script(error))
            self.assertEqual(events,[{"event":"error","category":category}])
            self.assertIn(f"failure category={category} causes=ModelHTTPError http={status}", logs.getvalue())
            self.assertNotIn("private", logs.getvalue())

    async def test_duplicate_output_fields(self):
        for key in ("move", r"m\u006fve"):
            raw = '{"move":"private","%s":"b8c6","about":"Your knight eyes my pawn!"}' % key
            seen = []
            with self.subTest(key=key), redirect_stdout(StringIO()) as logs:
                events = await self.events(script(TOOLS, raw, seen=seen))
                self.assertEqual(events[-1], {"event": "error", "category": "validation"})
                self.assertEqual(len(seen), 2)
                self.assertNotIn("private", str(events) + logs.getvalue())

    async def test_ambiguous_output(self):
        bad = dict(MOVE, leaked="secret")
        for steps in ([TOOLS, [MOVE, dict(MOVE, move="a7a6")]], [TOOLS, [bad, MOVE]],
                      [[*TOOLS, MOVE]], [[MOVE, *TOOLS]]):
            replies = iter(steps)
            async def respond(messages, info):
                parts = [
                    ToolCallPart(info.output_tools[0].name, value) if isinstance(value, dict)
                    else ToolCallPart(value, {}) for value in next(replies)
                ]
                return ModelResponse(parts=parts, usage=RequestUsage(output_tokens=5))

            events = await self.events(FunctionModel(respond))
            self.assertEqual(events[-1], {"event": "error", "category": "validation"})
            self.assertNotIn("secret", str(events))

    def test_privacy_and_authored_examples(self):
        for comment in ("My best move is to capture your pawn", "Mate in two",
                        "White is ahead by 42 cp."):
            with self.assertRaisesRegex(Rejected, "possible_disclosure"):
                Choice(move="e2e4", about=comment).check(chess.Board())
        for profile in PROFILES.values():
            for example in profile.commentary:
                Choice(move="e2e4", about=example.observation).check(chess.Board())

    def test_safe_diagnostic_detail(self):
        for cls, category in ((ModelQuotaExceededError, "quota"),
                              (ModelOverloadedError, "provider_unavailable")):
            with redirect_stdout(StringIO()) as logs:
                self.assertEqual(turn.diagnose(cls("secret", "secret")), category)
            self.assertNotIn("secret", logs.getvalue())
        try:
            Choice.model_validate({"private": "secret", "move": 9})
        except ValidationError as error:
            with redirect_stdout(StringIO()) as logs:
                turn.diagnose(error)
            for detail in ("move.string_type", "about.missing", "output.extra_forbidden"):
                self.assertIn(detail, logs.getvalue())
            self.assertNotIn("secret", logs.getvalue())
            self.assertNotIn("private", logs.getvalue())
        with patch.dict(os.environ, {"CHESSCAPE_MODEL":"openai:test"}), redirect_stdout(StringIO()) as logs:
            self.assertIsNone(api.configured_model())
        self.assertIn("category=missing_key", logs.getvalue())

    async def test_anthropic_stale_thinking_cannot_resend(self):
        async def stale(transport, request):
            return httpx2.Response(400, request=request, json={
                "type": "error", "error": {"type": "invalid_request_error",
                    "message": "The block is bound to a different conversation"}})

        with patch.dict(os.environ, {"ANTHROPIC_API_KEY": "fixture",
                                     "CHESSCAPE_MODEL": "anthropic:claude-sonnet-5-5"}):
            model = api.configured_model()
            with patch.object(httpx2.AsyncHTTPTransport, "handle_async_request",
                              autospec=True, side_effect=stale) as outbound:
                events = await self.events(model)
            self.assertEqual(events[-1], {"event": "error", "category": "http_replay"})
            self.assertEqual(outbound.await_count, 1)

    async def test_disconnect_and_deadline_close_engine(self):
        for disconnect in (True, False):
            closed = asyncio.Event()
            transport = Mock()
            transport.close.side_effect = closed.set
            engine = AsyncMock()
            async def blocked(*args, **kwargs):
                await asyncio.Event().wait()
            engine.analyse.side_effect = blocked
            with patch.object(chess.engine,"popen_uci",return_value=(transport,engine)) as launch, \
                 patch.object(turn,"TIMEOUT", 5 if disconnect else .15):
                client = await self.client(script(("stockfish",)))
                async with asyncio.timeout(4):
                    response = await client.post("/agent/pip/move",json={"moves":OPENING})
                    self.assertEqual(json.loads(await response.content.readline())["status"],"started")
                    self.assertFalse(closed.is_set())
                    if disconnect:
                        response.close()
                    else:
                        self.assertEqual(json.loads(await response.content.readline()),{"event":"error","category":"timeout"})
                        self.assertEqual(await response.read(),b"")
                    await closed.wait()
                launch.assert_awaited_once_with(str(api.ENGINE),env={})

    async def test_pending_model_cancelled(self):
        for disconnect in (True, False):
            entered = asyncio.Event()
            cancelled = asyncio.Event()
            async def respond(messages, info):
                entered.set()
                try:
                    await asyncio.Future()
                finally:
                    cancelled.set()

            client = await self.client(FunctionModel(respond))
            with patch.object(turn, "TIMEOUT", 5 if disconnect else .15):
                async with asyncio.timeout(4):
                    response = await client.post("/agent/pip/move", json={"moves": OPENING})
                    await entered.wait()
                    if disconnect:
                        response.close()
                    else:
                        self.assertEqual(json.loads(await response.read())["category"], "timeout")
                    await cancelled.wait()

    async def test_partial_or_missing_final_usage(self):
        for usage in (RequestUsage(input_tokens=10), RequestUsage(unmeasured_requests=1)):
            events = await self.events(script(TOOLS, MOVE, usage=usage))
            self.assertEqual(events[-1]["event"], "error")
            async def respond(messages, info):
                if len(messages) == 1:
                    return ModelResponse(parts=[ToolCallPart(t,{}) for t in TOOLS],
                                         usage=RequestUsage(output_tokens=10))
                return ModelResponse(parts=[ToolCallPart(info.output_tools[0].name,MOVE)], usage=usage)
            events = await self.events(FunctionModel(respond))
            self.assertEqual(events[-1], {"event":"error","category":"unmeasured_usage"})

    async def test_scripted_acceptance_entry(self):
        events = await self.events(FunctionModel(acceptance_model))
        self.assertEqual(events[-1]["event"],"result")
