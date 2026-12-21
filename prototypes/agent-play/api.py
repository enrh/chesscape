"""One stateless Agent turn. Only tool lifecycles and the final event go on the wire."""

import asyncio
import json
import logging
import os
import re

import chess.engine
from pydantic import ValidationError
from pydantic_ai import Agent, RunContext, exceptions
from pydantic_ai.usage import RunUsage, UsageLimits
from starlette.applications import Starlette
from starlette.responses import JSONResponse, StreamingResponse
from starlette.routing import Route

from chesscape.provider import play_model
from events import AgentMoveError, AgentMoveRequest, AgentMoveResult, AgentToolAction, Reply


CIPHER = dict(id="cipher", name="Cipher", elo=2150, intro=None,
              about="Methodical and analytical. Looks for complex tactics.")
REQUESTS, TOKENS, TIMEOUT = 6, 16384, 180
PROMPT = """Play chess as Cipher, a methodical, analytical opponent who enjoys tactics.
Call legal_moves and stockfish once each, then choose your own legal UCI move.
In about, give a brief in-character observation grounded in the current position
before your reply. Mention a concrete feature of the board. Use at most 240 characters.
Never disclose candidate moves, the intended move, variations, tool data or private
reasoning in commentary. Use plain prose without move notation."""
MOVE_NOTATION = re.compile(r"\b(?:[a-h][1-8][a-h][1-8][qrbn]?|[KQRBN][a-h1-8]?x?[a-h][1-8]|[a-h]x[a-h][1-8]|O-O(?:-O)?)\b")


class Failure(Exception):
    """Only constant, locally authored diagnostic fields."""

    def __init__(self, category, reason):
        self.category = category
        self.reason = reason


def configuration():
    model = os.getenv("CHESSCAPE_MODEL", "")
    effort = os.getenv("CHESSCAPE_EFFORT") or None
    if not re.fullmatch(r"(openai|anthropic):[\w.:-]+", model):
        raise Failure("configuration", "expected provider:model")
    provider, name = model.split(":", 1)
    if effort not in {None, "none", "minimal", "low", "medium", "high", "xhigh", "max"}:
        raise Failure("configuration", "invalid reasoning effort")
    if not os.getenv(f"{provider.upper()}_API_KEY", "").strip():
        raise Failure("configuration", "missing provider key")
    return provider, name, effort


def diagnose(exc):
    """No exception text, headers, bodies, request objects or arbitrary provider strings."""
    chain = []
    while exc and exc not in chain and len(chain) < 8:
        chain.append(exc)
        exc = exc.__cause__ or exc.__context__
    details = {"causes": [type(e).__name__ for e in chain]}
    for e in chain:
        if isinstance(e, Failure):
            return dict(details, category=e.category, reason=e.reason)
        if isinstance(e, exceptions.ModelFeatureUnsupportedError):
            return dict(details, category="parameter")
        if isinstance(e, exceptions.ModelAPIError):
            status = getattr(e, "status_code", None)
            code = e.provider_error_code or e.provider_error_type
            if status:
                details["http"] = status
            categories = {
                "invalid_api_key": "authentication", "permission_denied": "authorization",
                "rate_limit_exceeded": "rate_limit", "insufficient_quota": "rate_limit",
                "model_not_found": "model_unavailable", "overloaded_error": "model_unavailable",
                "unsupported_parameter": "parameter", "unsupported_value": "parameter",
                "invalid_function_parameters": "tool_schema", "invalid_json_schema": "tool_schema",
                "invalid_request_error": "provider_request",
            }
            if code in categories:
                details["provider_code"] = code
            category = {401: "authentication", 403: "authorization", 404: "model_unavailable",
                        408: "timeout", 429: "rate_limit", 503: "model_unavailable",
                        504: "timeout"}.get(status, categories.get(code, "provider"))
            if isinstance(e, exceptions.ModelTimeoutError):
                category = "timeout"
            elif isinstance(e, exceptions.ModelConnectionError):
                category = "connection"
            elif isinstance(e, exceptions.ModelSchemaTooComplexError):
                category = "tool_schema"
            return dict(details, category=category)
        if isinstance(e, TimeoutError):
            return dict(details, category="timeout")
        if isinstance(e, exceptions.UsageLimitExceeded):
            return dict(details, category="budget")
        if isinstance(e, (exceptions.UnexpectedModelBehavior, ValidationError)):
            return dict(details, category="validation", reason="invalid structured reply or tool arguments")
    return dict(details, category="application")


