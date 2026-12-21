"""Stateless HTTP API for Chesscape."""
import asyncio
import logging

import chess
from fastapi import FastAPI, HTTPException
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse, StreamingResponse

from . import turn
from .profiles import PROFILES, ROSTER
from .schemas import AgentInfo, AgentMoveError, AgentMoveRequest, AgentMoveResult, AgentToolAction

turn.LOG.setLevel(logging.INFO)
if not turn.LOG.handlers:
    turn.LOG.addHandler(logging.StreamHandler())
turn.LOG.propagate = False

app = FastAPI()


@app.exception_handler(RequestValidationError)
async def invalid_request(request, exc):
    return JSONResponse({"detail": "Invalid move request"}, status_code=422)


def end_state(board):
    if board.is_checkmate():
        return "checkmate"
    if board.is_stalemate():
        return "stalemate"
    if board.is_insufficient_material():
        return "insufficient material"
    if board.is_repetition(3):
        return "threefold repetition"
    if board.is_fifty_moves():
        return "fifty-move draw"
    return None


def replay(moves, fen=chess.STARTING_FEN):
    board = chess.Board(fen)
    for uci in moves:
        if end_state(board):
            raise ValueError("History continues past game end")
        move = next((move for move in board.legal_moves if move.uci() == uci), None)
        if move is None:
            raise ValueError("Illegal move")
        board.push(move)
    return board


@app.get("/agents", response_model=list[AgentInfo])
async def agents():
    return list(ROSTER.values())


@app.get("/agents/{agent_id}", response_model=AgentInfo)
async def agent_info(agent_id: str):
    if agent_id not in ROSTER:
        raise HTTPException(404, "Unknown Agent")
    return ROSTER[agent_id]


class TurnStream(StreamingResponse):
    """Watch for disconnect even when inference is waiting and no bytes are due."""

    async def __call__(self, scope, receive, send):
        sender = asyncio.create_task(self.stream_response(send))
        watcher = asyncio.create_task(self.listen_for_disconnect(receive))
        try:
            await asyncio.wait((sender, watcher), return_when=asyncio.FIRST_COMPLETED)
            if sender.done():
                await sender
        finally:
            for task in (sender, watcher):
                if not task.done():
                    task.cancel()
            await asyncio.gather(sender, watcher, return_exceptions=True)
            await self.body_iterator.aclose()


async def events(profile, board):
    queue = asyncio.Queue()

    def action(event):
        queue.put_nowait(AgentToolAction.model_validate(event))

    async def produce():
        try:
            result = await turn.run_turn(profile, board, action)
            terminal = AgentMoveResult(event="result", **result)
        except turn.TurnFailure as exc:
            category = exc.category if exc.category in turn.CATEGORIES else "application"
            terminal = AgentMoveError(event="error", category=category)
        except Exception:
            turn.LOG.warning("Agent stream failure category=application")
            terminal = AgentMoveError(event="error", category="application")
        queue.put_nowait(terminal)

    worker = asyncio.create_task(produce())
    try:
        while True:
            event = await queue.get()
            yield event.model_dump_json() + "\n"
            if event.event != "tool":
                return
    finally:
        if not worker.done():
            worker.cancel()
        await asyncio.gather(worker, return_exceptions=True)


@app.post("/agent/{agent_id}/move", response_class=StreamingResponse, response_model=None,
          responses={200: {"content": {"application/x-ndjson": {}}}})
async def agent_move(agent_id: str, request: AgentMoveRequest):
    if agent_id not in PROFILES:
        raise HTTPException(404, "Unknown Agent")
    try:
        board = replay(request.moves)
    except ValueError:
        raise HTTPException(422, "Invalid move history") from None
    if end_state(board):
        raise HTTPException(422, "Game already ended")
    return TurnStream(events(PROFILES[agent_id], board), media_type="application/x-ndjson",
                      headers={"Cache-Control": "no-store", "X-Accel-Buffering": "no"})
