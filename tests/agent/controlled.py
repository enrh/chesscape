"""Test-only ASGI entry point. Every turn runs the actual Agent and tools."""
import asyncio
import os
from contextlib import asynccontextmanager
from pathlib import Path

import chess
from pydantic_ai.messages import ModelResponse, ToolCallPart, UserPromptPart
from pydantic_ai import models
from pydantic_ai.models.function import FunctionModel
from pydantic_ai.exceptions import ModelHTTPError

from chesscape.api import create_app


models.ALLOW_MODEL_REQUESTS = False


async def respond(messages, info):
    if len(messages) == 1:
        return ModelResponse(parts=[ToolCallPart(tool.name, {}) for tool in info.function_tools])
    # Controls are evaluated after tool completion so progress precedes the terminal event.
    path = Path(os.getenv("CHESSCAPE_TEST_CONTROL", "/tmp/agent-control"))
    while True:
        mode = path.read_text().strip() if path.is_file() else "success"
        if mode != "hold":
            break
        await asyncio.sleep(0.1)
    if mode == "fail":
        raise ModelHTTPError(503, "controlled")
    if mode != "success":
        raise ValueError("Unknown controlled model mode")
    results = {part.tool_name: part.content for part in messages[-1].parts}
    suggested = {row["uci"] for row in results.get("stockfish", [])}
    legal = results["legal_moves"]
    move = next((uci for uci in legal if uci not in suggested), legal[0])
    prompt = next(part.content for part in messages[0].parts if isinstance(part, UserPromptPart))
    fen, history = prompt.removeprefix("Current FEN ").removesuffix(".").split(". History ")
    board = chess.Board(fen)
    if history:
        square = chess.Move.from_uci(history.split()[-1]).to_square
        piece = board.piece_at(square)
        about = f"Your {chess.piece_name(piece.piece_type)} stands on {chess.square_name(square)}."
    else:
        about = "Every piece stands on its starting square."
    return ModelResponse(parts=[ToolCallPart(info.output_tools[0].name, dict(move=move, about=about))])


@asynccontextmanager
async def model():
    yield FunctionModel(respond)


app = create_app(model)
