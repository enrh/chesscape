"""Two-opponent Agent play spike. All mutable game data lives for one request."""

import asyncio
import json
import logging
import os
from time import monotonic

import chess
import chess.engine
from fastapi import FastAPI, HTTPException
from fastapi.responses import StreamingResponse
from pydantic import BaseModel, ValidationError
from pydantic_ai import Agent, exceptions as ai
from pydantic_ai.usage import RunUsage, UsageLimits

from chesscape.provider import create_model

# SDK diagnostics can contain headers or bodies. Emit only selected fields below.
logging.disable(logging.CRITICAL)
app = FastAPI()
ROSTER = {
    "pip": dict(id="pip", name="Pip", elo=800, intro=None,
                about="Enthusiastic and impulsive. Attacks quickly but overlooks threats."),
    "axiom": dict(id="axiom", name="Axiom", elo=2400, intro=None,
                  about="Calm and enigmatic. Adapts to opponents and favors objectively strong play."),
}
KEYS = {"openai": "OPENAI_API_KEY", "anthropic": "ANTHROPIC_API_KEY"}
SECONDS, REQUESTS, TOKENS = 300, 8, 8192


class History(BaseModel):
    moves: list[str]


class Reply(BaseModel, extra="forbid", strict=True):
    move: str
    about: str


class Failure(Exception):
    """Only locally authored categories may be shared."""


def model():
    provider, _, name = os.getenv("CHESSCAPE_MODEL", "").partition(":")
    if provider not in KEYS or not name.strip() or ":" in name:
        raise Failure("invalid_model_configuration")
    if not os.getenv(KEYS[provider], "").strip():
        raise Failure("missing_provider_key")
    try:
        return create_model(provider, name, os.getenv("CHESSCAPE_EFFORT") or None)
    except Exception as exc:
        raise Failure("invalid_provider_configuration") from exc


def settings(ctx):
    # UsageLimits checks responses retrospectively. Bound the next request too.
    remaining = TOKENS - ctx.usage.output_tokens
    if remaining <= 0:
        raise Failure("output_token_limit")
    return {"max_tokens": remaining, "timeout": SECONDS, "max_retries": 0}


async def analyse(board, agent_id):
    transport, engine = await chess.engine.popen_uci("/usr/games/stockfish", env={})
    try:
        shallow = agent_id == "pip"
        lines = await engine.analyse(board, chess.engine.Limit(depth=3 if shallow else 12),
                                     multipv=1 if shallow else 3)
        def score(line):
            return line["score"].pov(board.turn).score(mate_score=100000)

        if shallow:
            return {"score_cp": score(lines[0])}
        return {"scores_cp": {line["pv"][0].uci(): score(line) for line in lines}}
    finally:
        transport.close()


async def choose(agent_id, board, events, usage):
    complete = set()

    def action(tool, status):
        if status == "complete":
            complete.add(tool)
        events.put_nowait(dict(event="tool", status=status, tool=tool))

    async def legal_moves() -> list[str]:
        """List every legal move in UCI notation."""
        action("legal_moves", "started")
        moves = [move.uci() for move in board.legal_moves]
        action("legal_moves", "complete")
        return moves

    async def stockfish() -> dict:
        """Assess the position in centipawns from your side, with move scores if available."""
        action("stockfish", "started")
        try:
            result = await analyse(board, agent_id)
        except Exception as exc:
            raise Failure("stockfish_execution") from exc
        action("stockfish", "complete")
        return result

    profile = ROSTER[agent_id]
    agent = Agent(model(), output_type=Reply, tools=[legal_moves, stockfish], retries=0)
    run = await agent.run(
        f"Play as {profile['name']} (target Elo {profile['elo']}). {profile['about']} "
        f"Current FEN: {board.fen()}. History: {' '.join(m.uci() for m in board.move_stack)}. "
        "First call BOTH legal_moves and stockfish once each. Wait for both results. "
        "Choose one legal UCI move yourself in character. In about, give a brief, "
        "concrete in-character observation in English about the current position and "
        "recent play, up to 240 characters. Never disclose candidate moves, your choice, "
        "plans, variations, move notation, tool data or private reasoning in about.",
        usage=usage, model_settings=settings,
        usage_limits=UsageLimits(request_limit=REQUESTS, output_tokens_limit=TOKENS),
    )
    for tool in ("legal_moves", "stockfish"):
        if tool not in complete:
            raise Failure(f"missing_{tool}")
    reply = run.output
    if reply.move not in {move.uci() for move in board.legal_moves}:
        raise Failure("illegal_move")
    about = reply.about.strip()
    if not about or len(about) > 240:
        raise Failure("empty_commentary" if not about else "commentary_too_long")
    return dict(event="result", move=reply.move, about=about)


