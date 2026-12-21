import { describe, expect, test, vi } from "vitest";
import { defaults, guess, orient, flip, validSession, isLight } from "./session";

describe("Vision practice", () => {
  test("draws every other square even with the previous target at either endpoint", () => {
    for (const target of ["a1", "d4", "h8"]) {
      const drawn = new Set(Array.from({ length: 63 }, (_, i) =>
        guess({ ...defaults, target }, target, () => (i + 0.5) / 63).target,
      ));
      expect(drawn.size).toBe(63);
      expect(drawn.has(target)).toBe(false);
    }
    expect(isLight("a1")).toBe(false);
    expect(isLight("h1")).toBe(true);
  });

  test("repeated misses and orientation changes preserve the target and first-try eligibility", () => {
    const draw = vi.fn(() => 0.25);
    const miss = guess(guess(defaults, "d5", draw), "b2", draw);
    expect(draw).not.toHaveBeenCalled();
    const random = orient(miss, "Random", draw);
    expect(draw).toHaveBeenCalledTimes(1);
    expect(random).toEqual({ ...miss, orientation: "Random", flipped: true });
    expect(flip(random)).toEqual(miss);
    const hit = guess(random, "d4", () => 0);
    expect(hit).toEqual({ ...random, target: "a1", missed: false, solved: 1 });
    expect(guess(hit, "a1", () => 0)).toEqual({ ...hit, target: "b1", firstTry: 1, solved: 2 });
  });

  test("validates the full session on restoration", () => {
    expect(validSession(defaults)).toBe(true);
    for (const patch of [{ target: "i2" }, { missed: null }, { firstTry: 1 },
      { solved: -1 }, { solved: 0.5 }, { orientation: "any" }, { flipped: true },
      { coordinates: 1 }]) expect(validSession({ ...defaults, ...patch })).toBe(false);
  });
});
