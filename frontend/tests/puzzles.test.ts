import { describe, it, expect, vi } from "vitest";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { Chess } from "chess.js";
import {
  answer,
  start,
  choose,
  fresh,
  restore,
  type Puzzle,
} from "../src/modes/puzzles/model";
import { evaluatePosition } from "../src/modes/puzzles";
const raw = readFileSync(new URL("../../puzzles.json", import.meta.url));
const data: Puzzle[] = JSON.parse(raw.toString());
const ix = data.find((p) => p.id === "IxSSN")!;
describe("puzzles", () => {
  it("verifies the source checksum and replays every supplied line", () => {
    expect(createHash("sha256").update(raw).digest("hex")).toBe(
      "7a7feadad04e3f32292b4aecddd2c4ff4e3d22b5e228a974549d40e4ac5d03d0",
    );
    expect(data.length).toBe(5000);
    expect(new Set(data.map((p) => p.id)).size).toBe(5000);
    for (const puzzle of data) {
      const game = new Chess(puzzle.fen);
      for (const move of puzzle.moves) {
        const played = game.move({
          from: move.slice(0, 2),
          to: move.slice(2, 4),
          promotion: move[4],
        });
        if (played.lan !== move) throw Error(puzzle.id + " " + move);
      }
    }
  }, 120000);
  it("samples eligible puzzles and skips a previous ID", () => {
    for (let target = 500; target <= 2500; target += 100) {
      const first = choose(data, target, undefined, () => 0);
      const next = choose(data, target, first.id, () => 0);
      expect(next.id).not.toBe(first.id);
      expect(Math.abs(next.rating - target)).toBeLessThanOrEqual(50);
    }
  });
  it("rejects wrong answers and accepts alternate immediate mates", () => {
    const pos = start(ix);
    expect(answer(ix, pos, "h7g7")).toBeUndefined();
    expect(pos.moves).toEqual(["e6g7"]);
    expect(
      answer({ ...ix, moves: ["e6g7", "h7g7"] }, pos, "h7h8")?.solved,
    ).toBe(true);
  });
  it("restores paired moves and supplies evaluation with the exact prior history", async () => {
    const puzzle = data[0],
      initial = fresh(puzzle, 500);
    expect(initial.evaluation).toBe(false);
    expect(initial.orientation).toBe("black");
    const result = answer(puzzle, start(puzzle), puzzle.moves[1])!;
    const evaluator = vi.fn().mockResolvedValue("Good"),
      signal = new AbortController().signal;
    await evaluatePosition(result.played, evaluator, signal);
    expect(evaluator).toHaveBeenCalledExactlyOnceWith(
      puzzle.fen,
      [puzzle.moves[0]],
      puzzle.moves[1],
      signal,
    );
    expect(result.after.moves).toEqual(puzzle.moves.slice(0, 3));
    expect(
      restore(data, { ...initial, answers: result.after.moves.slice(1) })
        .position.fen,
    ).toBe(result.after.fen);
  });
});
