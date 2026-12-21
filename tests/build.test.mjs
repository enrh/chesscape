import test from 'node:test';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {copyFile, mkdir, mkdtemp, readFile, readdir, rm, writeFile} from 'node:fs/promises';
import path from 'node:path';
import {tmpdir} from 'node:os';

test('a missing build input leaves the old distribution intact and cleans staging', async ()=>{
  const root = await mkdtemp(path.join(tmpdir(),'chesscape-stage-'));
  try {
    const scripts = path.join(root,'scripts'), dist = path.join(root,'dist');
    await Promise.all([mkdir(scripts),mkdir(dist)]);
    const build = path.join(scripts,'build.mjs');
    for (const file of ['build.mjs','engine.mjs','engine.sha256']) {
      await copyFile(new URL('../scripts/'+file,import.meta.url),path.join(scripts,file));
    }
    await writeFile(path.join(dist,'.chesscape-build'),'1');
    await writeFile(path.join(dist,'index.html'),'previous build');
    assert.throws(()=>execFileSync(process.execPath,[build],{env:{CHESSCAPE_DIST:dist},stdio:'pipe'}),/ENOENT/);
    assert.deepEqual((await readdir(root)).sort(),['dist','scripts']);
    assert.equal(await readFile(path.join(dist,'index.html'),'utf8'),'previous build');
  } finally {
    await rm(root,{recursive:true,force:true});
  }
});
