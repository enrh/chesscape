import { expect, it, vi } from "vitest";
import { replay, apply, START } from "../src/rules";
import { scopedStore } from "../src/app/context";
import { resolveMode, lifecycle } from "../src/app/router";
import cases from "../../fixtures/replay.json";
for (const item of cases)
  it(item.name, () => {
    const p = replay(item.fen || START, item.moves);
    expect(p.outcome).toBe(item.outcome);
    if (item.outcome) {
      expect(p.legal).toEqual([]);
      expect(() => apply(p, "e2e4")).toThrow();
    }
  });
it("exact UCI rejection leaves history unchanged", () => {
  const p = replay(START, []),
    before = structuredClone(p);
  for (const m of [
    "0000",
    "--",
    "e4",
    "e2e2",
    "E2E4",
    "e2e4q",
    "e2e5",
    " e2e4",
  ])
    expect(() => apply(p, m)).toThrow();
  expect(p).toEqual(before);
});
it("all promotions must specify the piece", () => {
  const p = replay("7k/P7/8/8/8/8/8/K7 w - - 0 1", []);
  for (const symbol of "qrbn")
    expect(apply(p, "a7a8" + symbol).pieces.a8.type).toBe(symbol);
  expect(() => apply(p, "a7a8")).toThrow();
});
it("castles and captures en passant", () => {
  const p = replay(START, ["e2e4", "a7a6", "e4e5", "d7d5", "e5d6"]);
  expect(p.pieces.d5).toBeUndefined();
  expect(p.san.at(-1)).toBe("exd6");
  const castled = replay("r3k2r/8/8/8/8/8/8/R3K2R w KQkq - 0 1", [
    "e1g1",
    "e8c8",
  ]);
  expect(castled.pieces.f1.type).toBe("r");
  expect(castled.pieces.d8.type).toBe("r");
});
it("failure retains memory, corruption stays scoped", () => {
  const data = new Map<string, string>(),
    warn = vi.fn();
  const storage = {
    setItem: (k: string, v: string) => data.set(k, v),
    getItem: (k: string) => data.get(k),
    removeItem: (k: string) => data.delete(k),
  } as unknown as Storage;
  const scope = (base: string, id: string) =>
    scopedStore(base, id, warn, () => storage);
  scope("/demo/", "open").write(1);
  scope("/", "vision").write(2);
  data.set("chesscape:/:open", "{");
  expect(scope("/", "open").read()).toBeUndefined();
  scope("/", "open").clear();
  expect(scope("/", "vision").read()).toBe(2);
  expect(scope("/demo/", "open").read()).toBe(1);
  const broken = scopedStore("/", "open", warn, () => {
    throw Error();
  });
  broken.write(3);
  expect(warn).toHaveBeenCalledOnce();
  expect(broken.read()).toBe(3);
});
it("resolves hash then saved mode and aborts work on exit", () => {
  expect(resolveMode("#vision", "agents")).toBe("vision");
  expect(resolveMode("#other", "agents")).toBe("agents");
  expect(resolveMode("", "unknown")).toBe("open");
  const cycle = lifecycle(),
    a = cycle.enter(),
    b = cycle.enter();
  expect(a.aborted).toBe(true);
  expect(b.aborted).toBe(false);
  cycle.exit();
  expect(b.aborted).toBe(true);
});

it("keeps a failed write in memory until another tab changes the saved record", () => {
  let raw = JSON.stringify({ version: 1, value: "original" });
  const storage = {
    getItem: () => raw,
    setItem: () => { throw new Error("quota exceeded"); },
  } as unknown as Storage;
  const warn = vi.fn();
  const store = scopedStore("/", "agents", warn, () => storage);
  store.write("local change");
  expect(store.read()).toBe("local change");
  expect(warn).toHaveBeenCalledOnce();
  raw = JSON.stringify({ version: 1, value: "external change" });
  expect(store.read()).toBe("external change");
});
