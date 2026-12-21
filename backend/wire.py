"""Strict Agent turn payloads and chess validation."""

import re
from typing import Literal

import chess
from pydantic import BaseModel, ConfigDict


def unique_object(pairs):
    value = dict(pairs)
    if len(value) != len(pairs):
        raise ValueError("duplicate field")
    return value


class Rejected(Exception):
    """Only constant diagnostic identifiers belong here."""


class Strict(BaseModel):
    model_config = ConfigDict(extra="forbid", strict=True)


def finished(board):
    return (board.is_checkmate() or board.is_stalemate() or board.is_insufficient_material()
            or board.halfmove_clock >= 100 or board.is_repetition(3))


class History(Strict):
    moves: list[str]

    def replay(self):
        board = chess.Board()
        for uci in self.moves:
            if finished(board) or uci not in (m.uci() for m in board.legal_moves):
                raise Rejected("invalid_history")
            board.push_uci(uci)
        if finished(board):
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
        if not self.about.isprintable() or len(self.about) > 180 or not any(
            c.isalpha() for c in self.about
        ):
            raise Rejected("invalid_commentary")
        if re.search(
            r"[a-h][1-8]|\b[o0]-[o0]|\b(?:candidates?|variations?|plans?|stockfish|"
            r"centipawns?|evaluation|engine|score|legal_moves|"
            r"my (?:reasoning|analysis)|i (?:want|hope|aim|expect) to|i intend|i['’]ll|i will|"
            r"i (?:could|might|may)|best moves?|next moves?|if you|(?:check)?mate in (?:\d+|[a-z]+)|\d+\s*cp|"
            r"i(?:['’]m| am) (?:thinking|considering|planning|going to))\b",
            self.about, re.I,
        ) or re.search(r"[+-]\d|#\d|\b\d+\.\d+|\bmate in \d", self.about, re.I):
            raise Rejected("possible_disclosure")


class Result(Choice):
    event: Literal["result"]


class Error(Strict):
    event: Literal["error"]
    category: str
