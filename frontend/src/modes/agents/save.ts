import { storageKey } from "../../app/storage";
import { profiles } from "../../agent-api/roster";
import { observation } from "../../agent-api/turn";
import { replay } from "../../chess";

export const key = () => storageKey("agents");
export const defaults = {
  flipped: false,
  coordinates: true,
  evaluation: true,
  commentary: true,
  tools: true,
};
export type Game = typeof defaults & {
  version: 1;
  gameId: string;
  revision: number;
  agentId: string;
  color: "w";
  moves: string[];
  lastObservation: string | null;
};
export function readSlot() {
  let raw: string | null = null;
  try {
    raw = localStorage.getItem(key());
    if (raw === null) return { raw, game: null, error: "" };
    const game = JSON.parse(raw);
    if (
      game.version !== 1 ||
      !game.gameId ||
      typeof game.gameId !== "string" ||
      game.color !== "w" ||
      !Number.isSafeInteger(game.revision) ||
      game.revision < 0 ||
      !profiles.some((p) => p.id === game.agentId) ||
      !Array.isArray(game.moves) ||
      !(game.lastObservation === null || observation(game.lastObservation)) ||
      Object.keys(defaults).some(
        (k) => k in game && typeof game[k] !== "boolean",
      )
    )
      throw Error();
    replay(game.moves);
    return { raw, game: { ...defaults, ...game } as Game, error: "" };
  } catch {
    return {
      raw,
      game: null,
      error:
        "Saved activity could not be read. Check storage or clear saved activity.",
    };
  }
}
