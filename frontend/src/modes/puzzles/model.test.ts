import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { choose, start, targets, validate, type Puzzle } from "./model";
import {
  validateLines,
  validateAsset,
} from "../../../scripts/validate-puzzles.mjs";
const bytes = readFileSync("../puzzles.json");
const rows: Puzzle[] = JSON.parse(bytes.toString());
it(
  "checks the original asset and legally replays every ply",
  () => validateAsset(bytes),
  15000,
);
it("rejects malformed fixtures", () => {
  const p = rows[0];
  for (const bad of [
    [p, p],
    [{ ...p, fen: "?" }],
    [{ ...p, moves: [] }],
    [{ ...p, moves: ["e2e4"] }],
    [{ ...p, moves: ["a8a7", "a7a8"] }],
    [{ ...p, rating: "500" }],
    [{ ...p, themes: null }],
  ])
    expect(() => validateLines(bad)).toThrow();
  expect(() => validateAsset(Buffer.from("[]"))).toThrow(/checksum/);
});
describe("rating selection", () => {
  for (const target of targets)
    it("draws uniformly near " + target, () => {
      const eligible = rows.filter((p) => Math.abs(p.rating - target) <= 50);
      for (let i = 0; i < eligible.length; i++)
        expect(
          choose(rows, target, undefined, () => (i + 0.5) / eligible.length),
        ).toBe(eligible[i]);
      expect(choose(rows, target, eligible[0].id, () => 0)).toBe(eligible[1]);
    });
  it("uses the nearest rating and retains a sole match", () => {
    const pool = [rows[0], { ...rows[1], rating: 900 }];
    expect(choose(pool, 800, pool[1].id)).toBe(pool[1]);
  });
});
it("accepts only completed player/reply pairs or the end of a known line", () => {
  const s = start(rows[0]);
  for (const cursor of [1, 3, 5, 6])
    expect(validate({ ...s, cursor }, rows).cursor).toBe(cursor);
  for (const cursor of [0, 2, 4, 7])
    expect(() => validate({ ...s, cursor }, rows)).toThrow();
  expect(() => validate({ ...s, id: "missing" }, rows)).toThrow();
});
