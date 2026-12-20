"""One billable HTTP request. Validate the complete stream before applying the move."""

import json
from urllib.request import Request, urlopen

import chess

MOVES = ["e2e4", "e7e5", "g1f3", "b8c6", "f1c4"]
TOOLS = {"legal_moves", "stockfish"}


def verify(lines, board):
    started, completed = set(), set()
    result = None
    for line in lines:
        if result or not line.endswith(b"\n"):
            raise ValueError("trailing data or partial line")
        event = json.loads(line)
        if event["event"] == "result" and set(event) == {"event", "move", "about"}:
            if completed != TOOLS:
                raise ValueError("missing completed tool")
            result = event
            continue
        if event["event"] != "tool" or set(event) != {"event", "tool", "status"}:
            raise ValueError("error or unexpected event")
        tool = event["tool"]
        if tool not in TOOLS or tool in completed:
            raise ValueError("duplicate or unknown tool")
        if event["status"] == "started" and tool not in started:
            started.add(tool)
        elif event["status"] == "complete" and tool in started:
            completed.add(tool)
        else:
            raise ValueError("unpaired tool")
    if not result or result["move"] not in {m.uci() for m in board.legal_moves}:
        raise ValueError("missing or illegal result")
    about = result["about"]
    if not isinstance(about, str) or not 1 <= len(about.strip()) <= 240 or not any(c.isalpha() for c in about):
        raise ValueError("invalid observation")
    board.push_uci(result["move"])
    return result


def main():
    board = chess.Board()
    for move in MOVES:
        board.push_uci(move)
    request = Request("http://api:8000/agent/juno/move",
                      data=json.dumps({"moves": MOVES}).encode(),
                      headers={"Content-Type": "application/json"})
    try:
        with urlopen(request, timeout=315) as response:
            if response.status != 200 or response.headers.get_content_type() != "application/x-ndjson":
                raise ValueError("unexpected response")
            result = verify(response, board)
    except Exception as exc:
        raise SystemExit(f"Smoke failed ({type(exc).__name__}). Check the API diagnostics.") from None
    print("Both tools completed. Legal reply", result["move"])
    print("Review Juno's observation", json.dumps(result["about"]))


if __name__ == "__main__":
    main()
