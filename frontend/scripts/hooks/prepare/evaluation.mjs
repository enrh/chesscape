import { mkdir, readFile, writeFile } from "node:fs/promises";
import { createHash } from "node:crypto";

await mkdir("public/engine", { recursive: true });
for (const [extension, digest] of Object.entries({
  js: "2ecba87750dc4dbd47085c1975610980f0cedba87ebab2e47a91f43ba5c3404c",
  wasm: "ee4f115bdb2d32cadf96cada104a05b5ec257d7ad6f57582190b49bc71f096de",
})) {
  const file = "stockfish-19-lite-single." + extension;
  const bytes = await readFile("node_modules/stockfish/bin/" + file);
  if (createHash("sha256").update(bytes).digest("hex") !== digest)
    throw Error("Unexpected engine asset: " + file);
  await writeFile("public/engine/" + file, bytes);
}
