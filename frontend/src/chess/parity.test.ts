import { afterEach, expect, it, vi } from "vitest";
import replayCases from "../../../tests/fixtures/replay.json";
import wireCases from "../../../tests/fixtures/stream.json";
import { applyMove, replay, outcome } from "./index";
import { turn } from "../agent-api/turn";

const outcomes: Record<string, string> = {
  stalemate: "Draw by stalemate",
  insufficient_material: "Draw by insufficient material",
  threefold_repetition: "Draw by repetition",
  fifty_moves: "Draw by fifty-move rule",
};

it.each(replayCases)("replay $name", (fixture) => {
  const game = replay(fixture.moves, fixture.start);
  expect(game.fen()).toBe(fixture.fen);
  expect(game.isCheck()).toBe(fixture.check);
  const mate = (game.turn() === "w" ? "Black" : "White") + " wins by checkmate";
  expect(outcome(game)).toBe(
    fixture.outcome === "checkmate"
      ? mate
      : fixture.outcome === null
        ? null
        : outcomes[fixture.outcome],
  );
});

afterEach(() => vi.unstubAllGlobals());
it.each(wireCases)("wire $name", async (fixture) => {
  vi.stubGlobal(
    "fetch",
    async () =>
      new Response(fixture.wire, {
        headers: { "Content-Type": "application/x-ndjson" },
      }),
  );
  const consume = async () => {
    const terminal = await turn(
      "pip",
      fixture.moves,
      new AbortController().signal,
      () => {},
    );
    if (terminal.event === "result")
      applyMove(replay(fixture.moves), terminal.move);
    return terminal.event;
  };
  if (fixture.expected === "invalid") await expect(consume()).rejects.toThrow();
  else await expect(consume()).resolves.toBe(fixture.expected);
});
