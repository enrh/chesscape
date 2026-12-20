import { createHash } from 'node:crypto'
import { access, cp, mkdir, readFile, rm, writeFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'

const web = fileURLToPath(new URL('../', import.meta.url))
const out = web + 'public/'
const design = web + '../docs/design/'
const engine = web + 'node_modules/stockfish/'
const profiles = JSON.parse(await readFile(design + 'assets/agents/profiles.json'))
if (profiles.length !== 12 || new Set(profiles.map(p => p.id)).size !== 12)
  throw new Error('Expected twelve unique Agents')
for (const { artwork } of profiles) {
  for (const name of [artwork.portrait, artwork.full_body])
    await access(design + 'assets/agents/' + name)
}
await rm(out, { recursive: true, force: true })
for (const dir of ['engine', 'licenses', 'data']) await mkdir(out + dir, { recursive: true })
await cp(design + 'assets', out + 'assets', { recursive: true })
await cp(design + 'tokens.css', out + 'tokens.css')
await cp(web + '../puzzles.json', out + 'data/puzzles.json')
await cp(engine + 'Copying.txt', out + 'licenses/Stockfish-GPLv3.txt')
for (const ext of ['js','wasm']) {
  const name = 'stockfish-19-lite-single.' + ext
  await cp(engine + 'bin/' + name, out + 'engine/' + name)
}

const names = profiles.flatMap(p => [p.artwork.portrait, p.artwork.full_body])
if (new Set(names).size !== 24 || names.some(name => !/^[a-z]+-(portrait|body)\.svg$/.test(name)))
  throw new Error('Expected 24 distinct character SVGs')
for (const side of ['white', 'black'])
  for (const piece of ['pawn', 'knight', 'bishop', 'rook', 'queen', 'king'])
    await access(out + 'assets/pieces/' + side + '-' + piece + '.svg')
for (const file of ['RedHatDisplay-Bold.otf', 'RedHatDisplay-Regular.otf', 'SourceCodePro-Medium.otf',
                    'OFL-RedHatDisplay.txt', 'OFL-SourceCodePro.md'])
  await access(out + 'assets/fonts/' + file)

const digest = bytes => createHash('sha256').update(bytes).digest('hex')
if (digest(await readFile(out + 'data/puzzles.json')) !== '7a7feadad04e3f32292b4aecddd2c4ff4e3d22b5e228a974549d40e4ac5d03d0')
  throw new Error('Puzzle dataset checksum mismatch')
const wasm = new WebAssembly.Module(await readFile(out + 'engine/stockfish-19-lite-single.wasm'))
const imports = {}
for (const { module, name } of WebAssembly.Module.imports(wasm))
  (imports[module] ??= {})[name] = () => {}
const memory = Buffer.from(new WebAssembly.Instance(wasm, imports).exports.t.buffer)
const network = memory.subarray(39600, 39600 + 1166381)
if (digest(network) !== '61e7af4bb97d51eeeb25d322916f86513b5cd3a827ce189c98c6e31946f99e5b')
  throw new Error('Stockfish network checksum mismatch')
await writeFile(out + 'licenses/nn-61e7af4bb97d.nnue', network)
await cp(web + 'notices.md', out + 'licenses/NOTICE.md')
for (const pkg of ['react', 'react-dom', 'scheduler', 'chess.js'])
  await cp(web + 'node_modules/' + pkg + '/LICENSE', out + 'licenses/' + pkg + '.txt')
