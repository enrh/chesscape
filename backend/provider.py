"""Model selection shared by Agent play and preflight."""

from pydantic_ai.models.anthropic import AnthropicModel
from pydantic_ai.models.openai import OpenAIResponsesModel


def agent_model(provider: str, name: str, effort: str | None = None):
    """Use the provider's exported key and preserve its default effort if omitted."""
    if provider == "openai":
        settings = {"openai_reasoning_effort": effort} if effort else {}
        return OpenAIResponsesModel(name, settings=settings)
    if provider == "anthropic":
        settings = {"anthropic_effort": effort} if effort else {}
        return AnthropicModel(name, settings=settings)
    raise ValueError("Unsupported provider")
