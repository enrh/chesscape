import {storeActivity} from './storage'
import {useMemo,useState} from 'react'
import type {Square} from 'chess.js'
import {useMoveGrade} from './useMoveGrade'
import {Board,Promotion} from './Board'
import {arrangement,defaults,restore,replay,status,type Activity} from './game'

const key = 'chesscape.open-board'
export function OpenBoard() {
  const [activity,setActivity] = useState(() => {
    try { return restore(localStorage.getItem(key)) } catch { return defaults }
  })
  const [saved,setSaved] = useState(true)
  const [selected,select] = useState<Square>()
  const [promotion,promote] = useState<Square>()
  const game = useMemo(()=>replay(activity.moves),[activity.moves])
  const grade=useMoveGrade(game,!activity.free && activity.evaluation!==false)
  function update(next:Activity,clear=false) {
    setActivity(next)
    setSaved(storeActivity(key,clear ? null : next))
  }
  function reset(next:Activity,clear=false) {
    select(undefined)
    promote(undefined)
    update(next,clear)
  }
  function play(from:Square,to:Square,piece='') {
    reset({...activity,moves:[...activity.moves,from+to+piece]})
  }
  function choose(square:Square) {
    if (activity.free) {
      const piece = selected && activity.free[selected]
      if (selected && piece && !activity.free[square]) {
        const free = {...activity.free, [square]: piece}
        delete free[selected]
        reset({...activity, free})
      } else {
        select(!selected && activity.free[square] ? square : undefined)
      }
      return
    }
    if (game.isGameOver() || promotion) return
    if (selected) {
      const move = game.moves({square:selected,verbose:true}).find(m=>m.to===square)
      if (move?.promotion) {promote(square); return}
      if (move) {play(selected,square); return}
    }
    select(game.get(square)?.color===game.turn() && square!==selected ? square : undefined)
  }
  return <><main>
    <h1>Open Board</h1><p className="status" role="status">{activity.free ? 'Free placement' : status(game)}</p>
    <div className="play"><Board grade={grade} flipped={activity.flipped} coordinates={activity.coordinates} pieceAt={s=>activity.free ? activity.free[s] : game.get(s)} selected={selected} onSquare={choose}/>
      <aside className="panel"><h2>Board controls</h2>
        {promotion && selected && <Promotion choose={p=>play(selected,promotion,p)}/>}
        <button aria-pressed={!activity.free} onClick={()=>reset({...activity,free:activity.free ? undefined : arrangement(game)})}>Move validation <i/></button>
        <button onClick={()=>update({...activity,flipped:!activity.flipped})}>Flip board</button>
        <button onClick={()=>reset(activity.free ? {...activity,free:arrangement(game)} : {...activity,moves:[]})}>Reset board</button>
        <button aria-pressed={activity.coordinates} onClick={()=>update({...activity,coordinates:!activity.coordinates})}>Coordinates <i/></button>
        {!activity.free && activity.moves.length>0 && <p>Moves · {game.history().join(' ')}</p>}
        <button aria-pressed={activity.evaluation!==false} onClick={()=>update({...activity,evaluation:activity.evaluation===false})}>Move evaluation <i/></button>
      </aside></div>
  </main><footer><span>{saved?'Saved on this device':'Storage unavailable'}</span><button onClick={()=>reset(defaults,true)}>Clear local activity</button></footer></>
}
