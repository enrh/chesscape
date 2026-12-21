import { afterEach, expect, it, vi } from "vitest";
import { DEFAULT_POSITION } from "chess.js";
import { positions } from "../../../docs/design/agents.json";
import { classify, evaluate, exactScore } from "./index";

afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});
function harness() {
  const worker = {
    postMessage: vi.fn(),
    terminate: vi.fn(),
    onmessage: null as ((e: { data: string }) => void) | null,
  };
  const create = vi.fn(function () {
    return worker;
  });
  vi.stubGlobal("Worker", create);
  vi.stubGlobal("document", { baseURI: "https://example.test/chess/" });
  const controller = new AbortController();
  const input = {
    fen: DEFAULT_POSITION,
    moves: [] as string[],
    move: "a2a3",
    revision: 7,
    signal: controller.signal,
  };
  const send = (...lines: string[]) =>
    lines.forEach((data) => worker.onmessage?.({ data }));
  return { worker, create, controller, input, send };
}
it("recognizes every authored prefix before creating a worker", async () => {
  const { input, create, controller } = harness();
  for (const line of Object.values(positions))
    for (const [i, move] of line.moves.entries())
      expect(
        await evaluate({ ...input, moves: line.moves.slice(0, i), move }),
      ).toEqual({ revision: 7, quality: "Book" });
  expect(create).not.toHaveBeenCalled();
  const pending = evaluate({
    ...input,
    fen: DEFAULT_POSITION.replace("0 1", "0 2"),
    move: "e2e4",
  });
  expect(create).toHaveBeenCalledOnce();
  controller.abort();
  expect((await pending).quality).toBeNull();
});
it.each([[], ["e2e4"]].map((moves) => ({ moves })))(
  "uses the mover's perspective with preceding moves $moves",
  async ({ moves }) => {
    const { input, worker, send } = harness();
    const move = moves.length ? "a7a6" : "a2a3";
    const pending = evaluate({ ...input, moves, move });
    send(
      "readyok",
      "uciok",
      "readyok",
      "info depth 10 score cp -100",
      "info depth 10 score cp 0 upperbound",
      "bestmove d2d4",
      "info depth 10 score cp -151",
      "bestmove " + move,
    );
    const root =
      "position fen " +
      input.fen +
      (moves.length ? " moves " + moves.join(" ") : "");
    expect(worker.postMessage.mock.calls.flat()).toEqual([
      "uci",
      "isready",
      root,
      "go depth 10",
      root,
      "go depth 10 searchmoves " + move,
    ]);
    expect(await pending).toEqual({ revision: 7, quality: "Inaccuracy" });
    expect(worker.terminate).toHaveBeenCalledOnce();
  },
);
it("classifies both sides of every threshold including negative loss and signed mates", () => {
  expect(
    [-1, 0, 15, 16, 50, 51, 100, 101, 200, 201].map((n) => classify(0, -n)),
  ).toEqual([
    "Excellent",
    "Excellent",
    "Excellent",
    "Good",
    "Good",
    "Inaccuracy",
    "Inaccuracy",
    "Mistake",
    "Mistake",
    "Blunder",
  ]);
  expect(exactScore("info depth 10 score mate 3")).toBe(100000);
  expect(exactScore("info depth 10 score mate -2")).toBe(-100000);
});
it.each(["abort", "timeout", "incomplete"])(
  "terminates a busy search on %s",
  async (reason) => {
    vi.useFakeTimers();
    const { worker, controller, input, send } = harness();
    const pending = evaluate(input);
    send(
      "uciok",
      "readyok",
      "info depth 9 score cp 42",
      "info depth 10 score cp 11 lowerbound",
    );
    if (reason === "incomplete") send("bestmove e2e4");
    if (reason === "abort") controller.abort();
    if (reason === "timeout") vi.advanceTimersByTime(20000);
    expect(await pending).toEqual({ revision: 7, quality: null });
    expect(worker.terminate).toHaveBeenCalledOnce();
  },
);
