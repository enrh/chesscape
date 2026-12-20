import type { Color, Piece, Square } from 'chess.js'

export type { Color, Piece, Square }
export type Pieces = Partial<Record<Square, Piece>>
export type Quality = 'Book' | 'Excellent' | 'Good' | 'Inaccuracy' | 'Mistake' | 'Blunder'
export type Outcome = 'checkmate' | 'stalemate' | 'insufficient' | 'threefold' | 'fifty-move' | null
export type Replay = (startFen: string, moves: readonly string[]) => {
  pieces: Pieces; turn: Color; fen: string; san: string[]; legal: string[]; outcome: Outcome; check: boolean
}
export interface BoardProps {
  pieces: Pieces
  bottom: Color
  coordinates: boolean
  lastMove?: { from: Square; to: Square } | null
  selected?: Square | null
  targets?: readonly Square[]
  quality?: { square: Square; label: Quality } | null
  onSquare?: (square: Square) => void
}
export type Evaluate = (beforeFen: string, uci: string, afterFen: string, outcome: Outcome, signal: AbortSignal) => Promise<Quality | null>
export const noEvaluation: Evaluate = async () => null
