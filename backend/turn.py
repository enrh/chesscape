"""One stateless Agent turn. Only the tools write activity to the client."""

import json
from contextvars import ContextVar
from functools import partial

import chess
import chess.engine
from pydantic import ValidationError
from pydantic_ai import Agent, ModelRetry
from pydantic_ai.capabilities import Hooks
from pydantic_ai.messages import ModelResponse
from pydantic_ai.exceptions import (ModelOverloadedError, ModelQuotaExceededError,
                                    UnexpectedModelBehavior, UsageLimitExceeded)
from pydantic_ai.usage import UsageLimits

from backend.profiles import PROFILES
from backend.wire import Action, Choice, Rejected, Result, unique_object

TIMEOUT, REQUESTS, TOKENS = 300, 8, 32768


# Each model request grants its provider client a single HTTP transmission.
_send_permit = ContextVar("provider_send_permit", default=None)


async def guard_send(request):
    permit = _send_permit.get()
    if permit is None or not next(permit, False):
        raise Rejected("http_replay")


async def bounded_request(ctx, *, request_context, handler):
    token = _send_permit.set(iter((True,)))
    try:
        response = await handler(request_context)
    finally:
        _send_permit.reset(token)
    calls = response.tool_calls
    if any(call.tool_name == "final_result" for call in calls):
        if len(calls) != 1:
            raise Rejected("validation")
        # Validate before the SDK can select one output or request a schema retry.
        arguments = calls[0].args
        if isinstance(arguments, str):
            try:
                arguments = json.loads(arguments, object_pairs_hook=unique_object)
            except (ValueError, RecursionError):
                raise Rejected("validation") from None
        Choice.model_validate(arguments)
    return response


def settings(ctx):
    # Only our commentary validator may spend the output retry.
    for message in ctx.messages[-1:]:
        for part in message.parts:
            if (retry := getattr(part, "retry", None)) and retry.cause != "model_retry":
                raise Rejected("validation")
    for message in reversed(ctx.messages):
        if isinstance(message, ModelResponse):
            require_usage(message)
            break
    remaining = TOKENS - ctx.usage.output_tokens
    if remaining <= 0 or ctx.usage.unmeasured_requests:
        raise Rejected("token_budget")
    return {"max_tokens": remaining, "timeout": TIMEOUT, "max_retries": 0}


def require_usage(response):
    # A tool call or structured answer requires generated output.
    if response.usage.unmeasured_requests or response.usage.output_tokens <= 0:
        raise Rejected("unmeasured_usage")


async def analyse(board, path, depth, count):
    transport, engine = await chess.engine.popen_uci(str(path), env={})
    try:
        lines = await engine.analyse(board, chess.engine.Limit(depth=depth), multipv=count)
        await engine.quit()
        return [{"score": str(line["score"].relative), "move": line["pv"][0].uci()}
                for line in lines[:count]]
    finally:
        transport.close()


def commentary_facts(board, name):
    own_color = chess.COLOR_NAMES[board.turn].title()
    opponent = chess.COLOR_NAMES[not board.turn].title()
    facts = (
        f"Position before {name}'s reply. {name} plays {own_color} and speaks in first person "
        f"('my' means {own_color}). The opponent plays {opponent} ('your' means {opponent}). "
    )
    if not board.move_stack:
        return facts + "Starting position. No previous move."
    last = board.peek()
    piece = chess.piece_name(board.piece_type_at(last.to_square))
    targets = [
        f"{name}'s {own_color} {chess.piece_name(board.piece_type_at(sq))}"
        for sq in board.attacks(last.to_square) if board.color_at(sq) == board.turn
    ]
    attacked = ", ".join(targets) or f"none of {name}’s pieces"
    return (
        facts + f"The opponent's {opponent} {piece} that just moved "
        f"directly attacks {attacked}."
    )


