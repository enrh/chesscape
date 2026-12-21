import {stageEngine} from "./engine.mjs";
import {chmod, cp, readFile, mkdir, mkdtemp, readdir, rename, rm, stat, writeFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
process.chdir(root);
const dist = path.resolve(process.env.CHESSCAPE_DIST || 'dist');
const scratch = path.join(root,'.scratch','runs') + path.sep;
if (dist !== path.join(root,'dist') && !dist.startsWith('/tmp/') && !dist.startsWith(scratch)) {
  throw Error('Choose dist, /tmp or the current run directory for build output');
}
const exists = async p => !!await stat(p).catch(() => null);
if (await exists(dist) && !(await exists(path.join(dist,'.chesscape-build'))) && (await readdir(dist)).length) {
  throw Error('Refusing to replace an unmarked output directory');
}
await mkdir(path.dirname(dist),{recursive:true});
const stage = await mkdtemp(dist+'.build-');
try {
  const copy = async (src,dest=src) => {
    const target = path.join(stage,dest);
    await mkdir(path.dirname(target),{recursive:true});
    await cp(src,target);
  };
  for (const file of ['index.html','app.js','app.css','ui.js','rules.js','board.js','storage.js']) await copy('web/'+file,file);
  for (const mode of ['open','agents','puzzles','vision']) {
    const dir = 'modes/'+mode;
    await mkdir(path.join(stage,dir),{recursive:true});
    const files = await readdir('web/'+dir);
    for (const file of files.filter(n => /^(?!.*(?:test|spec))[\w-]+\.(?:js|css)$/.test(n))) await copy('web/'+dir+'/'+file,dir+'/'+file);
    if (!files.includes('style.css')) await writeFile(path.join(stage,dir,'style.css'),'');
    if (!files.includes('index.js')) throw Error('Missing entry point: '+dir);
  }
  await mkdir(path.join(stage,'analysis'));
  const analysis = await readdir('web/analysis');
  for (const file of analysis.filter(n=>/^[\w-]+\.js$/.test(n))) await copy('web/analysis/'+file,'analysis/'+file);
  if (!analysis.includes('index.js')) throw Error('Missing analysis entry point');
  await stageEngine(stage);
  await copy('web/notices.html','notices.html');
  await copy('puzzles.json');
  await copy('node_modules/chess.js/dist/esm/chess.js','vendor/chess.js');
  await copy('node_modules/chess.js/LICENSE','vendor/chess-LICENSE.txt');
  await copy('docs/design/tokens.css','tokens.css');
  const design = 'docs/design/assets/';
  for (const file of ['favicon.svg','logo.svg','icon.svg','mark.svg','agents.json']) await copy(design+file,'assets/'+file);
  for (const folder of ['fonts','pieces','agents']) {
    for (const file of await readdir(design+folder)) {
      if (/^[\w-]+\.(?:otf|txt|md|svg|png)$/.test(file)) await copy(design+folder+'/'+file,'assets/'+folder+'/'+file);
    }
  }
  const manifest = [];
  for (const file of (await readdir(stage,{recursive:true})).sort()) {
    if (/\.(?:nnue|tar\.gz)$/.test(file)) continue;
    const target = path.join(stage,file);
    if ((await stat(target)).isFile()) {
      const digest = createHash('sha256').update(await readFile(target)).digest('base64');
      manifest.push([file,'sha256-'+digest]);
    }
  }
  const worker = (await readFile('web/sw.template.js','utf8')).replace('__MANIFEST__',JSON.stringify(manifest));
  const version = createHash('sha256').update(worker).digest('hex');
  await writeFile(path.join(stage,'sw.js'),worker.replace('__VERSION__',version));
  await writeFile(path.join(stage,'.chesscape-build'),'1');
  await chmod(stage,0o755);
  await rm(dist,{recursive:true,force:true});
  await rename(stage,dist);
} finally {
  await rm(stage,{recursive:true,force:true});
}
