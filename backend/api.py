"""One stateless Agent turn with two private tools."""

import asyncio
import json
import logging
import os
from contextlib import aclosing
from pathlib import Path

import chess.engine
from fastapi import Depends, FastAPI, HTTPException
from fastapi.exception_handlers import http_exception_handler
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse, StreamingResponse
from pydantic import ValidationError
from pydantic_ai import Agent, UsageLimits, exceptions
from pydantic_ai.messages import ModelResponse, ToolCallPart, ToolReturnPart
from starlette.exceptions import HTTPException as StarletteHTTPException

from backend.agent_model import agent_model
from backend.protocol import (
    AgentInfo,
    AgentMoveError,
    AgentMoveRequest,
    AgentMoveResult,
    AgentToolAction,
    Choice,
    position,
    validate_choice,
)

app = FastAPI()
PROFILES = {
    p["id"]: p
    for p in json.loads(
        (Path(__file__).resolve().parents[1] / "docs/design/agents.json").read_text()
    )["agents"]
}
BUDGETS = dict.fromkeys(("rivet", "juno", "flint", "nyx"), (8, 3)) | dict.fromkeys(
    ("sable", "cipher", "vesper", "axiom"), (12, 5)
)
BUDGET = 16_384
TIMEOUT = 300

# Libraries may log raw tool transcripts, request URLs or provider exception payloads.
for namespace in (
    "chess.engine",
    "pydantic_ai",
    "openai",
    "anthropic",
    "httpcore",
    "httpcore2",
    "httpx",
    "httpx2",
):
    dependency_log = logging.getLogger(namespace)
    dependency_log.propagate = False
    dependency_log.addHandler(logging.NullHandler())


def instructions(profile, required):
    return (
        f"Play as {profile['name']}, targeting {profile['elo']} Elo. "
        f"Voice: {profile['voice']} Tactics: {profile['tactics']} "
        f"Strategy: {profile['strategy']} Common mistake: {profile['commonMistake']} "
        f"Call {' and '.join(sorted(required))} exactly once each. Wait for all results, "
        "then independently choose any legal UCI move. In about, briefly observe the "
        "current position or recent move in character (up to 240 characters). No square "
        "names, notation, plans, proposed moves, variations, tool data or private reasoning."
    )


class Failure(Exception):
    """Only fixed, safe diagnostics belong here."""


def configured_model():
    provider, _, model = os.getenv("CHESSCAPE_MODEL", "").partition(":")
    if provider not in {"openai", "anthropic"} or not model.strip():
        raise Failure("configuration", "expected provider:model")
    if not os.getenv(provider.upper() + "_API_KEY", "").strip():
        raise Failure("configuration", "missing provider key")
    try:
        return agent_model(provider, model, os.getenv("CHESSCAPE_EFFORT") or None)
    except Exception as exc:
        raise Failure("configuration", "adapter initialization failed") from exc


HTTP_ERRORS = {
    400: "parameters_or_tool_schema",
    401: "authentication",
    403: "authorization",
    404: "model_unavailable",
    408: "timeout",
    422: "parameters_or_tool_schema",
    429: "rate_limit",
    503: "model_unavailable",
    504: "timeout",
}
ERROR_TYPES = (
    (TimeoutError, "timeout"),
    (exceptions.RunTimedOut, "timeout"),
    (exceptions.ModelRequestTimeout, "timeout"),
    (exceptions.ModelTimeoutError, "timeout"),
    (exceptions.ModelConnectionError, "connectivity"),
    (exceptions.ModelRateLimitError, "rate_limit"),
    (exceptions.ModelQuotaExceededError, "rate_limit"),
    (exceptions.ModelNotFoundError, "model_unavailable"),
    (exceptions.ModelUnavailableError, "model_unavailable"),
    (exceptions.ModelAuthenticationError, "authentication"),
    (exceptions.ModelRequestRejectedError, "parameters_or_tool_schema"),
    (exceptions.ModelEmptyResponseError, "response_validation"),
    (exceptions.ModelInvalidResponseError, "response_validation"),
    (exceptions.ModelAPIError, "provider"),
    (exceptions.UsageLimitExceeded, "usage_limit"),
    (exceptions.UserError, "configuration"),
    (exceptions.UnexpectedModelBehavior, "response_validation"),
    (ValidationError, "response_validation"),
)
SAFE_CODES = {
    "invalid_api_key",
    "insufficient_quota",
    "rate_limit_exceeded",
    "model_not_found",
    "unsupported_parameter",
    "invalid_function_parameters",
    "invalid_json_schema",
    "unsupported_value",
    "invalid_request_error",
    "permission_denied",
    "server_error",
}
SAFE_REASONS = {
    "expected provider:model",
    "missing provider key",
    "adapter initialization failed",
    "duplicate tool call",
    "Stockfish analysis failed",
    "missing required tool execution",
    "illegal history",
    "game already over",
    "illegal reply",
    "empty observation",
    "observation exceeds 240 characters",
    "possible chess notation in observation",
    "possible candidate move in observation",
    "tool data in observation",
    "output tokens exhausted",
}


