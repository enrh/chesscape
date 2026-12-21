"""One stateless Agent turn. Only the tools write activity to the client."""

import asyncio
import logging
import os
import re
import warnings

import chess
import chess.engine
from aiohttp import web
from pydantic import ValidationError
from pydantic_ai import Agent, ModelRetry
from pydantic_ai.exceptions import UnexpectedModelBehavior, UsageLimitExceeded
from pydantic_ai.usage import UsageLimits

from backend.provider import agent_model
from wire import Action, Choice, Error, History, Rejected, Result

TIMEOUT, REQUESTS, TOKENS = 300, 8, 32768
ENGINE = "/usr/games/stockfish"


def configured_model():
    provider, _, name = os.getenv("CHESSCAPE_MODEL", "").partition(":")
    effort = os.getenv("CHESSCAPE_EFFORT") or None
    if provider not in ("openai", "anthropic") or not re.fullmatch(r"[\w.:-]+", name):
        raise Rejected("invalid_model")
    if effort and not re.fullmatch(r"[\w-]+", effort):
        raise Rejected("invalid_effort")
    if not os.getenv(provider.upper() + "_API_KEY", "").strip():
        raise Rejected("missing_key")
    if not os.access(ENGINE, os.X_OK):
        raise Rejected("missing_engine")
    try:
        return agent_model(provider, name, effort)
    except Exception as cause:
        raise Rejected("provider_configuration") from cause


def settings(ctx):
    # Only our commentary validator may spend the output retry.
    for message in ctx.messages[-1:]:
        for part in message.parts:
            if (retry := getattr(part, "retry", None)) and retry.cause != "model_retry":
                raise Rejected("validation")
    remaining = TOKENS - ctx.usage.output_tokens
    if remaining <= 0 or ctx.usage.unmeasured_requests:
        raise Rejected("token_budget")
    return {"max_tokens": remaining, "timeout": TIMEOUT, "max_retries": 0}


async def analyse(board):
    transport, engine = await chess.engine.popen_uci(ENGINE, env={})
    try:
        info = await engine.analyse(board, chess.engine.Limit(depth=5))
        await engine.quit()
        return {"score": str(info["score"].relative), "suggestion": info["pv"][0].uci()}
    finally:
        transport.close()


def commentary_facts(board):
    pip = chess.COLOR_NAMES[board.turn].title()
    opponent = chess.COLOR_NAMES[not board.turn].title()
    facts = (
        f"Position before Pip's reply. Pip plays {pip} and speaks in first person "
        f"('my' means {pip}). The opponent plays {opponent} ('your' means {opponent}). "
    )
    if not board.move_stack:
        return facts + "Starting position. No previous move."
    last = board.peek()
    piece = chess.piece_name(board.piece_type_at(last.to_square))
    targets = [
        f"Pip's {pip} {chess.piece_name(board.piece_type_at(sq))}"
        for sq in board.attacks(last.to_square) if board.color_at(sq) == board.turn
    ]
    return (
        facts + f"The opponent's {opponent} {piece} that just moved "
        f"directly attacks {', '.join(targets) or 'none of Pip’s pieces'}."
    )


async def choose(model, board, emit):
    agent = Agent(model, output_type=Choice, model_settings=settings,
                  retries={"tools": 0, "output": 1})
    done = set()
    selected_move = None

    @agent.output_validator
    async def validate(choice: Choice) -> Choice:
        nonlocal selected_move
        if done != {"legal_moves", "stockfish"}:
            raise Rejected("missing_tool")
        if selected_move and choice.move != selected_move:
            raise Rejected("changed_move")
        try:
            choice.check(board)
        except Rejected as error:
            if selected_move or error.args[0] != "possible_disclosure":
                raise
            selected_move = choice.move
            raise ModelRetry(
                "Keep the same move. Rewrite only about in everyday words. "
                "Describe the position before your reply without square names, "
                "notation, plans or analysis. Do not call the chess tools again."
            ) from None
        return choice

    async def run_tool(name, function):
        if name in done:
            raise Rejected("duplicate_tool")
        await emit(Action(event="tool", tool=name, status="started"))
        try:
            value = await function(board)
        except Exception as cause:
            raise Rejected("tool_execution") from cause
        done.add(name)
        await emit(Action(event="tool", tool=name, status="complete"))
        return value

    @agent.tool_plain(sequential=True)
    async def legal_moves() -> list[str]:
        """List the legal UCI moves for the current side."""
        async def options(position):
            return [m.uci() for m in position.legal_moves]
        return await run_tool("legal_moves", options)

    @agent.tool_plain(sequential=True)
    async def stockfish() -> dict:
        """Get shallow analysis from the current side's perspective."""
        return await run_tool("stockfish", analyse)

    reply = await agent.run(
        "You are Pip, an enthusiastic, impulsive beginner who loves attacking. "
        "Call legal_moves and stockfish each exactly once before answering. "
        "Use the results privately and select your own legal UCI move. "
        f"FEN {board.fen()}. Pip in check: {board.is_check()}. "
        "Speak in Pip's voice to your opponent. In about, give one brief, concrete "
        "observation about the current position or effect of their last move "
        "(under 180 characters). Use plain English without coordinates, notation, "
        "analysis, scores, tools, private reasoning, plans, candidate moves or "
        "future variations. Ground the observation in these current board facts. "
        f"{commentary_facts(board)}",
        usage_limits=UsageLimits(request_limit=REQUESTS, tool_calls_limit=2,
                                 output_tokens_limit=TOKENS),
    )
    if reply.usage.unmeasured_requests:
        raise Rejected("unmeasured_usage")
    print(f"completed requests={reply.usage.requests} output_tokens={reply.usage.output_tokens}")
    return Result(event="result", **reply.output.model_dump())


