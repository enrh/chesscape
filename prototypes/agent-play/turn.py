"""One position, two model-invoked tools and a typed reply."""

from contextlib import contextmanager
import os
import re

import chess
import chess.engine
from pydantic import BaseModel
from pydantic_ai import Agent
from pydantic_ai.capabilities import PrepareOutputTools, PrepareTools
from pydantic_ai.usage import UsageLimits

from chesscape.providers import agent_model

TIMEOUT = 300
TOKENS = 16_384
TOOLS = {"legal_moves", "stockfish"}


class Failure(Exception):
    """Only raise with fixed diagnostic labels, never with user or provider text."""


class Reply(BaseModel, extra="forbid"):
    move: str
    about: str


def position(moves):
    board = chess.Board()
    for uci in moves:
        if board.is_game_over():
            raise Failure("history_after_game_over")
        try:
            move = board.parse_uci(uci)
        except ValueError as exc:
            raise Failure("illegal_history") from exc
        if not move or move.uci() != uci:
            raise Failure("invalid_uci")
        board.push(move)
    if board.is_game_over():
        raise Failure("game_over")
    return board


def configured_model():
    provider, _, model = os.getenv("CHESSCAPE_MODEL", "").partition(":")
    effort = os.getenv("CHESSCAPE_EFFORT") or None
    if provider not in {"openai", "anthropic"} or not re.fullmatch(r"[\w.-]+", model):
        raise Failure("invalid_model_configuration")
    if effort not in {None, "minimal", "low", "medium", "high", "xhigh", "max"}:
        raise Failure("invalid_effort")
    if not os.getenv(f"{provider.upper()}_API_KEY", "").strip():
        raise Failure("missing_credential")
    try:
        return agent_model(provider, model, effort)
    except Exception as exc:
        raise Failure("adapter_configuration") from exc


def settings(ctx):
    remaining = TOKENS - ctx.usage.output_tokens
    if ctx.usage.unmeasured_requests:
        raise Failure("missing_usage")
    if remaining <= 0:
        raise Failure("output_limit")
    return {"timeout": TIMEOUT, "max_tokens": remaining, "max_retries": 0}


async def analyse(board):
    transport, engine = await chess.engine.popen_uci("/usr/games/stockfish")
    try:
        lines = await engine.analyse(board, chess.engine.Limit(depth=6), multipv=3)
        return {line["pv"][0].uci(): str(line["score"].pov(board.turn)) for line in lines}
    finally:
        transport.close()


def result(board, reply, completed):
    if completed != TOOLS:
        raise Failure("missing_tool")
    if reply.move not in {m.uci() for m in board.legal_moves}:
        raise Failure("illegal_reply")
    about = reply.about.strip()
    if not about or not any(c.isalpha() for c in about):
        raise Failure("empty_observation")
    if len(about) > 240:
        raise Failure("long_observation")
    # Keep square references and past moves available for commentary.
    notation = (r"\b(?:[a-h][1-8][a-h][1-8][qrbn]?|[KQRBN][a-h]?[1-8]?x?[a-h][1-8]"
                r"|[a-h]x[a-h][1-8]|O-O(?:-O)?)\b")
    for token in re.findall(notation, about):
        try:
            board.parse_san(token)
        except ValueError:
            continue
        raise Failure("move_in_observation")
    return {"event": "result", "move": reply.move, "about": about}


async def choose(board, model, emit):
    started, completed = set(), set()

    @contextmanager
    def activity(tool):
        if tool in started:
            raise Failure("duplicate_tool")
        started.add(tool)
        emit({"event": "tool", "tool": tool, "status": "started"})
        try:
            yield
        except Exception as exc:
            raise Failure("tool_execution") from exc
        completed.add(tool)
        emit({"event": "tool", "tool": tool, "status": "complete"})

    agent = Agent(
        model, output_type=Reply, retries=0, model_settings=settings,
        capabilities=[
            PrepareTools(lambda ctx, tools: [t for t in tools if t.name not in started]),
            PrepareOutputTools(lambda ctx, tools: tools if completed == TOOLS else []),
        ],
    )

    @agent.tool_plain
    async def legal_moves() -> list[str]:
        """All legal moves in UCI notation."""
        with activity("legal_moves"):
            return [m.uci() for m in board.legal_moves]

    @agent.tool_plain
    async def stockfish() -> dict[str, str]:
        """Shallow first moves and scores for the player to move, in centipawns or mate."""
        with activity("stockfish"):
            return await analyse(board)

    side = "White" if board.turn else "Black"
    recent = " ".join(m.uci() for m in board.move_stack[-6:]) or "none"
    run = await agent.run(
        f"Play {side} as Juno, a competitive, confident chess player at target Elo 1550 "
        f"who loves forks and pins. Position FEN {board.fen()}. Recent UCI moves {recent}. "
        "Call legal_moves and stockfish once each. After receiving both results, choose "
        "your own legal UCI move in the final response. In about, give a brief, concrete "
        "in-character observation on the current position and recent play, up to 240 "
        "characters. Keep it public. No candidate or intended moves, move notation, "
        "variations, engine output, plans, private reasoning or tool details.",
        usage_limits=UsageLimits(request_limit=8, output_tokens_limit=TOKENS),
    )
    if run.usage.unmeasured_requests:
        raise Failure("missing_usage")
    return result(board, run.output, completed)