def diagnose(exc):
    # Never print an exception message, body, request, header or traceback.
    category = "application"
    status = None
    evidence = []
    for _ in range(10):
        if exc is None:
            break
        if isinstance(exc, Failure):
            category, reason = exc.args
            if reason in SAFE_REASONS:
                evidence.append(reason)
            break
        provider_code = getattr(exc, "provider_error_code", None) or getattr(
            exc, "code", None
        )
        if isinstance(provider_code, str) and provider_code in SAFE_CODES:
            evidence.append(provider_code)
        for kind, label in ERROR_TYPES:
            if isinstance(exc, kind):
                if category == "application":
                    category = label
                evidence.append(kind.__name__)
                break
        code = getattr(exc, "status_code", None)
        if type(code) is int and 100 <= code <= 599:
            status = code
            category = HTTP_ERRORS.get(status, "provider")
            break
        exc = exc.__cause__ or exc.__context__
    logging.getLogger(__name__).error(
        "Agent turn failed category=%s http=%s evidence=%s", category, status, evidence
    )
    return AgentMoveError(category=category)


def settings(ctx):
    # UsageLimits checks after receipt. Also bound each request before sending.
    remaining = BUDGET - ctx.usage.output_tokens
    if remaining <= 0:
        raise Failure("usage_limit", "output tokens exhausted")
    return {"timeout": TIMEOUT, "max_tokens": remaining, "max_retries": 0}


async def choose(board, events, profile, model_factory):
    budget = BUDGETS.get(profile["id"])
    required = {"legal_moves", "stockfish"} if budget else {"legal_moves"}
    agent = Agent(
        model_factory(),
        output_type=Choice,
        instructions=instructions(profile, required),
        model_settings=settings,
        retries=0,
    )
    invoked = set()
    complete = set()

    def report(tool, status):
        if status == "started" and tool in invoked:
            raise Failure("tool_execution", "duplicate tool call")
        (invoked if status == "started" else complete).add(tool)
        events.put_nowait(AgentToolAction(tool=tool, status=status))

    @agent.tool_plain
    async def legal_moves() -> list[str]:
        """Get all legal UCI moves for the current position."""
        report("legal_moves", "started")
        moves = [m.uci() for m in board.legal_moves]
        report("legal_moves", "complete")
        return moves

    async def stockfish() -> list[dict]:
        """Compare short Stockfish evaluations from the side to move."""
        report("stockfish", "started")
        try:
            transport, engine = await chess.engine.popen_uci(
                "/usr/games/stockfish", env={}
            )
            try:
                lines = await engine.analyse(
                    board, chess.engine.Limit(depth=budget[0]), multipv=budget[1]
                )
                scores = [
                    {
                        "move": line["pv"][0].uci(),
                        "score": str(line["score"].pov(board.turn)),
                    }
                    for line in lines
                ]
            finally:
                transport.close()
        except Exception as exc:
            raise Failure("tool_execution", "Stockfish analysis failed") from exc
        report("stockfish", "complete")
        return scores

    if budget:
        agent.tool_plain(stockfish)

    moves = [m.uci() for m in board.move_stack]
    reply = await agent.run(
        f"Moves from the start {moves}. Current FEN {board.fen()}. "
        f"Side {'white' if board.turn else 'black'}. Last move {moves[-1] if moves else 'none'}",
        usage_limits=UsageLimits(request_limit=6, output_tokens_limit=BUDGET),
    )
    # All required returns must precede the response containing the final choice.
    messages = reply.all_messages()
    last_response = max(
        i for i, message in enumerate(messages) if isinstance(message, ModelResponse)
    )
    final_calls = [
        part for part in messages[last_response].parts if isinstance(part, ToolCallPart)
    ]
    returned = {
        part.tool_name
        for message in messages[:last_response]
        for part in message.parts
        if isinstance(part, ToolReturnPart)
    }
    if len(final_calls) != 1 or complete != required or not required <= returned:
        raise Failure("response_validation", "missing required tool execution")
    try:
        validate_choice(board, reply.output)
    except ValueError as exc:
        raise Failure("response_validation", str(exc)) from exc
    return AgentMoveResult(**reply.output.model_dump())


