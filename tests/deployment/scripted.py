"""Test-only ASGI wrapper for the production handlers and keyless FunctionModel."""
import asyncio
from backend.tests.scripted import app as scripted


async def app(scope, receive, send):
    async def delayed(message):
        await send(message)
        if message["type"] == "http.response.body" and message.get("more_body"):
            # Make both the first tool and the final result observable before EOF.
            await asyncio.sleep(0.35)

    await scripted(scope, receive, delayed)
