import { expect, test, vi } from "vitest";
import { SQUARES } from "chess.js";
import { guess, initial, newSession, tileColor, validate } from "./model";

test.each([
  ["White", 0.1, false, 1], ["Black", 0.9, true, 1],
  ["Random", 0.1, true, 2], ["Random", 0.9, false, 2],
] as const)("%s with sample %d", (orientation, sample, flipped, calls) => {
  const random = vi.fn(() => sample);
  const session = newSession({ ...initial, orientation }, random);
  expect(random).toHaveBeenCalledTimes(calls);
  expect(session.flipped).toBe(flipped);
  session.flipped = !flipped;
  const miss = guess(session, SQUARES.find(s => s !== session.target)!, random);
  expect(miss).toMatchObject({ target: session.target, feedback: "miss", correct: 0, attempts: 1 });
  const hit = guess(miss, session.target, random);
  expect(hit).toMatchObject({ flipped: !flipped, feedback: "correct", correct: 1, attempts: 2 });
  expect(hit.target).not.toBe(session.target);
  expect(validate(JSON.parse(JSON.stringify(hit)))).toEqual(hit);
  expect(random).toHaveBeenCalledTimes(calls + 1);
});
test("tile colors match the board and invalid records fail validation", () => {
  expect(tileColor("a1")).toBe("dark");
  expect(tileColor("d5")).toBe("light");
  expect(() => validate({ ...initial, correct: 2 })).toThrow();
});
