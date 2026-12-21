"""One stateless Agent turn with two private tools."""

import asyncio
import logging
import os

import chess.engine
from fastapi import FastAPI, HTTPException
from fastapi.responses import StreamingResponse
from pydantic import ValidationError
from pydantic_ai import Agent, UsageLimits, exceptions

from backend.agent_model import agent_model
from protocol import (
    AgentMoveError, AgentMoveRequest, AgentMoveResult, AgentToolAction, Choice,
    position, validate_choice,
)

app = FastAPI()
BUDGET = 16_384
TIMEOUT = 300
INSTRUCTIONS = """Play as Rivet, a practical, good-humored chess opponent targeting
1400 Elo. Favor material and straightforward exchanges. Call legal_moves and
stockfish exactly once each. Wait for both results, then choose your own single
legal UCI move. In about, briefly observe the CURRENT position or the recent move
in character (up to 240 characters). No square names or move notation. Never
disclose proposed moves, variations, plans, tool data or private reasoning."""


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


def diagnose(exc):
    # Never print an exception message, body, request, header or traceback.
    status = getattr(exc, "status_code", None)
    category = {
        400: "parameters_or_tool_schema", 401: "authentication", 403: "authorization",
        404: "model_unavailable", 408: "timeout", 422: "parameters_or_tool_schema",
        429: "rate_limit", 503: "model_unavailable", 504: "timeout",
    }.get(status, "provider" if status else "application")
    evidence = []
    cause = exc
    while cause and len(evidence) < 10:
        evidence.append(type(cause).__name__)
        if isinstance(cause, Failure):
            category, reason = cause.args
            evidence.append(reason)
        elif isinstance(cause, (TimeoutError, exceptions.RunTimedOut, exceptions.ModelTimeoutError)):
            category = "timeout"
        elif isinstance(cause, exceptions.ModelConnectionError):
            category = "connectivity"
        elif isinstance(cause, exceptions.UsageLimitExceeded):
            category = "usage_limit"
        elif isinstance(cause, exceptions.UserError):
            category = "configuration"
        elif isinstance(cause, (exceptions.UnexpectedModelBehavior, ValidationError)):
            category = "response_validation"
            if isinstance(cause, ValidationError):
                evidence.extend(e["type"] for e in cause.errors(include_input=False)[:3])
        code = getattr(cause, "provider_error_code", None) or getattr(cause, "code", None)
        if code in (
            "invalid_api_key", "insufficient_quota", "rate_limit_exceeded", "model_not_found",
            "unsupported_parameter", "invalid_function_parameters", "invalid_json_schema",
            "unsupported_value", "invalid_request_error", "permission_denied", "server_error",
        ):
            evidence.append(code)
        cause = cause.__cause__ or cause.__context__
    logging.error("Agent turn %s HTTP=%s details=%s", category, status, evidence)
    return AgentMoveError(category=category)


def settings(ctx):
    # UsageLimits checks after receipt. Also bound each request before sending.
    remaining = BUDGET - ctx.usage.output_tokens
    if remaining <= 0:
        raise Failure("usage_limit", "output tokens exhausted")
    return {"timeout": TIMEOUT, "max_tokens": remaining, "max_retries": 0}


async def choose(board, events):
    agent = Agent(configured_model(), output_type=Choice, instructions=INSTRUCTIONS,
                  model_settings=settings, retries=0)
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

    @agent.tool_plain
    async def stockfish() -> list[dict]:
        """Compare short Stockfish evaluations from the side to move."""
        report("stockfish", "started")
        try:
            transport, engine = await chess.engine.popen_uci("/usr/games/stockfish", env={})
            try:
                lines = await engine.analyse(board, chess.engine.Limit(depth=8), multipv=3)
                scores = [{"move": line["pv"][0].uci(),
                           "score": str(line["score"].pov(board.turn))} for line in lines]
            finally:
                transport.close()
        except Exception as exc:
            raise Failure("tool_execution", "Stockfish analysis failed") from exc
        report("stockfish", "complete")
        return scores

    moves = [m.uci() for m in board.move_stack]
    reply = await agent.run(
        f"Moves from the start {moves}. Current FEN {board.fen()}",
        usage_limits=UsageLimits(request_limit=6, output_tokens_limit=BUDGET),
    )
    if complete != {"legal_moves", "stockfish"}:
        raise Failure("response_validation", "missing required tool execution")
    try:
        validate_choice(board, reply.output)
    except ValueError as exc:
        raise Failure("response_validation", str(exc)) from exc
    return AgentMoveResult(**reply.output.model_dump())


async def stream(moves):
    events = asyncio.Queue()

    async def produce():
        try:
            try:
                board = position(moves)
            except ValueError as exc:
                raise Failure("invalid_history", str(exc)) from exc
            async with asyncio.timeout(TIMEOUT):
                terminal = await choose(board, events)
        except Exception as exc:
            terminal = diagnose(exc)
        events.put_nowait(terminal)

    async with asyncio.TaskGroup() as group:
        worker = group.create_task(produce())
        try:
            while True:
                event = await events.get()
                yield event.model_dump_json() + "\n"
                if event.event != "tool":
                    break
        finally:
            worker.cancel()


@app.get("/health")
async def health():
    return {"reachable": True}


@app.post("/agent/{agent_id}/move")
async def agent_move(agent_id: str, request: AgentMoveRequest):
    if agent_id != "rivet":
        raise HTTPException(404)
    return StreamingResponse(stream(request.moves), media_type="application/x-ndjson")
