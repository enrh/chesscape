"""Character phrasing for facts established by the selected move."""
from typing import Literal

import chess

Focus = Literal["movement", "king_safety", "capture", "check", "bishops", "recent_play", "development", "pressure"]

# Each frame accepts a complete lowercase clause about the replayed board.
VOICES = {
    "pip": "Oh! {Fact}!",
    "patch": "Fresh off the workbench: {fact}.",
    "kite": "From up here I can see it! {Fact}.",
    "mica": "I checked twice. {Fact}.",
    "rivet": "Well, here's the tally. {Fact}.",
    "juno": "Mark that. {Fact}.",
    "flint": "{Fact}. Move made.",
    "nyx": "Funny how that goes. {Fact}.",
    "sable": "One detail stands out. {Fact}.",
    "cipher": "Position updated: {fact}.",
    "vesper": "A moment to take it in. {Fact}.",
    "axiom": "{Fact}.",
}


# Each form describes only the occupant at the destination, including promotions.
MOVEMENT = {
    "pip": "Look! My {piece} is on {square}!",
    "patch": "That's where the {piece} fits this time. Right on {square}.",
    "kite": "A new landing spot for my {piece}! Hello, {square}!",
    "mica": "Let me see. Yes, my {piece} is on {square}.",
    "rivet": "There we go. One {piece}, parked on {square}.",
    "juno": "My {piece}. On {square}.",
    "flint": "My {piece} takes up position on {square}.",
    "nyx": "Well, look who turned up on {square}. My {piece}.",
    "sable": "My {piece} now occupies {square}.",
    "cipher": "Updated position for my {piece}: {square}.",
    "vesper": "After that move, my {piece} has come to rest on {square}.",
    "axiom": "The piece on {square} is my {piece}.",
}


# Tactical details warrant a different cadence from quiet positional reports.
TACTICAL_VOICES = {
    "pip": "Did you see that? {Fact}!",
    "patch": "There's the connection. {Fact}.",
    "kite": "Look down there! {Fact}.",
    "mica": "That's worth a second look. {Fact}.",
    "rivet": "Here's what that comes to: {fact}.",
    "juno": "{Fact}. Count it.",
    "flint": "{Fact}.",
    "nyx": "{Fact}. Fancy that.",
    "sable": "Confirmed. {Fact}.",
    "cipher": "One relationship to record: {fact}.",
    "vesper": "This is the detail that catches my eye: {fact}.",
    "axiom": "{Fact}. Nothing more is needed.",
}


def observe(agent_id: str, board: chess.Board, move: chess.Move, focus: Focus) -> str:
    after = board.copy(stack=False)
    after.push(move)
    piece = chess.piece_name(after.piece_type_at(move.to_square))
    square = chess.square_name(move.to_square)
    fact = None
    if focus == "king_safety" and board.is_castling(move):
        fact = "my king just castled"
    elif focus == "king_safety":
        # Count only actual friendly pawns directly in front of the mover's king.
        king = after.king(board.turn)
        rank = chess.square_rank(king) + (1 if board.turn else -1)
        if 0 <= rank < 8:
            file = chess.square_file(king)
            shelter = sum(after.piece_at(chess.square(f, rank)) == chess.Piece(chess.PAWN, board.turn)
                          for f in range(max(0, file - 1), min(8, file + 2)))
            if shelter == 3:
                fact = "three friendly pawns stand in front of my king"
    elif focus == "capture" and board.is_capture(move):
        victim = chess.PAWN if board.is_en_passant(move) else board.piece_type_at(move.to_square)
        fact = f"their {chess.piece_name(victim)} came off the board on my move"
    elif focus == "check" and after.is_check():
        checkers = after.checkers()
        if len(checkers) == 1:
            checker = chess.piece_name(after.piece_type_at(next(iter(checkers))))
            fact = f"my {checker} is giving check"
        else:
            fact = "their king is in double check"
    elif focus == "pressure":
        targets = after.attacks(move.to_square) & chess.SquareSet(after.occupied_co[after.turn])
        for kind in (chess.QUEEN, chess.ROOK, chess.BISHOP, chess.KNIGHT, chess.PAWN):
            if targets & after.pieces(kind, after.turn):
                fact = f"my {piece} attacks their {chess.piece_name(kind)}"
                break
    elif focus == "development":
        home = 0 if board.turn else 7
        if (piece in ("bishop", "knight") and chess.square_rank(move.from_square) == home
                and chess.square_rank(move.to_square) != home):
            fact = f"my {piece} just left the back rank"
    elif focus == "recent_play" and board.move_stack:
        before = board.copy()
        previous = before.pop()
        their_piece = chess.piece_name(board.piece_type_at(previous.to_square))
        if before.is_castling(previous):
            fact = "their king castled on the preceding move"
        elif before.is_capture(previous):
            fact = f"their last move ended with a capture on {chess.square_name(previous.to_square)}"
        else:
            fact = f"their last move brought a {their_piece} to {chess.square_name(previous.to_square)}"
    elif focus == "bishops":
        homes = (chess.C8, chess.F8) if board.turn else (chess.C1, chess.F1)
        bishop = chess.Piece(chess.BISHOP, after.turn)
        if all(after.piece_at(home) == bishop for home in homes):
            fact = "their bishops occupy both home squares"
    if fact is not None and agent_id == "juno" and focus in ("check", "pressure"):
        lead = {"check": "Check.", "pressure": "There."}[focus]
        line = f"{lead} {fact.capitalize()}."
    elif fact is None:
        line = MOVEMENT[agent_id].format(piece=piece, square=square)
    else:
        frames = TACTICAL_VOICES if focus in ("capture", "pressure", "check") else VOICES
        line = frames[agent_id].format(fact=fact, Fact=fact.capitalize())
    if not 1 <= len(line) <= 240:
        raise ValueError("Observation outside bounds")
    return line
