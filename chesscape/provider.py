"""Agent play model selection, shared by preflight and the stateless API."""

import os
from collections.abc import AsyncIterator
from contextlib import asynccontextmanager

from anthropic import AsyncAnthropic
from openai import AsyncOpenAI
from pydantic_ai.models import Model
from pydantic_ai.models.anthropic import AnthropicModel
from pydantic_ai.models.openai import OpenAIResponsesModel
from pydantic_ai.providers.anthropic import AnthropicProvider
from pydantic_ai.providers.openai import OpenAIProvider

ADAPTERS = {"openai": OpenAIResponsesModel, "anthropic": AnthropicModel}


@asynccontextmanager
async def play_model(provider: str, model: str, effort: str | None = None) -> AsyncIterator[Model]:
    """Keep SDK retries outside the turn budget disabled. Use only the selected key."""
    key = os.environ[f"{provider.upper()}_API_KEY"]
    if provider == "openai":
        async with AsyncOpenAI(api_key=key, max_retries=0) as client:
            yield OpenAIResponsesModel(
                model, provider=OpenAIProvider(openai_client=client),
                settings={"openai_reasoning_effort": effort} if effort else {},
            )
    elif provider == "anthropic":
        async with AsyncAnthropic(api_key=key, max_retries=0) as client:
            yield AnthropicModel(
                model, provider=AnthropicProvider(anthropic_client=client),
                settings={"anthropic_effort": effort} if effort else {},
            )
    else:
        raise ValueError("Unsupported Agent play provider")
