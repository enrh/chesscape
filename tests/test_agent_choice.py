"""Exercise the production decision boundary with real tools and private scripted calls."""
import asyncio
import json
import os
from pathlib import Path
import unittest
from unittest.mock import AsyncMock, Mock, patch

import chess
from pydantic_ai.messages import ModelResponse, ToolCallPart, ToolReturnPart
from pydantic_ai.models import override_allow_model_requests
from pydantic_ai.models.openai._errors import response_error
from pydantic_ai.models.function import FunctionModel

from chesscape import turn

ROSTER = json.loads((Path(__file__).resolve().parents[1] / "docs/design/assets/agents.json").read_text())
EXPECTED_TIERS = {
    **dict.fromkeys(("pip", "patch", "kite"), (3, 1)),
    **dict.fromkeys(("mica", "rivet", "juno"), (6, 1)),
    **dict.fromkeys(("flint", "nyx", "sable"), (9, 2)),
    **dict.fromkeys(("cipher", "vesper", "axiom"), (12, 3)),
}
HISTORY = "e2e4 e7e5 g1f3 b8c6 f1c4 g8f6".split()


class Decisions(unittest.IsolatedAsyncioTestCase):
    def setUp(self):
        self.enterContext(override_allow_model_requests(False))
        self.board = chess.Board()
        for move in HISTORY:
            self.board.push_uci(move)
        self.actions = []

    async def scripted(self, profile, move, focus="movement", tools=("legal_moves", "stockfish"), extra=()):
        settings = []
        async def respond(messages, info):
            settings.append(info.model_settings)
            if len(settings) == 1:
                prompt = messages[0].parts[0].content
                for field in ("name", "elo", "personality", "strategy", "weakness", "tactics"):
                    self.assertIn(str(profile[field]), prompt)
                self.assertIn(self.board.fen(), prompt)
                self.assertIn(chess.COLOR_NAMES[self.board.turn], prompt)
                self.assertIn(" ".join(m.uci() for m in self.board.move_stack), prompt)
                return ModelResponse(parts=[ToolCallPart(name, {}) for name in tools])
            private = {part.tool_name: part.content for msg in messages for part in msg.parts
                       if isinstance(part, ToolReturnPart)}
            if "legal_moves" in private:
                self.assertCountEqual(private["legal_moves"], [m.uci() for m in self.board.legal_moves])
            if "stockfish" in private:
                count = EXPECTED_TIERS[profile["id"]][1]
                scores = private["stockfish"]
                if count == 1:
                    self.assertEqual(set(scores), {"score_cp"})
                    self.assertIsInstance(scores["score_cp"], int)
                else:
                    self.assertEqual(set(scores), {"scores_cp"})
                    self.assertEqual(len(scores["scores_cp"]), count)
                    self.assertTrue(set(scores["scores_cp"]) <= set(private.get("legal_moves", scores["scores_cp"])))
            return ModelResponse(parts=[ToolCallPart(info.output_tools[0].name, dict(move=move, focus=focus)),
                                        *(ToolCallPart(name, {}) for name in extra)])
        with patch.object(turn, "configured_model", return_value=FunctionModel(respond)):
            reply = await turn.run_turn(profile, self.board, self.actions.append)
        self.assertEqual(len(settings), 2)
        self.assertLess(settings[1]["max_tokens"], settings[0]["max_tokens"])
        self.assertLess(settings[1]["timeout"], settings[0]["timeout"])
        self.assertLessEqual(settings[0]["timeout"], 300)
        self.assertEqual(settings[0]["max_tokens"], 8192)
        self.assertTrue(all(s["max_retries"] == 0 for s in settings))
        return reply

    async def test_profiles_on_both_sides(self):
        for side in ("white", "black"):
            voices = set()
            if side == "black":
                self.board.push_uci("e1g1")
            for profile in ROSTER:
                with self.subTest(side=side, agent=profile["id"]):
                    self.actions.clear()
                    start = self.board.fen()
                    move = "c4d3" if side == "white" else "h7h6"
                    reply = await self.scripted(profile, move)
                    self.assertEqual(start, self.board.fen())
                    self.assertEqual(set(reply), {"about", "move"})
                    self.assertEqual(reply["move"], move)
                    self.assertTrue(1 <= len(reply["about"]) <= 240)
                    self.assertIn("d3" if side == "white" else "h6", reply["about"])
                    voices.add(reply["about"])
                    self.assertCountEqual(self.actions, [dict(event="tool", status=s, tool=t)
                        for s in ("started", "complete") for t in ("legal_moves", "stockfish")])
            self.assertEqual(len(voices), 12)

    async def test_prototype_replies(self):
        for square in (chess.C8, chess.F8):
            self.assertEqual(self.board.piece_at(square), chess.Piece(chess.BISHOP, chess.BLACK))
        pip = await self.scripted(ROSTER[0], "e1g1", "king_safety")
        self.assertEqual(pip["about"], "Oh! My king just castled!")
        axiom = await self.scripted(ROSTER[-1], "f3g5", "bishops")
        self.assertEqual(axiom["about"], "Their bishops occupy both home squares.")
        self.board.push_uci("e1g1")
        self.board.push_uci("f8c5")
        self.assertIn("g5 is my knight", turn.observe("axiom", self.board, chess.Move.from_uci("f3g5"), "bishops"))

    async def test_consecutive_juno_turns(self):
        self.board = chess.Board()
        profile = next(profile for profile in ROSTER if profile["id"] == "juno")
        sequence = [
            ("e2e4", "e7e5", "recent_play", "Mark that. Their last move brought a pawn to e4."),
            ("g1f3", "b8c6", "development", "Mark that. My knight just left the back rank."),
            ("f1b5", "a7a6", "pressure", "There. My pawn attacks their bishop."),
            ("b5c6", "d7c6", "capture", "Their bishop came off the board on my move. Count it."),
        ]
        for human, move, focus, expected in sequence:
            self.board.push_uci(human)
            reply = await self.scripted(profile, move, focus)
            self.assertEqual(reply["about"], expected)
            self.board.push_uci(reply["move"])

    def test_check_and_king_shelter(self):
        board = chess.Board()
        for uci in ("f2f3", "e7e5", "g2g4"):
            board.push_uci(uci)
        self.assertEqual(turn.observe("juno", board, chess.Move.from_uci("d8h4"), "check"),
                         "Check. My queen is giving check.")
        self.assertIn("Three friendly pawns stand in front of my king",
                      turn.observe("mica", chess.Board(), chess.Move.from_uci("b1c3"), "king_safety"))

    async def test_rejection(self):
        for overrides, category in [
            (dict(move="e2e5"), "illegal_move"),
            (dict(focus="private instructions"), "response_validation"),
            (dict(tools=["legal_moves"]), "missing_tool"),
            (dict(tools=["stockfish"]), "missing_tool"),
            (dict(tools=["legal_moves"] * 2), "repeated_tool"),
            (dict(tools=["stockfish"] * 2), "repeated_tool"),
            (dict(extra=["stockfish"]), "response_validation"),
        ]:
            with self.subTest(overrides=overrides), self.assertRaisesRegex(turn.TurnFailure, category):
                await self.scripted(ROSTER[0], **(dict(move="e1g1") | overrides))

    async def test_search_limits_at_engine_boundary(self):
        for agent_id, (depth, count) in EXPECTED_TIERS.items():
            with self.subTest(agent=agent_id):
                engine = Mock()
                engine.quit = AsyncMock()
                engine.returncode = asyncio.get_running_loop().create_future()
                engine.returncode.set_result(0)
                line = {"pv": [chess.Move.from_uci("d2d3")],
                        "score": chess.engine.PovScore(chess.engine.Cp(42), chess.WHITE)}
                engine.analyse = AsyncMock(return_value=[line])
                with patch.object(chess.engine, "popen_uci", return_value=(Mock(), engine)):
                    await turn.analyse(self.board, agent_id)
                engine.analyse.assert_awaited_once_with(self.board, chess.engine.Limit(depth=depth), multipv=count)

    async def test_responses_body_failures(self):
        for code, expected in [
            ("rate_limit_exceeded", "rate_limit"), ("invalid_api_key", "authentication"),
            ("permission_error", "authorization"), ("model_not_found", "model_unavailable"),
            ("server_error", "model_unavailable"), ("unsupported_parameter", "parameter_or_schema"),
            ("invalid_json_schema", "parameter_or_schema"), ("private-provider-detail", "provider"),
        ]:
            async def respond(messages, info):
                raise response_error("private-model", code, "private-body", in_stream=False)
            with self.subTest(code=code), self.assertLogs(turn.LOG) as logs:
                with patch.object(turn, "configured_model", return_value=FunctionModel(respond)):
                    with self.assertRaises(turn.TurnFailure) as caught:
                        await turn.run_turn(ROSTER[0], self.board, self.actions.append)
                self.assertEqual(str(caught.exception), expected)
                self.assertIsNone(caught.exception.__context__)
                self.assertNotIn("private", str(logs.output))
                self.assertNotIn("Traceback", str(logs.output))
                self.assertFalse(self.actions)

    async def test_engine_cleanup(self):
        for mode in ("success", "error", "cancel", "timeout"):
            transport, engine = Mock(), Mock()
            engine.returncode = asyncio.get_running_loop().create_future()
            transport.close.side_effect = lambda: engine.returncode.set_result(0)
            entered = asyncio.Event()
            async def run_analysis(*args, **kwargs):
                entered.set()
                self.assertEqual(args[1].depth, 12)
                self.assertEqual(kwargs["multipv"], 3)
                if mode == "error":
                    raise RuntimeError("private engine error")
                if mode in ("cancel", "timeout"):
                    await asyncio.Future()
                return [{"pv": [chess.Move.from_uci("d2d3")],
                         "score": chess.engine.PovScore(chess.engine.Cp(-91), chess.BLACK)}]
            engine.quit = AsyncMock()
            engine.analyse = run_analysis
            with patch.object(chess.engine, "popen_uci", new_callable=AsyncMock,
                              return_value=(transport, engine)) as popen:
                task = asyncio.create_task(turn.analyse(self.board, "axiom"))
                await entered.wait()
                if mode == "cancel":
                    task.cancel()
                    with self.assertRaises(asyncio.CancelledError):
                        await task
                elif mode == "timeout":
                    with self.assertRaises(TimeoutError):
                        await asyncio.wait_for(task, 0.001)
                elif mode == "error":
                    with self.assertRaises(RuntimeError):
                        await task
                else:
                    self.assertEqual(await task, {"scores_cp": {"d2d3": 91}})
                popen.assert_awaited_once_with("/usr/games/stockfish", env={})
                transport.close.assert_called_once()

    async def test_turn_budget_exhaustion(self):
        for limit, value, category in [("REQUESTS", 1, "usage_limit"), ("TOKENS", 1, "usage_limit"),
                                       ("SECONDS", 0, "timeout")]:
            with self.subTest(limit=limit), patch.object(turn, limit, value):
                with self.assertRaisesRegex(turn.TurnFailure, category):
                    await self.scripted(ROSTER[0], "e1g1")

    async def test_private_engine_error(self):
        with patch.object(turn, "analyse", side_effect=RuntimeError("secret")), self.assertLogs(turn.LOG) as logs:
            with self.assertRaisesRegex(turn.TurnFailure, "stockfish_execution") as error:
                await self.scripted(ROSTER[0], "e1g1")
        self.assertNotIn("secret", str(logs.output))
        self.assertIsNone(error.exception.__context__)
        self.assertNotIn(dict(event="tool", tool="stockfish", status="complete"), self.actions)


