"""Design records shared with the static client."""
import json
from pathlib import Path

from .schemas import AgentInfo

_SOURCE = Path(__file__).resolve().parents[1] / "docs/design/assets/agents.json"
PROFILES = {profile["id"]: profile for profile in json.loads(_SOURCE.read_text())}
ROSTER = {agent_id: AgentInfo.model_validate(profile) for agent_id, profile in PROFILES.items()}
