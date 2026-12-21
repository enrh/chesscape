import { SQUARES, type Square } from "chess.js";

export const orientations = ["White", "Black", "Random"] as const;
type Orientation = typeof orientations[number];
export interface Session {
  version: 1;
  revision: number;
  orientation: Orientation;
  flipped: boolean;
  coordinates: boolean;
  target: Square;
  attempts: number;
  correct: number;
  feedback: "ready" | "miss" | "correct";
}

export const initial: Session = {
  version: 1, revision: 0, orientation: "White", flipped: false,
  coordinates: true, target: "d5", attempts: 0, correct: 0, feedback: "ready",
};

function pick(squares: readonly Square[], random: () => number) {
  return squares[Math.floor(random() * squares.length)];
}

export function newSession(previous: Session, random = Math.random): Session {
  const { orientation, coordinates, revision } = previous;
  return {
    ...initial, orientation, coordinates, revision,
    flipped: orientation === "Random" ? random() < 0.5 : orientation === "Black",
    target: pick(SQUARES, random),
  };
}

export function guess(session: Session, square: Square, random = Math.random): Session {
  const hit = session.target === square;
  return {
    ...session,
    feedback: hit ? "correct" : "miss",
    attempts: session.attempts + 1,
    correct: session.correct + Number(hit),
    target: hit ? pick(SQUARES.filter(s => s !== square), random) : session.target,
  };
}

export function tileColor(square: Square) {
  return (square.charCodeAt(0) - 97 + Number(square[1])) % 2 ? "dark" : "light";
}

export function validate(value: unknown): Session {
  const s = value as Partial<Session> | null;
  const count = (n: unknown): n is number => typeof n === "number" && Number.isSafeInteger(n) && n >= 0;
  if (!s || s.version !== 1 || !count(s.revision) || !count(s.attempts) ||
      !count(s.correct) || s.correct > s.attempts || !s.target || !SQUARES.includes(s.target) ||
      !s.orientation || !orientations.includes(s.orientation) || typeof s.flipped !== "boolean" ||
      typeof s.coordinates !== "boolean" || !(s.feedback === "ready" && s.attempts === 0 ||
        s.feedback === "miss" && s.attempts > s.correct || s.feedback === "correct" && s.correct > 0))
    throw new Error("Invalid Vision session");
  return s as Session;
}
