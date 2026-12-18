import {storeActivity} from './storage'
import {useEffect,useMemo,useRef,useState} from 'react'
import type {Square} from 'chess.js'
import {Board,Promotion} from './Board'
import {defaults,replay,restore,status,type Activity} from './game'

import {useMoveGrade} from './useMoveGrade'
import roster from '../../shared/agents.json'

const turnFailures: Record<string, string> = {
  provider_auth: 'The model provider rejected the server credentials.',
  provider_access: 'The model provider denied access. Check permissions for the configured model.',
  model_not_found: 'The provider could not find the configured model or endpoint. Check CHESSCAPE_MODEL.',
  provider_limit: 'The model provider reported a rate or quota limit.',
  model_timeout: 'The model timed out. Retry the turn.',
  turn_limit: 'The Agent reached its turn budget. Retry the turn.',
  invalid_choice: 'The Agent did not choose a legal move. Retry the turn.',
  model_unavailable: 'The model request failed. Check the server console for details.',
}

export type AgentActivity = Activity & {agentId:string,gameId:string,showTools?:boolean}
export const gameKey='chesscape.agent-game'
export function newGameId(){
  return Array.from(crypto.getRandomValues(new Uint32Array(4))).join('-')
}

function samePosition(a:AgentActivity,b:AgentActivity){
  return a.gameId===b.gameId && a.agentId===b.agentId &&
    a.moves.length===b.moves.length && a.moves.every((move,index)=>move===b.moves[index])
}

export function readGame():AgentActivity|null {
  try {
    const raw=localStorage.getItem(gameKey)
    const game=restore(raw)
    const stored=JSON.parse(raw ?? 'null')
    const agentId=stored?.agentId ?? 'pip'
    if (!roster.some(agent=>agent.id===agentId)) return null
    return game===defaults || game.free ? null : {...game,agentId,gameId:typeof stored.gameId==="string"?stored.gameId:"legacy-"+agentId,evaluation:stored.evaluation===true,showTools:stored.showTools!==false}
  } catch { return null }
}

