import { Chess, DEFAULT_POSITION } from 'chess.js'
import type { Outcome, Pieces, Replay, Square } from '../app/contracts'

export const START_FEN = DEFAULT_POSITION
export function endpoints(uci?: string) {
  return uci ? {from:uci.slice(0,2) as Square, to:uci.slice(2,4) as Square} : null
}
function outcome(game: Chess, repetitions: number): Outcome {
  if (game.isCheckmate()) return 'checkmate'
  if (game.isStalemate()) return 'stalemate'
  if (game.isInsufficientMaterial()) return 'insufficient'
  if (repetitions >= 3) return 'threefold'
  if (game.isDrawByFiftyMoves()) return 'fifty-move'
  return null
}
export const replay: Replay = (startFen, moves) => {
  const game = new Chess(startFen)
  const counts = new Map<string,number>()
  function recordPosition() {
    // The default FEN includes an en passant square only for a legal capture.
    const key = game.fen().split(' ').slice(0,4).join(' ')
    const count = (counts.get(key) ?? 0) + 1
    counts.set(key,count)
    return count
  }
  let repetitions = recordPosition()
  const san: string[] = []
  for (const uci of moves) {
    if (typeof uci !== 'string' || !/^[a-h][1-8][a-h][1-8][qrbn]?$/.test(uci) || outcome(game,repetitions))
      throw new Error('Invalid move: '+uci)
    const move = game.move({...endpoints(uci)!, promotion:uci[4]})
    if (move.lan !== uci) throw new Error('Invalid move: '+uci)
    repetitions = recordPosition()
    san.push(move.san)
  }
  const pieces: Pieces = {}
  for (const piece of game.board().flat()) {
    if (piece) pieces[piece.square] = {type:piece.type,color:piece.color}
  }
  const result = outcome(game,repetitions)
  return {pieces,turn:game.turn(),fen:game.fen(),san,legal:result ? [] : game.moves({verbose:true}).map(m=>m.lan), outcome:result,check:game.isCheck()}
}
