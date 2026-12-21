import { START } from "../rules";

const opening = "e2e4 e7e5 g1f3 b8c6 f1b5 a7a6 b5a4 g8f6".split(" ");

function quality(loss: number) {
  if (loss <= 20) return "Excellent";
  if (loss <= 50) return "Good";
  if (loss <= 100) return "Inaccuracy";
  if (loss <= 200) return "Mistake";
  return "Blunder";
}

let cancelActive: (() => void) | undefined;

export async function classify(
  fen: string,
  prior: string[],
  played: string,
  signal: AbortSignal,
) {
  if (signal.aborted) return null;
  cancelActive?.();
  if (
    fen === START &&
    opening[prior.length] === played &&
    prior.every((move, i) => opening[i] === move)
  )
    return "Book";

  const base = fen === START ? "startpos" : "fen " + fen;
  const position =
    "position " + base + (prior.length ? " moves " + prior.join(" ") : "");
  let worker: Worker;
  try {
    worker = new Worker(
      new URL("engine/stockfish-19-lite-single.js", document.baseURI),
    );
  } catch {
    return null;
  }
  return new Promise<string | null>((resolve) => {
    let phase: "uci" | "ready" | "best" | "played" = "uci";
    let bestMove: string;
    let bestScore: number;
    let score: number | undefined;

    function finish(result: string | null) {
      if (cancelActive !== cancel) return;
      clearTimeout(timer);
      signal.removeEventListener("abort", cancel);
      worker.onmessage = null;
      worker.terminate();
      cancelActive = undefined;
      resolve(result);
    }
    function cancel() {
      finish(null);
    }
    const timer = setTimeout(cancel, 30_000);
    cancelActive = cancel;
    signal.addEventListener("abort", cancel, { once: true });
    worker.onerror = cancel;
    worker.onmessageerror = cancel;
    worker.onmessage = ({ data }) => {
      if (cancelActive !== cancel || typeof data !== "string") return;
      if (phase === "uci" && data === "uciok") {
        phase = "ready";
        worker.postMessage("isready");
      } else if (phase === "ready" && data === "readyok") {
        phase = "best";
        worker.postMessage(position);
        worker.postMessage("go depth 10");
      } else if (phase === "best" || phase === "played") {
        if (
          data.startsWith("info depth ") &&
          !/\b(?:lowerbound|upperbound)\b/.test(data)
        ) {
          const match = /\bscore (cp|mate) (-?\d+)\b/.exec(data);
          if (match) {
            const value = Number(match[2]);
            score = match[1] === "cp" ? value : value > 0 ? 100_000 : -100_000;
          }
        }
        const move = /^bestmove ([a-h][1-8][a-h][1-8][qrbn]?)(?:\s|$)/.exec(
          data,
        );
        if (!data.startsWith("bestmove ")) return;
        if (!move || score === undefined) return cancel();
        if (phase === "best") {
          bestMove = move[1];
          bestScore = score;
          score = undefined;
          phase = "played";
          worker.postMessage(position);
          worker.postMessage("go depth 10 searchmoves " + played);
        } else {
          finish(
            move[1] === played
              ? quality(
                  bestMove === played ? 0 : Math.max(0, bestScore - score),
                )
              : null,
          );
        }
      }
    };
    worker.postMessage("uci");
  });
}
