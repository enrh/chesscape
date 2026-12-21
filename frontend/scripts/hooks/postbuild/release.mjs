import { cp, mkdir, readFile, writeFile, mkdtemp, rm, glob } from "node:fs/promises";
import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";

const out = resolve(process.env.BUILD_DIR || "dist");
const notices = join(out, "notices");
const sources = join(out, "sources");
const sha = data => createHash("sha256").update(data).digest("hex");
await mkdir(notices, { recursive: true });
await mkdir(sources, { recursive: true });
const backend = join(notices, "backend");
const images = join(notices, "images");
await mkdir(backend, { recursive: true });
await mkdir(images, { recursive: true });
await cp("../backend/notices/inventory.json", join(backend, "inventory.json"));
const dependencies = JSON.parse(await readFile(join(backend, "inventory.json")));
const backendFiles = [...new Set(dependencies.map(row => row.license_text))].sort();
for (const name of backendFiles) {
  if (!/^[a-z0-9_-]+\.txt$/i.test(name)) throw Error("Invalid backend notice filename");
  await cp(join("../backend/notices", name), join(backend, name));
}
await cp("../deploy/notices/images.json", join(images, "images.json"));
const imageInventory = JSON.parse(await readFile(join(images, "images.json")));
for (const { licenses } of Object.values(imageInventory)) {
  if (!["api-licenses.tar.gz", "nginx-licenses.tar.gz"].includes(licenses.path))
    throw Error("Unexpected image notice archive");
  const bytes = await readFile(join("../deploy/notices", licenses.path));
  if (sha(bytes) !== licenses.sha256) throw Error("Image license archive checksum mismatch");
  await writeFile(join(images, licenses.path), bytes);
}

const archive = resolve("release/stockfish-19.0.2-upstream.tar.gz");
if (sha(await readFile(archive)) !== "f0b23385f49b2352ea2625324736d0feaa74857dba8d7d5cfcceccb3723c8e3e")
  throw Error("Unrecognized Stockfish source");
const module = await WebAssembly.compile(await readFile(join(out, "engine/stockfish-19-lite-single.wasm")));
const imports = Object.fromEntries(WebAssembly.Module.imports(module).map(({ name }) => [name, () => { throw Error("Unexpected WASM call"); }]));
const instance = await WebAssembly.instantiate(module, { a: imports });
const network = Buffer.from(instance.exports.t.buffer, 39600, 1166381);
if (sha(network) !== "61e7af4bb97d51eeeb25d322916f86513b5cd3a827ce189c98c6e31946f99e5b")
  throw Error("Unexpected Stockfish network");
const temp = await mkdtemp(join(tmpdir(), "chesscape-source-"));
const tree = "stockfish.js-19.0.2";
const download = "stockfish-19.0.2-matching-source.tar.gz";
try {
  execFileSync("tar", ["-xzf", archive, "-C", temp]);
  await cp(join(temp, tree, "AUTHORS"), join(notices, "stockfish-authors.txt"));
  await cp("release/REBUILD.txt", join(temp, tree, "REBUILD.txt"));
  await writeFile(join(temp, tree, "src/nn-61e7af4bb97d.nnue"), network);
  execFileSync("tar", ["--sort=name", "--owner=0", "--group=0", "--numeric-owner", "--mtime=@0", "--mode=u+rwX,go+rX,go-w", "-czf", join(sources, download), "-C", temp, tree]);
} finally {
  await rm(temp, { recursive: true, force: true });
}
await cp("release/REBUILD.txt", join(notices, "REBUILD.txt"));
await cp("release/CC0-1.0.txt", join(notices, "CC0-1.0.txt"));
const components = [];
for (const name of ["chess.js", "react", "react-dom", "scheduler", "stockfish"]) {
  const pkg = JSON.parse(await readFile("node_modules/" + name + "/package.json"));
  await cp("node_modules/" + name + "/" + (name === "stockfish" ? "Copying.txt" : "LICENSE"), join(notices, name + ".txt"));
  components.push({ name, version: pkg.version, license: pkg.license, origin: "https://www.npmjs.com/package/" + name + "/v/" + pkg.version, notice: "notices/" + name + ".txt" });
}
const puzzleHash = sha(await readFile(join(out, "puzzles.json")));
if (puzzleHash !== "7a7feadad04e3f32292b4aecddd2c4ff4e3d22b5e228a974549d40e4ac5d03d0") throw Error("Puzzle checksum mismatch");
const links = components.map(c => `<li><a href="../${c.notice}">${c.name} ${c.version} license</a> · <a href="${c.origin}">upstream</a></li>`).join("\n");
components.push(
  { name: "Red Hat Display Bold", version: "1.030", author: "The Red Hat Project Authors", origin: "https://github.com/RedHatOfficial/RedHatFont", license: "OFL-1.1", notice: "assets/RedHatDisplay-LICENSE.txt" },
  { name: "Lichess puzzles", version: puzzleHash, author: "Lichess", origin: "https://database.lichess.org/#puzzles", license: "CC0-1.0", notice: "notices/CC0-1.0.txt" },
);
await writeFile(join(notices, "index.html"), `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Licenses and sources · Chesscape</title><main><a href="../">Chesscape</a><h1>Licenses and sources</h1>
<h2>Browser distribution</h2><ul>${links}</ul>
<p>Red Hat Display Bold 1.030 © The Red Hat Project Authors · <a href="../assets/RedHatDisplay-LICENSE.txt">copyright and SIL Open Font License</a>. Chesscape supplies the artwork and profiles.</p>
<p>Puzzles from the <a href="https://database.lichess.org/#puzzles">Lichess puzzle database</a>, released under <a href="CC0-1.0.txt">CC0</a>. Supplied subset SHA-256 <code style="overflow-wrap:anywhere">${puzzleHash}</code>.</p>
<h2>Browser engine source</h2><p>Stockfish.js © Chess.com, LLC and the <a href="stockfish-authors.txt">Stockfish contributors</a>. Network by Chris Bao (sscg13).</p>
<p><a download href="../sources/${download}">Download matching source and network (tar.gz)</a> · <a href="REBUILD.txt">Rebuild instructions and changes</a>. Source download requires connectivity.</p>
<h2>Self-hosted distribution</h2><p><a href="backend/inventory.json">Backend inventory</a> · <a href="images/images.json">Image package inventory</a> · <a href="images/api-licenses.tar.gz">API image licenses</a> · <a href="images/nginx-licenses.tar.gz">Nginx image licenses</a></p>
<details><summary>Backend and native engine license texts</summary><ul>${backendFiles.map(f => `<li><a href="backend/${f}">${f}</a></li>`).join("")}</ul></details><p><a href="../inventory.json">Release inventory and SHA-256 hashes</a></p></main></html>`);
const assets = {};
for (const name of (await Array.fromAsync(glob("**/*", { cwd: out }))).sort()) {
  if (["inventory.json", "sw.js"].includes(name)) continue;
  const bytes = await readFile(join(out, name)).catch(err => { if (err.code !== "EISDIR") throw err; });
  if (bytes) assets[name] = sha(bytes);
}
const inventory = JSON.stringify({ components, assets }, null, 2) + "\n";
await writeFile(join(out, "inventory.json"), inventory);
assets["inventory.json"] = sha(inventory);
const precache = Object.entries(assets).filter(([path]) => !path.startsWith("sources/"));
const worker = await readFile("scripts/service-worker.js", "utf8");
await writeFile(join(out, "sw.js"), "const entries = " + JSON.stringify(precache) + ";\nconst version = '" + sha(inventory + worker) + "';\n" + worker);
