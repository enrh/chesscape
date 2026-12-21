// Every prefix of each named line is a known position from the standard start.
const openings = {
  "King's Pawn": "e2e4 e7e5",
  "Italian Game": "e2e4 e7e5 g1f3 b8c6 f1c4 f8c5 c2c3 g8f6",
};
export function isBook(fen: string | undefined, history: string) {
  return !fen && !!history && Object.values(openings).some(line =>
    (line + " ").startsWith(history + " "));
}

export function classify(best: number, played: number) {
  const loss = Math.max(0, best - played);
  if (loss <= 20) return "Excellent";
  if (loss <= 50) return "Good";
  if (loss <= 100) return "Inaccuracy";
  if (loss <= 200) return "Mistake";
  return "Blunder";
}
type Quality = ReturnType<typeof classify>;
export class EvaluationEngine {
  private queue = Promise.resolve();
  private worker?: Worker;
  private receive?: (line: string) => void;
  private fail?: () => void;

  constructor(private create = () => new Worker("./engine/stockfish-19-lite-single.js")) {}

  dispose() {
    this.fail?.();
    this.worker?.terminate();
    this.worker = undefined;
  }

  private exchange(command: string, done: (line: string) => boolean) {
    return new Promise<void>((resolve, reject) => {
      const finish = (failed: boolean) => {
        clearTimeout(timer);
        this.receive = this.fail = undefined;
        if (failed) reject(new Error("Engine unavailable"));
        else resolve();
      };
      const timer = setTimeout(() => finish(true), 15000);
      this.receive = line => { if (done(line)) finish(false); };
      this.fail = () => finish(true);
      this.worker!.postMessage(command);
    });
  }

  private async search(position: string, move: string, signal: AbortSignal) {
    if (signal.aborted) return;
    this.worker!.postMessage(position);
    let score: number | undefined;
    const stop = () => this.worker?.postMessage("stop");
    signal.addEventListener("abort", stop);
    try {
      await this.exchange("go depth 10" + (move ? " searchmoves " + move : ""), line => {
        if (/^info depth 10\b/.test(line) && !/\b(?:lowerbound|upperbound)\b/.test(line)) {
          const match = line.match(/\bscore (cp|mate) (-?\d+)\b/);
          if (match) score = match[1] === "cp" ? Number(match[2]) : Math.sign(Number(match[2])) * 100000;
        }
        return line.startsWith("bestmove ");
      });
    } finally {
      signal.removeEventListener("abort", stop);
    }
    return signal.aborted ? undefined : score;
  }

  evaluate(fen: string | undefined, history: string, signal: AbortSignal): Promise<Quality | undefined> {
    const run = async () => {
      if (signal.aborted) return;
      try {
        if (!this.worker) {
          const worker = this.worker = this.create();
          worker.onmessage = ({data}) => {
            if (worker === this.worker) for (const line of String(data).split(/\r?\n/)) this.receive?.(line.trim());
          };
          worker.onerror = worker.onmessageerror = () => { if (worker === this.worker) this.dispose(); };
          await this.exchange("uci", line => line === "uciok");
          await this.exchange("isready", line => line === "readyok");
        }
        const moves = history.split(" ");
        const played = moves.pop()!;
        const position = "position " + (fen ? "fen " + fen : "startpos") +
          (moves.length ? " moves " + moves.join(" ") : "");
        const best = await this.search(position, "", signal);
        if (best === undefined) return;
        const score = await this.search(position, played, signal);
        if (score !== undefined) return classify(best, score);
      } catch {
        this.dispose();
      }
    };
    const result = this.queue.then(run);
    this.queue = result.then(() => {});
    return result;
  }
}
