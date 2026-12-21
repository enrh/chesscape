"""The API and browser share one bundled roster, in display order."""

from pathlib import Path
from types import MappingProxyType

from pydantic import BaseModel, ConfigDict, TypeAdapter


class Frozen(BaseModel):
    model_config = ConfigDict(frozen=True, extra="forbid", strict=True)


class AgentInfo(Frozen):
    id: str
    intro: str | None
    name: str
    elo: int
    about: str


class Artwork(Frozen):
    portrait: str
    figure: str


class Commentary(Frozen):
    side: str
    moves: str
    observation: str


class Profile(AgentInfo):
    voice: str
    tactics: str
    strategy: str
    weakness: str
    appearance: str
    artwork: Artwork
    commentary: tuple[Commentary, ...]

    def info(self):
        return self.model_dump(include=set(AgentInfo.model_fields))


DESIGN = Path(__file__).resolve().parents[1] / "docs" / "design"
_roster = TypeAdapter(tuple[Profile, ...]).validate_json((DESIGN / "agents.json").read_bytes())
PROFILES = MappingProxyType({profile.id: profile for profile in _roster})
