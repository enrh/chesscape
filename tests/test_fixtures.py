"""Independent offline reader for the language-neutral play examples."""

import json
from pathlib import Path
import unittest

import chess


ROOT = Path(__file__).resolve().parents[1]


def fixture(name):
    return json.loads((ROOT / "tests/fixtures" / name).read_text())


def outcome(board):
    if board.is_checkmate():
        return "checkmate"
    if board.is_stalemate():
        return "stalemate"
    if board.is_insufficient_material():
        return "insufficient"
    if board.is_repetition(3):
        return "threefold"
    if board.halfmove_clock >= 100:
        return "fifty-move"
    return None


class Attempt:
    def __init__(self):
        self.buffer = b""
        self.terminal = None
        self.open_tools = []
        self.actions = []

    def receive(self, chunk):
        if self.terminal:
            raise ValueError("trailing data")
        self.buffer += chunk
        while b"\n" in self.buffer:
            raw, self.buffer = self.buffer.split(b"\n", 1)
            event = json.loads(raw.decode("utf-8"))
            if not isinstance(event, dict):
                raise ValueError("expected object")
            kind = event.get("event")
            if kind == "tool":
                tool, status = event.get("tool"), event.get("status")
                if set(event) != {"event", "tool", "status"} or tool not in ("legal_moves", "stockfish"):
                    raise ValueError("invalid tool")
                if status == "started":
                    self.open_tools.append(tool)
                elif status == "complete":
                    self.open_tools.remove(tool)
                else:
                    raise ValueError("invalid status")
                self.actions.append(f"{tool}-{status}")
            elif kind == "error" and set(event) == {"event", "category"} and isinstance(event["category"], str):
                self.terminal = event
            elif kind == "result" and set(event) == {"event", "move", "about"}:
                about = event["about"]
                if self.open_tools or not isinstance(about, str) or not about.strip() or len(about) > 240:
                    raise ValueError("invalid result")
                self.terminal = event
            else:
                raise ValueError("invalid fields")
            if self.terminal and self.buffer:
                raise ValueError("trailing data")

    def finish(self, board):
        if self.buffer or not self.terminal or self.terminal["event"] != "result":
            raise ValueError("no final result")
        if self.terminal["move"] not in [m.uci() for m in board.legal_moves]:
            raise ValueError("illegal reply")
        board.push_uci(self.terminal["move"])
        return self.terminal["about"]


class FixtureTests(unittest.TestCase):
    def test_roster(self):
        source = json.loads((ROOT / "docs/design/assets/agents/profiles.json").read_text())
        expected = fixture("roster.json")
        self.assertEqual(len({p["id"] for p in expected}), 12)
        self.assertEqual(expected, [{k: p[k] for k in ("id", "intro", "name", "elo", "about")} for p in source])

    def test_positions(self):
        for case in fixture("positions.json"):
            with self.subTest(case=case["id"]):
                board = chess.Board(case.get("startFen", chess.STARTING_FEN))
                rejected = None
                for i, uci in enumerate(case["request"]["moves"]):
                    if outcome(board) or uci not in [m.uci() for m in board.legal_moves]:
                        rejected = i
                        break
                    board.push_uci(uci)
                self.assertEqual(case["expected"], dict(
                    rejectAt=rejected, fen=board.fen(), turn="white" if board.turn else "black",
                    outcome=outcome(board)))

    def test_streams(self):
        data = fixture("streams.json")
        for case in data["scenarios"]:
            with self.subTest(case=case["id"]):
                board = chess.Board()
                for move in data["initialHistory"]:
                    board.push_uci(move)
                attempt = Attempt()
                actions = []
                state, posts, observation = "pending", 1, None
                for step in case["steps"]:
                    if step == "REPLACE":
                        state, board = "replaced", chess.Board()
                    elif step == "INTERRUPT":
                        state = "interrupted"
                    elif step == "RESUME":
                        self.assertEqual(state, "interrupted")
                    elif step == "RETRY":
                        self.assertEqual(state, "interrupted")
                        actions.extend(attempt.actions)
                        state, attempt, posts = "pending", Attempt(), posts + 1
                    elif state == "pending":
                        try:
                            if step == "EOF":
                                observation = attempt.finish(board)
                                state = "ready"
                            else:
                                attempt.receive(bytes.fromhex(data["chunksHex"][step]))
                        except ValueError:
                            state = "interrupted"
                self.assertEqual(case["expected"], dict(
                    actions=actions + attempt.actions, history=[m.uci() for m in board.move_stack],
                    fen=board.fen(), observation=observation, posts=posts, state=state))
