import { Chess } from "chess.js";

function outcomeOf(game: Chess, occurrences: number): string | null {
  if (game.isCheckmate())
    return (game.turn() === "w" ? "Black" : "White") + " wins by checkmate";
  if (game.isStalemate()) return "Draw by stalemate";
  if (game.isInsufficientMaterial()) return "Draw by insufficient material";
  if (occurrences >= 3) return "Draw by threefold repetition";
  if (game.isDrawByFiftyMoves()) return "Draw by fifty-move rule";
  return null;
}

export function replay(
  initialFen: string | undefined,
  moves: readonly string[],
) {
  const game = new Chess(initialFen);
  // chess.js FEN omits the en passant target when every capture is pinned.
  // Such positions have the same legal moves and count toward repetition.
  const occurrences = new Map<string, number>();
  function recordPosition() {
    const key = game.fen().split(" ").slice(0, 4).join(" ");
    const count = (occurrences.get(key) ?? 0) + 1;
    occurrences.set(key, count);
    return outcomeOf(game, count);
  }
  let outcome = recordPosition();
  let recentSan = "";
  for (const uci of moves) {
    const move = game
      .moves({ verbose: true })
      .find((candidate) => candidate.lan === uci);
    if (!move || outcome) throw new Error("Invalid move history");
    recentSan = game.move(move).san;
    outcome = recordPosition();
  }
  const fen = game.fen();
  return {
    game,
    fen,
    placement: fen.split(" ")[0],
    turn: game.turn(),
    legal: outcome ? [] : game.moves({ verbose: true }).map((move) => move.lan),
    recentSan,
    lastMove: moves.at(-1) ?? null,
    outcome,
  };
}
