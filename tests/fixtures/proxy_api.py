"""Mounted only in the disposable deployment check."""
import asyncio
from pathlib import Path

from pydantic_ai.messages import ModelResponse, ToolCallPart, ToolReturnPart
from pydantic_ai.models import override_allow_model_requests
from pydantic_ai.models.function import FunctionModel

from chesscape.api import app, turn

guard = override_allow_model_requests(False)
guard.__enter__()


async def scripted(messages, info):
    returns = {p.tool_name: p.content for msg in messages for p in msg.parts
               if isinstance(p, ToolReturnPart)}
    if not returns:
        return ModelResponse(parts=[ToolCallPart(tool, {}) for tool in ("legal_moves", "stockfish")])
    assert "stockfish" in returns
    if not Path("/tmp/turn-cancelled").exists():
        try:
            await asyncio.Event().wait()
        finally:
            Path("/tmp/turn-cancelled").touch()
    await asyncio.sleep(.25)
    return ModelResponse(parts=[ToolCallPart(info.output_tools[0].name,
                                {"move": returns["legal_moves"][0], "focus": "movement"})])


turn.configured_model = lambda: FunctionModel(scripted)
