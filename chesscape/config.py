"""Local Agent play prerequisites shared by discovery and move requests."""

import os
import re
import shutil


STOCKFISH = "/usr/games/stockfish"


class ConfigurationError(ValueError):
    """Contains only a public failure category."""


def play_settings() -> tuple[str, str, str | None]:
    provider, _, model = os.getenv("CHESSCAPE_MODEL", "").partition(":")
    effort = os.getenv("CHESSCAPE_EFFORT") or None
    if provider not in {"openai", "anthropic"} or not re.fullmatch(r"[\w.-]+", model):
        raise ConfigurationError("invalid_model_configuration")
    efforts = {"low", "medium", "high", "xhigh", "max"}
    if provider == "openai":
        efforts.update(("minimal", "none"))
    if effort is not None and effort not in efforts:
        raise ConfigurationError("invalid_effort")
    if not os.getenv(f"{provider.upper()}_API_KEY", "").strip():
        raise ConfigurationError("missing_credential")
    if not shutil.which(STOCKFISH):
        raise ConfigurationError("missing_engine")
    return provider, model, effort
