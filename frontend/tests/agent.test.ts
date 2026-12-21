import { it, expect, vi, afterEach } from "vitest";
import fixtures from "../../fixtures/streams.json";
import { requestTurn, Interrupted, Unavailable } from "../src/agents/turn";
const direct = fixtures[0].body;
const encode = (s: string) => new TextEncoder().encode(s);
const signal = () => new AbortController().signal;
const call = (onTool = vi.fn()) =>
  requestTurn("pip", ["e2e4"], onTool, signal());
function respond(body: BodyInit, status = 200, type = "application/x-ndjson") {
  vi.stubGlobal(
    "fetch",
    vi
      .fn()
      .mockResolvedValue(
        new Response(body, { status, headers: { "Content-Type": type } }),
      ),
  );
}
afterEach(() => vi.unstubAllGlobals());
it.each(fixtures)("validates shared stream $name", async (fixture) => {
  respond(fixture.body);
  if (fixture.valid)
    await expect(call()).resolves.toMatchObject({ move: "e7e5" });
  else await expect(call()).rejects.toThrow();
});
it.each([
  direct + direct,
  direct.replace('"move"', '"move":"a1a2","move"'),
  direct.replace('"move"', String.raw`"mo\u0076e":"a1a2","move"`),
  direct.replace(
    "A lively début!",
    "My best move is to capture your pawn. White is ahead by 42 cp.",
  ),
  direct.replace("A lively début!", "White is ahead by 42 cp."),
  direct.replace("A lively début!", "My analysis suggests checkmate in three."),
  direct + "\n",
  direct.replace('"event"', '"extra":true,"event"'),
  direct.replace("A lively début!", "123"),
  direct.replace("A lively début!", "I will play a candidate next move."),
  direct.replace("A lively début!", "x".repeat(181)),
  direct.replace("A lively début!", "bad\\nline"),
  '{"event":"error","category":"rejected"}\n',
  '{"event":"tool","tool":"stockfish","status":"started"}\n' + direct,
  '{"event":"tool","tool":"stockfish","status":"started"}\n{"event":"tool","tool":"legal_moves","status":"complete"}\n' +
    direct,
  new Uint8Array([255, 10]),
])("rejects malformed stream %#", async (body) => {
  respond(body);
  await expect(call()).rejects.toThrow();
});
it.each([502, 503, 504])("recognizes readiness loss %i", async (status) => {
  respond("", status);
  await expect(call()).rejects.toBeInstanceOf(Unavailable);
});
it.each([true, false])(
  "waits for EOF after split UTF-8 (disconnect %s)",
  async (disconnect) => {
    let writer!: ReadableStreamDefaultController;
    respond(
      new ReadableStream({
        start(c) {
          writer = c;
        },
      }),
    );
    const complete = vi.fn(),
      fail = vi.fn();
    const outcome = call().then(complete, fail);
    for (const byte of encode(direct)) writer.enqueue(Uint8Array.of(byte));
    await new Promise((resolve) => setTimeout(resolve, 5));
    expect(complete).not.toHaveBeenCalled();
    if (disconnect) writer.error(new Error("connection lost"));
    else writer.close();
    await outcome;
    if (disconnect) expect(fail).toHaveBeenCalledWith(expect.any(Interrupted));
    else
      expect(complete).toHaveBeenCalledExactlyOnceWith({
        move: "e7e5",
        about: "A lively début!",
      });
  },
);
