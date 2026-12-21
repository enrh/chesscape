"""Small subset of CONTRACT.md shared by the spike and its smoke client."""

from typing import Annotated, Literal

from pydantic import BaseModel, ConfigDict, Field, TypeAdapter


class Strict(BaseModel):
    model_config = ConfigDict(strict=True, extra="forbid")


class AgentMoveRequest(Strict):
    moves: list[str]


class AgentToolAction(Strict):
    event: Literal["tool"] = "tool"
    status: Literal["started", "complete"]
    tool: Literal["legal_moves", "stockfish"]


class Reply(Strict):
    move: str
    about: str


class AgentMoveResult(Reply):
    event: Literal["result"] = "result"


class AgentMoveError(Strict):
    event: Literal["error"] = "error"
    category: str


EVENT = TypeAdapter(Annotated[AgentToolAction | AgentMoveResult | AgentMoveError, Field(discriminator="event")])
