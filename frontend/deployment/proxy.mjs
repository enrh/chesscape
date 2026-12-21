import { createHash } from "node:crypto";
import { readdir, readFile, stat } from "node:fs/promises";
import assert from "node:assert/strict";
import { createServer } from "vite";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
execFileSync(
  fileURLToPath(new URL("../../deploy/require-scripted", import.meta.url)),
);
const server = await createServer({ server: { host: "127.0.0.1", port: 0 } });
try {
  await server.listen();
  const dev = "http://127.0.0.1:" + server.httpServer.address().port;
  const api = "http://127.0.0.1:" + process.env.API_PORT;
  const production = "http://127.0.0.1:" + process.env.FRONTEND_PORT;
  const dist = new URL("../dist/", import.meta.url);
  const digest = (bytes) => createHash("sha256").update(bytes).digest("hex");
  const files = [];
  for (const path of await readdir(dist, { recursive: true })) {
    const file = new URL(path.split("/").map(encodeURIComponent).join("/"), dist);
    if (!(await stat(file)).isFile()) continue;
    const response = await fetch(production + "/" + file.href.slice(dist.href.length));
    assert.equal(response.status, 200, path);
    assert.equal(digest(Buffer.from(await response.arrayBuffer())), digest(await readFile(file)), path);
    files.push(path);
  }
  assert.ok(files.length > 0);
  const imageFiles = execFileSync(
    fileURLToPath(new URL("../../deploy/compose", import.meta.url)),
    ["exec", "-T", "frontend", "find", "/usr/share/nginx/chesscape", "-type", "f"],
    { encoding: "utf8" },
  ).trimEnd().split("\n").map(path => path.slice("/usr/share/nginx/chesscape/".length));
  assert.deepEqual(imageFiles.sort(), files.sort());
  console.log(`Matched SHA-256 for all ${files.length} production files through nginx`);
  for (const base of [dev, production]) {
    assert.equal((await fetch(base + "/ready")).status, 204);
    for (const path of ["/agents", "/agents/patch"]) {
      assert.deepEqual(
        await (await fetch(base + path)).json(),
        await (await fetch(api + path)).json(),
      );
    }
    // Invalid history exercises the fourth route without initiating a turn.
    assert.equal(
      (
        await fetch(base + "/agent/patch/move", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: "{}",
        })
      ).status,
      400,
    );
    for (const path of [
      "/agents/patch/extra",
      "/ready/extra",
      "/agent/patch/move/extra",
    ]) {
      const response = await fetch(base + path);
      assert.match(response.headers.get("content-type") || "", /html/);
    }
  }
  console.log("Development and production proxy routes passed");
} finally {
  await server.close();
}
