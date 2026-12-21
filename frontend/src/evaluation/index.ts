import { DEFAULT_POSITION } from "chess.js";
import { positions } from "../../../docs/design/agents.json";

interface Review {
  fen: string;
  moves: string[];
  move: string;
  revision: number;
  signal: AbortSignal;
}

export function classify(best: number, played: number) {
  const loss = Math.max(0, best - played);
  if (loss <= 15) return "Excellent";
  if (loss <= 50) return "Good";
  if (loss <= 100) return "Inaccuracy";
  if (loss <= 200) return "Mistake";
  return "Blunder";
}

export function exactScore(line: string) {
  if (
    !/^info depth 10\b/.test(line) ||
    /\b(?:lowerbound|upperbound)\b/.test(line)
  )
    return null;
  const match = /\bscore (cp|mate) (-?\d+)(?:\s|$)/.exec(line);
  if (!match) return null;
  const n = Number(match[2]);
  return match[1] === "cp" ? n : n > 0 ? 100000 : -100000;
}

export async function evaluate({ fen, moves, move, revision, signal }: Review) {
  const result = (quality: string | null) => ({ revision, quality });
  if (signal.aborted) return result(null);
  const history = [...moves, move];
  if (
    fen === DEFAULT_POSITION &&
    [positions.italian, positions.exchange].some((line) =>
      history.every((m, i) => line.moves[i] === m),
    )
  )
    return result("Book");

  let worker: Worker;
  try {
    worker = new Worker(
      new URL("engine/stockfish-19-lite-single.js", document.baseURI),
    );
  } catch {
    return result(null);
  }
  return new Promise<ReturnType<typeof result>>((resolve) => {
    const root =
      "position fen " + fen + (moves.length ? " moves " + moves.join(" ") : "");
    let stage: "uci" | "ready" | "best" | "played" = "uci";
    let score: number | null = null;
    let best = 0;
    function finish(quality: string | null) {
      worker.onmessage = null;
      worker.onerror = null;
      worker.terminate();
      clearTimeout(timer);
      signal.removeEventListener("abort", cancel);
      resolve(result(quality));
    }
    const cancel = () => finish(null);
    const timer = setTimeout(cancel, 20000);
    signal.addEventListener("abort", cancel, { once: true });
    worker.onerror = cancel;
    worker.onmessage = ({ data }) => {
      if (typeof data !== "string") return;
      const line = data.trim();
      if (stage === "uci" && line === "uciok") {
        stage = "ready";
        worker.postMessage("isready");
      } else if (stage === "ready" && line === "readyok") {
        stage = "best";
        worker.postMessage(root);
        worker.postMessage("go depth 10");
      } else if (stage === "best" || stage === "played") {
        score = exactScore(line) ?? score;
        if (!line.startsWith("bestmove ")) return;
        if (score === null) return cancel();
        if (stage === "played")
          return finish(
            line.split(/\s+/)[1] === move ? classify(best, score) : null,
          );
        best = score;
        score = null;
        stage = "played";
        worker.postMessage(root);
        worker.postMessage("go depth 10 searchmoves " + move);
      }
    };
    worker.postMessage("uci");
  });
}
