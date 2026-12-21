import { it, expect, vi } from "vitest";
it("isolates records and falls back across mode changes and reset", async () => {
  const data = new Map<string, string>();
  vi.stubGlobal("location", { href: "http://localhost/chesscape/#open" });
  vi.stubGlobal("localStorage", {
    getItem: (id: string) => data.get(id),
    setItem: (id: string, v: string) => data.set(id, v),
    removeItem: (id: string) => data.delete(id),
  });
  const { readRecord, writeRecord, clearRecord, storageFailed } =
    await import("./storage");
  const read = (key: string) =>
    readRecord(key, (v) => typeof v === "string", "default");
  writeRecord("vision", "progress");
  writeRecord("open", "game");
  data.set("chesscape:/chesscape/:open", "invalid");
  expect(read("open")).toBe("default");
  expect(read("vision")).toBe("progress");
  clearRecord("open");
  expect(data.size).toBe(1);
  vi.stubGlobal("localStorage", {
    getItem() {
      throw Error("blocked");
    },
    setItem() {
      throw Error("blocked");
    },
  });
  writeRecord("open", "next");
  expect(storageFailed()).toBe(true);
  expect(read("open")).toBe("next");
  expect(read("vision")).toBe("progress");
  clearRecord("open");
  expect(read("open")).toBe("default");
  vi.unstubAllGlobals();
});

it("restores and clears an unvisited game even when last-tab writes are blocked", async () => {
  vi.resetModules();
  const open = "chesscape:/chesscape/:open";
  const data = new Map([
    [open, JSON.stringify({ version: 1, value: "saved" })],
  ]);
  let canWrite = false,
    canClear = false;
  vi.stubGlobal("location", { href: "https://example.test/chesscape/" });
  vi.stubGlobal("localStorage", {
    getItem: (key: string) => data.get(key),
    setItem: (key: string, raw: string) => {
      if (!canWrite) throw Error("quota");
      data.set(key, raw);
    },
    removeItem: (key: string) => {
      if (!canClear) throw Error("blocked");
      data.delete(key);
    },
  });
  try {
    const { readRecord, writeRecord, clearRecord } = await import("./storage");
    const read = () =>
      readRecord("open", (v) => typeof v === "string", "default");
    writeRecord("last-tab", "open");
    expect(read()).toBe("saved");
    clearRecord("open");
    expect(read()).toBe("default");
    expect(data.has(open)).toBe(true);
    canClear = true;
    clearRecord("open");
    expect(data.has(open)).toBe(false);
    canWrite = true;
    writeRecord("open", "recovered");
    expect(JSON.parse(data.get(open)!)).toEqual({
      version: 1,
      value: "recovered",
    });
  } finally {
    vi.unstubAllGlobals();
  }
});
