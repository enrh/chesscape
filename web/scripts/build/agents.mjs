import { readFile, readdir } from "node:fs/promises";
import { join } from "node:path";

export default async function validateAgents({ outDir }) {
  const dir = join(outDir, "assets/agents");
  const profiles = JSON.parse(
    await readFile(join(dir, "profiles.json"), "utf8"),
  );
  const ids =
    "pip patch kite mica rivet juno flint nyx sable cipher vesper axiom".split(
      " ",
    );
  if (
    profiles.length !== ids.length ||
    (await readdir(dir)).filter((x) => x.endsWith(".png")).length !== 24
  )
    throw Error("Expected twelve Agent profiles and 24 images");
  for (const [index, id] of ids.entries()) {
    const profile = profiles[index];
    if (
      profile.id !== id ||
      profile.elo !== Math.min(800 + 150 * index, 2400) ||
      profile.name !== id[0].toUpperCase() + id.slice(1) ||
      !profile.about ||
      !(profile.intro === null || typeof profile.intro === "string")
    )
      throw Error("Invalid profile for " + id);
    for (const [kind, width, height] of [
      ["portrait", 32, 32],
      ["body", 48, 64],
    ]) {
      const filename = id + "-" + kind + ".png";
      const bytes = await readFile(join(dir, filename));
      if (
        profile.art[kind] !== filename ||
        bytes.subarray(0, 8).toString("hex") !== "89504e470d0a1a0a" ||
        bytes.readUInt32BE(16) !== width ||
        bytes.readUInt32BE(20) !== height ||
        bytes.subarray(-8, -4).toString() !== "IEND"
      )
        throw Error("Invalid artwork " + filename);
    }
  }
}
