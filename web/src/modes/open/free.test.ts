import { expect, test } from "vitest";
import { replay } from "../../rules";
import { emptySquares, moveFree, placementOf, startFree, validFree } from "./free";

test("free placement accepts either color and preserves every piece on occupied targets and back ranks", () => {
  const { placement } = replay(undefined, []);
  const initial = startFree(placement);
  expect(placementOf(initial)).toBe(placement);
  expect(emptySquares(initial)).toHaveLength(32);
  expect(moveFree(initial, "a2", "a7")).toBe(initial);
  const edited = moveFree(moveFree(initial, "a8", "e5"), "a2", "a8");
  expect(placementOf(edited).split("/")[0]).toBe("Pnbqkbnr");
  expect(validFree(edited, placement)).toBe(true);
  expect(validFree({ ...edited, cells: edited.cells.replace("P", "Q") }, placement)).toBe(false);
  expect(validFree({ ...edited, lastMove: null }, placement)).toBe(false);
  expect(validFree({ ...edited, lastMove: "b1a8" }, placement)).toBe(false);
});
