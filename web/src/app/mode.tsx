import { useSyncExternalStore, type ComponentType } from 'react'
import type { Evaluate } from './contracts'
import type { Mode, ActivityStorage } from './storage'

export interface ModeDefinition<S> {
  initial(): S
  restore(snapshot: unknown): S | undefined
  reset(previous: S): S
  View: ComponentType<{activity: Activity<S>; evaluate: Evaluate}>
}
export class Activity<S> {
  private saved?:string
  private state: S
  private listeners = new Set<() => void>()
  private lifetime = new AbortController()
  constructor(readonly id: Mode, private definition: ModeDefinition<S>, private storage: ActivityStorage) {
    try {
      const saved = storage.load(id)
      this.saved = JSON.stringify(saved)
      const restored = saved === undefined ? undefined : definition.restore(saved)
      this.state = restored === undefined ? definition.initial() : restored
    } catch { this.state = definition.initial() }
  }
  refresh = () => {
    const value = this.storage.load(this.id)
    const saved = JSON.stringify(value)
    if (saved === this.saved) return false
    this.saved = saved
    let next
    try { next = value === undefined ? undefined : this.definition.restore(value) } catch { /* damaged snapshot */ }
    this.publish(next ?? this.definition.initial())
    return true
  }
  get signal() { return this.lifetime.signal }
  getSnapshot = () => this.state
  subscribe = (fn: () => void) => {
    this.listeners.add(fn)
    return () => { this.listeners.delete(fn) }
  }
  commit = (next: S) => {
    this.saved = JSON.stringify(next)
    this.storage.save(this.id,next)
    this.publish(next)
  }
  private publish(next: S) {
    this.state = next
    this.listeners.forEach(fn => fn())
  }
  private invalidate() {
    this.lifetime.abort()
    this.lifetime = new AbortController()
  }
  reset = () => {
    this.invalidate()
    this.commit(this.definition.reset(this.state))
  }
  clear = () => {
    this.invalidate()
    this.saved = undefined
    this.storage.clear(this.id)
    this.publish(this.definition.initial())
  }
}
export function useActivity<S>(activity: Activity<S>) {
  return useSyncExternalStore(activity.subscribe, activity.getSnapshot)
}
// Each entry closes over its own typed activity. Navigation only unmounts the view.
export function register<S>(id: Mode, definition: ModeDefinition<S>, storage: ActivityStorage, evaluate: Evaluate) {
  const activity = new Activity(id, definition, storage)
  return function RegisteredMode() {
    return <definition.View activity={activity} evaluate={evaluate}/>
  }
}
