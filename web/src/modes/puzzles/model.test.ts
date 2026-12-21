import { describe, expect, it } from "vitest";
import { nearest, start, advance, valid } from "./model";
const short = {
  id: "A",
  rating: 500,
  fen: "2r2rk1/p2nqppp/4b3/1p1B4/1P1Q4/P5P1/1B2PP1P/R4RK1 b - - 2 18",
  moves: ["e6d5", "d4g7"],
  themes: [],
};
const long = {
  id: "B",
  rating: 502,
  fen: "5bk1/1p3p1p/p5p1/3b4/2QP4/qP2PN2/P2R1PPP/6K1 w - - 9 28",
  moves: ["c4d5", "a3c1", "d2d1", "c1d1", "f3e1", "d1e1"],
  themes: [],
};
describe("puzzle decisions", () => {
  it("samples equally near ratings", () => {
    expect(nearest([short, long], 501, () => 0)).toBe(short);
    expect(nearest([short, long], 501, () => 0.99)).toBe(long);
    expect(nearest([short, long], 800)).toBe(long);
  });
  it("faces the solver after setup and ends a two-ply line", () => {
    expect(start(short, 500)).toMatchObject({ flipped: false, ply: 1 });
    expect(advance(short, 1, "d4d5")).toBe(1);
    expect(advance(short, 1, "d4g7")).toBe(2);
  });
  it("commits replies with decisions and validates restore boundaries", () => {
    const session = start(long, 502);
    expect(session.flipped).toBe(true);
    for (const [index, ply] of [1, 3, 5].entries()) {
      const next = advance(long, ply, long.moves[ply]);
      expect(next).toBe([3, 5, 6][index]);
      expect(valid({ ...session, ply: next }, [long])).toBe(true);
    }
    expect(valid({ ...session, ply: 2 }, [long])).toBe(false);
  });
});

it("requires complete FEN fields and strict move counters at build", async () => {
  const stagePath = "../../../scripts/build/puzzles.mjs";
  const { parsePuzzleFen } = await import(stagePath);
  const fields = short.fen.split(" ");
  for (const fen of [
    fields.slice(0, 4).join(" "),
    short.fen + "x",
    short.fen.replace("2 18", "2x 18"),
  ]) {
    expect(() => parsePuzzleFen(fen)).toThrow();
  }
  expect(parsePuzzleFen(short.fen).fen()).toBe(short.fen);
});
