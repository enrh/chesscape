import { SQUARES, type Square } from "chess.js";
import { pieceMap, replay, type Pieces } from "../../chess";
export const initial = () => ({
  version: 1,
  id: "open",
  revision: 0,
  moves: [] as string[],
  flipped: false,
  coordinates: true,
  evaluation: true,
  free: null as Pieces | null,
  dirty: false,
  last: null as string | null,
});
export type Activity = ReturnType<typeof initial>;
export function validate(input: unknown): Activity {
  const s = input as Activity;
  if (
    !s ||
    s.version !== 1 ||
    s.id !== "open" ||
    !Number.isSafeInteger(s.revision) ||
    s.revision < 0 ||
    !Array.isArray(s.moves) ||
    [s.flipped, s.coordinates, s.evaluation, s.dirty].some(
      (v) => typeof v !== "boolean",
    )
  )
    throw Error();
  const pieces = pieceMap(replay(s.moves));
  if (s.free !== null) {
    if (!s.free || Array.isArray(s.free) || typeof s.free !== "object")
      throw Error();
    const inventory = (map: Pieces) =>
      Object.values(map)
        .map((p) => p!.color + p!.type)
        .sort()
        .join(",");
    if (
      Object.entries(s.free).some(
        ([sq, p]) =>
          !SQUARES.includes(sq as Square) ||
          !p ||
          !["w", "b"].includes(p.color) ||
          !["p", "r", "n", "b", "q", "k"].includes(p.type),
      ) ||
      inventory(s.free) !== inventory(pieces)
    )
      throw Error();
    if (
      s.last !== null &&
      (typeof s.last !== "string" || !/^([a-h][1-8]){2}$/.test(s.last))
    )
      throw Error();
  } else if (s.dirty || s.last !== null) throw Error();
  return s;
}
