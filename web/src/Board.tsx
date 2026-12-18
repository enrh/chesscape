import {SQUARES,type Square,type Piece} from 'chess.js'
import {badges,type Grade} from './evaluation'
export const names = {p:'Pawn',k:'King',q:'Queen',r:'Rook',b:'Bishop',n:'Knight'}
interface Props {
  pieceAt: (square:Square) => Piece | undefined
  flipped:boolean
  coordinates:boolean
  grade?:{square:Square,grade:Grade}
  selected?:Square
  onSquare:(square:Square)=>void
}
export function Board({pieceAt,flipped,coordinates,selected,grade,onSquare}:Props) {
  const squares = flipped ? [...SQUARES].reverse() : SQUARES
  return <div className="board" role="group" aria-label="Chessboard">
    {squares.map((square,index) => {
      const piece = pieceAt(square)
      const light = (Math.floor(index/8) + index%8)%2 === 0
      const name = piece ? (piece.color === 'w' ? 'White ' : 'Black ') + names[piece.type] : 'empty'
      return <button key={square} data-square={square} aria-pressed={selected===square} aria-label={square+' '+name+(grade?.square===square?' · '+grade.grade:'')}
        className={'square '+(light?'light':'dark')+(selected===square?' selected':'')} onClick={()=>onSquare(square)}>
        {piece && <svg aria-hidden="true" className={'piece '+(piece.color==='w'?'ivory':'onyx')} viewBox="0 0 48 48"><use href={'#'+names[piece.type]}/></svg>}
        {grade?.square===square && <strong className="move-grade" title={grade.grade} style={{background:badges[grade.grade][1]}}>{badges[grade.grade][0]}</strong>}
        {coordinates && index%8===0 && <small className="rank">{square[1]}</small>}
        {coordinates && index>=56 && <small className="file">{square[0]}</small>}
      </button>
    })}
  </div>
}

export function Promotion({choose}:{choose:(piece:string)=>void}){
  return <fieldset><legend>Promote pawn</legend>{(['q','r','b','n'] as const).map(piece=>
    <button key={piece} onClick={()=>choose(piece)}>{names[piece]}</button>)}</fieldset>
}
