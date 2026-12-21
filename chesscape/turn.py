"""Request-local Agent decisions. Only verified results and tool activity are public."""
import asyncio
import logging
import os
from time import monotonic

import chess
import chess.engine
from pydantic import BaseModel, ValidationError
from pydantic_ai import Agent, Tool, exceptions as ai
from pydantic_ai.messages import ToolCallPart
from pydantic_ai.usage import RunUsage, UsageLimits

from .observations import Focus, observe
from .provider import create_model

SECONDS, REQUESTS, TOKENS = 300, 8, 8192
TIERS = {
    **dict.fromkeys(("pip", "patch", "kite"), (3, 1)),
    **dict.fromkeys(("mica", "rivet", "juno"), (6, 1)),
    **dict.fromkeys(("flint", "nyx", "sable"), (9, 2)),
    **dict.fromkeys(("cipher", "vesper", "axiom"), (12, 3)),
}
KEYS = {"openai": "OPENAI_API_KEY", "anthropic": "ANTHROPIC_API_KEY"}
# SDK debug and engine protocol logs can contain complete request bodies.
for namespace in ("openai", "anthropic", "httpx", "httpx2", "httpcore", "httpcore2",
                  "pydantic_ai", "chess.engine"):
    logger = logging.getLogger(namespace)
    logger.addHandler(logging.NullHandler())
    logger.propagate = False
LOG = logging.getLogger(__name__)


class Choice(BaseModel, strict=True, extra="forbid"):
    move: str
    focus: Focus


class TurnFailure(Exception):
    def __init__(self, category):
        self.category = category
        super().__init__(category)


def configured_model():
    provider, _, name = os.getenv("CHESSCAPE_MODEL", "").partition(":")
    if provider not in KEYS or not name.strip() or ":" in name:
        raise TurnFailure("invalid_model_configuration")
    if not os.getenv(KEYS[provider], "").strip():
        raise TurnFailure("missing_provider_key")
    try:
        return create_model(provider, name, os.getenv("CHESSCAPE_EFFORT") or None)
    except Exception:
        pass
    raise TurnFailure("invalid_provider_configuration")


async def analyse(board, agent_id):
    depth, count = TIERS[agent_id]
    transport, engine = await chess.engine.popen_uci("/usr/games/stockfish", env={})
    try:
        lines = await engine.analyse(board, chess.engine.Limit(depth=depth), multipv=count)
        await engine.quit()

        def score(line):
            return line["score"].pov(board.turn).score(mate_score=100000)
        if count == 1:
            return {"score_cp": score(lines[0])}
        return {"scores_cp": {line["pv"][0].uci(): score(line) for line in lines}}
    finally:
        transport.close()
        await asyncio.shield(engine.returncode)


async def choose(profile, board, on_action, usage, deadline):
    started = set()
    completed = set()

    def action(tool, status):
        if status == "started":
            if tool in started:
                raise TurnFailure("repeated_tool")
            started.add(tool)
        else:
            completed.add(tool)
        on_action(dict(event="tool", tool=tool, status=status))

    async def legal_moves() -> list[str]:
        """Return every legal UCI move in the current position."""
        action("legal_moves", "started")
        moves = [m.uci() for m in board.legal_moves]
        action("legal_moves", "complete")
        return moves

    async def stockfish() -> dict:
        """Assess this position from the moving side's perspective."""
        action("stockfish", "started")
        try:
            result = await analyse(board, profile["id"])
        except Exception:
            raise TurnFailure("stockfish_execution") from None
        action("stockfish", "complete")
        return result

    def settings(ctx):
        tokens = TOKENS - ctx.usage.output_tokens
        seconds = deadline - monotonic()
        if seconds <= 0:
            raise TimeoutError
        if tokens <= 0:
            raise TurnFailure("usage_limit")
        return {"max_tokens": tokens, "timeout": seconds, "max_retries": 0}

    prompt = (
        f"Play as {profile['name']}, target Elo {profile['elo']}. {profile['personality']} "
        f"Tactics: {profile['tactics']} Strategy: {profile['strategy']} Weakness: {profile['weakness']} "
        f"Side: {chess.COLOR_NAMES[board.turn]}. FEN: {board.fen()}. "
        f"History: {' '.join(m.uci() for m in board.move_stack)}. "
        "Call legal_moves and stockfish exactly once each. Read both results, then choose "
        "one legal UCI move in character and a focus for an observation about the resulting board. "
        "Prefer a concrete relationship that your character would notice now: pressure by the moved piece, "
        "a capture, check, a developing minor piece, the king's shelter or a recent opponent move. "
        "Use movement when a more specific focus does not fit."
    )
    agent = Agent(configured_model(), output_type=Choice, retries=0, end_strategy="early",
                  tools=[Tool(legal_moves, sequential=True), Tool(stockfish, sequential=True)])
    run = await agent.run(prompt, usage=usage, model_settings=settings,
                          usage_limits=UsageLimits(request_limit=REQUESTS, output_tokens_limit=TOKENS))
    if completed != {"legal_moves", "stockfish"}:
        raise TurnFailure("missing_tool")
    if sum(isinstance(part, ToolCallPart) for part in run.response.parts) != 1:
        raise TurnFailure("response_validation")
    reply = run.output
    if reply.move not in {m.uci() for m in board.legal_moves}:
        raise TurnFailure("illegal_move")
    return dict(move=reply.move, about=observe(profile["id"], board, chess.Move.from_uci(reply.move), reply.focus))


