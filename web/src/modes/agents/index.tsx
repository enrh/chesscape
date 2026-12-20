import {Fragment,useEffect,useMemo,useState,useLayoutEffect,useRef} from 'react'
import type {ModeRegistration} from '../../app/start'
import {Activity,useActivity} from '../../app/mode'
import {Panel} from '../../app/Panel'
import {Icon,Switch} from '../../app/controls'
import type {Evaluate,Quality} from '../../app/contracts'
import {Board,PromotionChoices,useMoveInput} from '../../board'
import {replay,endpoints,START_FEN} from '../../chess'
import './game.css'
import {Roster} from './Roster'
import {useAvailability} from './availability'
import {findProfile} from './profiles'
import type {ToolAction} from './stream'
import {initial,restore,GameController,type Game,type State} from './controller'

const endings = {checkmate:'Checkmate',stalemate:'Draw by stalemate',threefold:'Draw by repetition',insufficient:'Draw by insufficient material','fifty-move':'Draw by fifty-move rule'}

function calls(actions:ToolAction[]) {
  const rows:ToolAction[] = []
  for (const action of actions) {
    if (action.status === 'started') rows.push(action)
    else {
      const index = rows.findIndex(row=>row.tool===action.tool && row.status==='started')
      if (index>=0) rows[index]=action
    }
  }
  return rows
}

function GameView({game,state,controller,evaluate,onStart}:{game:Game;state:State;controller:GameController;evaluate:Evaluate;onStart:(id:string)=>void}) {
  const agent = findProfile(game.opponentId)!
  const position = useMemo(()=>replay(START_FEN,game.moves),[game.moves])
  const history = useRef<HTMLDivElement>(null)
  useLayoutEffect(()=>{
    if (history.current) history.current.scrollTop = history.current.scrollHeight
  },[game.moves.length])
  useLayoutEffect(()=>{
    if (matchMedia('(max-width:800px)').matches) document.querySelector('.board')?.scrollIntoView({block:'start'})
  },[])
  const last = game.moves.at(-1)
  const destination = endpoints(last)
  const [score,setScore] = useState<{fen:string;quality:Quality}|null>(null)
  useEffect(()=>{
    setScore(null)
    if (!state.evaluation || !last) return
    const abort = new AbortController()
    const before = replay(START_FEN,game.moves.slice(0,-1))
    void evaluate(before.fen,last,position.fen,position.outcome,abort.signal).then(quality=>{
      if (!abort.signal.aborted && quality) setScore({fen:position.fen,quality})
    }).catch(()=>{})
    return ()=>abort.abort()
  },[evaluate,game.moves,last,position,state.evaluation])
  const move = (uci:string)=>{void controller.play(uci)}
  const input = useMoveInput(position.turn==='w'?position.legal:[],move)
  const update = (patch:Partial<State>)=>controller.update(patch)
  const status = position.outcome ? endings[position.outcome] : game.interrupted ? 'Turn interrupted' : game.attempt ? agent.name+' is thinking' : 'Your turn'
  return <><Board pieces={position.pieces} bottom={state.flipped?'b':'w'} coordinates={state.coordinates} lastMove={destination} {...input}
    quality={state.evaluation && destination && score?.fen === position.fen ? {square:destination.to,label:score.quality} : null}/>
    <Panel><section><div className="inline"><span className="portrait"><img src={'./assets/agents/'+agent.artwork.portrait} alt=""/></span><b>{agent.name} · {agent.elo} Elo</b></div>
      <div aria-live="polite"><h2>{status}</h2><p>{game.interrupted ? 'Your position is saved. Retrying sends a new request and may incur another charge.' :
        game.attempt ? 'You can switch modes while the turn finishes.' : position.outcome==='checkmate' ? (position.turn==='w'?agent.name+' wins.':'You win.') : position.check?'Check. You play White.':'You play White.'}</p></div>
      {game.interrupted && <button className="btn primary" onClick={()=>void controller.retry()}>Retry</button>}</section>
      <PromotionChoices choices={input.choices} onChoose={uci=>{input.cancel();move(uci)}} onCancel={input.cancel}/>
      <section><Switch label="Agent commentary" checked={state.commentary} onChange={commentary=>update({commentary})}/>
        {state.commentary && <blockquote className="agent-commentary">{game.observation ?? agent.intro}</blockquote>}
        <Switch label="Tool activity" checked={state.activity} onChange={activity=>update({activity})}/>
        <div aria-live="polite">{state.activity && (game.interrupted ? <p>Awaiting retry.</p> : calls(game.actions).map((a,i)=><div key={i} className="row"><b>{a.tool==='stockfish'?'Stockfish':'Legal moves'}</b><small className="inline"><Icon name={a.status==='started'?'loading':'tick'}/>{a.status==='started'?'Running':'Complete'}</small></div>))}</div></section>
      <section><h3>Move history</h3>{position.san.length ? <div ref={history} className="history agent-history" aria-label="Move list" role="group" tabIndex={0}>{position.san.map((san,i)=><Fragment key={i}>{i%2===0 && <span className="index">{i/2+1}.</span>}<span>{san}</span></Fragment>)}</div>:<p>No moves yet.</p>}</section>
      <section><h3>Board options</h3><Switch label="Coordinates" checked={state.coordinates} onChange={coordinates=>update({coordinates})}/>
        <Switch label="Move evaluation" checked={state.evaluation} onChange={evaluation=>update({evaluation})}/>
        <div className="actions"><button className="btn" onClick={()=>update({flipped:!state.flipped})}><Icon name="flip"/>Flip board</button>
        <button className="btn" disabled={!!game.attempt} onClick={()=>onStart(game.opponentId)}><Icon name="reset"/>Reset game</button></div></section>
      <button className="btn" onClick={()=>update({playing:false})}><Icon name="back"/>Browse roster</button>
      <button className="quiet" onClick={()=>controller.clear()}><Icon name="clear"/>Clear saved activity</button></Panel></>
}

const install:ModeRegistration = (storage,evaluate)=>{
  const activity = new Activity<State>('agents',{initial,restore,reset:initial,View:()=>null},storage)
  const controller = new GameController(activity,new URL(document.baseURI),()=>window.dispatchEvent(new Event('agent-transport-failure')),storage.unavailable ? undefined : navigator.locks)
  controller.observe()
  window.addEventListener('storage',event=>{
    if (!event.key || event.key===storage.prefix+'agents') controller.observe()
  })
  window.addEventListener('pageshow',()=>controller.observe())
  window.addEventListener('pagehide',()=>controller.interrupt())
  return function Agents() {
    const state = useActivity(activity)
    const {available,unavailable} = useAvailability()
    useEffect(()=>{
      if (!unavailable) return
      if (activity.getSnapshot().playing) controller.update({playing:false})
    },[unavailable])
    function start(id:string) {
      if (state.game && !replay(START_FEN,state.game.moves).outcome && !window.confirm('Replace the active game?')) return
      controller.start(id)
    }
    if (available && state.playing && state.game)
      return <GameView key={state.game.id} game={state.game} state={state} controller={controller} evaluate={evaluate} onStart={start}/>
    return <Roster selectedId={state.selectedId} savedOpponentId={state.game?.opponentId} available={available}
      onClear={()=>controller.clear()} onSelect={selectedId=>controller.update({selectedId})} onStart={start} onResume={()=>controller.update({playing:true})}/>
  }
}
export default install
