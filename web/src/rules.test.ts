import { it, expect } from "vitest";
import { replay } from "./rules";
it("removes the passed pawn and records the capture", () => {
  const state = replay(undefined, ["e2e4", "a7a6", "e4e5", "d7d5", "e5d6"]);
  expect(state.game.get("d5")).toBeUndefined();
  expect(state.recentSan).toBe("exd6");
});
it.each(["e2e5", "E2E4", "e2e4q", "e2e4 ", "0000", "e2e4\n"])(
  "rejects nonlegal or noncanonical %j",
  (move) => expect(() => replay(undefined, [move])).toThrow(),
);
it("stops at the third occurrence", () => {
  const moves = ["g1f3", "g8f6", "f3g1", "f6g8"];
  expect(replay(undefined, [...moves, ...moves]).outcome).toContain(
    "repetition",
  );
  expect(() => replay(undefined, [...moves, ...moves, "e2e4"])).toThrow();
});
it.each([
  ["7k/5Q2/7K/8/8/8/8/8 b - - 0 1", "stalemate"],
  ["7k/8/7K/8/8/8/8/8 w - - 0 1", "insufficient"],
  ["7k/8/7K/8/8/8/R7/8 w - - 100 51", "fifty"],
  ["7k/6Q1/7K/8/8/8/8/8 b - - 100 51", "checkmate"],
])("adjudicates %s", (fen, label) => {
  const result = replay(fen, []);
  expect(result.outcome).toContain(label);
  expect(result.legal).toEqual([]);
});
it("requires an explicit promotion choice", () => {
  const fen = "7k/P7/8/8/8/8/8/3K4 w - - 0 1";
  expect(
    replay(fen, []).legal.filter((m) => m.startsWith("a7a8")),
  ).toHaveLength(4);
  expect(() => replay(fen, ["a7a8"])).toThrow();
});

it("counts positions where the nominal en passant capture exposes check", () => {
  const setup = "e2e4 e7e5 d2d4 e5d4 e4e5 d8e7 g1f3 f7f5".split(" ");
  const cycle = "b1c3 g8h6 c3b1 h6g8".split(" ");
  expect(replay(undefined, setup).legal).not.toContain("e5f6");
  const moves = [...setup, ...cycle, ...cycle];
  expect(replay(undefined, moves).outcome).toBe("Draw by threefold repetition");
  expect(() => replay(undefined, [...moves, "b1c3"])).toThrow();
});
