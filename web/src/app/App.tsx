import { useEffect, useState, useSyncExternalStore, type ComponentType } from 'react'
import { StorageWarning } from './Panel'
import { Icon } from './controls'
import { modes, resolveMode, type Mode, type ActivityStorage } from './storage'

export const labels = { open:'Open Board', vision:'Vision', puzzles:'Puzzles', agents:'Agents' }
const icons = { open:'board', vision:'eye', puzzles:'puzzle', agents:'agent' } as const

export function App({storage, views}: {storage:ActivityStorage; views:Record<Mode,ComponentType>}) {
  const [mode,setMode] = useState(() => resolveMode(location.hash,storage))
  const warning = useSyncExternalStore(storage.subscribe, () => storage.unavailable)
  useEffect(() => {
    const navigate = () => setMode(resolveMode(location.hash,storage))
    window.addEventListener('hashchange',navigate)
    return () => window.removeEventListener('hashchange',navigate)
  },[storage])
  useEffect(() => { storage.remember(mode); window.scrollTo(0,0) },[storage,mode])
  const View = views[mode]
  return <>
    <header><div className="wrap row"><img src="./assets/logo.svg" alt="Chesscape"/>
      <nav aria-label="Modes">{modes.map(id => <a key={id} href={location.pathname+location.search+'#'+id} aria-current={mode === id ? 'page' : undefined}><Icon name={icons[id]}/>{labels[id]}</a>)}</nav>
    </div></header>
    <main className="wrap"><h1>{labels[mode]}</h1>
      <StorageWarning.Provider value={warning}><div className="layout"><View/></div></StorageWarning.Provider>
    </main>
  </>
}
