"""Exactly one HTTP turn. Only print validated output and fixed diagnostics."""

import sys

from urllib.request import Request, urlopen

from protocol import AgentMoveRequest, event_schema, position, validate_choice


def verify(lines, moves):
    board = position(moves)
    state = {"legal_moves": None, "stockfish": None}
    result = None
    for line in lines:
        if result is not None:
            raise ValueError("event after result")
        item = event_schema.validate_json(line)
        if item.event == "error":
            raise ValueError("turn failed")
        if item.event == "result":
            validate_choice(board, item)
            result = item
            continue
        expected = None if item.status == "started" else "started"
        if state[item.tool] != expected:
            raise ValueError("unexpected tool sequence")
        state[item.tool] = item.status
        print(item.tool, item.status, flush=True)
    if not result or set(state.values()) != {"complete"}:
        raise ValueError("incomplete stream or missing tools")
    return result


if __name__ == "__main__":
    request = AgentMoveRequest(moves=["e2e4", "e7e5", "g1f3"])
    try:
        turn = Request(
            "http://api:8000/agent/rivet/move",
            data=request.model_dump_json().encode(),
            headers={"Content-Type": "application/json"},
        )
        with urlopen(turn, timeout=310) as response:
            if response.status != 200 or response.headers.get_content_type() != "application/x-ndjson":
                raise ValueError("unexpected content type")
            reply = verify(response, request.moves)
    except Exception as exc:
        sys.exit(f"Smoke failed ({type(exc).__name__}). Check API logs.")
    print("Legal reply and observation for review", reply.model_dump_json())
