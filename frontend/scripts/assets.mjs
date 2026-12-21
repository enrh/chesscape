import { cp, mkdir, rm } from "node:fs/promises";
// Every static file is staged from the locked inputs below and in engine.mjs.
await rm(".generated-assets", { recursive: true, force: true });
await mkdir(".generated-assets", { recursive: true });
await Promise.all([
  cp("../docs/design/assets", ".generated-assets/assets", { recursive: true }),
  cp("../docs/design/agents.json", ".generated-assets/agents.json"),
  cp("../puzzles.json", ".generated-assets/puzzles.json"),
]);
await mkdir(".generated-assets/notices", { recursive: true });
await Promise.all([
  cp("src/modes/puzzles/NOTICE.md", ".generated-assets/notices/puzzles.md"),
  cp("node_modules/chess.js/LICENSE", ".generated-assets/notices/chess.js.txt"),
]);
