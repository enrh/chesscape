// Generate after Vite emits its final chunks, including lazy mode imports.
import { readdir, readFile, writeFile, stat } from "node:fs/promises";
import { join } from "node:path";
import { createHash } from "node:crypto";

const dist = process.env.CHESSCAPE_DIST || "dist";
const hash = (bytes) => createHash("sha256").update(bytes).digest("base64");
const files = {};
for (const name of (await readdir(dist, { recursive: true })).sort()) {
  if (name === "sw.js") continue;
  const entry = join(dist, name);
  if ((await stat(entry)).isFile())
    files[name] = "sha256-" + hash(await readFile(entry));
}
const manifest = JSON.stringify(files);
const worker = await readFile(new URL("./worker.js", import.meta.url), "utf8");
await writeFile(
  join(dist, "sw.js"),
  "const files = " +
    manifest +
    ";\nconst version = " +
    JSON.stringify(hash(manifest + worker)) +
    ";\n" +
    worker,
);
