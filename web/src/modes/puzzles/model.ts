import { replay } from '../../chess'

export interface Puzzle {id:string; fen:string; rating:number; moves:string[]; themes:string[]}
export interface PuzzleState {
  difficulty:number
  id:string
  accepted:string[]
  flipped:boolean
  coordinates:boolean
  evaluation:boolean
}
export const difficulties = Array.from({length:21},(_,i)=>500+i*100)
export function choose(rows:Puzzle[],difficulty:number,previous?:string,random=Math.random) {
  const nearby = rows.filter(p=>Math.abs(p.rating-difficulty)<=100)
  const candidates = nearby.length>1 ? nearby.filter(p=>p.id!==previous) : nearby
  if (!candidates.length) throw Error('No puzzle at this difficulty')
  return candidates[Math.floor(random()*candidates.length)]
}
export function position(puzzle:Puzzle,accepted:string[]) {
  return replay(puzzle.fen,[puzzle.moves[0],...accepted])
}
export function answer(puzzle:Puzzle,accepted:string[],uci:string) {
  const expected = puzzle.moves[accepted.length+1]
  if (!expected) return
  if (uci!==expected) {
    const current = position(puzzle,accepted)
    if (!current.legal.includes(uci) || replay(current.fen,[expected]).outcome!=='checkmate' ||
        replay(current.fen,[uci]).outcome!=='checkmate') return
  }
  const reply = puzzle.moves[accepted.length+2]
  return reply ? [...accepted,uci,reply] : [...accepted,uci]
}
export function restore(rows:Puzzle[],value:unknown):PuzzleState|undefined {
  if (!value || typeof value!=='object') return
  const s = value as PuzzleState
  const p = rows.find(p=>p.id===s.id)
  if (!p || !difficulties.includes(s.difficulty) || Math.abs(p.rating-s.difficulty)>100 ||
      [s.flipped,s.coordinates,s.evaluation].some(v=>typeof v!=='boolean') || !Array.isArray(s.accepted) || s.accepted.length>=p.moves.length) return
  let accepted:string[]=[]
  while (accepted.length<s.accepted.length) {
    const next=answer(p,accepted,s.accepted[accepted.length])
    if (!next || next.at(-1)!==s.accepted[next.length-1]) return
    accepted=next
  }
  return s
}
