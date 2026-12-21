import { replay } from "../../chess";
export interface Puzzle {
  id: string;
  fen: string;
  moves: string[];
  rating: number;
  themes: string[];
}
export const targets = Array.from({ length: 21 }, (_, i) => 500 + i * 100);
export function choose(
  rows: Puzzle[],
  target: number,
  previous?: string,
  random = Math.random,
) {
  const distance = (row: Puzzle) => Math.abs(row.rating - target);
  const range = Math.max(50, Math.min(...rows.map(distance)));
  const eligible = rows.filter((row) => distance(row) <= range);
  const pool =
    eligible.length > 1
      ? eligible.filter((row) => row.id !== previous)
      : eligible;
  return pool[Math.floor(random() * pool.length)];
}
export function start(p: Puzzle, target = 500) {
  return {
    version: 1,
    id: p.id,
    target,
    cursor: 1,
    feedback: "",
    flipped: replay(p.moves.slice(0, 1), p.fen).turn() === "b",
    coordinates: true,
    evaluation: true,
    revision: 0,
  };
}
export type Activity = ReturnType<typeof start>;
export const outside = "That move is outside the puzzle line.";
export function validate(value: unknown, rows: Puzzle[]) {
  const s = value as Activity;
  const p = rows.find((p) => p.id === s?.id);
  if (
    !p ||
    s.version !== 1 ||
    !targets.includes(s.target) ||
    !Number.isSafeInteger(s.revision) ||
    s.revision < 0 ||
    ![s.flipped, s.coordinates, s.evaluation].every(
      (v) => typeof v === "boolean",
    ) ||
    !Number.isInteger(s.cursor) ||
    s.cursor < 1 ||
    s.cursor > p.moves.length ||
    (s.cursor % 2 === 0 && s.cursor !== p.moves.length) ||
    !["", outside, "That move is illegal."].includes(s.feedback) ||
    (s.cursor === p.moves.length && s.feedback)
  )
    throw Error("Invalid puzzle activity");
  replay(p.moves.slice(0, s.cursor), p.fen);
  return s;
}
