"""Replay one position and let the selected Agent choose its reply."""

import asyncio
from contextlib import contextmanager, suppress
import json
import re

import chess
import chess.engine
from pydantic import BaseModel, Field
from pydantic_ai import Agent
from pydantic_ai.capabilities import Hooks, PrepareOutputTools, PrepareTools
from pydantic_ai.usage import UsageLimits

from . import config, providers

TIMEOUT = 300
TOKENS = 16_384


class Failure(Exception):
    """Only raise with fixed diagnostic labels, never with user or provider text."""


class Reply(BaseModel, extra="forbid"):
    move: str
    about: str = Field(description=(
        "Public, in-character observation in plain language grounded in one verified board fact. "
        "No square coordinates or chess notation of any kind. Maximum 240 characters."
    ))


def game_over(board):
    return board.is_game_over() or board.is_repetition(3) or board.halfmove_clock >= 100


def position(moves):
    board = chess.Board()
    for uci in moves:
        if game_over(board):
            raise Failure("history_after_game_over")
        try:
            move = board.parse_uci(uci)
        except ValueError as exc:
            raise Failure("illegal_history") from exc
        if not move or move.uci() != uci:
            raise Failure("invalid_uci")
        board.push(move)
    if game_over(board):
        raise Failure("game_over")
    return board


def configured_model():
    settings = config.play_settings()
    try:
        return providers.agent_model(*settings)
    except Exception as exc:
        raise Failure("adapter_configuration") from exc


def require_output_usage(ctx, *, request_context, response):
    # Both a tool invocation and a typed reply require generated output.
    if response.usage.unmeasured_requests or response.usage.output_tokens <= 0:
        raise Failure("missing_usage")
    return response


def settings(ctx):
    remaining = TOKENS - ctx.usage.output_tokens
    if remaining <= 0:
        raise Failure("output_limit")
    return {"timeout": TIMEOUT, "max_tokens": remaining, "max_retries": 0}


async def analyse(board, depth):
    transport, engine = await chess.engine.popen_uci(config.STOCKFISH)
    try:
        lines = await engine.analyse(board, chess.engine.Limit(depth=depth), multipv=3)
        return {line["pv"][0].uci(): str(line["score"].pov(board.turn)) for line in lines}
    finally:
        try:
            with suppress(TimeoutError, chess.engine.EngineTerminatedError):
                await asyncio.wait_for(engine.quit(), 1)
        finally:
            transport.close()


def result(board, reply):
    if reply.move not in {m.uci() for m in board.legal_moves}:
        raise Failure("illegal_reply")
    about = reply.about
    if not about or not any(c.isalpha() for c in about):
        raise Failure("empty_observation")
    if len(reply.about) > 240:
        raise Failure("long_observation")
    score = (r"(?i)(?:[+-]?\d+(?:\.\d+)?\s*(?:cp|centipawns?)\b"
             r"|\b(?:stockfish|engine)(?:\s+(?:score|eval(?:uation)?))?\s*[:=]\s*"
             r"(?:[+-]?\d|#[-+]?\d|mate\s+(?:in\s+)?\d))")
    if re.search(score, about):
        raise Failure("score_in_observation")
    notation = r"\b(?:O-O(?:-O)?|0-0(?:-0)?|[NBKRQ]?[a-h]?[1-8]?[-x]?[a-h][1-8](?:=?[nbrqkNBRQK])?)\b"
    # A hyphen can join two candidates or identify the source of a long algebraic move.
    tokens = re.findall(notation, about)
    if "-" in about:
        tokens.extend(re.findall(notation, about.replace("-", " ")))
    for token in tokens:
        try:
            candidate = board.parse_san(token)
        except ValueError:
            continue
        if candidate:
            raise Failure("move_in_observation")
    return {"event": "result", "move": reply.move, "about": about}


