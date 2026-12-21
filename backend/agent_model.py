"""PydanticAI model selection shared by Agent play and preflight."""

from pydantic_ai.models.anthropic import AnthropicModel, AnthropicModelSettings
from pydantic_ai.models.openai import OpenAIResponsesModel, OpenAIResponsesModelSettings


def agent_model(provider: str, model: str, effort: str | None = None):
    if provider == "openai":
        settings = OpenAIResponsesModelSettings()
        if effort is not None:
            settings["openai_reasoning_effort"] = effort
        return OpenAIResponsesModel(model, settings=settings)
    if provider == "anthropic":
        settings = AnthropicModelSettings()
        if effort is not None:
            settings["anthropic_thinking"] = {"type": "adaptive"}
            settings["anthropic_effort"] = effort
        return AnthropicModel(model, settings=settings)
    raise ValueError("Unsupported Agent play provider")
