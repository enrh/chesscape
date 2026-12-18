import {Chess} from 'chess.js'
import {replay} from './game'
export const badges = {
  Excellent:['!','#93dce9'], Good:['✓','#b6dc8b'], Book:['▤','#d1bef2'],
  Inaccuracy:['?!','#f4da76'], Mistake:['?','#efa972'], Blunder:['??','#ef9599']
} as const
export type Grade = keyof typeof badges
type Score = {cp:number} | {mate:number}

// Both searches use the same root, so both UCI scores favor the mover (including Black).
export function classify(best:Score, played:Score):Grade {
  if ('mate' in best && 'mate' in played) {
    if (best.mate > 0 && played.mate < 0) return 'Blunder'
    if (best.mate < 0 && played.mate > 0) return 'Excellent'
    return played.mate <= best.mate ? 'Excellent' : 'Good'
  }
  if ('mate' in best) return best.mate > 0 ? 'Blunder' : 'Excellent'
  if ('mate' in played) return played.mate < 0 ? 'Blunder' : 'Excellent'
  const loss = best.cp - played.cp
  return loss <= 10 ? 'Excellent' : loss <= 50 ? 'Good' : loss <= 100 ? 'Inaccuracy' : loss <= 200 ? 'Mistake' : 'Blunder'
}

const openings = new Set<string>()
function bookKey(fen:string,move:string) {return fen.split(' ').slice(0,4).join(' ')+' '+move}
for (const line of [
  'e4 e5 Nf3 Nc6 Bb5 a6', 'e4 e5 Nf3 Nc6 Bc4 Bc5', 'e4 c5 Nf3 d6',
  'e4 e6 d4 d5', 'e4 c6 d4 d5', 'd4 d5 c4 e6', 'd4 Nf6 c4 g6',
  'c4 e5 Nc3 Nf6', 'Nf3 d5 d4'
]) {
  const game = new Chess()
  for (const san of line.split(' ')) {
    const move = game.move(san)
    openings.add(bookKey(move.before,move.lan))
  }
}
export function isBook(fen:string,move:string) {return openings.has(bookKey(fen,move))}

// A request owns its worker. Cleanup prevents both queued messages and later CPU use.
export function evaluateMove(startFen:string, move:string, report:(grade:Grade)=>void, priorMoves:string[] = []) {
  const game=replay(priorMoves,startFen)
  const position='position fen '+startFen+(priorMoves.length ? ' moves '+priorMoves.join(' ') : '')
  if (game.isGameOver() || !game.moves({verbose:true}).some(m=>m.lan===move)) return ()=>{}
  if (isBook(game.fen(),move)) { report('Book'); return ()=>{} }
  const engine = new Worker('stockfish/stockfish-17.1-lite-single-03e3232.js')
  let active=true
  function cancel() {
    active=false
    clearTimeout(timeout)
    engine.terminate()
  }
  const timeout=setTimeout(cancel,20000)
  let score:Score | undefined
  let best:Score | undefined
  engine.onerror=cancel
  engine.onmessage=({data})=>{
    if (!active || typeof data!=='string') return
    if (data==='uciok') engine.postMessage('isready')
    if (data==='readyok') {
      engine.postMessage(position)
      engine.postMessage('go depth 10')
    }
    const info=data.match(/^info .* score (cp|mate) (-?\d+) /)
    if (info && !/lowerbound|upperbound/.test(data)) score=info[1]==='mate'?{mate:Number(info[2])}:{cp:Number(info[2])}
    if (!data.startsWith('bestmove ')) return
    if (!score) {cancel(); return}
    if (best || data.split(' ')[1]===move) {
      report(classify(best??score,score))
      cancel()
    } else {
      best=score
      score=undefined
      engine.postMessage(position)
      engine.postMessage('go depth 10 searchmoves '+move)
    }
  }
  engine.postMessage('uci')
  return cancel
}
