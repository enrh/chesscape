import { expect, it } from "vitest";
import {
  defaults,
  enableValidation,
  evaluationMove,
  restore,
} from "../src/modes/open/standard";
import { moveFree } from "../src/modes/open/free";
import { START, replay } from "../src/rules";

it.each([
  ["e2e4", "a7a6", "e4e5", "d7d5"],
  ["g1f3", "g8f6", "f3g1", "f6g8", "g1f3", "g8f6", "f3g1", "f6g8"],
])("restores the complete standard position after reload", (...moves) => {
  const saved = replay(START, moves);
  const state = restore({
    ...defaults(),
    moves,
    free: { pieces: saved.pieces },
  });
  expect(evaluationMove(state)).toBeUndefined();
  expect(enableValidation(state)).toBe(true);
  state.free = { pieces: saved.pieces };
  for (const [from, to] of [
    ["e1", "e8"],
    ["e1", "e1"],
    ["a3", "b4"],
    ["e1", "x2"],
  ])
    expect(moveFree(state.free, from, to)).toBeUndefined();
  state.free = moveFree(state.free, "e8", "g4")!;
  const loaded = restore(JSON.parse(JSON.stringify(state)));
  expect(enableValidation(loaded)).toBe(false);
  expect(loaded.free?.pieces.g4).toEqual({ color: "b", type: "k" });
  expect(evaluationMove(loaded)).toBeUndefined();
  expect(enableValidation(loaded, true)).toBe(true);
  expect(evaluationMove(loaded)).toBe(moves.at(-1));
  expect(replay(START, loaded.moves)).toEqual(saved);
});

it.each(["color", "type"])(
  "rejects a non-string free piece %s and recovers the legal game",
  (field) => {
    const moves = ["e2e4"];
    const position = replay(START, moves);
    const free = moveFree({ pieces: position.pieces }, "a1", "a3")!;
    const piece = free.pieces.a3;
    const corrupted = {
      ...piece,
      [field]: [piece[field as keyof typeof piece]],
    };
    const state = restore({
      ...defaults(),
      moves,
      free: { ...free, pieces: { ...free.pieces, a3: corrupted } },
    });
    expect(state.free).toBeUndefined();
    expect(replay(START, state.moves)).toEqual(position);
  },
);
