import { createRoot } from 'react-dom/client'
import type { ComponentType } from 'react'
import { App } from './App'
import { type Evaluate } from './contracts'
import { ActivityStorage, modes, type Mode } from './storage'
import './app.css'

export type ModeRegistration = (storage: ActivityStorage, evaluate: Evaluate) => ComponentType

export function start(registrations: Record<Mode,ModeRegistration>, evaluate: Evaluate) {
  const storage = new ActivityStorage(new URL('.',document.baseURI).pathname, () => window.localStorage)
  const views = {} as Record<Mode,ComponentType>
  for (const mode of modes) {
    const install = registrations[mode]
    views[mode] = install(storage,evaluate)
  }
  createRoot(document.getElementById('root')!).render(<App storage={storage} views={views}/>)
}
