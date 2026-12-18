from functools import wraps
from dataclasses import dataclass
import asyncio
import json
import logging
import os
import re
from pathlib import Path
from typing import Literal

import chess
import chess.engine
from fastapi import FastAPI, HTTPException
from fastapi.responses import HTMLResponse, StreamingResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel
from pydantic_ai import Agent
from pydantic_ai.exceptions import UnexpectedModelBehavior, UsageLimitExceeded
from pydantic_ai.usage import RunUsage, UsageLimits


ROOT = Path(__file__).resolve().parents[1]
ROSTER = {agent["id"]: agent for agent in json.loads((ROOT / "shared/agents.json").read_text())}


@dataclass(frozen=True)
class Difficulty:
    minimum_rating: int
    option_limit: int
    analysis_nodes: int


# Highest qualifying tier wins. Zero nodes disables engine access.
DIFFICULTIES = (
    Difficulty(2300, 8, 16000),
    Difficulty(2000, 8, 8000),
    Difficulty(1700, 6, 2000),
    Difficulty(1400, 6, 0),
    Difficulty(0, 4, 0),
)


class MoveRequest(BaseModel):
    agent_id: str
    agent_color: Literal["white", "black"]
    history: list[str]


def create_app(enabled=False, model=None, dist=Path(__file__).resolve().parents[1] / "web/dist"):
    enabled = enabled and bool(model.strip() if isinstance(model, str) else model)
    api = FastAPI()

    @api.post("/api/v1/agent-move")
    async def agent_move(request: MoveRequest):
        if not enabled:
            raise HTTPException(403, "Agent play disabled")
        opponent = ROSTER.get(request.agent_id)
        if opponent is None:
            raise HTTPException(422, "Unknown Agent")
        board = chess.Board()
        for uci in request.history:
            if terminal(board):
                raise HTTPException(422, "Game already finished")
            try:
                move = chess.Move.from_uci(uci)
                if uci != board.uci(move) or move not in board.legal_moves:
                    raise ValueError
                board.push(move)
            except ValueError:
                raise HTTPException(422, "Illegal history")
        if terminal(board) or board.turn != (request.agent_color == "white"):
            raise HTTPException(422, "No Agent turn")
        async def records():
            queue = asyncio.Queue()

            loop = asyncio.get_running_loop()

            def emit(record):
                loop.call_soon_threadsafe(queue.put_nowait, record)

            async def produce():
                try:
                    async with asyncio.timeout(45):
                        result = await choose_move(model, board, opponent, emit)
                except Exception as exc:
                    status = getattr(exc, "status_code", None)
                    code = {
                        401: "provider_auth", 403: "provider_access",
                        404: "model_not_found", 429: "provider_limit",
                    }.get(status, "model_unavailable")
                    if isinstance(exc, TimeoutError):
                        code = "model_timeout"
                    elif isinstance(exc, UsageLimitExceeded):
                        code = "turn_limit"
                    details = getattr(exc, "body", None)
                    if isinstance(details, dict):
                        details = details.get("error", details)
                    fields = []
                    if isinstance(details, dict):
                        for key in ("code", "param", "type"):
                            value = details.get(key)
                            if isinstance(value, str) and re.fullmatch(r"[a-zA-Z0-9_.\[\]-]{1,96}", value):
                                fields.append(f"{key}={value}")
                    logging.getLogger(__name__).warning(
                        "Agent %s turn failed: %s (exception=%s, status=%s%s)",
                        opponent["id"], code, type(exc).__name__, status, "".join(", " + field for field in fields),
                    )
                    result = {"type": "failure", "code": code}
                queue.put_nowait(result)

            task = asyncio.create_task(produce())
            try:
                while True:
                    record = await queue.get()
                    yield json.dumps(record) + "\n"
                    if record["type"] != "activity":
                        break
            finally:
                task.cancel()
                await asyncio.gather(task, return_exceptions=True)
        return StreamingResponse(records(), media_type="application/x-ndjson")

    if dist.is_dir():
        @api.get("/index.html")
        @api.get("/")
        def index():
            html = (dist / "index.html").read_text()
            if enabled:
                html = html.replace("<head>", '<head><meta name="chesscape-agent-play" content="enabled">', 1)
            return HTMLResponse(html, headers={"Cache-Control":"no-store"})
        api.mount("/", StaticFiles(directory=dist), name="web")
    return api


def terminal(board):
    return board.is_game_over() or board.is_repetition(3) or board.is_fifty_moves()


async def choose_move(model, board, opponent, emit):
    def observed(label):
        def decorate(tool):
            @wraps(tool)
            def invoke(*args, **kwargs):
                emit({"type":"activity", "tool":label, "phase":"started"})
                result = tool(*args, **kwargs)
                emit({"type":"activity", "tool":label, "phase":"complete"})
                return result
            return invoke
        return decorate

    rating = opponent["elo"]
    policy = next(tier for tier in DIFFICULTIES if rating >= tier.minimum_rating)
    effort = os.environ.get("CHESSCAPE_REASONING_EFFORT", "").strip()
    settings = {"openai_reasoning_effort": effort} if effort else None
    agent = Agent(model, retries=0, model_settings=settings, instructions=(
        f"You are {opponent['name']}, a chess player rated {rating}. "
        f"{opponent['personality']} {opponent['tactics']} {opponent['weakness']} "
        "Return exactly one legal UCI move, with no commentary."
    ))

    legal_choices = {move.uci() for move in board.legal_moves}

    @agent.tool_plain
    @observed("Move options")
    def move_options() -> list[str]:
        """Suggest legal moves for this position."""
        return [move.uci() for move in list(board.legal_moves)[:policy.option_limit]]

    @agent.tool_plain
    @observed("Move validation")
    def is_legal(uci: str) -> bool:
        """Check whether a candidate UCI move is legal."""
        return uci in legal_choices

    if policy.analysis_nodes:
        @agent.tool_plain
        @observed("Position analysis")
        def analyze_position() -> list[str]:
            """Analyze the position and suggest candidate moves in preference order."""
            with chess.engine.SimpleEngine.popen_uci(
                os.environ.get("CHESSCAPE_STOCKFISH", str(ROOT / "server/native/stockfish")), timeout=3
            ) as engine:
                lines = engine.analyse(board, chess.engine.Limit(nodes=policy.analysis_nodes, time=0.5), multipv=3)
            return [line["pv"][0].uci() for line in lines if line.get("pv")]

    prompt = f"Choose your move. FEN: {board.fen()}"
    usage = RunUsage()
    limits = UsageLimits(request_limit=3, tool_calls_limit=2)
    for _ in range(2):
        try:
            result = await agent.run(prompt, usage=usage, usage_limits=limits)
            uci = result.output.strip()
        except UnexpectedModelBehavior:
            uci = ""
        if uci in legal_choices:
            return {"type":"move", "uci":uci}
        prompt = f"The previous choice was invalid. Return one legal move. FEN: {board.fen()}"
    return {"type":"failure", "code":"invalid_choice"}


app = create_app(os.getenv("CHESSCAPE_AGENT_PLAY") == "1", os.getenv("CHESSCAPE_MODEL"))
