export const orientations = ["White", "Black", "Random"] as const;
type Orientation = (typeof orientations)[number];

export interface Session {
  target: string;
  missed: boolean;
  firstTry: number;
  solved: number;
  orientation: Orientation;
  flipped: boolean;
  coordinates: boolean;
}

export const defaults: Session = {
  target: "d4",
  missed: false,
  firstTry: 0,
  solved: 0,
  orientation: "White",
  flipped: false,
  coordinates: true,
};

const squares = Array.from({ length: 64 }, (_, i) =>
  "abcdefgh"[i % 8] + (1 + Math.floor(i / 8)),
);

export function validSession(value: unknown): boolean {
  if (!value || typeof value !== "object") return false;
  const s = value as Session;
  return squares.includes(s.target) && typeof s.missed === "boolean" &&
    Number.isSafeInteger(s.firstTry) && Number.isSafeInteger(s.solved) &&
    s.firstTry >= 0 && s.firstTry <= s.solved &&
    orientations.includes(s.orientation) && typeof s.flipped === "boolean" &&
    (s.orientation === "Random" || s.flipped === (s.orientation === "Black")) &&
    typeof s.coordinates === "boolean";
}

export function isLight(target: string) {
  return ("abcdefgh".indexOf(target[0]) + Number(target[1])) % 2 === 0;
}

export function guess(session: Session, square: string, random = Math.random): Session {
  if (square !== session.target) return { ...session, missed: true };
  const candidates = squares.filter(candidate => candidate !== square);
  return {
    ...session,
    target: candidates[Math.floor(random() * candidates.length)],
    firstTry: session.firstTry + (session.missed ? 0 : 1),
    solved: session.solved + 1,
    missed: false,
  };
}

export function orient(session: Session, orientation: Orientation, random = Math.random): Session {
  return {
    ...session,
    orientation,
    flipped: orientation === "Random" ? random() < 0.5 : orientation === "Black",
  };
}

export function flip(session: Session) {
  return orient(session, session.flipped ? "White" : "Black");
}
