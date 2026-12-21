"""Keyless ASGI entry point for integration tests. Exclude backend/tests from deployment."""

from fastapi import FastAPI
from pydantic_ai.messages import ModelResponse, ToolCallPart, ToolReturnPart
from pydantic_ai.models.function import FunctionModel
from pydantic_ai.usage import RequestUsage

from backend import api


def respond(messages, info):
    returns = {
        part.tool_name: part.content
        for part in messages[-1].parts
        if isinstance(part, ToolReturnPart)
    }
    if not returns:
        calls = [ToolCallPart(tool.name, {}) for tool in info.function_tools]
    else:
        suggested = {line["move"] for line in returns.get("stockfish", [])}
        legal = sorted(returns["legal_moves"])
        move = next((uci for uci in legal if uci not in suggested), legal[0])
        calls = [
            ToolCallPart(
                info.output_tools[0].name,
                {
                    "move": move,
                    "about": "The pawns are giving the pieces room to breathe.",
                },
            )
        ]
    return ModelResponse(parts=calls, usage=RequestUsage(output_tokens=50))


app = FastAPI()
app.include_router(api.app.router)
app.add_exception_handler(api.RequestValidationError, api.invalid_body)
app.add_exception_handler(api.StarletteHTTPException, api.invalid_encoding)
app.dependency_overrides[api.model_factory] = lambda: lambda: FunctionModel(respond)