class Failures(unittest.TestCase):
    def test_classification(self):
        for status, category in [
            (400, "parameter_or_schema"), (401, "authentication"), (403, "authorization"),
            (404, "model_unavailable"), (422, "parameter_or_schema"), (429, "rate_limit"),
            (500, "model_unavailable"), (502, "model_unavailable"), (503, "model_unavailable"),
            (504, "timeout"), (529, "model_unavailable"),
        ]:
            error = turn.ai.ModelHTTPError(status, "secret", {"prompt": "secret"},
                                           headers={"Authorization": "secret"}, provider_error_code="secret")
            error.__cause__ = type("secret", (Exception,), {})("secret")
            safe = turn.diagnostic(error)
            self.assertEqual(safe["category"], category)
            self.assertNotIn("secret", str(safe))
            self.assertEqual(safe["status"], status)
        for error, category in [
            (turn.ai.ModelConnectionError("secret", "secret"), "network"),
            (turn.ai.ModelRequestTimeout("secret", 1), "timeout"),
            (turn.ai.UsageLimitExceeded("secret"), "usage_limit"),
            (turn.ai.UnexpectedModelBehavior("secret"), "response_validation"),
            (RuntimeError("secret"), "application"),
        ]:
            self.assertEqual(turn.diagnostic(error)["category"], category)
            self.assertNotIn("secret", str(turn.diagnostic(error)))
        self.assertEqual(turn.diagnostic(turn.ai.ModelHTTPError(400, "secret", None,
                         provider_error_code="unsupported_parameter"))["provider_code"], "unsupported_parameter")

    def test_configuration(self):
        for provider, key in turn.KEYS.items():
            with patch.dict(os.environ, {"CHESSCAPE_MODEL": provider + ":test"}, clear=True):
                with self.assertRaisesRegex(turn.TurnFailure, "missing_provider_key"):
                    turn.configured_model()
                with patch.dict(os.environ, {key: "fixture"}), patch.object(turn, "create_model") as factory:
                    turn.configured_model()
                    factory.assert_called_once_with(provider, "test", None)
                    with patch.dict(os.environ, {"CHESSCAPE_EFFORT": "low"}):
                        turn.configured_model()
                    factory.assert_called_with(provider, "test", "low")
                    factory.side_effect = ValueError("secret")
                    with self.assertRaisesRegex(turn.TurnFailure, "invalid_provider_configuration"):
                        turn.configured_model()
        with patch.dict(os.environ, {}, clear=True), self.assertRaisesRegex(turn.TurnFailure, "invalid_model_configuration"):
            turn.configured_model()
