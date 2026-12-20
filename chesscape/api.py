"""Stateless Agent API. The same profile file also ships with the client."""

import asyncio
from contextlib import suppress
import json
import sys
from pathlib import Path

from fastapi import FastAPI, HTTPException, Response
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse, StreamingResponse
from pydantic import BaseModel, ValidationError
from pydantic_ai import exceptions as errors

from .config import ConfigurationError, play_settings
from .turn import Failure, TIMEOUT, choose, configured_model, position


class AgentInfo(BaseModel):
    id: str
    intro: str | None
    name: str
    elo: int
    about: str


PROFILE_FILE = Path(__file__).resolve().parents[1] / "docs/design/assets/agents/profiles.json"
PROFILES = {profile["id"]: profile for profile in json.loads(PROFILE_FILE.read_text())}

app = FastAPI(docs_url=None, redoc_url=None, openapi_url=None)


@app.exception_handler(RequestValidationError)
async def malformed_request(request, exc):
    return JSONResponse({"detail": "Invalid request body"}, status_code=422)


def roster_headers(response: Response) -> None:
    response.headers["Cache-Control"] = "no-store"
    try:
        play_settings()
    except ConfigurationError:
        response.headers["X-Chesscape-Play"] = "unavailable"


@app.get("/agents", response_model=list[AgentInfo])
async def agents(response: Response):
    roster_headers(response)
    return list(PROFILES.values())


@app.get("/agents/{agent_id}", response_model=AgentInfo)
async def agent_info(agent_id: str, response: Response):
    if agent_id not in PROFILES:
        raise HTTPException(404, "Unknown Agent")
    roster_headers(response)
    return PROFILES[agent_id]


class AgentMoveRequest(BaseModel, extra="forbid", strict=True):
    moves: list[str]


CODES = {
    "request_timeout": "timeout",
    "timeout": "timeout",
    "invalid_api_key": "authentication",
    "authentication_error": "authentication",
    "permission_error": "authorization",
    "model_not_found": "model_unavailable",
    "rate_limit_exceeded": "rate_limit",
    "insufficient_quota": "quota",
    "unsupported_parameter": "unsupported_parameter",
    "unsupported_value": "unsupported_parameter",
    "invalid_function_parameters": "tool_schema",
    "invalid_json_schema": "tool_schema",
    "invalid_tool_schema": "tool_schema",
}
STATUS = {401: "authentication", 403: "authorization", 404: "model_unavailable",
          408: "timeout", 429: "rate_limit", 503: "model_unavailable", 504: "timeout"}


def diagnostic(exc):
    """No messages, bodies, headers, validation inputs or stack traces."""
    chain = []
    validation = []
    current = exc
    while current and len(chain) < 6:
        chain.append(type(current).__name__)
        if isinstance(current, ValidationError):
            for error in current.errors(include_input=False, include_context=False, include_url=False):
                field = next((part for part in error["loc"] if part in ("move", "about")), None)
                if field and error["type"] in {"missing", "string_type", "string_too_long", "string_too_short"}:
                    validation.append({"field": field, "reason": error["type"]})
        current = current.__cause__ or current.__context__
    fields = {"exceptions": chain}
    if validation:
        fields["validation"] = validation
    category = "application"
    if isinstance(exc, (Failure, ConfigurationError)):
        category = exc.args[0]
    elif isinstance(exc, TimeoutError):
        category = "timeout"
    elif isinstance(exc, errors.ModelAPIError):
        status = getattr(exc, "status_code", None)
        code = exc.provider_error_code
        if type(status) is int:
            fields["status"] = status
        category = STATUS.get(status, "provider")
        if isinstance(code, str) and code in CODES:
            fields["code"] = code
            category = CODES[code]
        if isinstance(exc, (errors.ModelTimeoutError, errors.ModelRequestTimeout)):
            category = "timeout"
        elif isinstance(exc, errors.ModelConnectionError):
            category = "network"
        elif isinstance(exc, errors.ModelSchemaTooComplexError):
            category = "tool_schema"
        elif isinstance(exc, errors.ModelFeatureUnsupportedError):
            category = "unsupported_parameter"
    elif isinstance(exc, errors.UsageLimitExceeded):
        category = "usage_limit"
    elif validation or isinstance(exc, (errors.UnexpectedModelBehavior, ValidationError)):
        category = "response_validation"
    elif isinstance(exc, errors.UserError):
        category = "configuration"
    return {"category": category, **fields}


async def stream(agent_id, moves):
    events = asyncio.Queue()

    async def play():
        try:
            async with asyncio.timeout(TIMEOUT):
                if agent_id not in PROFILES:
                    raise Failure("unknown_agent")
                final = await choose(position(moves), PROFILES[agent_id], configured_model(), events.put_nowait)
        except Exception as exc:
            details = diagnostic(exc)
            print(json.dumps(details), file=sys.stderr)
            final = {"event": "error", "category": details["category"]}
        events.put_nowait(final)

    task = asyncio.create_task(play())
    try:
        while True:
            event = await events.get()
            yield json.dumps(event) + "\n"
            if event["event"] != "tool":
                return
    finally:
        task.cancel()
        with suppress(asyncio.CancelledError):
            await task


class TurnResponse(StreamingResponse):
    """Stop pending work even when the provider is silent at disconnect."""

    async def __call__(self, scope, receive, send):
        writer = asyncio.create_task(self.stream_response(send))
        listener = asyncio.create_task(self.listen_for_disconnect(receive))
        try:
            done, _ = await asyncio.wait((writer, listener), return_when=asyncio.FIRST_COMPLETED)
            for task in done:
                with suppress(OSError):
                    await task
        finally:
            writer.cancel()
            listener.cancel()
            await asyncio.gather(writer, listener, return_exceptions=True)
            await self.body_iterator.aclose()


@app.post("/agent/{agent_id}/move")
async def move(agent_id: str, request: AgentMoveRequest):
    return TurnResponse(stream(agent_id, request.moves), media_type="application/x-ndjson",
                        headers={"Cache-Control": "no-store"})

if __name__ == "__main__":
    import logging
    import uvicorn

    logging.captureWarnings(True)
    logging.disable(logging.CRITICAL)
    uvicorn.run(app, host="0.0.0.0", port=8000, access_log=False, log_config=None)