def diagnostic(exc):
    status = getattr(exc, "status_code", None)
    code = getattr(exc, "provider_error_code", None) or getattr(exc, "provider_error_type", None)
    safe_codes = {
        "invalid_api_key", "authentication_error", "permission_error", "rate_limit_exceeded",
        "rate_limit_error", "insufficient_quota", "model_not_found", "invalid_request_error",
        "unsupported_parameter", "unsupported_value", "invalid_function_parameters",
        "invalid_json_schema", "overloaded_error", "not_found_error", "server_error",
    }
    if isinstance(exc, Failure):
        category = exc.args[0]
    elif isinstance(exc, (TimeoutError, ai.ModelTimeoutError, ai.ModelRequestTimeout)):
        category = "timeout"
    elif isinstance(exc, ai.ModelConnectionError):
        category = "network"
    elif isinstance(exc, (ai.UnexpectedModelBehavior, ValidationError)):
        category = "response_validation"
    elif isinstance(exc, ai.UsageLimitExceeded):
        category = "usage_limit"
    elif status in (400, 422) or isinstance(exc, ai.UserError):
        category = "parameter_or_schema"
    else:
        category = {401: "authentication", 403: "authorization", 404: "model_unavailable",
                    429: "rate_limit", 503: "model_unavailable", 529: "overloaded"}.get(
                        status, "provider" if isinstance(exc, ai.ModelAPIError) else "application")
    causes = []
    while exc and len(causes) < 5:
        causes.append(type(exc).__name__)
        exc = exc.__cause__ or exc.__context__
    print(json.dumps(dict(category=category, causes=causes, status=status if isinstance(status, int) else None,
                          provider_code=code if code in safe_codes else None)))
    return category


async def stream(agent_id, board):
    events = asyncio.Queue()

    async def turn():
        start = monotonic()
        usage = RunUsage()
        try:
            async with asyncio.timeout(SECONDS):
                terminal = await choose(agent_id, board, events, usage)
        except Exception as exc:
            terminal = dict(event="error", category=diagnostic(exc))
        print(json.dumps(dict(agent=agent_id, outcome=terminal["event"], seconds=round(monotonic()-start, 3),
                              requests=usage.requests, input_tokens=usage.input_tokens,
                              cached_tokens=usage.cache_read_tokens, output_tokens=usage.output_tokens)))
        events.put_nowait(terminal)

    async with asyncio.TaskGroup() as tasks:
        tasks.create_task(turn())
        while True:
            event = await events.get()
            yield json.dumps(event) + "\n"
            if event["event"] != "tool":
                return


@app.get("/agents")
async def agents():
    return list(ROSTER.values())


@app.post("/agent/{agent_id}/move")
async def move(agent_id: str, history: History):
    if agent_id not in ROSTER:
        raise HTTPException(404)
    board = chess.Board()
    for uci in history.moves:
        if board.is_game_over() or uci not in {m.uci() for m in board.legal_moves}:
            raise HTTPException(422, "Illegal history")
        board.push_uci(uci)
    if board.is_game_over():
        raise HTTPException(422, "Game over")
    return StreamingResponse(stream(agent_id, board), media_type="application/x-ndjson")
