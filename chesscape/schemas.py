"""Public Agent wire types."""
from typing import Annotated, Literal

from pydantic import BaseModel, Field


class AgentInfo(BaseModel, strict=True):
    id: str
    intro: str | None
    name: str
    elo: int
    about: str


class AgentMoveRequest(BaseModel, strict=True, extra="forbid"):
    moves: list[str]


class AgentToolAction(BaseModel, strict=True, extra="forbid"):
    event: Literal["tool"]
    status: Literal["started", "complete"]
    tool: Literal["legal_moves", "stockfish"]


class AgentMoveResult(BaseModel, strict=True, extra="forbid"):
    event: Literal["result"]
    move: str
    about: str


class AgentMoveError(BaseModel, strict=True, extra="forbid"):
    event: Literal["error"]
    category: str


AgentStreamEvent = Annotated[AgentToolAction | AgentMoveResult | AgentMoveError, Field(discriminator="event")]
