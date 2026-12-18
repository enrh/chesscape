import {storeActivity} from './storage'
import {useEffect,useRef,useState} from 'react'
import agents from '../../shared/agents.json'
import {AgentGame,gameKey,newGameId,readGame} from './AgentGame'
import {defaults} from './game'
import './agents.css'

const activityKey = 'chesscape.agents'
function restoreSelection() {
  try {
    const saved = JSON.parse(localStorage.getItem(activityKey) ?? 'null')
    if (saved?.version === 1) return agents.find(agent => agent.id === saved.id) ?? agents[0]
  } catch { /* An unavailable or invalid snapshot opens the first profile. */ }
  return agents[0]
}

export function Agents() {
  const hosted=!!document.querySelector('meta[name="chesscape-agent-play"][content="enabled"]')
  const [game,setGame]=useState(()=>hosted ? readGame() : null)
  const [browsing,setBrowsing]=useState(false)
  const profile=useRef<HTMLElement>(null)
  useEffect(()=>{
    function synchronize(event:StorageEvent){
      if(hosted && (event.key===gameKey || event.key===null)){
        setGame(readGame())
      }
    }
    window.addEventListener('storage',synchronize)
    return ()=>window.removeEventListener('storage',synchronize)
  },[hosted])
  const [selected,setSelected] = useState(restoreSelection)
  const [saved,setSaved] = useState(true)
  function select(agent:typeof selected, clear = false) {
    setSelected(agent)
    setSaved(storeActivity(activityKey,clear ? null : {version:1,id:agent.id}))
  }
  function clear(){
    const removed=storeActivity(gameKey,null)
    select(agents[0],true)
    if(!removed) setSaved(false)
    setGame(null)
    setBrowsing(false)
  }

  if (game && !browsing) return <AgentGame key={game.gameId} initial={game} initialSaved={saved} onClear={clear}
    onRoster={activity=>{setGame(activity);setBrowsing(true)}}/>
  return <><main><h1>Agent roster</h1><p className="status">{hosted?'Self-hosted · Browse all 12 Agents':'Public demo · Browse all 12 Agents'}</p><div className="agents-layout">
    <section className="agent-cards" aria-label="Agent roster">
      {agents.map(agent => <button key={agent.id} className="agent-card"
        aria-label={agent.name+' · Elo '+agent.elo} aria-pressed={selected.id===agent.id} onClick={()=>{select(agent);if(matchMedia("(max-width:650px)").matches) profile.current?.scrollIntoView()}}>
        <img src={agent.avatar} alt={agent.name+' avatar'}/><strong>{agent.name}</strong><small>Elo {agent.elo}</small>
      </button>)}
    </section>
    <aside ref={profile} className="panel agent-profile" aria-live="polite">
      <img src={selected.full} alt={selected.name+' full-body icon'}/>
      <h2>{selected.name} · Elo {selected.elo}</h2>
      <p>{selected.personality}</p>
      <dl><dt>Preferred tactics</dt><dd>{selected.tactics}</dd><dt>Weakness</dt><dd>{selected.weakness}</dd></dl>
      {hosted ? <button onClick={()=>{
        setBrowsing(false)
        if(game?.agentId===selected.id) return
        const next={...defaults,agentId:selected.id,gameId:newGameId()}
        setSaved(storeActivity(gameKey,next))
        setGame(next)
      }}>{game?.agentId===selected.id?'Resume':'Play'} {selected.name}</button> : <p>Play on a configured self-hosted instance.</p>}
    </aside>
  </div></main><footer><span>{saved?'Saved on this device':'Storage unavailable'}</span>
    <button onClick={clear}>Clear local activity</button></footer></>
}
