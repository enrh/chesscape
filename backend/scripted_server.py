"""Keyless acceptance server. Launch explicitly with python -m backend.scripted_server."""

import asyncio
import os
from pathlib import Path

from aiohttp import web
from pydantic_ai.exceptions import ModelHTTPError
from pydantic_ai.messages import ModelResponse, ToolCallPart, ToolReturnPart
from pydantic_ai.models.function import FunctionModel
from pydantic_ai.usage import RequestUsage

from backend import api


async def respond(messages, info):
    try:
        Path("/tmp/chesscape-scripted-error-once").unlink()
    except FileNotFoundError:
        pass
    else:
        raise ModelHTTPError(503, "scripted")
    returns = {part.tool_name: part.content for part in messages[-1].parts
               if isinstance(part, ToolReturnPart)}
    if "legal_moves" in returns:
        await asyncio.sleep(float(os.getenv("CHESSCAPE_SCRIPTED_DELAY", "0")))
        choice = {"move": returns["legal_moves"][0], "about": "The pieces are ready for a fight."}
        parts = [ToolCallPart(info.output_tools[0].name, choice)]
    else:
        parts = [ToolCallPart(name, {}) for name in ("legal_moves", "stockfish")]
    return ModelResponse(parts=parts, usage=RequestUsage(output_tokens=20))


if __name__ == "__main__":
    app = api.application()
    app[api.MODEL] = FunctionModel(respond)
    web.run_app(app, port=8080, access_log=None, handler_cancellation=True)
