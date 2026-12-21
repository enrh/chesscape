"""One live HTTP turn. No provider code or credentials needed by this client."""

import json
from http.client import HTTPConnection

import chess

from events import EVENT


def accept(history, lines):
    """Commit only after a clean EOF, even if a result arrived earlier."""
    board = chess.Board()
    for move in history:
        board.push_uci(move)
    active = {"legal_moves": 0, "stockfish": 0}
    completed = active.copy()
    reply = None
    for line in lines:
        if reply or not line.endswith(b"\n"):
            raise ValueError("trailing or truncated data")
        event = EVENT.validate_json(line)
        if event.event == "error":
            raise ValueError("failed turn")
        if event.event == "result":
            reply = event
            continue
        if event.status == "started":
            active[event.tool] += 1
        elif active[event.tool]:
            active[event.tool] -= 1
            completed[event.tool] += 1
        else:
            raise ValueError("completion without start")
    if any(active.values()) or not all(completed.values()):
        raise ValueError("missing tool activity")
    if not reply or reply.move not in {m.uci() for m in board.legal_moves}:
        raise ValueError("missing or illegal reply")
    if not any(ch.isalpha() for ch in reply.about) or len(reply.about) > 240:
        raise ValueError("missing or excessive commentary")
    history.append(reply.move)
    return {**completed, "move": reply.move, "about": reply.about}


def run(connection, history):
    connection.request("GET", "/agents")
    response = connection.getresponse()
    if response.status != 200 or not any(p["id"] == "cipher" for p in json.load(response)):
        raise ValueError("roster unavailable")
    connection.request("POST", "/agent/cipher/move", json.dumps({"moves": history}),
                       {"Content-Type": "application/json"})
    response = connection.getresponse()
    if response.status != 200 or response.getheader("Content-Type") != "application/x-ndjson":
        raise ValueError("unexpected move response")
    # HTTPResponse iteration uses readline, which does not always detect truncated bodies.
    body = response.read()
    return accept(history, body.splitlines(keepends=True))


if __name__ == "__main__":
    try:
        result = run(HTTPConnection("api", 8000, timeout=190), ["e2e4", "e7e5", "g1f3"])
    except Exception as exc:
        raise SystemExit(f"Live smoke failed ({type(exc).__name__}). Check API diagnostics.") from None
    print("Live smoke passed. Review Cipher's positional observation:", json.dumps(result))
