import {storeActivity} from './storage'
import {useState} from 'react'
import {Chess,type Square} from 'chess.js'
import {Board} from './Board'
import puzzles from './puzzles.json'

const key = 'chesscape.puzzles'
const ranges = [800,1200,1600]
const pool = (rating:number)=>puzzles.filter(p=>p.rating>=rating && p.rating<rating+400)
type Puzzle = typeof puzzles[number]
function start(puzzle:Puzzle, rating:number, coordinates=true) {
  return {version:1,id:puzzle.id,rating,ply:1,coordinates,flipped:puzzle.fen.split(' ')[1]==='w'}
}
const initial = start(pool(1200)[0],1200)
function load():typeof initial {
  try {
    const s = JSON.parse(localStorage.getItem(key) || 'null')
    const p = s && pool(s.rating).find(p=>p.id===s.id)
    if(p && ranges.includes(s.rating) && s.version===1 && Number.isInteger(s.ply) &&
      s.ply>=1 && s.ply<=p.moves.length && (s.ply%2===1 || s.ply===p.moves.length) &&
      typeof s.flipped==='boolean' && typeof s.coordinates==='boolean') return s
  } catch {}
  return initial
}
export function Puzzles(){
  const [activity,setActivity]=useState(load)
  const [selected,select]=useState<Square>()
  const [wrong,setWrong]=useState(false)
  const [saved,setSaved]=useState(true)
  const available=pool(activity.rating)
  const puzzle=available.find(p=>p.id===activity.id)!
  const game=new Chess(puzzle.fen)
  for(const move of puzzle.moves.slice(0,activity.ply)) game.move(move)
  const complete=activity.ply===puzzle.moves.length
  function update(next:typeof initial,clear=false){
    select(undefined)
    setWrong(false)
    setActivity(next)
    setSaved(storeActivity(key,clear ? null : next))
  }
  function choose(square:Square){
    if(complete)return
    if(game.get(square)?.color===game.turn()){
      select(square===selected?undefined:square)
      return
    }
    if(!selected)return
    if(selected+square===puzzle.moves[activity.ply]){
      update({...activity,ply:Math.min(activity.ply+2,puzzle.moves.length)})
    }else{
      select(undefined)
      setWrong(true)
    }
  }
  const side=puzzle.fen.split(' ')[1]==='w'?'Black':'White'
  return <><main><h1>Puzzles</h1><p className="status" role="status">{complete?'Puzzle complete':side+' to move · '+(wrong?'Try again':'Find the best move')}</p>
    <div className="play"><Board pieceAt={s=>game.get(s)} onSquare={choose} selected={selected} flipped={activity.flipped} coordinates={activity.coordinates}/>
    <aside className="panel"><h2>Offline puzzle set</h2>
      <label>Rating range <select value={activity.rating} onChange={e=>{
        const rating=Number(e.target.value)
        update(start(pool(rating)[0],rating,activity.coordinates))
      }}>{ranges.map(r=><option key={r} value={r}>{r}–{r+399}</option>)}</select></label>
      <p>#{puzzle.id} · Rating {puzzle.rating}</p>
      <button onClick={()=>update({...activity,ply:1})}>Retry puzzle</button>
      <button onClick={()=>update(start(available[(available.indexOf(puzzle)+1)%available.length],activity.rating,activity.coordinates))}>Next puzzle</button>
      <button onClick={()=>update({...activity,flipped:!activity.flipped})}>Flip board</button>
      <button aria-pressed={activity.coordinates} onClick={()=>update({...activity,coordinates:!activity.coordinates})}>Coordinates <i/></button>
    </aside></div></main><footer><span>{saved?'Saved on this device':'Storage unavailable'}</span><button onClick={()=>update(initial,true)}>Clear local activity</button></footer></>
}
