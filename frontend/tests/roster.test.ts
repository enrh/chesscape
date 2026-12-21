import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { ready, watchReadiness } from "../src/agents/ready";

let lifecycle: AbortController;
let doc: EventTarget & { hidden: boolean };
let win: EventTarget;
const http = vi.fn<typeof fetch>();

beforeEach(() => {
  vi.useFakeTimers();
  lifecycle = new AbortController();
  doc = Object.assign(new EventTarget(), { hidden: false });
  win = new EventTarget();
  vi.stubGlobal("document", doc);
  vi.stubGlobal("window", win);
  vi.stubGlobal("navigator", { onLine: true });
  vi.stubGlobal("fetch", http.mockReset());
});
afterEach(() => {
  lifecycle.abort();
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

it.each([204, 200, 301, 404, 502, 503, 504])("requires 204 for status %i", async status => {
  http.mockResolvedValue(new Response(null, { status }));
  expect(await ready(lifecycle.signal)).toBe(status === 204);
  expect(http).toHaveBeenCalledWith("./ready", expect.objectContaining({
    method: "GET", cache: "no-store", redirect: "error",
  }));
});

it("aborts a pending probe at three seconds", async () => {
  http.mockImplementation((_url, options) => new Promise((_resolve, reject) => {
    options!.signal!.addEventListener("abort", () => reject(new Error("aborted")));
  }));
  const result = ready(lifecycle.signal);
  await vi.advanceTimersByTimeAsync(2999);
  expect(http.mock.calls[0][1]?.signal?.aborted).toBe(false);
  await vi.advanceTimersByTimeAsync(1);
  expect(await result).toBe(false);
});

it("ignores obsolete requests and checks only during visible visits", async () => {
  const changed = vi.fn();
  let late!: (response: Response) => void;
  http.mockReturnValueOnce(new Promise(resolve => { late = resolve; }));
  http.mockResolvedValue(new Response(null, { status: 204 }));
  watchReadiness(lifecycle.signal, changed);
  expect(changed).toHaveBeenLastCalledWith("unknown");
  win.dispatchEvent(new Event("focus"));
  await vi.advanceTimersByTimeAsync(0);
  late(new Response(null, { status: 503 }));
  await vi.advanceTimersByTimeAsync(0);
  expect(changed).toHaveBeenLastCalledWith("available");
  await vi.advanceTimersByTimeAsync(14999);
  expect(http).toHaveBeenCalledTimes(2);
  await vi.advanceTimersByTimeAsync(1);
  expect(http).toHaveBeenCalledTimes(3);
  doc.hidden = true;
  doc.dispatchEvent(new Event("visibilitychange"));
  win.dispatchEvent(new Event("online"));
  win.dispatchEvent(new Event("focus"));
  await vi.advanceTimersByTimeAsync(30000);
  expect(http).toHaveBeenCalledTimes(3);
  doc.hidden = false;
  doc.dispatchEvent(new Event("visibilitychange"));
  await vi.advanceTimersByTimeAsync(0);
  win.dispatchEvent(new Event("offline"));
  expect(changed).toHaveBeenLastCalledWith("unavailable");
  win.dispatchEvent(new Event("online"));
  await vi.advanceTimersByTimeAsync(0);
  expect(changed).toHaveBeenLastCalledWith("available");
  lifecycle.abort();
  win.dispatchEvent(new Event("focus"));
  await vi.advanceTimersByTimeAsync(15000);
  expect(http).toHaveBeenCalledTimes(5);
});
