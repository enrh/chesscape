import { access, readFile } from "node:fs/promises";

// The shared prepare step copies the art. Check every path in the bundled data.
const source = JSON.parse(await readFile("../docs/design/agents.json", "utf8"));
for (const { portrait, fullBody } of source.agents)
  await Promise.all([portrait, fullBody].map(path => access("public/" + path)));
