"""Stateless HTTP application for Agent discovery and play."""

import asyncio
import json
import logging
import os
import re
import warnings
from pathlib import Path

from aiohttp import web

from backend import turn
from backend.profiles import PROFILES
from backend.provider import agent_model
from backend.wire import Error, History, Rejected, unique_object

ENGINE = Path("/usr/games/stockfish")
MODEL = web.AppKey("model", object)


def configured_model():
    provider, _, name = os.getenv("CHESSCAPE_MODEL", "").partition(":")
    effort = os.getenv("CHESSCAPE_EFFORT") or None
    if provider not in {"openai", "anthropic"} or not re.fullmatch(r"[\w.:-]+", name):
        turn.diagnose(Rejected("invalid_model"))
        return None
    if effort and not re.fullmatch(r"[\w-]+", effort):
        turn.diagnose(Rejected("invalid_effort"))
        return None
    if not os.getenv(provider.upper() + "_API_KEY", "").strip():
        turn.diagnose(Rejected("missing_key"))
        return None
    try:
        model = agent_model(provider, name, effort)
        model.client.max_retries = 0
        model.client._client.follow_redirects = False
        hooks = model.client._client.event_hooks["request"]
        if turn.guard_send not in hooks:
            hooks.append(turn.guard_send)
        return model
    except Exception as cause:
        error = Rejected("configuration")
        error.__cause__ = cause
        turn.diagnose(error)
        return None


def agent_available(app):
    try:
        return app[MODEL] is not None and ENGINE.is_file() and os.access(ENGINE, os.X_OK)
    except OSError:
        return False


async def ready(request):
    available = agent_available(request.app)
    return web.Response(status=204 if available else 503, headers={"Cache-Control": "no-store"})


async def agents(request):
    return web.json_response([profile.info() for profile in PROFILES.values()])


async def agent(request):
    profile = PROFILES.get(request.match_info["agent_id"])
    if profile is None:
        return web.Response(status=404)
    return web.json_response(profile.info())


async def move(request):
    profile = PROFILES.get(request.match_info["agent_id"])
    if profile is None:
        return web.Response(status=404)
    if request.content_type != "application/json":
        return web.Response(status=400)
    try:
        payload = json.loads((await request.read()).decode("utf-8"), object_pairs_hook=unique_object)
        board = History.model_validate(payload).replay()
    except (ValueError, Rejected, RecursionError, web.HTTPRequestEntityTooLarge):
        return web.Response(status=400)
    if not agent_available(request.app):
        if request.app[MODEL] is not None:
            turn.diagnose(Rejected("missing_engine"))
        return web.Response(status=503)
    stream = web.StreamResponse(headers={"Content-Type": "application/x-ndjson",
                                         "Cache-Control": "no-store"})
    await stream.prepare(request)

    async def emit(event):
        await stream.write((event.model_dump_json() + "\n").encode())

    try:
        async with asyncio.timeout(turn.TIMEOUT):
            terminal = await turn.choose(request.app[MODEL], board, emit, profile, ENGINE)
    except Exception as exc:
        terminal = Error(event="error", category=turn.diagnose(exc))
    await emit(terminal)
    return stream


def application():
    app = web.Application()
    app[MODEL] = configured_model()
    app.router.add_post("/agent/{agent_id}/move", move)
    app.router.add_get("/ready", ready)
    app.router.add_get("/agents", agents)
    app.router.add_get("/agents/{agent_id}", agent)
    return app


if __name__ == "__main__":
    logging.disable(logging.CRITICAL)
    warnings.simplefilter("ignore")
    web.run_app(application(), port=8080, access_log=None, handler_cancellation=True)
