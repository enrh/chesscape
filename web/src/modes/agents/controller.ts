import { Activity } from '../../app/mode'
import { replay, START_FEN } from '../../chess'
import { findProfile, profiles } from './profiles'
import { TransportFailure, readTurn, isAction, validObservation, type ToolAction } from './stream'

export interface Game {
  id:string; opponentId:string; moves:string[]; attempt:string|null; interrupted:boolean
  observation:string|null; actions:ToolAction[]; expires?:number
}
export const preferences = {coordinates:true,evaluation:true,commentary:true,activity:true,flipped:false}
export const initial = () => ({selectedId:profiles[0].id, playing:false, ...preferences, game:null as Game|null})
export type State = ReturnType<typeof initial>
// Private installations can serve HTTP on a LAN, where randomUUID is unavailable.
function identifier() {
  return Array.from(crypto.getRandomValues(new Uint8Array(16)),byte=>byte.toString(16).padStart(2,'0')).join('')
}
export function fresh(opponentId:string):Game {
  return {id:identifier(),opponentId,moves:[],attempt:null,interrupted:false,observation:null,actions:[]}
}
export function restore(value:unknown):State|undefined {
  if (!value || typeof value !== 'object') return
  const s = value as State
  const state = initial()
  state.selectedId = findProfile(s.selectedId)?.id ?? state.selectedId
  for (const key of Object.keys(preferences) as (keyof typeof preferences)[])
    if (typeof s[key] === 'boolean') state[key] = s[key]
  const g = s.game
  if (!g || !findProfile(g.opponentId) || typeof g.id !== 'string' || !g.id || !Array.isArray(g.moves) ||
    !(g.observation === null || validObservation(g.observation)) || !Array.isArray(g.actions) || !g.actions.every(isAction)) return state
  const position = replay(START_FEN,g.moves)
  const awaiting = !position.outcome && position.turn === 'b'
  const attempt = awaiting && typeof g.attempt === 'string' && g.attempt ? g.attempt : null
  state.game = {...g,attempt,interrupted:awaiting && !attempt}
  state.playing = s.playing === true
  return state
}
export class GameController {
  private pending?:AbortController
  private owned?:string
  private watching?:string
  constructor(readonly activity:Activity<State>, readonly base:URL, readonly transportFailure:()=>void, private locks?:LockManager) {}
  private lockName(game:Game) { return 'chesscape:'+new URL('.',this.base).pathname+':agents:'+game.id }
  observe() {
    this.activity.refresh()
    const game = this.activity.getSnapshot().game
    if (this.owned && game?.attempt !== this.owned) this.pending?.abort()
    if (!game?.attempt || game.attempt === this.owned || game.attempt === this.watching) return
    const attempt = game.attempt
    this.watching = attempt
    const recover = () => {
      this.activity.refresh()
      const current = this.activity.getSnapshot().game
      if (current?.attempt === attempt) this.update({game:{...current,attempt:null,interrupted:true}})
      if (this.watching === attempt) this.watching = undefined
    }
    // The owner holds the lock from before publishing the attempt until settlement.
    // A crashed document releases its lock automatically.
    if (this.locks) void this.locks.request(this.lockName(game),recover)
    else setTimeout(recover,Math.max(0,(game.expires ?? Date.now())-Date.now()))
  }
  update(patch:Partial<State>) {
    if (this.activity.refresh()) return false
    this.activity.commit({...this.activity.getSnapshot(),...patch})
    return true
  }
  start(id:string) {
    if (this.activity.refresh()) return
    this.pending?.abort()
    this.update({playing:true,game:fresh(id)})
  }
  clear() { if (this.activity.refresh()) return; this.pending?.abort(); this.activity.clear() }
  interrupt() {
    this.pending?.abort()
    const g = this.activity.getSnapshot().game
    if (g?.attempt && g.attempt === this.owned) this.update({game:{...g,attempt:null,interrupted:true}})
  }
  play(move:string) {
    if (this.activity.refresh()) return
    const g = this.activity.getSnapshot().game
    if (!g || g.attempt || g.interrupted) return
    const before = replay(START_FEN,g.moves)
    if (before.turn !== 'w' || !before.legal.includes(move)) return
    const game = {...g,moves:[...g.moves,move],actions:[]}
    const position = replay(START_FEN,game.moves)
    if (position.outcome) this.update({game})
    else return this.request(game,position)
  }
  retry() {
    const g = this.activity.getSnapshot().game
    if (!this.activity.refresh() && g?.interrupted && !g.attempt) return this.request(g,replay(START_FEN,g.moves))
  }
  private request(game:Game,position:ReturnType<typeof replay>) {
    const before = this.activity.getSnapshot().game
    const send = () => {
      this.activity.refresh()
      if (before === this.activity.getSnapshot().game) return this.send(game,position)
    }
    if (this.locks)
      return this.locks.request(this.lockName(game),{ifAvailable:true},lock=>lock ? send() : undefined)
    return send()
  }
  private async send(game:Game, position:ReturnType<typeof replay>) {
    const attempt = identifier()
    const controller = new AbortController()
    if (!this.update({game:{...game,attempt,expires:Date.now()+330000,interrupted:false,actions:[]}})) return
    const current = () => {
      this.activity.refresh()
      const g = this.activity.getSnapshot().game
      return g?.attempt === attempt && g.id === game.id && g.opponentId === game.opponentId &&
        g.moves.length === game.moves.length && g.moves.every((m,i)=>m===game.moves[i]) ? g : undefined
    }
    if (!current()) return
    this.pending = controller
    this.owned = attempt
    const timer = setTimeout(()=>{ if (current()) this.interrupt() },330000)
    try {
      const response = await fetch(new URL('./api/agent/'+game.opponentId+'/move',this.base),{
        method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({moves:game.moves}),
        signal:controller.signal,mode:'same-origin',cache:'no-store',redirect:'error',
      }).catch(()=>{throw new TransportFailure('Move service unreachable')})
      const reply = await readTurn(response,action=>{
        const g = current()
        if (g) this.update({game:{...g,actions:[...g.actions,action]}})
      })
      const g = current()
      if (!g) return
      const now = replay(START_FEN,g.moves)
      if (now.fen !== position.fen || !now.legal.includes(reply.move)) throw Error('Invalid reply')
      this.update({game:{...g,moves:[...g.moves,reply.move],attempt:null,observation:reply.about}})
    } catch (error) {
      const g = current()
      if (g) {
        if (error instanceof TransportFailure) {
          this.update({playing:false,game:{...g,attempt:null,interrupted:true}})
          this.transportFailure()
        } else this.update({game:{...g,attempt:null,interrupted:true}})
      }
    } finally {
      clearTimeout(timer)
      if (this.pending === controller) {this.pending = undefined; this.owned = undefined}
    }
  }
}
