"""One stateless Agent turn. Only tool lifecycles and the final event go on the wire."""

import asyncio
import json
import logging
import os
import re
from pathlib import Path

import chess.engine
from pydantic import ValidationError
from pydantic_ai import Agent, RunContext, exceptions
from pydantic_ai.usage import RunUsage, UsageLimits
from starlette.applications import Starlette
from starlette.responses import JSONResponse, StreamingResponse
from starlette.routing import Route

from chesscape.provider import play_model
from chesscape.events import AgentMoveError, AgentMoveRequest, AgentMoveResult, AgentToolAction, Reply


PROFILE_PATH = Path(__file__).resolve().parents[1] / "docs/design/assets/agents/profiles.json"
PROFILES = {p["id"]: p for p in json.loads(PROFILE_PATH.read_text())}
ENGINE = {
    "rivet": (6, 2), "juno": (6, 2), "flint": (6, 2), "nyx": (6, 2),
    "sable": (10, 3), "cipher": (10, 3), "vesper": (14, 3), "axiom": (14, 3),
}
REQUESTS, TOKENS, TIMEOUT = 6, 16384, 180
PROMPT = """Play chess in character using the supplied profile.
Call each available tool once, then choose your own move from all legal moves.
In about, express one fact from the supplied pre-reply board facts in your own profile voice.
Describe what happened or what is on the board now in one brief sentence (at most 240 characters).
Use only the supplied facts for this sentence. Empty direct defenders means no piece directly
guards the arrival square. Do not infer indirect support, future abilities or possible replies.
Never disclose plans, candidate moves, the intended move, variations, tool data or private
reasoning in commentary. Use plain prose without move notation."""
MOVE_NOTATION = re.compile(r"\b(?:[a-h][1-8][a-h][1-8][qrbn]?|[KQRBN][a-h1-8]?x?[a-h][1-8]|[a-h]x[a-h][1-8]|O-O(?:-O)?)\b")


DISCLOSURE = re.compile(
    r"\b(stockfish|legal_moves|centipawns?|principal variation|candidate moves?|"
    r"my plan|I (?:plan|intend) to|I(?: will|[’']ll) (?:move|play|capture|take|push|attack))\b"
    r"|\b(?:\d+\.(?:\.\.)?\s*|[a-h][1-8]\s+)[a-h][1-8]\b"
    r"|(?:\.{3}|…)\s*[a-h][1-8]\b|\b0-0(?:-0)?\b"
    r"|\b(?:can|could|may|might|should|will|would|I[’']ll) (?:now |still |also |easily )?"
    r"(?:contest|challenge|counter|strike|push|move|play|attack|capture|take|advance|answer|respond|develop)\b"
    r"|\b(?:indirect(?:ly)? (?:support\w*|defen[cds]\w*)|(?:support|defend)\w*(?: \w+){0,3} indirectly)\b"
    r"|[<>`]|\b[a-h][1-8](?:=[QRBN]|[+#])|^\s*[a-h][1-8][.!]?\s*$", re.I)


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


def finished(board):
    return board.is_game_over() or board.is_repetition(3) or board.halfmove_clock >= 100


def replay(history):
    board = chess.Board()
    for uci in history:
        if finished(board) or uci not in {m.uci() for m in board.legal_moves}:
            raise Failure("history", "illegal UCI history")
        board.push_uci(uci)
    if finished(board):
        raise Failure("history", "game over")
    return board


def board_facts(board):
    if not board.move_stack:
        return {"last_move": None, "position": "All pieces are on their starting squares."}
    move = board.peek()
    color = not board.turn
    piece = board.piece_type_at(move.to_square)

    def pieces_on(squares):
        return [f"{chess.piece_name(board.piece_type_at(sq))} on {chess.square_name(sq)}"
                for sq in squares]

    return {
        "last_move": {"color": chess.COLOR_NAMES[color], "from": chess.square_name(move.from_square),
                      "to": chess.square_name(move.to_square), "piece_now": chess.piece_name(piece)},
        "direct_defenders_of_arrival": pieces_on(board.attackers(color, move.to_square)),
        "direct_attackers_of_arrival": pieces_on(board.attackers(board.turn, move.to_square)),
        "central_squares_attacked_by_moved_piece": [
            chess.square_name(sq) for sq in board.attacks(move.to_square) & chess.SquareSet(chess.BB_CENTER)
        ],
    }


async def analyse(board, depth, count):
    # Keep provider credentials out of the engine process.
    transport, engine = await chess.engine.popen_uci("/usr/games/stockfish", env={})
    try:
        lines = await engine.analyse(board, chess.engine.Limit(depth=depth), multipv=count)
        return [{"uci": line["pv"][0].uci(), "score": str(line["score"].pov(board.turn))}
                for line in lines]
    finally:
        transport.close()
        await engine.returncode