CODE_CATEGORIES = {
    **dict.fromkeys(("invalid_api_key", "authentication_error"), "authentication"),
    "permission_error": "authorization",
    **dict.fromkeys(("rate_limit_exceeded", "rate_limit_error", "insufficient_quota"), "rate_limit"),
    **dict.fromkeys(("model_not_found", "not_found_error", "overloaded_error", "server_error"), "model_unavailable"),
    **dict.fromkeys(("invalid_request_error", "unsupported_parameter", "unsupported_value",
                     "invalid_function_parameters", "invalid_json_schema"), "parameter_or_schema"),
}
STATUS = {400: "parameter_or_schema", 401: "authentication", 403: "authorization",
          404: "model_unavailable", 422: "parameter_or_schema", 429: "rate_limit",
          500: "model_unavailable", 502: "model_unavailable", 503: "model_unavailable",
          504: "timeout", 529: "model_unavailable"}
CATEGORIES = set(STATUS.values()) | {
    "invalid_model_configuration", "missing_provider_key", "invalid_provider_configuration",
    "usage_limit", "stockfish_execution", "repeated_tool", "missing_tool", "illegal_move",
    "network", "response_validation", "application", "provider",
}
CAUSES = (TimeoutError, ai.ModelTimeoutError, ai.ModelRequestTimeout, ai.ModelConnectionError,
          ai.UsageLimitExceeded, ai.UnexpectedModelBehavior, ValidationError, ai.ModelHTTPError,
          ai.UserError, ValueError, TurnFailure)


def diagnostic(exc):
    status = getattr(exc, "status_code", None)
    status = status if type(status) is int and status in STATUS else None
    codes = (getattr(exc, "provider_error_code", None), getattr(exc, "provider_error_type", None))
    code = next((c for c in codes if isinstance(c, str) and c in CODE_CATEGORIES), None)
    if isinstance(exc, TurnFailure) and exc.category in CATEGORIES:
        category = exc.category
    elif isinstance(exc, (TimeoutError, ai.ModelTimeoutError, ai.ModelRequestTimeout)):
        category = "timeout"
    elif isinstance(exc, ai.ModelConnectionError):
        category = "network"
    elif isinstance(exc, ai.UsageLimitExceeded):
        category = "usage_limit"
    elif isinstance(exc, (ai.UnexpectedModelBehavior, ValidationError)):
        category = "response_validation"
    elif isinstance(exc, ai.UserError):
        category = "parameter_or_schema"
    elif status is not None:
        category = STATUS[status]
    elif isinstance(exc, ai.ModelAPIError):
        category = CODE_CATEGORIES.get(code, "provider")
    else:
        category = "application"
    causes = []
    while exc and len(causes) < 5:
        causes.append(type(exc).__name__ if type(exc) in CAUSES else "other")
        exc = exc.__cause__ or exc.__context__
    return dict(category=category, causes=causes, status=status,
                provider_code=code)


async def run_turn(profile, board, on_action):
    start = monotonic()
    usage = RunUsage()
    try:
        async with asyncio.timeout(SECONDS):
            return await choose(profile, board, on_action, usage, start + SECONDS)
    except Exception as exc:
        safe = diagnostic(exc)
        LOG.warning("Agent turn failure %s", safe)
    finally:
        LOG.info("Agent turn seconds=%.3f requests=%d input_tokens=%d cached_tokens=%d output_tokens=%d",
                 monotonic() - start, usage.requests, usage.input_tokens, usage.cache_read_tokens, usage.output_tokens)
    raise TurnFailure(safe["category"])
