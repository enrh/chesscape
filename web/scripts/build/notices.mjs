import { copyFile, mkdir, readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";

export default async function notices({ outDir, root }) {
  const dir = join(outDir, "licenses");
  await mkdir(dir, { recursive: true });
  const versions = [];
  for (const name of ["react", "react-dom", "scheduler", "chess.js", "stockfish"]) {
    const source = join(root, "node_modules", name);
    const { version } = JSON.parse(await readFile(join(source, "package.json")));
    versions.push(name + " " + version);
    await copyFile(join(source, name === "stockfish" ? "Copying.txt" : "LICENSE"), join(dir, name + ".txt"));
  }
  await writeFile(join(dir, "versions.txt"), versions.join("\n") + "\n");
  await copyFile(join(root, "NOTICES.txt"), join(outDir, "NOTICES.txt"));
}