async def stream(moves, profile, model_factory):
    events = asyncio.Queue()

    async def produce():
        try:
            try:
                board = position(moves)
            except ValueError as exc:
                raise Failure("invalid_history", str(exc)) from exc
            async with asyncio.timeout(TIMEOUT):
                terminal = await choose(board, events, profile, model_factory)
        except Exception as exc:
            terminal = diagnose(exc)
        events.put_nowait(terminal)

    worker = asyncio.create_task(produce())
    try:
        while True:
            event = await events.get()
            yield event.model_dump_json() + "\n"
            if event.event != "tool":
                break
    finally:
        worker.cancel()
        await asyncio.gather(worker, return_exceptions=True)


class TurnResponse(StreamingResponse):
    """Watch for disconnect even while the next provider response is pending."""

    async def __call__(self, scope, receive, send):
        async def send_until_closed():
            try:
                await self.stream_response(send)
            except OSError:
                # ASGI 2.4 signals a closed connection by raising from send.
                return

        async with aclosing(self.body_iterator), asyncio.TaskGroup() as group:
            listener = group.create_task(self.listen_for_disconnect(receive))
            sender = group.create_task(send_until_closed())
            try:
                await asyncio.wait(
                    (listener, sender), return_when=asyncio.FIRST_COMPLETED
                )
            finally:
                listener.cancel()
                sender.cancel()


@app.exception_handler(RequestValidationError)
async def invalid_body(request, exc):
    return JSONResponse({"detail": "Invalid request"}, status_code=422)


@app.exception_handler(StarletteHTTPException)
async def invalid_encoding(request, exc):
    if exc.status_code == 400 and exc.detail == "There was an error parsing the body":
        return await invalid_body(request, exc)
    return await http_exception_handler(request, exc)


def profile_for(agent_id):
    if agent_id not in PROFILES:
        raise HTTPException(404)
    return PROFILES[agent_id]


def public(profile):
    return AgentInfo(**{key: profile[key] for key in AgentInfo.model_fields})


@app.get("/agents", response_model=list[AgentInfo])
async def agents():
    return JSONResponse(
        [public(p).model_dump() for p in PROFILES.values()],
        headers={"Cache-Control": "no-store"},
    )


@app.get("/agents/{agent_id}", response_model=AgentInfo)
async def agent_info(agent_id: str):
    return JSONResponse(
        public(profile_for(agent_id)).model_dump(),
        headers={"Cache-Control": "no-store"},
    )


def model_factory():
    return configured_model


@app.post(
    "/agent/{agent_id}/move",
    response_class=StreamingResponse,
    response_model=None,
    responses={200: {"content": {"application/x-ndjson": {}}}},
)
async def agent_move(
    agent_id: str, request: AgentMoveRequest, factory=Depends(model_factory)
):
    return TurnResponse(
        stream(request.moves, profile_for(agent_id), factory),
        media_type="application/x-ndjson",
        headers={"Cache-Control": "no-store"},
    )
