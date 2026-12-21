export const sides = ["White", "Black", "Random"] as const;
type Side = typeof sides[number];
type Orientation = "white" | "black";
export interface Session {
  side: Side;
  orientation: Orientation;
  coordinates: boolean;
  target: string;
  hits: number;
  attempts: number;
  last: boolean | null;
  ended: boolean;
}

const squares = Array.from({ length: 64 }, (_, i) => "abcdefgh"[i % 8] + (1 + Math.floor(i / 8)));

export function dark(square: string) {
  return ("abcdefgh".indexOf(square[0]) + Number(square[1])) % 2 === 1;
}

export function start(side: Side = "White", coordinates = true, random = Math.random): Session {
  const black = side === "Black" || (side === "Random" && random() >= 0.5);
  return { side, coordinates, orientation: black ? "black" : "white",
    target: squares[Math.floor(random() * 64)], hits: 0, attempts: 0, last: null, ended: false };
}

export function answer(state: Session, square: string, random = Math.random): Session {
  if (state.ended) return state;
  const last = square === state.target;
  const candidates = squares.filter(id => id !== state.target);
  return { ...state, last, attempts: state.attempts + 1, hits: state.hits + Number(last),
    target: candidates[Math.floor(random() * candidates.length)] };
}

export function valid(value: unknown): value is Session {
  if (!value || typeof value !== "object") return false;
  const s = value as Partial<Session>;
  return sides.some(side => side === s.side) && (s.orientation === "white" || s.orientation === "black")
    && typeof s.coordinates === "boolean" && typeof s.ended === "boolean"
    && squares.includes(s.target ?? "") && typeof s.hits === "number" && Number.isSafeInteger(s.hits)
    && typeof s.attempts === "number" && Number.isSafeInteger(s.attempts)
    && s.hits >= 0 && s.attempts >= s.hits
    && (s.attempts === 0 ? s.last === null : typeof s.last === "boolean")
    && (s.last !== true || s.hits > 0)
    && (s.last !== false || s.hits < s.attempts);
}
