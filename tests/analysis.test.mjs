import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp, writeFile, rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {stageEngine} from '../scripts/engine.mjs';
import {replay} from '../web/rules.js';
import {createAnalyzer, gradeLoss, italian} from '../web/analysis/index.js';

function fixture(timeout=3000) {
  const commands = [];
  const worker = {postMessage:command=>commands.push(command),terminate(){this.terminated=true}};
  const analyze = createAnalyzer(()=>worker,timeout);
  const send = data=>worker.onmessage?.({data});
  return {worker,commands,analyze,send};
}

test('each authored prefix replays and takes precedence over engine failure',async()=>{
  const offline = createAnalyzer(()=>{throw Error()});
  for (let size=1;size<=italian.length;size++) {
    const prefix = italian.slice(0,size);
    assert.equal(replay(null,prefix).history.length,size);
    assert.equal(await offline(null,prefix),'Book');
  }
  assert.equal(replay(null,italian).history.at(-1),'Bb4+');
  assert.equal(await offline(replay().fen,['e2e4']),null);
  assert.equal(await offline(null,['g1f3']),null);
});

test('loss thresholds include their endpoints',()=>{
  for (const [loss,name] of [[-1,'Excellent'],[0,'Excellent'],[10,'Excellent'],[11,'Good'],[50,'Good'],[51,'Inaccuracy'],[100,'Inaccuracy'],[101,'Mistake'],[200,'Mistake'],[201,'Blunder']]) {
    assert.equal(gradeLoss(10,10-loss),name);
  }
});

for (const [fen,moves,best,played,expected] of [
  [null,['d2d4','g8f6'],'mate 2','mate 20','Excellent'],
  [replay().fen,['g1f3'],'cp -99988','mate -1','Good'],
  [null,['a2a3'],'cp 999999','cp 99989','Excellent'],
  [null,['a2a3'],'cp -99989','cp -999999','Excellent'],
  [null,['a2a3'],'mate 1','mate -1','Blunder'],
]) {
  test('serialized analysis for '+moves.join(' ')+' '+best,async()=>{
    const {commands,send,analyze,worker} = fixture();
    const result = analyze(fen,moves);
    assert.deepEqual(commands,['uci']);
    send('readyok');
    send('uciok');
    assert.deepEqual(commands,['uci','isready']);
    send('readyok');
    const position = fen ? 'position fen '+fen : moves.length>1 ? 'position startpos moves d2d4' : 'position startpos';
    assert.deepEqual(commands.slice(2),[position,'go depth 10']);
    send('info depth 10 score '+best+' pv a2a3');
    send('bestmove a2a3');
    assert.deepEqual(commands.slice(4),[position,'go depth 10 searchmoves '+moves.at(-1)]);
    send('info depth 10 score '+played);
    send('info depth 10 score cp -99999 upperbound');
    send('bestmove '+moves.at(-1));
    assert.equal(await result,expected);
    assert.ok(worker.terminated);
  });
}

test('timeout, abort, missing score and worker failure terminate private searches',async()=>{
  for (const failure of ['timeout','abort','missing','error']) {
    const {send,analyze,worker,commands} = fixture(20);
    const controller = new AbortController();
    const result = analyze(null,['b2b3'],controller.signal);
    send('uciok');
    send('readyok');
    if (failure==='abort') controller.abort();
    if (failure==='missing') {
      send('info depth 9 score cp 150');
      send('info depth 10 score cp 0 lowerbound');
      send('bestmove b2b3');
    }
    if (failure==='error') worker.onerror();
    assert.equal(await result,null);
    send('info depth 10 score mate 1');
    assert.equal(commands.length,4);
    assert.ok(worker.terminated);
  }
});

test('a corrupt cached binary fails packaging before extraction',async()=>{
  const dir = await mkdtemp(path.join(tmpdir(),'engine-mismatch-'));
  try {
    await writeFile(path.join(dir,'stockfish-19-lite-single.js'),'changed');
    await assert.rejects(stageEngine(dir,dir),/checksum mismatch/);
  } finally { await rm(dir,{recursive:true,force:true}); }
});
