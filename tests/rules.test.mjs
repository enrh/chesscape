import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import test from 'node:test';
import {replay} from '../web/rules.js';
const fixtures = JSON.parse(await readFile(new URL('./fixtures/replay.json',import.meta.url)));
for (const f of fixtures) test(f.name,()=>{
  if (f.invalid) return assert.throws(()=>replay(f.fen,f.moves));
  const game = replay(f.fen,f.moves);
  assert.equal(game.end,f.end);
  if (f.san) assert.deepEqual(game.history,f.san);
  for (const [square,letter] of Object.entries(f.pieces??{})) assert.equal(game.pieces[square]??null,letter);
  if (f.end) assert.deepEqual(game.legal,[]);
});
