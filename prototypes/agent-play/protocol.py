"""The move endpoint subset of CONTRACT.md, shared with the smoke client."""

import re
from typing import Annotated, Literal

import chess
from pydantic import BaseModel, ConfigDict, Field, TypeAdapter


class Strict(BaseModel):
    model_config = ConfigDict(extra="forbid")


class AgentMoveRequest(Strict):
    moves: list[str]


class AgentToolAction(Strict):
    event: Literal["tool"] = "tool"
    status: Literal["started", "complete"]
    tool: Literal["legal_moves", "stockfish"]


class Choice(Strict):
    move: str
    about: str


class AgentMoveResult(Choice):
    event: Literal["result"] = "result"


class AgentMoveError(Strict):
    event: Literal["error"] = "error"
    category: str


event_schema = TypeAdapter(Annotated[
    AgentToolAction | AgentMoveResult | AgentMoveError, Field(discriminator="event")
])


def position(moves):
    board = chess.Board()
    for uci in moves:
        if board.is_game_over() or uci not in {m.uci() for m in board.legal_moves}:
            raise ValueError("illegal history")
        board.push_uci(uci)
    if board.is_game_over():
        raise ValueError("game already over")
    return board


def validate_choice(board, choice):
    if choice.move not in {m.uci() for m in board.legal_moves}:
        raise ValueError("illegal reply")
    if not choice.about.strip() or not any(c.isalpha() for c in choice.about):
        raise ValueError("empty observation")
    if len(choice.about) > 240:
        raise ValueError("observation exceeds 240 characters")
    if re.search(r"[a-h][1-8][a-h][1-8]|\b[O0]-[O0]\b", choice.about, re.I):
        raise ValueError("possible chess notation in observation")
    words = set(re.findall(r"\w+(?:=[NBRQ])?", choice.about))
    if any(board.san(m).rstrip("+#") in words for m in board.legal_moves):
        raise ValueError("possible candidate move in observation")
