import { Chess, validateFen } from "chess.js";
import { createHash } from "node:crypto";

export function validateLines(rows) {
  const ids = new Set();
  let plies = 0;
  for (const { id, fen, moves, rating, themes } of rows) {
    if (
      typeof id !== "string" ||
      !id.length ||
      ids.has(id) ||
      typeof fen !== "string" ||
      !validateFen(fen).ok ||
      !Number.isInteger(rating) ||
      rating < 500 ||
      rating > 2500 ||
      !Array.isArray(themes) ||
      !themes.every((t) => typeof t === "string" && t.length) ||
      !Array.isArray(moves) ||
      moves.length < 2 ||
      moves.length % 2
    )
      throw Error("Invalid puzzle entry " + id);
    ids.add(id);
    const game = new Chess(fen);
    for (const uci of moves) {
      if (typeof uci !== "string" || !/^[a-h][1-8][a-h][1-8][qrbn]?$/.test(uci))
        throw Error("Invalid move in " + id);
      const move = game.move({
        from: uci.slice(0, 2),
        to: uci.slice(2, 4),
        promotion: uci[4],
      });
      if (move.lan !== uci) throw Error("Invalid promotion in " + id);
    }
    plies += moves.length;
  }
  return { count: ids.size, plies };
}

export function validateAsset(bytes) {
  if (
    createHash("sha256").update(bytes).digest("hex") !==
    "7a7feadad04e3f32292b4aecddd2c4ff4e3d22b5e228a974549d40e4ac5d03d0"
  )
    throw Error("Unexpected puzzles.json checksum");
  const { count, plies } = validateLines(JSON.parse(bytes));
  if (count !== 5000 || plies !== 24198)
    throw Error("Unexpected puzzle totals");
}
