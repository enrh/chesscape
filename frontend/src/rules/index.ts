import { Chess, DEFAULT_POSITION } from "chess.js";
import type { Piece } from "chess.js";
export const START = DEFAULT_POSITION;
export type Pieces = Record<string, Piece>;
function ending(game: Chess, occurrences: number) {
  if (game.isCheckmate())
    return game.turn() === "w"
      ? "Black wins by checkmate"
      : "White wins by checkmate";
  if (game.isStalemate()) return "Draw by stalemate";
  if (game.isInsufficientMaterial()) return "Draw by insufficient material";
  if (occurrences >= 3) return "Draw by threefold repetition";
  if (game.isDrawByFiftyMoves()) return "Draw by fifty-move rule";
  return null;
}
export function replay(startFen: string, moves: readonly string[]) {
  const game = new Chess(startFen);
  const repetitions = new Map<string, number>();
  function countPosition() {
    // fen() omits an en passant target when every capturing pawn is pinned.
    const key = game.fen().split(" ", 4).join(" ");
    const count = (repetitions.get(key) ?? 0) + 1;
    repetitions.set(key, count);
    return count;
  }
  let occurrences = countPosition();
  for (const uci of moves) {
    if (ending(game, occurrences)) throw new Error("Game has ended");
    const move = game.moves({ verbose: true }).find((m) => m.lan === uci);
    if (!move) throw new Error("Illegal move");
    game.move(move);
    occurrences = countPosition();
  }
  const pieces: Pieces = {};
  for (const piece of game.board().flat())
    if (piece) pieces[piece.square] = { type: piece.type, color: piece.color };
  const outcome = ending(game, occurrences);
  const available = outcome ? [] : game.moves({ verbose: true });
  return {
    captures: available.filter((m) => m.captured).map((m) => m.lan),
    startFen,
    moves: [...moves],
    pieces,
    fen: game.fen(),
    san: game.history(),
    turn: game.turn(),
    outcome,
    legal: available.map((m) => m.lan),
  };
}
export type Position = ReturnType<typeof replay>;
export function apply(position: Position, uci: string) {
  return replay(position.startFen, [...position.moves, uci]);
}