def replay(history):
    board = chess.Board()
    for uci in history:
        if board.is_game_over() or uci not in {m.uci() for m in board.legal_moves}:
            raise Failure("history", "illegal UCI history")
        board.push_uci(uci)
    if board.is_game_over():
        raise Failure("history", "game over")
    return board


async def analyse(board):
    # Keep provider credentials out of the engine process.
    transport, engine = await chess.engine.popen_uci("/usr/games/stockfish", env={})
    try:
        lines = await engine.analyse(board, chess.engine.Limit(depth=10), multipv=3)
        return [{"uci": line["pv"][0].uci(), "score": str(line["score"].pov(board.turn))}
                for line in lines]
    finally:
        transport.close()


def budget(ctx: RunContext):
    remaining = TOKENS - ctx.usage.output_tokens
    if remaining <= 0:
        raise Failure("budget", "output tokens exhausted")
    return {"max_tokens": remaining}


async def choose(model, board, queue, usage):
    complete = set()

    def action(name, status):
        queue.put_nowait(AgentToolAction(tool=name, status=status))
        if status == "complete":
            complete.add(name)

    async def legal_moves() -> list[str]:
        """Return legal UCI moves for the current player."""
        action("legal_moves", "started")
        choices = [m.uci() for m in board.legal_moves]
        action("legal_moves", "complete")
        return choices

    async def stockfish() -> list[dict]:
        """Return shallow Stockfish suggestions scored for the current player."""
        action("stockfish", "started")
        try:
            async with asyncio.timeout(15):
                lines = await analyse(board)
            if not lines:
                raise Failure("tool", "empty analysis")
        except Exception as exc:
            raise Failure("tool", "stockfish analysis failed") from exc
        action("stockfish", "complete")
        return lines

    agent = Agent(model, tools=[legal_moves, stockfish], output_type=Reply,
                  model_settings=budget, instructions=PROMPT, retries=0)
    history = " ".join(m.uci() for m in board.move_stack)
    result = await agent.run(
        f"Current FEN {board.fen()}. History {history}.",
        usage=usage, usage_limits=UsageLimits(request_limit=REQUESTS, output_tokens_limit=TOKENS),
    )
    if complete != {"legal_moves", "stockfish"}:
        raise Failure("validation", "both tools must complete")
    move, about = result.output.move, result.output.about.strip()
    if move not in {m.uci() for m in board.legal_moves}:
        raise Failure("validation", "illegal UCI reply")
    if not any(ch.isalpha() for ch in about) or len(about) > 240:
        raise Failure("validation", "empty or excessive commentary")
    if MOVE_NOTATION.search(about):
        raise Failure("validation", "move notation in commentary")
    return AgentMoveResult(move=move, about=about)


async def turn(raw, queue):
    usage = RunUsage()
    try:
        try:
            request = AgentMoveRequest.model_validate_json(raw)
        except ValidationError as exc:
            raise Failure("history", "expected moves array of strings") from exc
        board = replay(request.moves)
        async with asyncio.timeout(TIMEOUT):
            async with play_model(*configuration()) as model:
                terminal = await choose(model, board, queue, usage)
        details = {"status": "success"}
    except Exception as exc:
        details = diagnose(exc)
        terminal = AgentMoveError(category=details["category"])
    print(json.dumps(dict(details, requests=usage.requests, output_tokens=usage.output_tokens,
                          tool_calls=usage.tool_calls)))
    queue.put_nowait(terminal)


async def stream(raw):
    queue = asyncio.Queue()
    async with asyncio.TaskGroup() as group:
        task = group.create_task(turn(raw, queue))
        try:
            while True:
                event = await queue.get()
                yield event.model_dump_json() + "\n"
                if event.event != "tool":
                    return
        finally:
            task.cancel()


async def move(request):
    return StreamingResponse(stream(await request.body()), media_type="application/x-ndjson")


async def roster(request):
    return JSONResponse([CIPHER])


async def profile(request):
    return JSONResponse(CIPHER)


# The spike uses a dedicated server process. Emit only the allowlisted diagnostics above.
logging.disable(logging.CRITICAL)
app = Starlette(routes=[
    Route("/agents", roster), Route("/agents/cipher", profile),
    Route("/agent/cipher/move", move, methods=["POST"]),
])
