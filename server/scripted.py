"""Deterministic self-hosted deployment for browser acceptance tests."""
import asyncio

from pydantic_ai.messages import ModelResponse, TextPart, ToolCallPart, ToolReturnPart
from pydantic_ai.models.function import FunctionModel
from server.app import create_app


def scripted_reply(messages, info):
    prompt = messages[-1].parts[-1].content
    move = "d8h4" if "PPP2P" in prompt or " b KQkq - 0 2" in prompt else "e7e5"
    return ModelResponse(parts=[TextPart(move)])


hosted = create_app(True, FunctionModel(scripted_reply))

async def activity_reply(messages, info):
    if isinstance(messages[-1].parts[-1], ToolReturnPart):
        await asyncio.sleep(2)
        return ModelResponse(parts=[TextPart("e7e5")])
    return ModelResponse(parts=[ToolCallPart("is_legal", {"uci":"e7e5"})])


with_activity = create_app(True, FunctionModel(activity_reply))


async def app(scope, receive, send):
    # A test transport can close or hold a response after the first body chunk.
    fault = dict(scope.get("headers", [])).get(b"x-test-stream")
    if scope.get("path") == "/api/v1/agent-move" and fault in (b"disconnect", b"hold"):
        await send({"type":"http.response.start", "status":200,
                    "headers":[(b"content-type", b"application/x-ndjson")]})
        await send({"type":"http.response.body", "body":b'{"type":"mo', "more_body":True})
        if fault == b"hold":
            while (await receive())["type"] != "http.disconnect":
                await asyncio.sleep(0)
        # Returning without a final body forces the transport to close.
        return
    deployment = with_activity if fault == b"activity" else hosted
    await deployment(scope, receive, send)
