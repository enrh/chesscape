import { afterEach, expect, test, vi } from "vitest";
import { classify } from "../src/evaluation";
import { START } from "../src/rules";

class Engine {
  static current: Engine;
  constructor() {
    Engine.current = this;
  }
  commands: string[] = [];
  postMessage(command: string) {
    this.commands.push(command);
  }
  terminate = vi.fn();
  onmessage?: (e: { data: string }) => void;
  say(data: string) {
    this.onmessage?.({ data });
  }
}
function setup(fen = START, prior: string[] = [], played = "a2a3") {
  vi.stubGlobal("document", { baseURI: "https://example.test/chess/" });
  vi.stubGlobal("Worker", Engine);
  const controller = new AbortController();
  const result = classify(fen, prior, played, controller.signal);
  return { controller, result, engine: Engine.current };
}
afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});
test("all exact Ruy López prefixes are Book without a worker", async () => {
  const moves: string[] = [];
  for (const move of "e2e4 e7e5 g1f3 b8c6 f1b5 a7a6 b5a4 g8f6".split(" ")) {
    expect(
      await classify(START, moves, move, new AbortController().signal),
    ).toBe("Book");
    moves.push(move);
  }
});
test.each([
  [-10, "Excellent"],
  [20, "Excellent"],
  [21, "Good"],
  [50, "Good"],
  [51, "Inaccuracy"],
  [100, "Inaccuracy"],
  [101, "Mistake"],
  [200, "Mistake"],
  [201, "Blunder"],
])("loss %s yields %s", async (loss, label) => {
  const { result, engine } = setup();
  for (const line of [
    "uciok",
    "readyok",
    "info depth 10 score cp 0",
    "bestmove e2e4",
    "info depth 10 score cp " + -Number(loss),
    "bestmove a2a3",
  ])
    engine.say(line);
  expect(await result).toBe(label);
});
test.each([
  ["mate 3", "mate 7", "e2e4", "Excellent"],
  ["cp 50", "mate -2", "e2e4", "Blunder"],
  ["mate 3", "cp 100", "e2e4", "Blunder"],
  ["cp 500", "cp 0", "a2a3", "Excellent"],
])(
  "uses final exact scores and identical best move",
  async (best, played, move, label) => {
    const { engine, result } = setup();
    for (const line of [
      "uciok",
      "readyok",
      "info depth 9 score cp 0",
      "info depth 10 score " + best,
      "info depth 10 score cp 10 lowerbound",
      "bestmove " + move,
      "info depth 10 score " + played,
      "info depth 10 score cp -900 upperbound",
      "bestmove a2a3",
    ])
      engine.say(line);
    expect(await result).toBe(label);
  },
);
test("both puzzle searches replay setup exactly once from the supplied FEN", async () => {
  const fen = "7k/8/8/8/8/7K/5P2/8 w - - 0 1";
  const { result, engine } = setup(fen, ["f2f3"], "h8h7");
  for (const line of [
    "uciok",
    "readyok",
    "info depth 10 score cp 30",
    "bestmove h8g7",
    "bestmove h8h7",
  ])
    engine.say(line);
  const position = "position fen " + fen + " moves f2f3";
  expect(engine.commands).toEqual([
    "uci",
    "isready",
    position,
    "go depth 10",
    position,
    "go depth 10 searchmoves h8h7",
  ]);
  expect(await result).toBeNull();
});
test("supersession, abort, late callbacks and timeout", async () => {
  vi.useFakeTimers();
  const first = setup();
  const late = first.engine.onmessage!;
  const second = setup();
  late({ data: "uciok" });
  expect(first.engine.commands).toEqual(["uci"]);
  expect(await first.result).toBeNull();
  second.controller.abort();
  expect(await second.result).toBeNull();
  const third = setup();
  vi.advanceTimersByTime(30_000);
  expect(await third.result).toBeNull();
  for (const { engine } of [first, second, third])
    expect(engine.terminate).toHaveBeenCalledTimes(1);
});
