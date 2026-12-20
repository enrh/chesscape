import {useEffect,useMemo,useState,type ComponentType} from 'react'
import {register,useActivity,type ModeDefinition} from '../../app/mode'
import type {ModeRegistration} from '../../app/start'
import {Panel} from '../../app/Panel'
import {Icon,Switch} from '../../app/controls'
import type {Quality} from '../../app/contracts'
import {Board,PromotionChoices,useMoveInput} from '../../board'
import {endpoints} from '../../chess'
import {answer,choose,difficulties,position,restore,type Puzzle,type PuzzleState} from './model'

export function puzzleMode(rows:Puzzle[]):ModeDefinition<PuzzleState> {
  const byId=new Map(rows.map(p=>[p.id,p]))
  return {
    initial:()=>({difficulty:1100,id:choose(rows,1100).id,accepted:[],flipped:false,coordinates:true,evaluation:true}),
    restore:s=>restore(rows,s),
    reset:s=>({...s,accepted:[]}),
    View({activity,evaluate}) {
      const state=useActivity(activity)
      const puzzle=byId.get(state.id)!
      const [sliding,setSliding]=useState<'solver'|'reply'|null>(null)
      const visible=useMemo(()=>sliding==='solver'?state.accepted.slice(0,-1):state.accepted,[sliding,state.accepted])
      const board=useMemo(()=>position(puzzle,visible),[puzzle,visible])
      useEffect(()=>{
        if (!sliding) return
        const timer=window.setTimeout(()=>setSliding(sliding==='solver'?'reply':null),155)
        return ()=>window.clearTimeout(timer)
      },[sliding])
      const solver=puzzle.fen.split(' ')[1]==='w'?'b':'w'
      const bottom=state.flipped?(solver==='b'?'w':'b'):solver
      const complete=state.accepted.length===puzzle.moves.length-1
      const [wrong,setWrong]=useState(false)
      const [quality,setQuality]=useState<Quality|null>(null)
      const last=visible.at(-1)??puzzle.moves[0]
      const move=endpoints(last)!
      useEffect(()=>{
        setQuality(null)
        if (!complete || !state.evaluation) return
        const controller=new AbortController()
        const before=position(puzzle,state.accepted.slice(0,-1))
        evaluate(before.fen,last,board.fen,board.outcome,controller.signal)
          .then(q=>{if (!controller.signal.aborted) setQuality(q)}).catch(()=>{})
        return ()=>controller.abort()
      },[complete,state.evaluation,puzzle,state.accepted,last,board,evaluate])
      function submit(uci:string) {
        const accepted=answer(puzzle,state.accepted,uci)
        setWrong(!accepted)
        if (accepted) {
          if (accepted.length===state.accepted.length+2 && !matchMedia('(prefers-reduced-motion: reduce)').matches)
            setSliding('solver')
          activity.commit({...state,accepted})
        }
      }
      const input=useMoveInput(complete || sliding?[]:board.legal,submit)
      function restart(action:()=>void) {
        input.cancel()
        setSliding(null)
        setWrong(false)
        setQuality(null)
        action()
      }
      function next(difficulty:number) {
        restart(()=>activity.commit({...state,difficulty,id:choose(rows,difficulty,puzzle.id).id,accepted:[],flipped:false}))
      }
      const mate=board.outcome==='checkmate'
      const side=board.turn==='b'?'Black':'White'
      return <><Board pieces={board.pieces} bottom={bottom} coordinates={state.coordinates} {...input}
        onSquare={complete || sliding?undefined:input.onSquare} lastMove={move}
        quality={complete && state.evaluation && quality?{square:move.to,label:quality}:null}/>
        <Panel><section><div className="row"><span className="overline">Tactical puzzle</span><small>#{puzzle.id}</small></div>
          <div className="headline" aria-live="polite"><h2 className={'inline'+(complete?' success':'')}>
            {complete?<><Icon name="tick"/>{mate?'Checkmate':'Puzzle complete'}</>:<><span className={'disc '+(board.turn==='b'?'black-disc':'')}/>{side} to move</>}</h2>
            <p>{complete?board.san.at(-1)+' completes the puzzle.':sliding?'Playing reply…':wrong?'Try another move.':puzzle.themes.includes('mateIn1')?'Find mate in one.':'Find the best move.'}</p></div>
          <div className="row">Puzzle rating<span className="mono">{puzzle.rating}</span></div></section>
          <PromotionChoices choices={input.choices} onChoose={uci=>{input.cancel();submit(uci)}} onCancel={input.cancel}/>
          <section><h3>Puzzle options</h3><div className="row"><label htmlFor="difficulty">Difficulty</label>
            <select id="difficulty" value={state.difficulty} onChange={e=>next(Number(e.target.value))}>{difficulties.map(n=><option key={n}>{n}</option>)}</select></div>
            <button className="btn primary" onClick={()=>next(state.difficulty)}><Icon name="arrow"/>Next puzzle</button></section>
          <section><h3>Board options</h3><Switch label="Coordinates" checked={state.coordinates} onChange={coordinates=>activity.commit({...state,coordinates})}/>
            <Switch label="Move evaluation" checked={state.evaluation} onChange={evaluation=>activity.commit({...state,evaluation})}/>
            <div className="actions"><button className="btn" onClick={()=>activity.commit({...state,flipped:!state.flipped})}><Icon name="flip"/>Flip board</button>
            <button className="btn" onClick={()=>restart(activity.reset)}><Icon name="reset"/>Reset board</button></div></section>
          <button className="quiet" onClick={()=>restart(activity.clear)}><Icon name="clear"/>Clear saved activity</button></Panel></>
    }
  }
}
const install:ModeRegistration=(storage,evaluate)=>{
  let ready:ComponentType|undefined
  let loading:Promise<void>|undefined
  function load() {
    return loading??=fetch('./data/puzzles.json').then(async response=>{
      if (!response.ok) throw Error('Puzzle data unavailable')
      const definition=puzzleMode(await response.json())
      if (!definition.restore(storage.load('puzzles'))) storage.save('puzzles',definition.initial())
      ready=register('puzzles',definition,storage,evaluate)
    }).catch(error=>{loading=undefined;throw error})
  }
  return function Puzzles(){
    const [attempt,retry]=useState(0)
    const [failed,setFailed]=useState(false)
    const [,refresh]=useState(0)
    useEffect(()=>{
      if (ready) return
      let active=true
      load().then(()=>{if(active)refresh(n=>n+1)}).catch(()=>{if(active)setFailed(true)})
      return ()=>{active=false}
    },[attempt])
    const View=ready
    return View?<View/>:<Panel><section role="status">{failed?'Puzzle data unavailable.':'Loading puzzles…'}
      {failed && <button className="btn" onClick={()=>{setFailed(false);retry(attempt+1)}}>Retry</button>}</section></Panel>
  }
}
export default install