export function AgentGame({initial,onClear,onRoster,initialSaved}:{initial:AgentActivity,onClear:()=>void,onRoster:(game:AgentActivity)=>void,initialSaved:boolean}) {
  const opponent=roster.find(agent=>agent.id===initial.agentId)!
  const [activity,setActivity]=useState(initial)
  const current=useRef(initial)
  const request=useRef<AbortController|null>(null)
  const [pending,setPending]=useState(false)
  const [error,setError]=useState('')
  const [saved,setSaved]=useState(initialSaved)
  const snapshot=useRef<string|null>(null)
  useEffect(()=>{
    try {snapshot.current=localStorage.getItem(gameKey)} catch {}
  },[])
  const [selected,select]=useState<Square>()
  const [promotion,promote]=useState<Square>()
  const game=useMemo(()=>replay(activity.moves),[activity.moves])
  const grade=useMoveGrade(game,activity.evaluation===true)
  const [toolEvents,setToolEvents]=useState<string[]>([])
  useEffect(()=>()=>request.current?.abort(),[])

  function save(next:AgentActivity) {
    current.current=next
    setActivity(next)
    const persisted=storeActivity(gameKey,next)
    if(persisted) snapshot.current=JSON.stringify(next)
    setSaved(persisted)
  }
  function cancel() {
    request.current?.abort()
    request.current=null
    setPending(false)
    setError('')
    setToolEvents([])
    select(undefined)
    promote(undefined)
  }
  useEffect(()=>{
    if(initial===current.current) return
    if(samePosition(initial,current.current)){
      current.current={...initial,moves:current.current.moves}
    }else{
      cancel()
      current.current=initial
    }
    setActivity(current.current)
  },[initial])

  async function reply(history:string[]){
    const run=()=>streamReply(history)
    if(!navigator.locks) return run()
    await navigator.locks.request(gameKey+':'+current.current.gameId,{ifAvailable:true},async lock=>{
      if(lock && current.current.moves===history) await run()
    })
  }

  async function streamReply(history:string[]) {
    const controller=new AbortController()
    request.current=controller
    setPending(true)
    setError('')
    setToolEvents([])
    try {
      const response=await fetch('/api/v1/agent-move',{method:'POST',signal:controller.signal,
        headers:{'Content-Type':'application/json'},body:JSON.stringify({agent_id:opponent.id,agent_color:'black',history})})
      if (!response.ok || !response.body) throw Error()
      const reader=response.body.pipeThrough(new TextDecoderStream()).getReader()
      const isCurrent=()=>!controller.signal.aborted && request.current===controller && current.current.moves===history
      let buffer=''
      let moves:string[]|undefined
      while (true) {
        const {value,done}=await reader.read()
        if (!isCurrent()) return
        if (done) break
        const lines=(buffer+value).split('\n')
        buffer=lines.pop()!
        for (const line of lines) {
          const record=JSON.parse(line)
          if (moves) throw Error()
          if (record.type==='activity') {
            if (['Move validation','Move options','Position analysis'].includes(record.tool) &&
                ['started','complete'].includes(record.phase))
              setToolEvents(events=>[...events,record.tool+' '+record.phase])
          } else if (record.type==='failure') {
            setError(Object.prototype.hasOwnProperty.call(turnFailures, record.code)
              ? turnFailures[record.code] : 'The Agent could not complete the turn.')
            return
          } else if (record.type==='move' && typeof record.uci==='string') {
            moves=[...history,record.uci]
            replay(moves)
          } else throw Error()
        }
      }
      if (buffer || !moves) throw Error()
      try {
        if(localStorage.getItem(gameKey)!==snapshot.current){
          const latest=readGame()
          if(!latest || !samePosition(latest,current.current)) return
          current.current=latest
        }
      } catch { /* Games also work in memory when storage is unavailable. */ }
      save({...current.current,moves})
    } catch {
      if (!controller.signal.aborted) setError(opponent.name+'’s reply was interrupted.')
    } finally {
      if (request.current===controller) {request.current=null;setPending(false)}
    }
  }
  function play(to:Square,piece='') {
    const moves=[...activity.moves,selected!+to+piece]
    const next=replay(moves)
    select(undefined)
    promote(undefined)
    save({...activity,moves})
    if (!next.isGameOver()) void reply(moves)
  }
  function choose(square:Square) {
    if (game.turn()!=='w' || game.isGameOver() || promotion) return
    const move=selected && game.moves({square:selected,verbose:true}).find(m=>m.to===square)
    if (move?.promotion) promote(square)
    else if (move) play(square)
    else select(game.get(square)?.color==='w' && selected!==square ? square : undefined)
  }
  return <><main><h1>Play {opponent.name}</h1><p className="status" role="status">{status(game)}{pending?' · '+opponent.name+' is thinking':''}</p>
    <div className="play"><Board grade={grade} flipped={activity.flipped} coordinates={activity.coordinates} pieceAt={s=>game.get(s)} selected={selected} onSquare={choose}/>
    <aside className="panel"><h2>{opponent.name} · Elo {opponent.elo}</h2><p>You play White.</p>
    {promotion && <Promotion choose={p=>play(promotion,p)}/>}
    {error && <p>{error}</p>}
    {!pending && game.turn()==='b' && !game.isGameOver() && <button onClick={()=>void reply(activity.moves)}>Retry {opponent.name}’s turn</button>}
    <button onClick={()=>save({...activity,flipped:!activity.flipped})}>Flip board</button>
    <button aria-pressed={activity.coordinates} onClick={()=>save({...activity,coordinates:!activity.coordinates})}>Coordinates</button>
    <button aria-pressed={activity.evaluation===true} onClick={()=>save({...activity,evaluation:!activity.evaluation})}>Move evaluation</button>
    <button aria-pressed={activity.showTools!==false} onClick={()=>save({...activity,showTools:activity.showTools===false})}>Show tool activity</button>
    {activity.showTools!==false && toolEvents.length>0 && <ol aria-label="Tool activity">{toolEvents.map((event,index)=><li key={index}>{event}</li>)}</ol>}
    <button onClick={()=>{cancel();save({...activity,moves:[],gameId:newGameId()})}}>Reset game</button>
    {activity.moves.length>0 && <p>Moves · {game.history().join(' ')}</p>}</aside></div>
    </main><footer><span>{saved?'Saved on this device':'Storage unavailable'}</span>
    <button onClick={()=>{cancel();onRoster(current.current)}}>Agent roster</button>
    <button onClick={()=>{cancel();onClear()}}>Clear local activity</button></footer></>
}
