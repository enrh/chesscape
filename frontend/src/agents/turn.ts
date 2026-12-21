import { replay, START } from "../rules";

export type Tool = "legal_moves" | "stockfish";
export type ToolEvent = {
  event: "tool";
  status: "started" | "complete";
  tool: Tool;
};
export class Unavailable extends Error {}
export class Interrupted extends Error {}
// Match the API projection's screen for notation, candidates and plans.
const disclosure =
  /[a-h][1-8]|\b[o0]-[o0]|\b(?:candidates?|variations?|plans?|stockfish|centipawns?|evaluation|engine|score|legal_moves|my (?:reasoning|analysis)|i (?:want|hope|aim|expect) to|i intend|i['’]ll|i will|i (?:could|might|may)|best moves?|next moves?|if you|(?:check)?mate in (?:\d+|[a-z]+)|\d+\s*cp|i(?:['’]m| am) (?:thinking|considering|planning|going to))\b|[+-]\d|#\d|\b\d+\.\d+|\bmate in \d/i;
export function observation(value: unknown): value is string {
  return (
    typeof value === "string" &&
    [...value].length <= 180 &&
    /\p{L}/u.test(value) &&
    !disclosure.test(value) &&
    !/[\p{C}\p{Z}]/u.test(value.replaceAll(" ", ""))
  );
}
function invalid(): never {
  throw new Error("Invalid Agent response");
}

export async function requestTurn(
  id: string,
  moves: string[],
  onTool: (event: ToolEvent) => void,
  signal: AbortSignal,
) {
  let response: Response;
  try {
    response = await fetch("./agent/" + encodeURIComponent(id) + "/move", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ moves }),
      redirect: "error",
      signal,
    });
  } catch {
    throw new Interrupted();
  }
  if ([502, 503, 504].includes(response.status)) throw new Unavailable();
  if (
    response.status !== 200 ||
    response.headers.get("content-type")?.split(";")[0].trim().toLowerCase() !==
      "application/x-ndjson" ||
    !response.body
  )
    invalid();
  const reader = response.body.getReader();
  const decoder = new TextDecoder("utf-8", { fatal: true });
  const pending = { legal_moves: 0, stockfish: 0 };
  const legal = replay(START, moves).legal;
  let buffer = "",
    result: { move: string; about: string } | undefined,
    failed = false;
  function accept(line: string) {
    if (result || failed) invalid();
    const record = JSON.parse(line);
    if (!record || typeof record !== "object") invalid();
    const fields = Object.keys(record);
    // Every event is flat. Count member separators outside quoted strings,
    // before accepting the unique property names retained by JSON.parse.
    const separators =
      line.replace(/"(?:\\.|[^"\\])*"/g, "").split(":").length - 1;
    if (separators !== fields.length) invalid();
    const keys = fields.sort().join(",");
    if (record.event === "tool" && keys === "event,status,tool") {
      const tool: Tool = record.tool;
      if (tool !== "legal_moves" && tool !== "stockfish") invalid();
      if (record.status === "started") pending[tool]++;
      else if (record.status === "complete" && pending[tool]) pending[tool]--;
      else invalid();
      onTool(record);
    } else if (
      record.event === "result" &&
      keys === "about,event,move" &&
      !pending.legal_moves &&
      !pending.stockfish &&
      legal.includes(record.move) &&
      observation(record.about)
    ) {
      result = { move: record.move, about: record.about };
    } else if (
      record.event === "error" &&
      keys === "category,event" &&
      typeof record.category === "string"
    )
      failed = true;
    else invalid();
  }
  try {
    while (true) {
      let chunk;
      try {
        chunk = await reader.read();
      } catch {
        throw new Interrupted();
      }
      signal.throwIfAborted();
      if (chunk.done) break;
      buffer += decoder.decode(chunk.value, { stream: true });
      let end;
      while ((end = buffer.indexOf("\n")) >= 0) {
        accept(buffer.slice(0, end));
        buffer = buffer.slice(end + 1);
      }
    }
    try {
      buffer += decoder.decode();
    } catch {
      throw new Interrupted();
    }
    if (buffer || (!result && !failed)) throw new Interrupted();
    if (!result || failed) invalid();
    return result;
  } finally {
    void reader.cancel().catch(() => {});
    reader.releaseLock();
  }
}
