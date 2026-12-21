import { cp, mkdir, readFile, writeFile } from "node:fs/promises";
import { createHash } from "node:crypto";
const source = "node_modules/stockfish";
const output = ".generated-assets/engine";
const checksums = [];
await mkdir(output, { recursive: true });
for (const ext of ["js", "wasm"]) {
  const name = "stockfish-19-lite-single." + ext;
  const data = await readFile(source + "/bin/" + name);
  checksums.push(createHash("sha256").update(data).digest("hex") + "  " + name);
  await writeFile(output + "/" + name, data);
}
await cp(source + "/Copying.txt", output + "/COPYING.txt");
await cp("src/evaluation/NOTICE.txt", output + "/NOTICE.txt");
await writeFile(output + "/SHA256SUMS", checksums.join("\n") + "\n");
