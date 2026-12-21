export type Tool = "stockfish" | "legal_moves";
export type Progress = { tool: Tool; status: "started" | "complete" };
type Terminal =
  | { event: "result"; about: string; move: string }
  | { event: "error"; category: string };

export function observation(value: unknown): value is string {
  return (
    typeof value === "string" &&
    [...value].length <= 240 &&
    /\p{L}/u.test(value) &&
    !/\b(?:stockfish|legal_moves|multipv|centipawns?|cp)\b|\bmate\s+(?:in\s+)?[+−-]?\d+|\dcp\b|(?<!\w)[+−-]\d+\b|#[+−-]?\d+/i.test(
      value,
    ) &&
    !/[a-h][1-8][a-h][1-8]|\b[O0]-[O0]\b|\b(?:[KQRBN]?[a-h1-8]?x?)?[a-h][1-8](?:=[QRBN])?\b/i.test(
      value,
    )
  );
}

export async function turn(
  id: string,
  moves: string[],
  signal: AbortSignal,
  progress: (p: Progress) => void,
) {
  const response = await fetch("./api/agent/" + id + "/move", {
    method: "POST",
    redirect: "error",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ moves }),
    signal,
  });
  if (
    response.status !== 200 ||
    response.redirected ||
    !response.body ||
    response.headers.get("Content-Type")?.split(";")[0].trim().toLowerCase() !==
      "application/x-ndjson"
  )
    throw Error("Invalid move response");
  const reader = response.body.getReader();
  const decoder = new TextDecoder("utf-8", { fatal: true });
  const open = new Set<Tool>();
  let terminal: Terminal | undefined;
  let buffer = "";
  try {
    while (true) {
      const { done, value } = await reader.read();
      signal.throwIfAborted();
      buffer += decoder.decode(value, { stream: !done });
      let newline: number;
      while ((newline = buffer.indexOf("\n")) !== -1) {
        if (terminal) throw Error("Trailing data");
        const line = buffer.slice(0, newline);
        const data = JSON.parse(line);
        // Events are flat objects. JSON.parse folds duplicate keys, including
        // escaped spellings, so count the original member names before use.
        const strings = line.matchAll(/"(?:\\.|[^"\\])*"\s*(:)?/g);
        let members = 0;
        for (const token of strings) if (token[1]) members++;
        if (members !== Object.keys(data).length)
          throw Error("Invalid members");
        buffer = buffer.slice(newline + 1);
        const keys = Object.keys(data).sort().join(",");
        if (
          keys === "event,status,tool" &&
          data.event === "tool" &&
          ["legal_moves", "stockfish"].includes(data.tool) &&
          ["started", "complete"].includes(data.status)
        ) {
          if ((data.status === "started") === open.has(data.tool))
            throw Error("Unmatched tool");
          if (data.status === "started") open.add(data.tool);
          else open.delete(data.tool);
          progress(data);
        } else if (
          keys === "about,event,move" &&
          data.event === "result" &&
          !open.size &&
          typeof data.move === "string" &&
          /^[a-h][1-8][a-h][1-8][qrbn]?$/.test(data.move) &&
          observation(data.about)
        )
          terminal = data;
        else if (
          keys === "category,event" &&
          data.event === "error" &&
          typeof data.category === "string"
        )
          terminal = data;
        else throw Error("Invalid event");
      }
      if (done) break;
    }
    if (!terminal || buffer) throw Error("Incomplete response");
    return terminal;
  } finally {
    reader.releaseLock();
  }
}
