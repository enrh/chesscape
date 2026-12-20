import {afterEach,expect,test,vi} from 'vitest'
import fixtures from '../../../../tests/fixtures/streams.json'
import {Activity} from '../../app/mode'
import {ActivityStorage} from '../../app/storage'
import {replay,START_FEN} from '../../chess'
import {GameController,initial,restore,type State} from './controller'

afterEach(()=>{vi.unstubAllGlobals();vi.useRealTimers()})
function harness() {
  const storage = new ActivityStorage('/',()=>{throw Error()})
  const state = new Activity<State>('agents',{initial,restore,reset:initial,View:()=>null},storage)
  const controller = new GameController(state,new URL('https://local/game/'),()=>{})
  controller.start('pip')
  return {controller,storage,game:()=>state.getSnapshot().game!}
}
const chunks:Record<string,string> = fixtures.chunksHex
for (const scenario of fixtures.scenarios) {
  test(scenario.id,async()=>{
    const {controller,game} = harness()
    let stream!:ReadableStreamDefaultController<Uint8Array>
    const post = vi.fn(async(url:URL,init:RequestInit)=>{
      expect(url.pathname).toBe('/game/api/agent/pip/move')
      expect(init.method).toBe('POST')
      expect(game().attempt).toBeTruthy()
      expect(JSON.parse(String(init.body))).toEqual({moves:fixtures.initialHistory})
      return new Response(new ReadableStream({start(c){stream=c}}),{headers:{'content-type':'application/x-ndjson'}})
    })
    vi.stubGlobal('fetch',post)
    let done = controller.play('e2e4')
    for (const step of scenario.steps) {
      if (step==='REPLACE') controller.start('juno')
      else if (step==='INTERRUPT') {stream.error(Error()); await done}
      else if (step==='RETRY') done=controller.retry()
      else if (step==='RESUME') controller.update({playing:true})
      else if (step==='EOF') stream.close()
      else stream.enqueue(Uint8Array.from(chunks[step].match(/../g)!,hex=>parseInt(hex,16)))
    }
    await done
    const expected = scenario.expected
    expect(game().actions.map(a=>a.tool+'-'+a.status)).toEqual(expected.actions)
    expect(game().moves).toEqual(expected.history)
    expect(replay(START_FEN,game().moves).fen).toBe(expected.fen)
    expect(game().interrupted).toBe(expected.state==='interrupted')
    expect(game().attempt).toBeNull()
    expect(game().observation).toBe(expected.observation)
    expect(post).toHaveBeenCalledTimes(expected.posts)
  })
}

test('timeout retires only its attempt and clearing ignores a late reply',async()=>{
  vi.useFakeTimers()
  const {controller,game}=harness()
  let resolve!:(r:Response)=>void
  vi.stubGlobal('fetch',()=>new Promise<Response>(done=>{resolve=done}))
  const original=controller.play('e2e4')
  const late=resolve
  await vi.advanceTimersByTimeAsync(330000)
  expect(game().interrupted).toBe(true)
  const retry=controller.retry()
  const result=()=>new Response('{"event":"result","move":"e7e5","about":"Hi"}\n',{headers:{'Content-Type':'application/x-ndjson'}})
  late(result());await original
  expect(game().attempt).toBeTruthy()
  expect(game().moves).toEqual(['e2e4'])
  controller.clear()
  resolve(result());await retry
  expect(game()).toBeNull()
})

test('publishes tool actions before EOF while withholding the reply',async()=>{
  const {controller,game}=harness()
  let stream!:ReadableStreamDefaultController<Uint8Array>
  const response=new Response(new ReadableStream({start(c){stream=c}}),{headers:{'content-type':'application/x-ndjson'}})
  vi.stubGlobal('fetch',async()=>response)
  const done=controller.play('e2e4')
  const write=(line:string)=>stream.enqueue(new TextEncoder().encode(line+'\n'))
  write('{"event":"tool","tool":"legal_moves","status":"started"}')
  await vi.waitFor(()=>expect(game().actions).toEqual([{tool:'legal_moves',status:'started'}]))
  write('{"event":"tool","tool":"legal_moves","status":"complete"}')
  write('{"event":"result","move":"e7e5","about":"Hello"}')
  await vi.waitFor(()=>expect(game().actions).toHaveLength(2))
  expect(game().observation).toBeNull()
  expect(game().moves).toEqual(['e2e4'])
  stream.close()
  await done
  expect(game().moves).toEqual(['e2e4','e7e5'])
})
test.each([[201,'application/x-ndjson'],[200,'application/json'],[404,'text/html']] as const)('rejects HTTP %i %s',async(status,mime)=>{
  const {controller,game}=harness()
  vi.stubGlobal('fetch',async()=>new Response('{"event":"result","move":"e7e5","about":"Hello"}\n',{status,headers:{'content-type':mime}}))
  await controller.play('e2e4')
  expect(game().interrupted).toBe(true)
  expect(game().moves).toEqual(['e2e4'])
})

test.each(['move',String.raw`m\u006fve`])('rejects duplicate field spelled %s',async(key)=>{
  const {controller,game}=harness()
  const line='{"event":"result","move":"a7a5","'+key+'":"e7e5","about":"Hello"}\n'
  vi.stubGlobal('fetch',async()=>new Response(line,{headers:{'content-type':'application/x-ndjson'}}))
  await controller.play('e2e4')
  expect(game().moves).toEqual(['e2e4'])
  expect(game().interrupted).toBe(true)
})

test('a cleared backing snapshot wins even before its storage event arrives',async()=>{
  const {controller,game,storage}=harness()
  let resolve!:(r:Response)=>void
  vi.stubGlobal('fetch',()=>new Promise<Response>(done=>{resolve=done}))
  const pending=controller.play('e2e4')
  storage.clear('agents')
  resolve(new Response('{"event":"result","move":"e7e5","about":"Hello"}\n',{headers:{'content-type':'application/x-ndjson'}}))
  await pending
  expect(game()).toBeNull()
  expect(storage.load('agents')).toBeUndefined()
})
