"""One POST, no retries or redirects. Commit only a complete, current turn."""

import asyncio

from aiohttp import ClientSession, ClientTimeout
from pydantic import TypeAdapter

from wire import Action, Error, History, Rejected, Result

EVENT = TypeAdapter(Action | Result | Error)
OPENING = ["e2e4", "e7e5", "g1f3"]


async def accept(lines, history, cancelled, show=print):
    board = history.replay()
    status = {"legal_moves": None, "stockfish": None}
    result = None
    async for line in lines:
        if result or not line.endswith(b"\n"):
            raise Rejected("bad_framing")
        event = EVENT.validate_json(line)
        if isinstance(event, Error):
            raise Rejected("turn_failed")
        if isinstance(event, Action):
            previous = None if event.status == "started" else "started"
            if status[event.tool] != previous:
                raise Rejected("bad_sequence")
            status[event.tool] = event.status
            show(event.model_dump_json())
        else:
            if set(status.values()) != {"complete"}:
                raise Rejected("missing_tool")
            event.check(board)
            result = event
    if result is None or cancelled.is_set():
        raise Rejected("interrupted")
    history.moves.append(result.move)
    return result


async def smoke():
    history = History(moves=OPENING)
    async with ClientSession(timeout=ClientTimeout(total=300)) as session:
        async with session.post(
            "http://api:8080/agent/pip/move", json=history.model_dump(), allow_redirects=False
        ) as response:
            if response.status != 200 or response.content_type != "application/x-ndjson":
                raise Rejected("bad_response")
            result = await accept(response.content, history, asyncio.Event())
    print(result.model_dump_json())
    print("Check Pip's observation against 1.e4 e5 2.Nf3 for grounding, tone and privacy.")


if __name__ == "__main__":
    try:
        asyncio.run(smoke())
    except Exception as exc:
        reason = exc.args[0] if isinstance(exc, Rejected) else type(exc).__name__
        raise SystemExit(f"Smoke failed ({reason})") from None
