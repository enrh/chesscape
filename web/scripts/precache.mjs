import { relative, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { createHash } from 'node:crypto'
import { readdir, readFile, writeFile } from 'node:fs/promises'

const dist = new URL('../dist/', import.meta.url)
const files = (await readdir(dist, {recursive: true, withFileTypes: true}))
  .filter(entry => entry.isFile())
  .map(entry => relative(fileURLToPath(dist), join(entry.parentPath, entry.name)))
  .filter(path => !path.startsWith('licenses/') && path !== 'sw.js')
  .sort()
const template = await readFile(new URL('./worker.template.js', import.meta.url), 'utf8')
const hash = createHash('sha256').update(template)
for (const file of files) hash.update(file).update(await readFile(new URL(file, dist)))
await writeFile(new URL('sw.js', dist), template
  .replace('__VERSION__', hash.digest('hex'))
  .replace('/* FILES */ []', JSON.stringify(files)))
