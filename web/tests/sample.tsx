import { Panel } from '../src/app/Panel'
import { Switch } from '../src/app/controls'
import { useActivity, type ModeDefinition } from '../src/app/mode'

export interface SampleState { actions: number; coordinates: boolean }
export const sample: ModeDefinition<SampleState> = {
  initial: () => ({ actions:0, coordinates:true }),
  restore(value) {
    if (!value || typeof value !== 'object') return
    const { actions, coordinates } = value as Partial<SampleState>
    if (typeof actions === 'number' && Number.isSafeInteger(actions) && actions >= 0 && typeof coordinates === 'boolean')
      return { actions, coordinates }
  },
  reset: previous => ({ ...previous, actions:0 }),
  View({activity}) {
    const state = useActivity(activity)
    return <><div className="board" aria-label="Sample board">{Array.from({length:64},(_,i) => {
      const file = 'abcdefgh'[i%8], rank = 8 - Math.floor(i/8)
      return <div key={i} className={'square '+((i%8+rank)%2 ? 'dark' : '')}>
        {state.coordinates && <>{i%8 === 0 && <span className="coord rank">{rank}</span>}{rank === 1 && <span className="coord file">{file}</span>}</>}
      </div>
    })}</div><Panel>
      <section><h2>Sample activity</h2><p>Committed actions: {state.actions}</p>
        <button className="btn primary" onClick={()=>activity.commit({...state,actions:state.actions+1})}>Commit action</button></section>
      <section><Switch label="Coordinates" checked={state.coordinates} onChange={coordinates=>activity.commit({...state,coordinates})}/></section>
      <section className="actions"><button className="btn" onClick={activity.reset}>Reset</button><button className="quiet" onClick={activity.clear}>Clear</button></section>
    </Panel></>
  }
}
