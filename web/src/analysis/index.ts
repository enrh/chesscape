import {Chess} from 'chess.js'
import type {Evaluate, Quality} from '../app/contracts'

const positionKey = (fen:string) => fen.split(' ').slice(0,4).join(' ')
const openings = new Set<string>()
for (const line of ['e4 e5 Nf3 Nc6 Bc4 Bc5 c3 Nf6','d4 d5 c4']) {
  const game = new Chess()
  for (const san of line.split(' ')) {
    const key = positionKey(game.fen())
    const move = game.move(san)
    openings.add(key+' '+move.from+move.to)
  }
}

export function classify(before:number, after:number):Quality {
  const loss = Math.max(0,before + after) // after is from the opponent's perspective
  if (loss<=15) return 'Excellent'
  if (loss<=50) return 'Good'
  if (loss<=100) return 'Inaccuracy'
  if (loss<=200) return 'Mistake'
  return 'Blunder'
}

export const evaluate:Evaluate = async (beforeFen,uci,afterFen,outcome,signal) => {
  if (signal.aborted) return null
  if (openings.has(positionKey(beforeFen)+' '+uci)) return 'Book'
  if (outcome==='checkmate') return 'Excellent'
  try {
    const worker = new Worker(new URL('./engine/stockfish-19-lite-single.js',document.baseURI))
    return await new Promise<Quality|null>(resolve=>{
      let phase:'uci'|'ready'|'before'|'after' = 'uci'
      let score:number|null = null
      let before = 0
      const finish = (quality:Quality|null) => {
        clearTimeout(timeout)
        signal.removeEventListener('abort',cancel)
        worker.terminate()
        resolve(quality)
      }
      const cancel = () => finish(null)
      const timeout = setTimeout(cancel,30_000)
      signal.addEventListener('abort',cancel,{once:true})
      worker.onerror = cancel
      worker.onmessageerror = cancel
      const search = (next:'before'|'after',fen:string) => {
        phase = next
        score = null
        worker.postMessage('position fen '+fen)
        worker.postMessage('go depth 10')
      }
      worker.onmessage = ({data})=>{
        if (typeof data!=='string') return
        if (phase==='uci' && data==='uciok') {
          phase='ready'
          worker.postMessage('isready')
        } else if (phase==='ready' && data==='readyok') search('before',beforeFen)
        else if (phase==='before' || phase==='after') {
          if (data.startsWith('bestmove ')) {
            if (score===null) return cancel()
            if (phase==='after') return finish(classify(before,score))
            before=score
            if (outcome) return finish(classify(before,0))
            search('after',afterFen)
          } else if (data.startsWith('info depth ') && !/\b(lowerbound|upperbound)\b/.test(data)) {
            const match = /\bscore (cp|mate) (-?\d+)\b/.exec(data)
            if (match) score = match[1]==='cp'?Number(match[2]):Math.sign(Number(match[2]))*100_000
          }
        }
      }
      worker.postMessage('uci')
    })
  } catch { return null }
}
