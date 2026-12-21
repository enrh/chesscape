import { describe, it, expect } from "vitest";
import { Chess } from "chess.js";
import { applyMove, outcome, replay } from "./index";
describe("standard game", () => {
  it("replays en passant and numbers SAN", () => {
    const game = replay(["e2e4", "a7a6", "e4e5", "d7d5", "e5d6"]);
    expect(game.get("d5")).toBeUndefined();
    expect(game.pgn()).toContain("1. e4 a6 2. e5 d5 3. exd6");
  });
  it("rejects illegal or noncanonical input without mutation", () => {
    const g = new Chess(),
      fen = g.fen();
    for (const bad of ["e2e5", "E2E4", "e2e4q", "Nf3"]) {
      expect(() => applyMove(g, bad)).toThrow();
      expect(g.fen()).toBe(fen);
    }
  });
  it("replays both castles", () => {
    const g = replay(["e1g1", "e8c8"], "r3k2r/8/8/8/8/8/8/R3K2R w KQkq - 0 1");
    expect(g.history()).toEqual(["O-O", "O-O-O"]);
    expect(g.get("d8")?.type).toBe("r");
  });
  it.each(["q", "r", "b", "n"])("promotes to %s", (p) =>
    expect(
      replay(["a7a8" + p], "7k/P7/8/8/8/8/8/4K3 w - - 0 1").get("a8")?.type,
    ).toBe(p),
  );
  it("prioritizes mate and distinguishes stalemate and material", () => {
    expect(outcome(new Chess("7k/6Q1/6K1/8/8/8/8/8 b - - 100 1"))).toMatch(
      /checkmate/,
    );
    expect(outcome(new Chess("7k/5Q2/6K1/8/8/8/8/8 b - - 0 1"))).toMatch(
      /stalemate/,
    );
    expect(outcome(new Chess("7k/8/6K1/8/8/8/8/8 b - - 0 1"))).toMatch(
      /material/,
    );
  });
  it("locks actual repetition and 100 halfmoves only", () => {
    const cycle = ["g1f3", "g8f6", "f3g1", "f6g8"],
      moves = [...cycle, ...cycle];
    expect(outcome(replay(moves.slice(0, -1)))).toBeNull();
    const g = replay(moves);
    expect(outcome(g)).toMatch(/repetition/);
    expect(() => applyMove(g, "e2e4")).toThrow();
    const clock = new Chess("7k/8/8/8/8/8/8/R3K3 w - - 99 51");
    expect(outcome(clock)).toBeNull();
    applyMove(clock, "a1b1");
    expect(outcome(clock)).toMatch(/fifty/);
  });
});
it("counts identical positions when the en passant pawn is pinned", () => {
  const moves =
    "e2e4 e7e5 d2d4 e5d4 e4e5 d8e7 g1f3 f7f5 b1c3 b8c6 c3b1 c6b8 b1c3 b8c6 c3b1 c6b8".split(
      " ",
    );
  const game = replay(moves);
  expect(outcome(game)).toBe("Draw by repetition");
  expect(() => applyMove(game, "b1c3")).toThrow();
});
