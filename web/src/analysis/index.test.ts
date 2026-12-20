// @vitest-environment jsdom
import {afterEach,expect,it,vi} from 'vitest'
import {Chess} from 'chess.js'
import {classify,evaluate} from './index'
import type {Outcome} from '../app/contracts'

afterEach(()=>{vi.unstubAllGlobals();vi.useRealTimers()})
it('converts opponent scores and clamps improvements before applying cutoffs',()=>{
  expect([-40,0,15,16,50,51,100,101,200,201].map(loss=>classify(32,loss-32))).toEqual([
    'Excellent','Excellent','Excellent','Good','Good','Inaccuracy','Inaccuracy','Mistake','Mistake','Blunder'])
})
const game=new Chess()
const fen=game.fen()
function job(outcome:Outcome=null, position=fen, move='a2a3') {
  class MockWorker {
    postMessage=vi.fn()
    terminate=vi.fn()
    onmessage=(_event:{data:string})=>{}
    onerror=()=>{}
    constructor(){worker=this}
  }
  let worker!:MockWorker
  vi.stubGlobal('Worker',MockWorker)
  const controller=new AbortController()
  const result=evaluate(position,move,fen,outcome,controller.signal)
  return {worker,result,controller,send:(data:string)=>worker.onmessage({data})}
}
it('checks board, turn, castling, en passant and move but ignores clocks',async()=>{
  expect(await job(null,fen.replace('0 1','3 8'),'e2e4').result).toBe('Book')
  for(const other of [fen.replace(' w ',' b '),fen.replace('KQkq','KQ'),fen.replace(' - ',' e3 '),fen.replace('PPPPPPPP','1PPPPPPP')]){
    const {controller,result,worker}=job(null,other,'e2e4')
    expect(worker.postMessage).toHaveBeenCalledWith('uci')
    controller.abort()
    expect(await result).toBeNull()
  }
})
it('uses the final unbounded score and serializes searches',async()=>{
  const {send,worker,result}=job()
  for(const line of ['uciok','readyok','info depth 9 score cp 160','info depth 10 score cp 22','info depth 10 score cp 100 lowerbound','bestmove e2e4']) send(line)
  expect(worker.postMessage.mock.calls.flat()).toEqual(['uci','isready','position fen '+fen,'go depth 10','position fen '+fen,'go depth 10'])
  send('info depth 10 score cp -6')
  send('bestmove e7e5')
  expect(await result).toBe('Good')
})
it('handles mate scores, terminal draws and direct mate',async()=>{
  expect(await job('checkmate').result).toBe('Excellent')
  for(const [score,label] of [['2','Blunder'],['-2','Excellent']]){
    const {send,result}=job('threefold')
    for(const line of ['uciok','readyok','info depth 10 score mate '+score,'bestmove a2a3']) send(line)
    expect(await result).toBe(label)
  }
})
it('disposes failed, cancelled and timed out workers',async()=>{
  vi.useFakeTimers()
  for (const stop of ['abort','timeout','error','missing score']){
    const {worker,result,controller,send}=job()
    if(stop==='abort') controller.abort()
    if(stop==='timeout') vi.runAllTimers()
    if(stop==='error') worker.onerror()
    if(stop==='missing score') ['uciok','readyok','bestmove a2a3'].forEach(send)
    expect(await result).toBeNull()
    expect(worker.terminate).toHaveBeenCalledOnce()
  }
})
