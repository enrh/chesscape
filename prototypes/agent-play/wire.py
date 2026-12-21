"""Checks on both sides of the prototype's NDJSON stream."""

import re
from typing import Literal

import chess
from pydantic import BaseModel, ConfigDict


class Rejected(Exception):
    """Only constant diagnostic identifiers belong here."""


class Strict(BaseModel):
    model_config = ConfigDict(extra="forbid", strict=True)


class History(Strict):
    moves: list[str]

    def replay(self):
        board = chess.Board()
        for uci in self.moves:
            if board.is_game_over() or uci not in (m.uci() for m in board.legal_moves):
                raise Rejected("invalid_history")
            board.push_uci(uci)
        if board.is_game_over():
            raise Rejected("game_over")
        return board


class Action(Strict):
    event: Literal["tool"]
    tool: Literal["legal_moves", "stockfish"]
    status: Literal["started", "complete"]


class Choice(Strict):
    move: str
    about: str

    def check(self, board):
        if self.move not in (m.uci() for m in board.legal_moves):
            raise Rejected("illegal_move")
        self.about = self.about.strip()
        if not self.about.isprintable() or len(self.about) > 180 or not any(
            c.isalpha() for c in self.about
        ):
            raise Rejected("invalid_commentary")
        if re.search(
            r"[a-h][1-8]|\b[o0]-[o0]|\b(?:candidate|variation|stockfish|"
            r"my plan|my reasoning|i['’]ll|i will|i could|next move|if you|"
            r"i(?:['’]m| am) (?:thinking|considering|planning|going to))\b",
            self.about, re.I,
        ):
            raise Rejected("possible_disclosure")


class Result(Choice):
    event: Literal["result"]


class Error(Strict):
    event: Literal["error"]
    category: str