async def choose(model, board, emit, profile, path):
    name = profile.name
    tier = sorted(PROFILES.values(), key=lambda p: p.elo).index(profile) // 3
    depth, count = 5 + 3 * tier, tier + 1
    agent = Agent(model, output_type=Choice, model_settings=settings,
                  retries={"tools": 0, "output": 1},
                  capabilities=[Hooks(model_request=bounded_request)])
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
    async def stockfish() -> list[dict]:
        """Get shallow analysis from the current side's perspective."""
        return await run_tool("stockfish", partial(analyse, path=path, depth=depth, count=count))

    reply = await agent.run(
        f"You are {name}. Target Elo {profile.elo}. Voice: {profile.voice}. "
        f"Tactics: {profile.tactics}. Strategy: {profile.strategy}. Weakness: {profile.weakness}. "
        "Call legal_moves and stockfish each exactly once before answering. "
        "Use the results privately and select your own legal UCI move. "
        f"Recent moves: {[m.uci() for m in board.move_stack[-6:]]}. FEN {board.fen()}. {name} in check: {board.is_check()}. "
        f"Speak in {name}'s voice to your opponent. In about, give one brief, concrete "
        "observation about the current position or effect of their last move "
        "(under 180 characters). Use plain English without coordinates, notation, "
        "analysis, scores, tools, private reasoning, plans, candidate moves or "
        "future variations. Ground the observation in these current board facts. "
        f"{commentary_facts(board, name)}",
        usage_limits=UsageLimits(request_limit=REQUESTS, tool_calls_limit=2,
                                 output_tokens_limit=TOKENS),
    )
    if reply.usage.unmeasured_requests:
        raise Rejected("unmeasured_usage")
    require_usage(reply.response)
    print(f"completed requests={reply.usage.requests} output_tokens={reply.usage.output_tokens}", flush=True)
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
                402: "quota", 529: "provider_unavailable", 408: "timeout", 429: "rate_limit", 503: "provider_unavailable"}.get(status)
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
    if any(isinstance(e, Rejected) and e.args == ("http_replay",) for e in chain):
        category = "http_replay"
    elif any(isinstance(e, ModelQuotaExceededError) for e in chain):
        category = "quota"
    elif any(isinstance(e, ModelOverloadedError) for e in chain):
        category = "provider_unavailable"
    elif code:
        category = codes[code]
    elif isinstance(chain[0], Rejected):
        allowed = {"validation", "token_budget", "unmeasured_usage", "missing_tool",
                   "changed_move", "illegal_move", "invalid_commentary", "possible_disclosure",
                   "duplicate_tool", "tool_execution", "configuration", "http_replay",
                   "invalid_model", "invalid_effort", "missing_key", "missing_engine"}
        reason = chain[0].args[0] if chain[0].args else None
        category = reason if isinstance(reason, str) and reason in allowed else "application"
    elif any("Timeout" in n for n in names):
        category = "timeout"
    elif any("Connection" in n or "ConnectError" in n for n in names):
        category = "connectivity"
    elif isinstance(chain[0], UsageLimitExceeded):
        category = "usage_limit"
    elif isinstance(chain[0], (ValidationError, UnexpectedModelBehavior)):
        category = "validation"
    category = category or ("provider" if status else "application")
    known_names = {"Rejected", "ValidationError", "UnexpectedModelBehavior", "UsageLimitExceeded",
                   "ModelHTTPError", "ModelQuotaExceededError", "ModelOverloadedError", "RuntimeError",
                   "ValueError", "TimeoutError", "APIStatusError", "BadRequestError", "ConnectError",
                   "APIConnectionError", "PermissionError", "EngineTerminatedError"}
    causes = "/".join(name if name in known_names else "other" for name in names)
    reasons = []
    for cause in chain:
        if isinstance(cause, ValidationError):
            for error in cause.errors(include_input=False, include_context=False)[:4]:
                field = next((v for v in error["loc"] if v in ("move", "about")), "output")
                if error["type"] in ("string_type", "extra_forbidden", "missing", "json_invalid"):
                    reasons.append(f"{field}.{error['type']}")
    print(f"failure category={category} causes={causes} http={status} provider_code={code} "
          f"validation={','.join(reasons) or '-'}", flush=True)
    return category
