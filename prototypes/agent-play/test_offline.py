"""No provider or credentials. Exercise real chess tools with scripted calls."""

import asyncio
import json
import unittest
from unittest.mock import patch

from pydantic_ai.exceptions import ModelHTTPError
from pydantic_ai.messages import ModelResponse, ToolCallPart
from pydantic_ai.models.function import FunctionModel
from pydantic_ai.usage import RequestUsage

import api
from smoke import MOVES, verify
from turn import Failure, Reply, TOOLS, position, result


class Offline(unittest.TestCase):
    def test_tool_stream_and_budget(self):
        limits = []

        async def script(messages, info):
            limits.append(info.model_settings["max_tokens"])
            self.assertEqual(info.model_settings["max_retries"], 0)
            if len(limits) <= 2:
                self.assertFalse(info.output_tools)
                tool = ("legal_moves", "stockfish")[len(limits) - 1]
                self.assertIn(tool, {t.name for t in info.function_tools})
                call = ToolCallPart(tool, {})
            else:
                self.assertFalse(info.function_tools)
                call = ToolCallPart(info.output_tools[0].name, {
                    "move": "g8f6", "about": "That bishop is eyeing my weak pawn!",
                })
            return ModelResponse(parts=[call], usage=RequestUsage(output_tokens=100))

        async def collect():
            with patch.object(api, "configured_model", return_value=FunctionModel(script)):
                return [line.encode() async for line in api.stream("juno", MOVES)]

        lines = asyncio.run(collect())
        self.assertEqual(limits, [16384, 16284, 16184])
        board = position(MOVES)
        for bad in [lines[:-1], lines[1:], lines[-1:], lines + lines[-1:],
                    lines + [b'{"event":"error","category":"timeout"}\n']]:
            with self.assertRaises(ValueError):
                verify(bad, board)
            self.assertEqual(len(board.move_stack), len(MOVES))
        self.assertEqual(verify(lines, board)["move"], "g8f6")
        self.assertEqual(len(board.move_stack), len(MOVES) + 1)

    def test_illegal_history_and_output(self):
        for history in [["0000"], ["e2e5"], ["e4"], ["f2f3", "e7e5", "g2g4", "d8h4"]]:
            with self.assertRaises(Failure):
                position(history)
        for uci, about, complete in [
            ("e2e4", "Hello", set()), ("e2e5", "Hello", TOOLS),
            ("e2e4", " ", TOOLS), ("e2e4", "x" * 241, TOOLS),
            ("e2e4", "Maybe d2d4", TOOLS), ("e2e4", "I plan Nf3", TOOLS),
        ]:
            with self.assertRaises(Failure):
                result(position([]), Reply(move=uci, about=about), complete)

    def test_safe_error(self):
        exc = ModelHTTPError(401, "sensitive", body="sensitive", provider_error_code="sensitive")
        exc.__cause__ = RuntimeError("sensitive")
        details = api.diagnostic(exc)
        self.assertEqual(details["status"], 401)
        self.assertEqual(details["category"], "authentication")
        self.assertIn("RuntimeError", details["exceptions"])
        self.assertNotIn("sensitive", json.dumps(details))

    def test_timeout_and_validation_diagnostics(self):
        timeout = ModelHTTPError.for_category(
            api.errors.ModelTimeoutError, status_code=504, model_name="private",
            provider_error_code="request_timeout",
        )
        details = api.diagnostic(timeout)
        self.assertEqual(details["category"], "timeout")
        self.assertEqual(details["status"], 504)
        self.assertEqual(details["code"], "request_timeout")
        try:
            Reply.model_validate({"move": {"private": 1}, "private": "private"})
        except api.ValidationError as cause:
            exc = api.errors.UnexpectedModelBehavior("private")
            exc.__cause__ = cause
            details = api.diagnostic(exc)
            self.assertEqual(details["validation"], [
                {"field": "move", "reason": "string_type"},
                {"field": "about", "reason": "missing"},
            ])
            self.assertNotIn("private", json.dumps(details))
