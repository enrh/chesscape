import {useRef,useLayoutEffect,useState,type CSSProperties} from 'react'
import {SQUARES} from 'chess.js'
import {Icon} from '../app/controls'
import type {BoardProps,Square,Quality} from '../app/contracts'
import './board.css'

export const names = {p:'pawn',r:'rook',n:'knight',b:'bishop',q:'queen',k:'king'}
export function Badge({label}: {label:Quality}) {
  const symbol = {Book:<Icon name="book"/>, Excellent:'!',Good:<Icon name="tick"/>,Inaccuracy:'?!',Mistake:'?',Blunder:'??'}
  return <span className="badge" role="img" aria-label={label} style={{'--tone':'var(--move-'+label.toLowerCase()+')'} as CSSProperties}>{symbol[label]}</span>
}
export function Board({pieces,bottom,coordinates,lastMove,selected,targets,quality,onSquare}: BoardProps) {
  const squares = bottom==='w' ? SQUARES : [...SQUARES].reverse()
  const ref = useRef<HTMLDivElement>(null)
  const previous = useRef({lastMove,bottom,pieces})
  useLayoutEffect(()=>{
    const old = previous.current
    previous.current = {lastMove,bottom,pieces}
    if (!lastMove || old.bottom!==bottom || (old.lastMove?.to===lastMove.to && old.lastMove.from===lastMove.from) || matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const el = (sq:Square)=>ref.current?.querySelector<HTMLElement>('[data-square="'+sq+'"]')
    function slide(source:Square,destination:Square) {
      const from=el(source), to=el(destination)
      if (!from || !to) return
      const timing={duration:155,easing:'ease-out'}
      to.animate([{zIndex:3},{zIndex:3}],timing)
      to.querySelector('img')?.animate([{transform:'translate('+(from.offsetLeft-to.offsetLeft)+'px,'+(from.offsetTop-to.offsetTop)+'px)'},{transform:'none'}],timing)
    }
    slide(lastMove.from,lastMove.to)
    const rank=lastMove.from[1]
    if (old.pieces[lastMove.from]?.type==='k' && lastMove.from==='e'+rank && ['c'+rank,'g'+rank].includes(lastMove.to)) {
      const short=lastMove.to[0]==='g'
      const from=(short?'h':'a')+rank as Square, to=(short?'f':'d')+rank as Square
      if (old.pieces[from]?.type==='r' && !pieces[from] && pieces[to]?.type==='r') slide(from,to)
    }
  },[lastMove,bottom,pieces])
  return <div className="board" role="group" aria-label={'Chessboard, '+(bottom==='w'?'White':'Black')+' at bottom'} ref={ref}>
    {squares.map((sq,i)=>{
      const piece=pieces[sq], side=piece?.color==='w'?'white':'black'
      const desc=piece ? side+' '+names[piece.type] : 'empty'
      return <button key={sq} data-square={sq} aria-label={sq+', '+desc} aria-pressed={selected===sq}
        aria-description={[targets?.includes(sq) && 'Legal target',lastMove?.from===sq && 'Last move origin',lastMove?.to===sq && 'Last move destination',quality?.square===sq && quality.label].filter(Boolean).join('. ') || undefined}
        className={['square',(i%8+Math.floor(i/8))%2?'dark':'',selected===sq?'selected':'',targets?.includes(sq)?'legal':''].join(' ')}
        onClick={()=>onSquare?.(sq)}>
        {piece && <img className="piece" src={'./assets/pieces/'+side+'-'+names[piece.type]+'.svg'} alt="" draggable={false}/>}
        {sq===lastMove?.from && <span className="mark origin"/>}{sq===lastMove?.to && <span className="mark dest"/>}
        {quality?.square===sq && <Badge label={quality.label}/>}
        {coordinates && <>{i%8===0 && <span className="coord rank">{sq[1]}</span>}{i>=56 && <span className="coord file">{sq[0]}</span>}</>}
      </button>
    })}
  </div>
}
export function useMoveInput(legal:readonly string[],onMove:(uci:string)=>void) {
  const [selected,setSelected]=useState<Square|null>(null)
  const [choices,setChoices]=useState<string[]>([])
  const cancel=()=>{setSelected(null);setChoices([])}
  const moves=selected ? legal.filter(m=>m.startsWith(selected)) : []
  function onSquare(square:Square) {
    if (choices.length) return
    const matches=moves.filter(m=>m.slice(2,4)===square)
    if (matches.length>1) setChoices(matches)
    else if (matches.length) {cancel();onMove(matches[0])}
    else setSelected(square!==selected && legal.some(m=>m.startsWith(square)) ? square : null)
  }
  return {selected,targets:moves.map(m=>m.slice(2,4) as Square),onSquare,choices,cancel}
}
export function PromotionChoices({choices,onChoose,onCancel}:{choices:readonly string[],onChoose:(uci:string)=>void,onCancel:()=>void}) {
  if (!choices.length) return null
  const cancel=()=>{
    onCancel()
    document.querySelector<HTMLElement>('[data-square="'+choices[0].slice(2,4)+'"]')?.focus()
  }
  return <section role="dialog" aria-label="Promotion"><h3>Promote pawn</h3><div className="actions">{choices.map((move,i)=><button autoFocus={i===0} className="btn" key={move} onClick={()=>onChoose(move)}>{names[move[4] as keyof typeof names]}</button>)}</div><button className="quiet" onClick={cancel}>Cancel</button></section>
}
