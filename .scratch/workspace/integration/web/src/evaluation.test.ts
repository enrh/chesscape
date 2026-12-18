import {expect,it} from 'vitest'
import {classify} from './evaluation'
it('grades root-relative centipawn losses at each boundary',()=>{
  expect([0,10,11,50,51,100,101,200,201].map(loss=>classify({cp:80},{cp:80-loss}))).toEqual([
    'Excellent','Excellent','Good','Good','Inaccuracy','Inaccuracy','Mistake','Mistake','Blunder'])
})
it('distinguishes losing forced mate, allowing mate, and preserving a win',()=>{
  expect(classify({mate:2},{cp:500})).toBe('Blunder')
  expect(classify({cp:-50},{mate:-4})).toBe('Blunder')
  expect(classify({mate:2},{mate:3})).toBe('Good')
})

import {Chess} from 'chess.js'
import {isBook} from './evaluation'
it('matches opening moves using position and move',()=>{
  const game=new Chess()
  expect(isBook(game.fen(),'e2e4')).toBe(true)
  expect(isBook(game.fen(),'a2a3')).toBe(false)
  game.move('e4')
  expect(isBook(game.fen(),'c7c5')).toBe(true)
  game.undo()
  game.move('h4')
  expect(isBook(game.fen(),'c7c5')).toBe(false)
})

import {vi,afterEach} from 'vitest'
import {evaluateMove} from './evaluation'
class FixedEngine {
  static current:FixedEngine
  onmessage!: (message:{data:string})=>void
  commands:string[]=[]
  constructor(){FixedEngine.current=this}
  postMessage(command:string){this.commands.push(command)}
  terminate(){}
  emit(...lines:string[]){for(const data of lines)this.onmessage({data})}
}
afterEach(()=>vi.unstubAllGlobals())

it.each(['white','black'])('compares two root scores for %s',color=>{
  vi.stubGlobal('Worker',FixedEngine)
  const game=new Chess()
  if(color==='black') game.move('a3')
  const move=color==='white'?'a2a3':'a7a6'
  const best=color==='white'?'e2e4':'d7d5'
  const report=vi.fn()
  evaluateMove(game.fen(),move,report)
  const worker=FixedEngine.current
  worker.emit('uciok','readyok','info depth 10 score cp 90 nodes 400','bestmove '+best)
  expect(worker.commands).toContain('position fen '+game.fen())
  expect(worker.commands.at(-1)).toContain('searchmoves '+move)
  worker.emit('info depth 10 score cp -35 nodes 400','bestmove '+move)
  expect(report).toHaveBeenCalledWith('Mistake')
})

it('discards a response queued before cancellation',()=>{
  vi.stubGlobal('Worker',FixedEngine)
  const report=vi.fn()
  const cancel=evaluateMove(new Chess().fen(),'a2a3',report)
  const worker=FixedEngine.current
  cancel()
  worker.emit('info depth 10 score cp 7 nodes 10','bestmove a2a3')
  expect(report).not.toHaveBeenCalled()
})

it('sends repetition history from a custom starting position for both root searches',()=>{
  vi.stubGlobal('Worker',FixedEngine)
  const start='r3k1n1/8/8/8/8/8/8/R3K1N1 w - - 0 1'
  const prior=['g1f3','g8f6','f3g1','f6g8','g1f3','g8f6','f3g1']
  evaluateMove(start,'f6g8',vi.fn(),prior)
  const worker=FixedEngine.current
  worker.emit('uciok','readyok','info depth 10 score cp 80 nodes 400','bestmove a8a7')
  const position='position fen '+start+' moves '+prior.join(' ')
  expect(worker.commands.slice(-4)).toEqual([position,'go depth 10',position,'go depth 10 searchmoves f6g8'])
  worker.emit('info depth 10 score cp 0 nodes 400','bestmove f6g8')
})
