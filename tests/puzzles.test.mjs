import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {Chess} from 'chess.js';
import {attempt,choosePuzzle,difficulties,position,restorePosition} from '../web/modes/puzzles/game.js';
import {replay} from '../web/rules.js';

const bytes=readFileSync(new URL('../puzzles.json',import.meta.url));
const corpus=JSON.parse(bytes);
test('every bundled puzzle line replays legally from its supplied FEN',()=>{
  assert.equal(createHash('sha256').update(bytes).digest('hex'),'7a7feadad04e3f32292b4aecddd2c4ff4e3d22b5e228a974549d40e4ac5d03d0');
  assert.equal(corpus.length,5000);
  assert.equal(new Set(corpus.map(p=>p.id)).size,5000);
  let white=0,promotions=0,mates=0;
  for(const p of corpus){
    const game=new Chess(p.fen);
    for(const [i,uci] of p.moves.entries()){
      const move=game.move({from:uci.slice(0,2),to:uci.slice(2,4),promotion:uci[4]});
      assert.equal(move.lan,uci,p.id);
      if(move.promotion) promotions++;
      if(i===0 && game.turn()==='w') white++;
    }
    if(game.isCheckmate()) mates++;
  }
  assert.deepEqual([white,promotions,mates],[2500,258,2166]);
});
test('alternate immediate mate persists and restores with actual history',()=>{
  const p=corpus.find(p=>p.id==='5VimD');
  const result=attempt(p,[],'e1e8',replay);
  assert.deepEqual(result.accepted,['e1e8']);
  assert.equal(result.solved,true);
  const state={...result,difficulty:500,orientation:'black',evaluation:true,coordinates:false};
  assert.deepEqual(restorePosition(p,state,replay),result.game);
  assert.throws(()=>restorePosition(p,{...state,solved:false},replay));
});
test('black puzzle rejects a miss, plays replies and resumes after each pair',()=>{
  const p=corpus[0];
  const start=position(p,[],replay);
  assert.equal(start.side,'black');
  assert.equal(attempt(p,[],start.legal.find(m=>m!==p.moves[1] && replay(p.fen,[p.moves[0],m]).end!=='checkmate'),replay),null);
  let accepted=[];
  for(let i=1;i<p.moves.length;i+=2){
    const result=attempt(p,accepted,p.moves[i],replay);
    assert.deepEqual(result.accepted,p.moves.slice(1,i+2));
    assert.equal(result.solved,i===p.moves.length-1);
    assert.deepEqual(restorePosition(p,{...result,difficulty:500,orientation:'black',evaluation:true,coordinates:true},replay),result.game);
    accepted=result.accepted;
  }
});
test('next varies within the nearest ratings',()=>{
  const previous=choosePuzzle(corpus,1800,null,()=>0);
  const next=choosePuzzle(corpus,1800,previous.id,()=>0.99);
  assert.notEqual(previous.id,next.id);
  assert.ok(Math.abs(next.rating-1800)<=50);
});

test('all 5,000 IDs can be drawn at a selectable difficulty',()=>{
  const reachable=new Set();
  for(const difficulty of difficulties){
    const size=corpus.filter(p=>Math.abs(p.rating-difficulty)<=50).length;
    for(let i=0;i<size;i++){
      reachable.add(choosePuzzle(corpus,difficulty,null,()=>(i+0.5)/size).id);
    }
  }
  assert.equal(reachable.size,corpus.length);
});
