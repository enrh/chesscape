import { createHash } from "node:crypto";
import { readdir, readFile, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { join, relative, sep } from "node:path";
const root = new URL("../dist/", import.meta.url);
const files = {};
for (const path of (await readdir(root, { recursive: true, withFileTypes: true })).filter(x => x.isFile()).map(x => join(x.parentPath, x.name)).sort()) {
  const name = relative(fileURLToPath(root), path).split(sep).join("/");
  if (name === "sw.js") continue;
  files[name] = "sha256-" + createHash("sha256").update(await readFile(path)).digest("base64");
}
const template = await readFile(new URL("./worker.js", import.meta.url), "utf8");
const version = createHash("sha256").update(template).update(JSON.stringify(files)).digest("hex");
await writeFile(new URL("sw.js", root), "const files = " + JSON.stringify(files) + ";\nconst version = " + JSON.stringify(version) + ";\n" + template);
