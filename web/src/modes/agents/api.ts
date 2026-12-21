import profiles from "../../../../docs/design/assets/agents/profiles.json";
import { replay } from "../../rules";

export { profiles };
export type Progress = {
  tool: "legal_moves" | "stockfish";
  status: "started" | "complete";
};
type Reply = { move: string; about: string };
function keys(value: unknown, names: string[]): boolean {
  return (
    !!value &&
    typeof value === "object" &&
    Object.keys(value).length === names.length &&
    names.every((name) => Object.hasOwn(value, name))
  );
}
export function compatible(value: unknown): boolean {
  if (!Array.isArray(value) || value.length !== profiles.length) return false;
  return profiles.every((p) => {
    const fields = ["id", "intro", "name", "elo", "about"] as const;
    return value.some(
      (row) => keys(row, [...fields]) && fields.every((k) => row[k] === p[k]),
    );
  });
}
export async function probe(signal: AbortSignal) {
  const r = await fetch("./api/agents", {
    cache: "no-store",
    redirect: "error",
    signal,
  });
  return r.status === 200 && compatible(await r.json());
}

export function safeProse(s: unknown): s is string {
  if (
    typeof s !== "string" ||
    !/\p{L}/u.test(s) ||
    [...s].length > 240 ||
    /[\p{C}\p{Zl}\p{Zp}]/u.test(s)
  )
    return false;
  const notation =
    /\b(?:[a-h][1-8][a-h][1-8][qrbn]?|[KQRBN][a-h1-8]?x?[a-h][1-8]|[a-h]x[a-h][1-8]|O-O(?:-O)?)\b/;
  const disclosure =
    /\b(stockfish|legal_moves|centipawns?|principal variation|candidate moves?|my plan|I (?:plan|intend) to|I(?: will|[’']ll) (?:move|play|capture|take|push|attack))\b|[<>`]|\b[a-h][1-8](?:=[QRBN]|[+#])|^\s*[a-h][1-8][.!]?\s*$/i;
  const pawnSequence = /\b(?:\d+\.(?:\.\.)?\s*|[a-h][1-8]\s+)[a-h][1-8]\b/i;
  const ellipsisOrCastling = /(?:\.{3}|…)\s*[a-h][1-8]\b|\b0-0(?:-0)?\b/i;
  const possibleReply =
    /\b(?:can|could|may|might|should|will|would|I[’']ll) (?:now |still |also |easily )?(?:contest|challenge|counter|strike|push|move|play|attack|capture|take|advance|answer|respond|develop)\b/i;
  const indirectSupport =
    /\b(?:indirect(?:ly)? (?:support\w*|defen[cds]\w*)|(?:support|defend)\w*(?: \w+){0,3} indirectly)\b/i;
  return (
    !notation.test(s) &&
    !disclosure.test(s) &&
    !pawnSequence.test(s) &&
    !ellipsisOrCastling.test(s) &&
    !possibleReply.test(s) &&
    !indirectSupport.test(s)
  );
}

export async function parseReply(
  response: Response,
  moves: string[],
  onTool: (p: Progress) => void,
  signal: AbortSignal,
): Promise<Reply> {
  const invalid = () => Error("Invalid Agent reply");
  if (
    response.status !== 200 ||
    response.headers.get("content-type")?.split(";")[0].trim().toLowerCase() !==
      "application/x-ndjson" ||
    !response.body
  )
    throw invalid();
  const reader = response.body.getReader();
  const decoder = new TextDecoder("utf-8", { fatal: true, ignoreBOM: true });
  const counts = { legal_moves: 0, stockfish: 0 };
  let buffer = "",
    result: Reply | undefined;
  try {
    while (true) {
      const { done, value } = await reader.read();
      signal.throwIfAborted();
      buffer += decoder.decode(value, { stream: !done });
      let newline;
      while ((newline = buffer.indexOf("\n")) >= 0) {
        if (result || newline > 8192) throw invalid();
        const event = JSON.parse(buffer.slice(0, newline));
        buffer = buffer.slice(newline + 1);
        if (
          event?.event === "tool" &&
          keys(event, ["event", "tool", "status"]) &&
          (event.tool === "legal_moves" || event.tool === "stockfish") &&
          (event.status === "started" || event.status === "complete")
        ) {
          const progress: Progress = { tool: event.tool, status: event.status };
          counts[progress.tool] += progress.status === "started" ? 1 : -1;
          if (counts[progress.tool] < 0) throw invalid();
          onTool(progress);
        } else if (
          event?.event === "result" &&
          keys(event, ["event", "move", "about"]) &&
          !counts.legal_moves &&
          !counts.stockfish &&
          safeProse(event.about) &&
          replay(undefined, moves).legal.includes(event.move)
        ) {
          result = { move: event.move, about: event.about };
        } else throw invalid();
      }
      if (buffer.length > 8192) throw invalid();
      if (done) break;
    }
    if (buffer || !result) throw invalid();
    return result;
  } finally {
    await reader.cancel().catch(() => {});
    reader.releaseLock();
  }
}
export async function requestReply(
  id: string,
  moves: string[],
  onTool: (p: Progress) => void,
  signal: AbortSignal,
) {
  const response = await fetch("./api/agent/" + id + "/move", {
    method: "POST",
    redirect: "error",
    signal,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ moves }),
  });
  return parseReply(response, moves, onTool, signal);
}
