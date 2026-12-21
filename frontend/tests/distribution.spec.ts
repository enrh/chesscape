import { test, expect } from "@playwright/test";
import { readFile, readdir, stat } from "node:fs/promises";
import { join } from "node:path";
import { createHash } from "node:crypto";

test("precache pins the complete build and preserves distributed source assets", async () => {
  const dist = process.env.CHESSCAPE_DIST || "dist";
  const script = await readFile(join(dist, "sw.js"), "utf8");
  const manifest = JSON.parse(
    script.split("\n")[0].slice("const files = ".length, -1),
  );
  const expected: Record<string, string> = {};
  for (const path of await readdir(dist, { recursive: true })) {
    if (path === "sw.js" || !(await stat(join(dist, path))).isFile()) continue;
    expect(path).not.toMatch(/(^|\/)\./);
    const content = await readFile(join(dist, path));
    expected[path] =
      "sha256-" + createHash("sha256").update(content).digest("base64");
    if (path.endsWith(".svg") || path === "agents.json")
      expect(content.equals(await readFile(join("../docs/design", path)))).toBe(
        true,
      );
  }
  expect(manifest).toEqual(expected);
  for (const path of [
    "index.html",
    "puzzles.json",
    "agents.json",
    "notices/dependencies.md",
    "notices/puzzles.md",
    "engine/COPYING.txt",
    "engine/NOTICE.txt",
    "engine/SHA256SUMS",
    "engine/stockfish-19-lite-single.wasm",
    "engine/stockfish-19-lite-single.js",
  ])
    expect(manifest).toHaveProperty([path]);
  const puzzles = await readFile(join(dist, "puzzles.json"));
  expect(createHash("sha256").update(puzzles).digest("hex")).toBe(
    "7a7feadad04e3f32292b4aecddd2c4ff4e3d22b5e228a974549d40e4ac5d03d0",
  );
});
