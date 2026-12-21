import { afterEach, expect, it, vi } from "vitest";
import { EvaluationEngine, classify, isBook } from "./engine";

afterEach(() => vi.useRealTimers());

it("recognizes only complete standard opening prefixes", () => {
  const italian = "e2e4 e7e5 g1f3 b8c6 f1c4 f8c5 c2c3 g8f6";
  for (const line of ["e2e4", "e2e4 e7e5", italian]) expect(isBook(undefined, line)).toBe(true);
  for (const line of ["", "e2e", "e7e5", "d2d4 " + italian, italian + " a2a3"])
    expect(isBook(undefined, line)).toBe(false);
  expect(isBook("puzzle FEN", "e2e4")).toBe(false);
});

it.each([
  [-10, "Excellent"], [0, "Excellent"], [20, "Excellent"],
  [21, "Good"], [50, "Good"], [51, "Inaccuracy"], [100, "Inaccuracy"],
  [101, "Mistake"], [200, "Mistake"], [201, "Blunder"],
])("classifies loss of %s as %s", (loss, name) => {
  expect(classify(0, -Number(loss))).toBe(name);
});

function setup(respond: (command: string) => string[]) {
  const worker = {
    onmessage: (event: {data: string}) => {},
    onerror: () => {},
    postMessage: vi.fn((cmd: string) => queueMicrotask(() => {
      const lines = cmd === "uci" ? ["uciok"] : cmd === "isready" ? ["readyok"] : respond(cmd);
      for (const data of lines) worker.onmessage({data});
    })),
    terminate: vi.fn(),
  };
  return {worker, engine: new EvaluationEngine(() => worker as unknown as Worker)};
}

it.each(["e2e3", "e2e4 e7e6"])("uses exact mover scores from one root for %s", async history => {
  const {worker, engine} = setup(cmd => cmd.startsWith("go") ? [
    "info depth 9 score mate 2",
    "info depth 10 score cp " + (cmd.includes("searchmoves") ? "-25" : "0"),
    "info depth 10 score cp 120 lowerbound",
    "info depth 10 score cp -100 upperbound",
    "bestmove " + history.split(" ").at(-1),
  ] : []);
  expect(await engine.evaluate(undefined, history, new AbortController().signal)).toBe("Good");
  const position = "position startpos" + (history.includes(" ") ? " moves e2e4" : "");
  expect(worker.postMessage.mock.calls.flat()).toEqual(["uci", "isready", position,
    "go depth 10", position, "go depth 10 searchmoves " + history.split(" ").at(-1)]);
});

it.each([["mate 4", "cp 99500", "Blunder"], ["cp -99975", "mate -1", "Good"],
  ["mate 1", "mate 7", "Excellent"]])("maps %s and %s to signed mate scores", async (best, played, name) => {
  const {engine} = setup(cmd => cmd.startsWith("go") ? [
    "info depth 10 score " + (cmd.includes("searchmoves") ? played : best), "bestmove a2a3"] : []);
  expect(await engine.evaluate(undefined, "a2a3", new AbortController().signal)).toBe(name);
});

it("stops and drains the obsolete search before starting the queued job", async () => {
  const {worker, engine} = setup(() => []);
  const first = new AbortController();
  const stale = engine.evaluate(undefined, "a2a3", first.signal);
  await vi.waitFor(() => expect(worker.postMessage).toHaveBeenCalledWith("go depth 10"));
  first.abort();
  const next = engine.evaluate(undefined, "a2a3 a7a6", new AbortController().signal);
  expect(worker.postMessage.mock.lastCall).toEqual(["stop"]);
  worker.onmessage({data: "info depth 10 score cp 1000"});
  worker.onmessage({data: "bestmove a2a3"});
  expect(await stale).toBeUndefined();
  await vi.waitFor(() => expect(worker.postMessage).toHaveBeenCalledWith("position startpos moves a2a3"));
  worker.onmessage({data: "bestmove a7a6"});
  expect(await next).toBeUndefined();
});

it("terminates a stalled or failed worker and returns no badge", async () => {
  vi.useFakeTimers();
  const {engine, worker} = setup(() => []);
  const result = engine.evaluate(undefined, "a2a3", new AbortController().signal);
  await vi.advanceTimersByTimeAsync(16000);
  expect(await result).toBeUndefined();
  expect(worker.terminate).toHaveBeenCalledOnce();
  const again = engine.evaluate(undefined, "a2a3", new AbortController().signal);
  await vi.advanceTimersByTimeAsync(0);
  worker.onerror();
  expect(await again).toBeUndefined();
  expect(worker.terminate).toHaveBeenCalledTimes(2);
});

it.each([false, true])("requires an exact depth-10 score in each search (restricted: %s)", async restricted => {
  const {engine} = setup(cmd => {
    if (!cmd.startsWith("go")) return [];
    if (cmd.includes("searchmoves") === restricted)
      return ["info depth 9 score cp 50", "info depth 10 score cp 30 lowerbound", "bestmove a2a3"];
    return ["info depth 10 score cp 100", "bestmove a2a3"];
  });
  expect(await engine.evaluate(undefined, "a2a3", new AbortController().signal)).toBeUndefined();
});
