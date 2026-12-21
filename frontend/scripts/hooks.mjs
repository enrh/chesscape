import { cp, glob, mkdir } from "node:fs/promises";
import { pathToFileURL } from "node:url";
import { resolve } from "node:path";
const phase = process.argv[2];
if (phase === "prepare") {
  await mkdir("public", { recursive: true });
  await cp("../docs/design/assets", "public/assets", { recursive: true });
  for (const file of ["tokens.css", "mockups.css"])
    await cp("../docs/design/" + file, "public/" + file);
}
for (const file of (
  await Array.fromAsync(glob("scripts/hooks/" + phase + "/*.mjs"))
).sort())
  await import(pathToFileURL(resolve(file)));
