import { describe, expect, it } from "vitest";
import { observation } from "./turn";
describe("Agent observations", () => {
  it.each([
    "stockfish",
    "legal_moves",
    "multipv",
    "centipawns",
    "score cp 90",
    "mate 3",
    "+0.3",
    "−22",
    "#-2",
    "Nxf3",
    "e2e4",
    "e8=Q",
    "O-O-O",
    "123",
    "   ",
    "Ω".repeat(241),
  ])("filters %s", (text) => expect(observation(" " + text + " ")).toBe(false));
  it("counts Unicode code points and accepts ordinary speech", () =>
    expect(observation("𐐀".repeat(240))).toBe(true));
});
