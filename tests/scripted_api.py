"""Isolated Compose ASGI entry point. Copied only into the scripted image."""

import asyncio
import os

from pydantic_ai.exceptions import ModelHTTPError

from pydantic_ai.messages import ModelResponse, ToolCallPart, ToolReturnPart
from pydantic_ai.models.function import FunctionModel
from pydantic_ai.usage import RequestUsage

from chesscape import api


async def respond(messages, info):
    if info.function_tools:
        call = ToolCallPart(info.function_tools[0].name, {})
    else:
        moves = next(part.content for message in messages for part in message.parts
                     if isinstance(part, ToolReturnPart) and part.tool_name == "legal_moves")
        await asyncio.sleep(float(os.getenv("SCRIPTED_DELAY", "2")))
        if os.getenv("SCRIPTED_ERROR") == "rate_limit":
            raise ModelHTTPError(429, "fixture")
        call = ToolCallPart(info.output_tools[0].name, {
            "move": sorted(moves)[0], "about": "The center holds my attention.",
        })
    return ModelResponse(parts=[call], usage=RequestUsage(output_tokens=64))


def create_app():
    api.configured_model = lambda: FunctionModel(respond)
    return api.app
