export class TransportFailure extends Error {}
export type ToolAction = {tool:'legal_moves'|'stockfish'; status:'started'|'complete'}
export type Reply = {move:string; about:string}
export const validObservation = (value:unknown):value is string =>
  typeof value === 'string' && !!value.trim() && [...value].length <= 240
export function isAction(value:unknown): value is ToolAction {
  if (!value || typeof value !== 'object') return false
  const action = value as ToolAction
  return ['legal_moves','stockfish'].includes(action.tool) && ['started','complete'].includes(action.status)
}

export async function readTurn(response:Response, onAction:(action:ToolAction)=>void) {
  if (response.status !== 200 || response.headers.get('content-type')?.split(';')[0].trim().toLowerCase() !== 'application/x-ndjson' || !response.body)
    throw new TransportFailure('Move service unavailable')
  const reader = response.body.getReader()
  const decoder = new TextDecoder('utf-8',{fatal:true,ignoreBOM:true})
  const active = {legal_moves:0,stockfish:0}
  let line = '', terminal = false, reply:Reply|undefined
  function parse(raw:string) {
    const item = JSON.parse(raw)
    if (terminal || !item || typeof item !== 'object' || Array.isArray(item)) throw Error('Invalid event')
    // JSON.parse keeps only the last value of a repeated key. Count key tokens
    // before accepting the flat event, including names written with escapes.
    const strings = raw.matchAll(/"(?:\\.|[^"\\])*"(\s*:)?/g)
    const keyCount = Array.from(strings).filter(token=>token[1]).length
    if (keyCount !== Object.keys(item).length) throw Error('Duplicate field')
    const fields = Object.keys(item).sort().join(',')
    if (item.event === 'tool' && fields === 'event,status,tool' && isAction(item)) {
      active[item.tool] += item.status === 'started' ? 1 : -1
      if (active[item.tool] < 0) throw Error('Unmatched completion')
      onAction({tool:item.tool,status:item.status})
    } else if (item.event === 'result' && fields === 'about,event,move' && typeof item.move === 'string' &&
        validObservation(item.about) && !active.legal_moves && !active.stockfish) {
      reply = {move:item.move,about:item.about}
      terminal = true
    } else if (item.event === 'error' && fields === 'category,event' && typeof item.category === 'string') terminal = true
    else throw Error('Invalid event')
  }
  try {
    for (;;) {
      const {value,done} = await reader.read().catch(()=>{throw new TransportFailure('Stream disconnected')})
      line += decoder.decode(value,{stream:!done})
      let boundary
      while ((boundary=line.indexOf('\n')) !== -1) {
        parse(line.slice(0,boundary))
        line = line.slice(boundary+1)
      }
      if (terminal && line.length) throw Error('Trailing bytes')
      if (done) break
    }
    if (line || !reply) throw Error('Interrupted turn')
    return reply
  } catch (error) {
    void reader.cancel().catch(()=>{})
    throw error
  } finally { reader.releaseLock() }
}