def latest_move_facts(before, move, after):
    piece = before.piece_type_at(move.from_square)
    facts = ["mover: opponent", "piece moved: " + chess.piece_name(piece)]
    if before.is_castling(move):
        wing = "kingside" if before.is_kingside_castling(move) else "queenside"
        facts.append("castled " + wing)
    if before.is_capture(move):
        captured = chess.PAWN if before.is_en_passant(move) else before.piece_type_at(move.to_square)
        facts.append("captured your " + chess.piece_name(captured))
    if move.promotion:
        facts.append("promoted to " + chess.piece_name(move.promotion))
    if move.to_square in chess.SquareSet(chess.BB_CENTER):
        facts.append("now occupies the center")
    home_rank = 0 if before.turn == chess.WHITE else 7
    if piece in (chess.KNIGHT, chess.BISHOP) and chess.square_rank(move.from_square) == home_rank:
        if chess.square_rank(move.to_square) != home_rank:
            facts.append("left the back rank")
    if after.is_check():
        facts.append("your king is in check")
    return ", ".join(facts)


def observation_facts(board):
    history = board.copy(stack=6)
    recent = []
    destinations = set()
    latest = "standard starting position, neither side has moved"
    while history.move_stack:
        move = history.pop()
        if not recent:
            latest = latest_move_facts(history, move, board)
        piece = history.piece_at(move.from_square)
        side = chess.COLOR_NAMES[piece.color].title()
        recent.append(f"{side} {chess.piece_name(piece.piece_type)} {move.uci()}")
        destinations.add(move.to_square)

    lines = ["Recent plies oldest first: " + (", ".join(reversed(recent)) or "none")]
    for color in (chess.WHITE, chess.BLACK):
        side = chess.COLOR_NAMES[color].title()
        pieces = []
        for square in chess.SquareSet(board.occupied_co[color]):
            piece = chess.piece_name(board.piece_type_at(square))
            name = chess.square_name(square)
            pieces.append(f"{piece} {name}")
            if square in destinations:
                controls = ", ".join(chess.square_name(sq) for sq in board.attacks(square))
                lines.append(f"{side} {piece} on {name} controls: {controls or 'none'}")
        lines.append(f"{side} pieces now: " + ", ".join(pieces))
    lines.append("Plain-language board facts from the Agent perspective: " + latest)
    return "\n".join(lines)


async def choose(board, profile, model, emit):
    depth = 10 if profile["elo"] >= 2000 else 6 if profile["elo"] >= 1400 else None
    required = {"legal_moves", "stockfish"} if depth else {"legal_moves"}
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
            Hooks(after_model_request=require_output_usage),
            PrepareTools(lambda ctx, tools: [t for t in tools if t.name not in started]),
            PrepareOutputTools(lambda ctx, tools: tools if completed == required else []),
        ],
    )

    @agent.tool_plain
    async def legal_moves() -> list[str]:
        """All legal moves in UCI notation."""
        with activity("legal_moves"):
            return [m.uci() for m in board.legal_moves]

    if depth:
        @agent.tool_plain
        async def stockfish() -> dict[str, str]:
            """Shallow first moves and scores for the player to move, in centipawns or mate."""
            with activity("stockfish"):
                return await analyse(board, depth)

    side = "White" if board.turn else "Black"
    opponent = chess.COLOR_NAMES[not board.turn].title()
    traits = {field: profile[field] for field in (
        "name", "elo", "personality", "communication", "tactics", "strategy", "mistakes",
    )}
    tone_examples = [line for line in profile["observations"] if not re.search(r"[a-h][1-8]", line, re.I)]
    run = await agent.run(
        f"Play {side} using this character profile and target Elo: {json.dumps(traits)}. "
        f"Tone examples only: {json.dumps(tone_examples)}. "
        f"Position FEN {board.fen()}. Your pieces are {side}. Your opponent's pieces are {opponent}.\n"
        f"{observation_facts(board)}\n"
        f"Call {', '.join(sorted(required))} once each. After receiving the results, choose "
        "your own legal UCI move in the final response. In about, give a brief, concrete "
        "in-character observation on the current position and recent play, up to 240 "
        "characters. Speak in your character's voice about the board before your reply. "
        "Use first person for your side and second person for your opponent. Describe one "
        "verified fact in plain language, drawing on the descriptive board facts. Never use square "
        "coordinates or chess notation of any kind in about, even for past moves or controlled squares. Control of a square alone does not establish "
        "a threat. Avoid inferring intentions. Keep it public. No candidate or intended moves, move notation, "
        "variations, engine output, plans, private reasoning or tool details.",
        usage_limits=UsageLimits(request_limit=8, output_tokens_limit=TOKENS),
    )
    if completed != required:
        raise Failure("missing_tool")
    return result(board, run.output)
