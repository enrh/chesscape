import type { Pieces } from "../../rules";

export interface FreeBoard {
  pieces: Pieces;
  lastMove?: string;
}

export const squares = Array.from(
  { length: 64 },
  (_, i) => "abcdefgh"[i % 8] + (1 + Math.floor(i / 8)),
);

export function moveFree(
  board: FreeBoard,
  from: string,
  to: string,
): FreeBoard | undefined {
  if (
    !squares.includes(from) ||
    !squares.includes(to) ||
    !board.pieces[from] ||
    board.pieces[to]
  )
    return;
  const pieces = { ...board.pieces, [to]: board.pieces[from] };
  delete pieces[from];
  return { pieces, lastMove: from + to };
}

export function validFree(board: FreeBoard, original: Pieces) {
  if (
    !board ||
    !board.pieces ||
    typeof board.pieces !== "object" ||
    Array.isArray(board.pieces)
  )
    return false;
  const entries = Object.entries(board.pieces);
  if (
    !entries.every(
      ([id, piece]) =>
        squares.includes(id) &&
        piece &&
        typeof piece.color === "string" &&
        typeof piece.type === "string" &&
        /^[wb]$/.test(piece.color) &&
        /^[prnbqk]$/.test(piece.type),
    )
  )
    return false;
  if (board.lastMove === undefined)
    return (
      entries.length === Object.keys(original).length &&
      entries.every(
        ([id, piece]) =>
          original[id]?.type === piece.type &&
          original[id]?.color === piece.color,
      )
    );
  const inventory = (pieces: Pieces) =>
    Object.values(pieces)
      .map((p) => p.color + p.type)
      .sort()
      .join(",");
  return (
    typeof board.lastMove === "string" &&
    /^[a-h][1-8][a-h][1-8]$/.test(board.lastMove) &&
    !board.pieces[board.lastMove.slice(0, 2)] &&
    !!board.pieces[board.lastMove.slice(2)] &&
    inventory(board.pieces) === inventory(original)
  );
}
