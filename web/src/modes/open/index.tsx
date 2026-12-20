import { Fragment,useMemo,useState,useRef,useLayoutEffect } from 'react'
import {SQUARES} from 'chess.js'
import './open.css'
import {Panel} from '../../app/Panel'
import {Icon,Switch} from '../../app/controls'
import {register,useActivity,type ModeDefinition} from '../../app/mode'
import type {ModeRegistration} from '../../app/start'
import type {Pieces,Color,Square,BoardProps} from '../../app/contracts'
import {replay,START_FEN,endpoints} from '../../chess'
import {Board,PromotionChoices,useMoveInput} from '../../board'

export interface OpenState {
  moves:string[]
  edits:Pieces|null
  editMove:string|null
  coordinates:boolean
  evaluation:boolean
  bottom:Color
}
const initial=():OpenState=>({moves:[],edits:null,editMove:null,coordinates:true,evaluation:true,bottom:'w'})
function restore(value:unknown):OpenState|undefined {
  if (!value || typeof value!=='object') return
  const s=value as OpenState
  if (!Array.isArray(s.moves) || typeof s.coordinates!=='boolean' || typeof s.evaluation!=='boolean' || !['w','b'].includes(s.bottom)) return
  const legal=replay(START_FEN,s.moves)
  if (s.edits!==null) {
    if (!s.edits || typeof s.edits!=='object' || Array.isArray(s.edits)) return
    if (Object.entries(s.edits).some(([sq,p])=>!SQUARES.includes(sq as Square) || !p || !['w','b'].includes(p.color) || !['p','n','b','r','q','k'].includes(p.type))) return
    const inventory=(map:Pieces)=>Object.values(map).map(p=>p.color+p.type).sort().join(',')
    if (inventory(s.edits)!==inventory(legal.pieces)) return
  }
  if (s.editMove!==null && (typeof s.editMove!=='string' || !/^[a-h][1-8][a-h][1-8]$/.test(s.editMove) || !s.edits)) return
  return s
}
const definition:ModeDefinition<OpenState>={
  initial,restore,
  reset:s=>({...s,moves:[],editMove:null,edits:s.edits ? replay(START_FEN,[]).pieces : null}),
  View({activity,evaluate}) {
    const state=useActivity(activity)
    const position=useMemo(()=>replay(START_FEN,state.moves),[state.moves])
    const [quality,setQuality]=useState<BoardProps['quality']>(null)
    const request=useRef(0)
    useLayoutEffect(()=>{
      const id=++request.current
      setQuality(null)
      const uci=state.moves.at(-1)
      if (!state.evaluation || state.edits || !uci) return
      const controller=new AbortController()
      const before=replay(START_FEN,state.moves.slice(0,-1))
      evaluate(before.fen,uci,position.fen,position.outcome,controller.signal).then(label=>{
        if (label && request.current===id) setQuality({square:endpoints(uci)!.to,label})
      }).catch(()=>{})
      return ()=>{request.current++;controller.abort()}
    },[state.moves,state.evaluation,state.edits,position,evaluate])
    const [confirm,setConfirm]=useState(false)
    const history=useRef<HTMLDivElement>(null)
    useLayoutEffect(()=>{
      if (history.current) history.current.scrollTop=history.current.scrollHeight
    },[state.moves.length])
    const positionPanel=useRef<HTMLElement>(null)
    const previousConfirm=useRef(false)
    useLayoutEffect(()=>{
      if (!confirm && previousConfirm.current) positionPanel.current?.querySelector<HTMLElement>('[role=switch]')?.focus()
      previousConfirm.current=confirm
    },[confirm])
    const pieces=state.edits ?? position.pieces
    const legal=useMemo(()=>state.edits ? Object.keys(pieces).flatMap(from=>SQUARES.filter(to=>!pieces[to]).map(to=>from+to)) : position.legal,[pieces,state.edits,position])
    const update=(patch:Partial<OpenState>)=>activity.commit({...state,...patch})
    function move(uci:string) {
      if (state.edits) {
        const {from,to}=endpoints(uci)!
        const edits={...pieces,[to]:pieces[from]}
        delete edits[from]
        update({edits,editMove:uci})
      } else update({moves:[...state.moves,uci]})
    }
    const input=useMoveInput(legal,move)
    const turn=position.turn==='w'?'White':'Black'
    const descriptions={checkmate:'Checkmate',stalemate:'Draw by stalemate',insufficient:'Draw by insufficient material',threefold:'Draw by threefold repetition','fifty-move':'Draw by fifty-move rule'}
    const restart=(action:()=>void)=>{input.cancel();setConfirm(false);action()}
    return <><Board key={state.edits?'edit':'play'} pieces={pieces} bottom={state.bottom} coordinates={state.coordinates} {...input} onSquare={confirm?undefined:input.onSquare}
      quality={quality} lastMove={endpoints((state.edits?state.editMove:state.moves.at(-1)) ?? undefined)}/>
      <Panel><section ref={positionPanel} role={confirm?'dialog':undefined} aria-label={confirm?'Restore legal game?':undefined}><span className="overline">Position</span>
        {confirm ? <><div className="headline"><h2>Restore legal game?</h2><p>Restoring the last legal position will discard your free edits.</p></div>
          <div className="actions"><button className="btn primary" onClick={()=>restart(()=>update({edits:null,editMove:null}))}>Restore game</button>
          <button autoFocus className="btn" onClick={()=>setConfirm(false)}>Keep editing</button></div></> :
          <><div className="headline" aria-live="polite"><h2 className="inline">{state.edits?'Free edits':position.outcome?descriptions[position.outcome]:<><span className={'disc '+(position.turn==='b'?'black-disc':'')}/>{turn} to move</>}</h2>
          <p>{state.edits?'Move any piece to an empty square.':position.outcome==='checkmate'?(turn==='White'?'Black':'White')+' wins.':position.check?'Check': 'Two players · Standard rules'}</p></div>
          <Switch label="Move validation" checked={!state.edits} onChange={on=>{input.cancel();if(on)setConfirm(true);else update({edits:{...position.pieces},editMove:null})}}/></>}
      </section>
      <PromotionChoices choices={input.choices} onChoose={uci=>{input.cancel();move(uci)}} onCancel={input.cancel}/>
      <section><h3>{state.edits?'Last legal game':'Move history'}</h3>{position.san.length ? <div ref={history} className="history open-history" tabIndex={0} aria-label="Move list" role="group">{position.san.map((san,i)=><Fragment key={i}>
        {i%2===0 && <span className="index">{i/2+1}.</span>}<span className={i===position.san.length-1?'current':''}>{san}</span></Fragment>)}</div>:<p>No moves yet.</p>}</section>
      <section><h3>Board options</h3><Switch label="Coordinates" checked={state.coordinates} onChange={coordinates=>update({coordinates})}/>
        <Switch label="Move evaluation" checked={state.evaluation} onChange={evaluation=>update({evaluation})}/>
        <div className="actions"><button className="btn" onClick={()=>update({bottom:state.bottom==='w'?'b':'w'})}><Icon name="flip"/>Flip board</button>
        <button className="btn" onClick={()=>restart(activity.reset)}><Icon name="reset"/>Reset board</button></div></section>
      <button className="quiet" onClick={()=>restart(activity.clear)}><Icon name="clear"/>Clear saved activity</button></Panel></>
  }
}
const install:ModeRegistration=(storage,evaluate)=>register('open',definition,storage,evaluate)
export default install