def diagnose(exc):
    # Never stringify SDK errors, request data, headers or validation inputs.
    chain = []
    while exc is not None and len(chain) < 8:
        chain.append(exc)
        exc = exc.__cause__ or exc.__context__
    names = [type(e).__name__ for e in chain]
    status = next((s for e in chain if isinstance(s := getattr(e, "status_code", None), int)), None)
    category = {401: "authentication", 403: "authorization", 404: "model_unavailable",
                408: "timeout", 429: "rate_limit", 503: "provider_unavailable"}.get(status)
    codes = {
        "unsupported_parameter": "parameter", "unsupported_value": "parameter",
        "invalid_function_parameters": "tool_schema", "invalid_json_schema": "tool_schema",
        "invalid_api_key": "authentication", "model_not_found": "model_unavailable",
        "rate_limit_exceeded": "rate_limit", "insufficient_quota": "quota",
    }
    code = None
    for cause in chain:
        body = getattr(cause, "body", None)
        details = body.get("error", body) if isinstance(body, dict) else {}
        if not isinstance(details, dict):
            details = {}
        candidate = getattr(cause, "provider_error_code", None) or details.get("code")
        if isinstance(candidate, str) and candidate in codes:
            code = candidate
            break
        if status in (400, 422) and isinstance(param := details.get("param"), str):
            category = "tool_schema" if param.startswith("tools") else "parameter"
    if code:
        category = codes[code]
    elif isinstance(chain[0], Rejected):
        category = chain[0].args[0]
    elif any("Timeout" in n for n in names):
        category = "timeout"
    elif any("Connection" in n or "ConnectError" in n for n in names):
        category = "connectivity"
    elif isinstance(chain[0], UsageLimitExceeded):
        category = "usage_limit"
    elif isinstance(chain[0], (ValidationError, UnexpectedModelBehavior)):
        category = "validation"
    category = category or ("provider" if status else "application")
    reasons = []
    for cause in chain:
        if isinstance(cause, ValidationError):
            for error in cause.errors(include_input=False)[:4]:
                field = next((v for v in error["loc"] if v in ("move", "about")), "output")
                if error["type"] in ("string_type", "extra_forbidden", "missing", "json_invalid"):
                    reasons.append(f"{field}.{error['type']}")
    print(f"{category} causes={'/'.join(names)} http={status} provider_code={code} "
          f"validation={','.join(reasons) or '-'}")
    return category


async def ready(request):
    return web.Response(status=204 if request.app[MODEL] else 503)


async def move(request):
    try:
        board = History.model_validate_json(await request.read()).replay()
    except (ValidationError, Rejected):
        return web.Response(status=400)
    model = request.app[MODEL]
    if not model:
        return web.Response(status=503)
    stream = web.StreamResponse(headers={"Content-Type": "application/x-ndjson"})
    await stream.prepare(request)

    async def emit(event):
        await stream.write((event.model_dump_json() + "\n").encode())

    try:
        async with asyncio.timeout(TIMEOUT):
            terminal = await choose(model, board, emit)
    except Exception as exc:
        terminal = Error(event="error", category=diagnose(exc))
    await emit(terminal)
    return stream


MODEL = web.AppKey("model", object)


def application(model):
    app = web.Application()
    app[MODEL] = model
    app.router.add_get("/ready", ready)
    app.router.add_post("/agent/pip/move", move)
    return app


if __name__ == "__main__":
    logging.disable(logging.CRITICAL)
    warnings.simplefilter("ignore")
    try:
        model = configured_model()
    except Exception as exc:
        diagnose(exc)
        model = None
    web.run_app(application(model), host="0.0.0.0", port=8080, handler_cancellation=True)
