import { readFile, writeFile } from "node:fs/promises";
import { validateAsset } from "../../validate-puzzles.mjs";
const bytes = await readFile("../puzzles.json");
validateAsset(bytes);
await writeFile("public/puzzles.json", bytes);
