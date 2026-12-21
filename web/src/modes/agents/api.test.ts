import { replay } from "../../rules";
import { describe, expect, it, vi } from "vitest";
import cases from "../../../../tests/fixtures/agent-turns.json";
import { compatible, probe, parseReply, profiles, safeProse } from "./api";

const headers = { "content-type": "application/x-ndjson; charset=utf-8" };
describe("Agent stream", () => {
  for (const stream of cases.streams)
    it(stream.name, async () => {
      const bytes = new TextEncoder().encode(stream.ndjson);
      const chunks = stream.splitByte
        ? [bytes.slice(0, stream.splitByte), bytes.slice(stream.splitByte)]
        : [bytes];
      const controller = new AbortController();
      const body = new ReadableStream({
        pull(source) {
          if (chunks.length) source.enqueue(chunks.shift());
          else if (stream.outcome === "disconnect")
            source.error(Error("disconnect"));
          else {
            if (stream.outcome === "stale") controller.abort();
            source.close();
          }
        },
      });
      const pending = parseReply(
        new Response(body, { headers }),
        cases.pending,
        () => {},
        controller.signal,
      );
      if (stream.outcome === "commit")
        await expect(pending).resolves.toMatchObject({ move: "b8c6" });
      else await expect(pending).rejects.toThrow();
    });
  it.each([
    new Response(new Uint8Array([255, 10]), { headers }),
    new Response("{\n", { headers }),
    new Response(cases.streams[0].ndjson, { headers, status: 201 }),
    new Response(cases.streams[0].ndjson),
  ])("rejects invalid encoding, JSON or HTTP envelope", async (response) => {
    await expect(
      parseReply(
        response,
        cases.pending,
        () => {},
        new AbortController().signal,
      ),
    ).rejects.toThrow();
  });
});
it("requires each exact roster projection once, in any order", () => {
  const rows = profiles
    .map(({ id, intro, name, elo, about }) => ({ id, intro, name, elo, about }))
    .reverse();
  expect(compatible(rows)).toBe(true);
  for (const change of [
    rows[1],
    { ...rows[0], elo: 123 },
    { ...rows[0], intro: null },
    { ...rows[0], more: true },
  ])
    expect(compatible([change, ...rows.slice(1)])).toBe(false);
});
it.each([
  "Nf3 threatens.",
  "1... e5 2. d4 d5",
  "1.e4",
  "I prefer ...e5 or ...c5.",
  "I prefer …e5.",
  "Black chose 0-0.",
  "White chose 0-0-0.",
  "e4 e5",
  "I’ll play my pawn.",
  "The d and f pawns support e4 indirectly.",
  "The knight gives indirect support to the center.",
  "The knight indirectly supports the center.",
  "The knight provides indirect defense.",
  "Black’s c-pawn can contest it.",
  "I’ll advance my c-pawn.",
  "I'll advance my c-pawn.",
  "White could still challenge the center.",
  "Stockfish agrees.",
  "<img>",
  "♜",
  "A".repeat(241),
  "opening\nline",
])("rejects unsafe prose %s", (line) => expect(safeProse(line)).toBe(false));

it("bypasses cached roster responses", async () => {
  const fetch = vi
    .spyOn(globalThis, "fetch")
    .mockResolvedValue(new Response("[]"));
  try {
    const signal = new AbortController().signal;
    await probe(signal);
    expect(fetch).toHaveBeenCalledWith("./api/agents", {
      cache: "no-store",
      redirect: "error",
      signal,
    });
  } finally {
    fetch.mockRestore();
  }
});

it.each([
  "Your knight sits on f3.",
  "The pawns on d4 and e5 face each other.",
  "The pawn on d3 supports e4.",
])("accepts square references: %s", (line) => expect(safeProse(line)).toBe(true));
it.each(cases.histories)(
  "agrees with service history acceptance: $name",
  (example) => {
    function canContinue() {
      try {
        return !replay(undefined, example.moves).outcome;
      } catch {
        return false;
      }
    }
    expect(canContinue()).toBe(example.accepted);
  },
);
