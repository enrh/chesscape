import { SQUARES, type Square } from 'chess.js'

export const preferences = ['White', 'Black', 'Random'] as const
export type Preference = typeof preferences[number]
interface Feedback { result: 'correct' | 'miss'; square: Square }
export interface Session {
  preference: Preference
  orientation: 'White' | 'Black'
  target: Square
  feedback: Feedback | null
  correct: number
  attempts: number
}

export function initial(): Session {
  return { preference: 'White', orientation: 'White', target: 'f3', feedback: null, correct: 0, attempts: 0 }
}

function drawTarget(random: () => number, exclude?: Square) {
  const squares = exclude ? SQUARES.filter(square => square !== exclude) : SQUARES
  return squares[Math.floor(random() * squares.length)]
}

export function restart({ preference }: Session, random = Math.random): Session {
  const orientation = preference === 'Random' ? (random() < 0.5 ? 'White' : 'Black') : preference
  return { ...initial(), preference, orientation, target: drawTarget(random) }
}

export function attempt(session: Session, square: Square, random = Math.random): Session {
  const attempts = session.attempts + 1
  if (square !== session.target) return { ...session, attempts, feedback: { result: 'miss', square } }
  return { ...session, attempts, correct: session.correct + 1, target: drawTarget(random, square), feedback: { result: 'correct', square } }
}

export function isDark(square: Square) {
  return (square.charCodeAt(0) - 97 + Number(square[1])) % 2 === 1
}

export function restore(value: unknown): Session | undefined {
  if (!value || typeof value !== 'object') return
  const s = value as Session
  if (!preferences.includes(s.preference) || !['White', 'Black'].includes(s.orientation) || !SQUARES.includes(s.target)) return
  if (!Number.isSafeInteger(s.correct) || !Number.isSafeInteger(s.attempts) || s.correct < 0 || s.attempts < s.correct) return
  if (s.attempts === 0) return s.feedback === null ? s : undefined
  const f = s.feedback
  if (!f || !SQUARES.includes(f.square) || f.square === s.target) return
  if (f.result === 'correct' && s.correct > 0 || f.result === 'miss' && s.attempts > s.correct) return s
}
