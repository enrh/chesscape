import {mkdir, copyFile, readFile, writeFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import path from 'node:path';

export async function stageEngine(stage, cache = process.env.CHESSCAPE_ENGINE_CACHE || '.scratch/engine-cache') {
  const dest = path.join(stage,'engine');
  await mkdir(dest);
  const manifest = await readFile(new URL('./engine.sha256',import.meta.url),'utf8');
  for (const line of manifest.trim().split('\n')) {
    const [expected,file] = line.split('  ');
    const target = path.join(dest,file);
    await copyFile(path.join(cache,file),target);
    if (createHash('sha256').update(await readFile(target)).digest('hex') !== expected) {
      throw Error('Engine checksum mismatch for '+file);
    }
  }
  await writeFile(path.join(dest,'SHA256SUMS'),manifest);
  const prefix = 'stockfish.js-6ab3d63f7fe06d609b113f1caff2eac039542843/';
  for (const file of ['AUTHORS','Copying.txt','build.js']) {
    const data = execFileSync('tar',['xzOf',path.join(dest,'stockfish-source.tar.gz'),prefix+file]);
    await writeFile(path.join(dest,file),data);
  }
}
