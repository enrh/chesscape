import { copyFile, mkdir } from "node:fs/promises";
import { join } from "node:path";

export default async function stageEngine({ root, outDir }) {
  const target = join(outDir, "engine");
  await mkdir(target, { recursive: true });
  for (const suffix of ["js", "wasm"]) {
    const file = "stockfish-19-lite-single." + suffix;
    await copyFile(join(root, "node_modules/stockfish/bin", file), join(target, file));
  }
}
