"""Live HTTP validation. Each POST can incur charges. Never retry it."""

from http.client import HTTPConnection
import json
import sys
from time import monotonic, sleep

import chess

HISTORY = "e2e4 e7e5 g1f3 b8c6 f1c4 g8f6".split()


def require(condition, reason):
    if not condition:
        sys.exit(reason)


def ready():
    for _ in range(60):
        connection = HTTPConnection("api", 8000, timeout=2)
        try:
            connection.request("GET", "/agents")
            roster = connection.getresponse()
            if roster.status == 200 and {a["id"] for a in json.load(roster)} == {"pip", "axiom"}:
                return
        except OSError:
            pass
        finally:
            connection.close()
        sleep(1)
    sys.exit("Roster unavailable")


def check(lines):
    board = chess.Board()
    for uci in HISTORY:
        board.push_uci(uci)
    pending = {"legal_moves": 0, "stockfish": 0}
    completed = set()
    result = None
    for line in lines:
        require(result is None, "Event after result")
        event = json.loads(line)
        if event["event"] == "tool":
            require(set(event) == {"event", "tool", "status"}, "Unexpected tool data")
            tool, status = event["tool"], event["status"]
            require(tool in pending and status in ("started", "complete"), "Unknown action")
            pending[tool] += 1 if status == "started" else -1
            require(pending[tool] >= 0, "Completion without start")
            if status == "complete":
                completed.add(tool)
            print(tool, status)
        else:
            require(event["event"] == "result", "Turn failed. Check API diagnostics.")
            require(set(event) == {"event", "move", "about"}, "Unexpected result data")
            result = event
    require(result is not None, "Interrupted stream")
    require(completed == set(pending) and not any(pending.values()), "Missing or incomplete tools")
    require(result["move"] in {m.uci() for m in board.legal_moves}, "Illegal reply")
    about = result["about"]
    require(isinstance(about, str) and 0 < len(about.strip()) <= 240, "Invalid commentary")
    return result


def main():
    ready()
    for agent in ("pip", "axiom"):
        print("Live turn", agent)
        start = monotonic()
        connection = HTTPConnection("api", 8000, timeout=315)
        connection.request("POST", f"/agent/{agent}/move", json.dumps({"moves": HISTORY}),
                           {"Content-Type": "application/json"})
        response = connection.getresponse()
        require(response.status == 200, f"HTTP {response.status}")
        require(response.getheader("Content-Type") == "application/x-ndjson", "Wrong media type")
        result = check(response)
        connection.close()
        print(json.dumps(dict(agent=agent, seconds=round(monotonic()-start, 3), **result)))


if __name__ == "__main__":
    try:
        main()
    except Exception as exc:
        sys.exit(f"Smoke failed ({type(exc).__name__})")
