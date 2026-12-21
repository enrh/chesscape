import { apply, replay } from "../../rules";
import type { Position } from "../../rules";

export interface Puzzle {
  id: string;
  fen: string;
  moves: string[];
  rating: number;
  themes: string[];
}

export const ratings = Array.from({ length: 21 }, (_, i) => 500 + 100 * i);

export function choose(
  puzzles: Puzzle[],
  target: number,
  previous?: string,
  random = Math.random,
) {
  const eligible = puzzles.filter((p) => Math.abs(p.rating - target) <= 50);
  const others = eligible.filter((p) => p.id !== previous);
  const pool = others.length ? others : eligible;
  return pool[Math.floor(random() * pool.length)];
}

export function start(puzzle: Puzzle) {
  return replay(puzzle.fen, [puzzle.moves[0]]);
}

export function answer(puzzle: Puzzle, before: Position, move: string) {
  if (
    !before.legal.includes(move) ||
    before.moves.length >= puzzle.moves.length
  )
    return;
  const played = apply(before, move);
  const mate = played.outcome?.endsWith("checkmate");
  if (!mate && puzzle.moves[before.moves.length] !== move) return;
  const reply = !mate && puzzle.moves[played.moves.length];
  const after = reply ? apply(played, reply) : played;
  return {
    played,
    after,
    solved: Boolean(mate || after.moves.length === puzzle.moves.length),
  };
}

export function fresh(puzzle: Puzzle, difficulty = 800) {
  const position = start(puzzle);
  return {
    difficulty,
    id: puzzle.id,
    answers: [] as string[],
    solved: false,
    counted: false,
    count: 0,
    orientation: (position.turn === "w" ? "white" : "black") as
      "white" | "black",
    coordinates: true,
    evaluation: false,
  };
}

export function restore(puzzles: Puzzle[], raw: unknown) {
  const v = raw as ReturnType<typeof fresh> | undefined;
  const puzzle = puzzles.find((p) => p.id === v?.id);
  if (
    v &&
    puzzle &&
    ratings.includes(v.difficulty) &&
    Math.abs(v.difficulty - puzzle.rating) <= 50 &&
    Number.isSafeInteger(v.count) &&
    v.count >= 0 &&
    Array.isArray(v.answers) &&
    ["white", "black"].includes(v.orientation) &&
    [v.coordinates, v.evaluation, v.counted, v.solved].every(
      (x) => typeof x === "boolean",
    )
  ) {
    let position = start(puzzle);
    let solved = false;
    while (!solved && position.moves.length - 1 < v.answers.length) {
      const result = answer(
        puzzle,
        position,
        v.answers[position.moves.length - 1],
      );
      if (!result) break;
      position = result.after;
      solved = result.solved;
    }
    if (
      position.moves.length - 1 === v.answers.length &&
      position.moves.slice(1).every((m, i) => m === v.answers[i]) &&
      solved === v.solved &&
      (!solved || v.counted) &&
      (!v.counted || v.count > 0)
    )
      return { puzzle, position, state: { ...v } };
  }
  const chosen = choose(puzzles, 800);
  return { puzzle: chosen, position: start(chosen), state: fresh(chosen) };
}
