import { Chess, type Piece, type Square } from "chess.js";
export type Pieces = Partial<Record<Square, Piece>>;
const positionKey = (fen: string) => fen.split(" ").slice(0, 4).join(" ");
const repetitions = new WeakMap<
  Chess,
  { fen: string; counts: Map<string, number> }
>();
function repetitionState(game: Chess) {
  const fen = game.fen();
  const cached = repetitions.get(game);
  if (cached?.fen === fen) return cached;
  const history = game.history({ verbose: true });
  const positions = [
    history[0]?.before ?? fen,
    ...history.map((move) => move.after),
  ];
  const counts = new Map<string, number>();
  for (const position of positions) {
    const key = positionKey(position);
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  const state = { fen, counts };
  repetitions.set(game, state);
  return state;
}
export function outcome(game: Chess) {
  if (game.isCheckmate())
    return (game.turn() === "w" ? "Black" : "White") + " wins by checkmate";
  if (game.isStalemate()) return "Draw by stalemate";
  if (game.isInsufficientMaterial()) return "Draw by insufficient material";
  if (game.isDrawByFiftyMoves()) return "Draw by fifty-move rule";
  const state = repetitionState(game);
  if ((state.counts.get(positionKey(state.fen)) ?? 0) >= 3)
    return "Draw by repetition";
  return null;
}
export function applyMove(game: Chess, uci: string) {
  if (
    typeof uci !== "string" ||
    !/^[a-h][1-8][a-h][1-8][qrbn]?$/.test(uci) ||
    outcome(game)
  )
    throw Error("Invalid move");
  const from = uci.slice(0, 2) as Square,
    to = uci.slice(2, 4) as Square;
  if (
    !game
      .moves({ square: from, verbose: true })
      .some((move) => move.lan === uci)
  )
    throw Error("Illegal move");
  const state = repetitionState(game);
  const move = game.move({ from, to, promotion: uci[4] });
  state.fen = game.fen();
  const key = positionKey(state.fen);
  state.counts.set(key, (state.counts.get(key) ?? 0) + 1);
  return move;
}
export function replay(moves: readonly string[], fen?: string) {
  const game = new Chess(fen);
  for (const move of moves) applyMove(game, move);
  return game;
}
export function pieceMap(game: Chess): Pieces {
  return Object.fromEntries(
    game
      .board()
      .flat()
      .flatMap((p) =>
        p ? [[p.square, { color: p.color, type: p.type }]] : [],
      ),
  );
}