def budget(ctx: RunContext):
    remaining = TOKENS - ctx.usage.output_tokens
    if remaining <= 0:
        raise Failure("budget", "output tokens exhausted")
    return {"max_tokens": remaining}


async def choose(model, board, queue, usage, profile):
    started = set()
    complete = set()

    def action(name, status):
        if status == "started":
            if name in started:
                raise Failure("validation", "duplicate tool call")
            started.add(name)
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
                lines = await analyse(board, *ENGINE[profile["id"]])
            if not lines:
                raise Failure("tool", "empty analysis")
        except Exception as exc:
            raise Failure("tool", "stockfish analysis failed") from exc
        action("stockfish", "complete")
        return lines

    tools = [legal_moves]
    if profile["id"] in ENGINE:
        tools.append(stockfish)
    instructions = PROMPT + "\n" + json.dumps({k: profile[k] for k in (
        "name", "elo", "personality", "voice", "tactics", "strategy", "weakness", "commentary")})
    instructions += "\nPre-reply board facts: " + json.dumps(board_facts(board))
    required = {tool.__name__ for tool in tools}
    ready_at_request_start = False

    def request_settings(ctx: RunContext):
        nonlocal ready_at_request_start
        ready_at_request_start = complete == required
        return budget(ctx)

    agent = Agent(model, tools=tools, output_type=Reply,
                  model_settings=request_settings, instructions=instructions, retries=0)
    history = " ".join(m.uci() for m in board.move_stack)
    result = await agent.run(
        f"Current FEN {board.fen()}. History {history}.",
        usage=usage, usage_limits=UsageLimits(request_limit=REQUESTS, output_tokens_limit=TOKENS),
    )
    if not ready_at_request_start:
        raise Failure("validation", "required tool results must reach the model")
    move, about = result.output.move, result.output.about.strip()
    if move not in {m.uci() for m in board.legal_moves}:
        raise Failure("validation", "illegal UCI reply")
    if not any(ch.isalpha() for ch in about) or len(about) > 240:
        raise Failure("validation", "empty or excessive commentary")
    if MOVE_NOTATION.search(about) or DISCLOSURE.search(about) or not about.isprintable():
        raise Failure("validation", "invalid commentary")
    return AgentMoveResult(move=move, about=about)


def configured_model():
    return play_model(*configuration())


async def turn(raw, queue, profile, model_factory):
    usage = RunUsage()
    try:
        try:
            request = AgentMoveRequest.model_validate_json(raw)
        except ValidationError as exc:
            raise Failure("history", "expected moves array of strings") from exc
        board = replay(request.moves)
        async with asyncio.timeout(TIMEOUT):
            async with model_factory() as model:
                terminal = await choose(model, board, queue, usage, profile)
        details = {"status": "success"}
    except Exception as exc:
        details = diagnose(exc)
        terminal = AgentMoveError(category=details["category"])
    print(json.dumps(dict(details, requests=usage.requests, output_tokens=usage.output_tokens,
                          tool_calls=usage.tool_calls)))
    queue.put_nowait(terminal)


async def stream(raw, profile, model_factory):
    queue = asyncio.Queue()
    task = asyncio.create_task(turn(raw, queue, profile, model_factory))
    try:
        while True:
            event = await queue.get()
            yield event.model_dump_json() + "\n"
            if event.event != "tool":
                return
    finally:
        task.cancel()
        await asyncio.gather(task, return_exceptions=True)


def public(profile):
    return {k: profile[k] for k in ("id", "intro", "name", "elo", "about")}


async def move(request):
    profile = PROFILES.get(request.path_params["agent_id"])
    if profile is None:
        return JSONResponse({"detail": "Unknown Agent"}, status_code=404)
    media_type = request.headers.get("content-type", "").partition(";")[0].strip().lower()
    if media_type != "application/json":
        return JSONResponse({"detail": "Expected application/json"}, status_code=415)
    events = stream(await request.body(), profile, request.app.state.model_factory)
    return StreamingResponse(events, media_type="application/x-ndjson")


async def roster(request):
    return JSONResponse([public(p) for p in PROFILES.values()])


async def profile(request):
    profile = PROFILES.get(request.path_params["agent_id"])
    if profile is None:
        return JSONResponse({"detail": "Unknown Agent"}, status_code=404)
    return JSONResponse(public(profile))


def create_app(model_factory=configured_model):
    app = Starlette(routes=[
        Route("/agents", roster), Route("/agents/{agent_id}", profile),
        Route("/agent/{agent_id}/move", move, methods=["POST"]),
    ])
    app.state.model_factory = model_factory
    return app


logging.disable(logging.CRITICAL)
app = create_app()
