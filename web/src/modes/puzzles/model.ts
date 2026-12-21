import { replay } from "../../rules";

export interface Puzzle {
  id: string;
  rating: number;
  fen: string;
  moves: string[];
  themes: string[];
}
export interface Session {
  id: string;
  target: number;
  ply: number;
  flipped: boolean;
  coordinates: boolean;
  evaluation: boolean;
}

export function nearest(
  puzzles: Puzzle[],
  target: number,
  random = Math.random,
  previous?: string,
) {
  const distance = puzzles.reduce(
    (d, p) => Math.min(d, Math.abs(target - p.rating)),
    Infinity,
  );
  const nearest = puzzles.filter(
    (p) => Math.abs(target - p.rating) === distance,
  );
  const candidates =
    nearest.length > 1 ? nearest.filter((p) => p.id !== previous) : nearest;
  return candidates[Math.floor(random() * candidates.length)];
}
export function start(puzzle: Puzzle, target: number): Session {
  return {
    id: puzzle.id,
    target,
    ply: 1,
    flipped: replay(puzzle.fen, puzzle.moves.slice(0, 1)).turn === "b",
    coordinates: true,
    evaluation: true,
  };
}
export function valid(value: unknown, puzzles: Puzzle[]) {
  if (!value || typeof value !== "object") return false;
  const s = value as Session;
  const puzzle = puzzles.find((p) => p.id === s.id);
  if (
    !puzzle ||
    !Number.isSafeInteger(s.target) ||
    s.target < 500 ||
    !Number.isInteger(s.ply) ||
    s.ply < 1 ||
    s.ply > puzzle.moves.length ||
    (s.ply !== puzzle.moves.length && s.ply % 2 !== 1) ||
    [s.flipped, s.coordinates, s.evaluation].some((v) => typeof v !== "boolean")
  )
    return false;
  try {
    replay(puzzle.fen, puzzle.moves.slice(0, s.ply));
    return true;
  } catch {
    return false;
  }
}
export function advance(puzzle: Puzzle, ply: number, uci: string) {
  return puzzle.moves[ply] === uci
    ? Math.min(ply + 2, puzzle.moves.length)
    : ply;
}
