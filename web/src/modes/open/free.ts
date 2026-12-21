export type FreeBoard = { cells: string; lastMove: string | null };

const files = "abcdefgh";
export function indexOfSquare(square: string) {
  return (8 - Number(square[1])) * 8 + files.indexOf(square[0]);
}
export function startFree(placement: string): FreeBoard {
  return {
    cells: placement.replaceAll("/", "").replace(/[1-8]/g, n => " ".repeat(Number(n))),
    lastMove: null,
  };
}
export function placementOf(free: FreeBoard) {
  return free.cells.match(/.{8}/g)!.join("/").replace(/ +/g, spaces => String(spaces.length));
}
export function emptySquares(free: FreeBoard) {
  return Array.from(free.cells, (piece, i) =>
    piece === " " ? files[i % 8] + (8 - Math.floor(i / 8)) : "",
  ).filter(Boolean);
}
export function moveFree(free: FreeBoard, from: string, to: string): FreeBoard {
  const cells = Array.from(free.cells);
  const source = indexOfSquare(from), destination = indexOfSquare(to);
  if (cells[source] === " " || cells[destination] !== " ") return free;
  cells[destination] = cells[source];
  cells[source] = " ";
  return { cells: cells.join(""), lastMove: from + to };
}
export function validFree(value: unknown, placement: string) {
  if (value == null) return true;
  if (typeof value !== "object") return false;
  const { cells, lastMove } = value as FreeBoard;
  const original = startFree(placement);
  if (lastMove === null) return cells === original.cells;
  return typeof cells === "string" && cells.length === 64 &&
    typeof lastMove === "string" && /^[a-h][1-8][a-h][1-8]$/.test(lastMove) &&
    cells[indexOfSquare(lastMove.slice(0, 2))] === " " &&
    cells[indexOfSquare(lastMove.slice(2))] !== " " &&
    Array.from(cells).sort().join("") === Array.from(original.cells).sort().join("");
}
