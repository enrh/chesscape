import {storeActivity} from './storage'
import {useState} from 'react'
import {SQUARES,type Square} from 'chess.js'
import {Board} from './Board'

const orientations = ['White','Black','Random'] as const
type Orientation = typeof orientations[number]
interface Practice {
  version:1
  orientation:Orientation
  flipped:boolean
  prompt:Square
}
const initial:Practice = {version:1,orientation:'White',flipped:false,prompt:'e4'}
const key = 'chesscape.vision'

function restore():Practice {
  try {
    const data = JSON.parse(localStorage.getItem(key) ?? 'null')
    if (data?.version === 1 && orientations.includes(data.orientation) &&
      typeof data.flipped === 'boolean' && SQUARES.includes(data.prompt) &&
      (data.orientation === 'Random' || data.flipped === (data.orientation === 'Black'))) return data
  } catch { /* Use the starting position if saved practice is unavailable. */ }
  return initial
}
function flip(orientation:Orientation) {
  return orientation === 'Random' ? Math.random() >= 0.5 : orientation === 'Black'
}
export function Vision() {
  const [practice,setPractice] = useState(restore)
  const [feedback,setFeedback] = useState('')
  const [saved,setSaved] = useState(true)
  function update(next:Practice,clear=false) {
    setPractice(next)
    setSaved(storeActivity(key,clear ? null : next))
    setFeedback('')
  }
  function answer(square:Square) {
    if (square !== practice.prompt) {
      setFeedback('Try again.')
      return
    }
    const choices = SQUARES.filter(candidate=>candidate!==square)
    update({...practice,prompt:choices[Math.floor(Math.random()*choices.length)],flipped:flip(practice.orientation)})
    setFeedback('Correct.')
  }
  return <><main>
    <h1>Vision</h1><p className="status" role="status">Find square {practice.prompt} · {practice.flipped?'Black':'White'} orientation</p>
    <div className="play"><Board flipped={practice.flipped} coordinates={false} pieceAt={()=>undefined} onSquare={answer}/>
      <aside className="panel"><h2>Board orientation</h2>
        <div className="vision-orientations" role="radiogroup" aria-label="Board orientation">
          {orientations.map(orientation=><label key={orientation}>{orientation}
            <input type="radio" name="orientation" checked={practice.orientation===orientation}
              onChange={()=>update({...practice,orientation,flipped:flip(orientation)})}/>
          </label>)}
        </div>
        <span role="status">{feedback}</span>
      </aside></div>
  </main><footer><span>{saved?'Saved on this device':'Storage unavailable'}</span><button onClick={()=>update(initial,true)}>Clear local activity</button></footer></>
}
