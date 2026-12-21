import { readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { Chess } from "chess.js";

export function parsePuzzleFen(fen) {
  // chess.js accepts abbreviated FEN and parses clocks with parseInt.
  const fields = fen.split(" ");
  if (
    fields.length !== 6 ||
    !/^\d+$/.test(fields[4]) ||
    !/^[1-9]\d*$/.test(fields[5])
  )
    throw Error("Invalid FEN fields");
  return new Chess(fen);
}

export default async function stagePuzzles({ root, outDir }) {
  const bytes = await readFile(join(root, "../puzzles.json"));
  const puzzles = JSON.parse(bytes);
  const ids = new Set();
  if (!Array.isArray(puzzles) || puzzles.length !== 5000)
    throw Error("Expected 5000 puzzles");
  for (const { id, fen, moves, rating, themes } of puzzles) {
    try {
      if (
        typeof id !== "string" ||
        !id ||
        ids.has(id) ||
        !Number.isInteger(rating) ||
        typeof fen !== "string" ||
        !Array.isArray(themes) ||
        !themes.every((t) => typeof t === "string") ||
        !Array.isArray(moves) ||
        moves.length < 2 ||
        moves.length % 2
      )
        throw Error("Invalid puzzle data");
      ids.add(id);
      const game = parsePuzzleFen(fen);
      for (const uci of moves) {
        if (game.isGameOver() || !/^[a-h][1-8][a-h][1-8][qrbn]?$/.test(uci))
          throw Error("Invalid line");
        const move = game.move({
          from: uci.slice(0, 2),
          to: uci.slice(2, 4),
          promotion: uci[4],
        });
        if (move.lan !== uci) throw Error("Invalid UCI");
      }
    } catch (cause) {
      throw Error("Invalid puzzle " + id, { cause });
    }
  }
  await writeFile(join(outDir, "puzzles.json"), bytes);
}
