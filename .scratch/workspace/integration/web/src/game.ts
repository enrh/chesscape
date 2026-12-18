import {Chess, SQUARES, type Square, type Piece} from 'chess.js'

export function replay(moves: string[], fen?: string) {
  const game = new Chess(fen)
  for (const move of moves) {
    if (!/^[a-h][1-8][a-h][1-8][qrbn]?$/.test(move) || game.isGameOver()) throw Error('Invalid history')
    const played = game.move({from:move.slice(0,2), to:move.slice(2,4), promotion:move[4]})
    if (played.lan !== move) throw Error('Invalid history')
  }
  return game
}

export function status(game: Chess) {
  const side = game.turn() === 'w' ? 'White' : 'Black'
  if (game.isCheckmate()) return 'Checkmate · ' + (side === 'White' ? 'Black' : 'White') + ' wins'
  if (game.isStalemate()) return 'Draw · Stalemate'
  if (game.isThreefoldRepetition()) return 'Draw · Threefold repetition'
  if (game.isInsufficientMaterial()) return 'Draw · Insufficient material'
  if (game.isDraw()) return 'Draw · Fifty-move rule'
  return side + ' to move' + (game.isCheck() ? ' · Check' : '')
}

type Arrangement = Partial<Record<Square, Piece>>

export function arrangement(game: Chess): Arrangement {
  const pieces: Arrangement = {}
  for (const square of SQUARES) {
    const piece = game.get(square)
    if (piece) pieces[square] = piece
  }
  return pieces
}

function material(pieces: Arrangement) {
  return Object.values(pieces).map(piece => piece.color + piece.type).sort().join(',')
}

export interface Activity {
  free?: Arrangement
  version: 1
  moves: string[]
  flipped: boolean
  evaluation?: boolean
  coordinates: boolean
}
export const defaults: Activity = {version:1, moves:[], flipped:false, coordinates:true}
export function restore(raw: string | null): Activity {
  try {
    const data = JSON.parse(raw ?? 'null')
    if (data?.version !== 1 || !Array.isArray(data.moves) || typeof data.flipped !== 'boolean' || typeof data.coordinates !== 'boolean') return defaults
    const game = replay(data.moves)
    const activity: Activity = {version:1, moves:data.moves, flipped:data.flipped, coordinates:data.coordinates}
    const free = data.free
    if (free && typeof free === 'object' && !Array.isArray(free) &&
        Object.keys(free).every(square => /^[a-h][1-8]$/.test(square)) &&
        Object.values(free as Arrangement).every(piece => piece && ['w','b'].includes(piece.color) && ['p','n','b','r','q','k'].includes(piece.type)) &&
        material(free) === material(arrangement(game))) {
      activity.free = free
    }
    if (data.evaluation === false) activity.evaluation = false
    return activity
  } catch { return defaults }
}
