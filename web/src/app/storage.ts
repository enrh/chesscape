export const modes = ['open','vision','puzzles','agents'] as const
export type Mode = typeof modes[number]
export const isMode = (value: unknown): value is Mode => modes.some(mode => mode === value)

export class ActivityStorage {
  readonly prefix: string
  private memory = new Map<string,string>()
  private backend?: Storage
  private listeners = new Set<() => void>()
  unavailable = false

  constructor(base: string, backend: () => Storage) {
    this.prefix = 'chesscape:' + base + ':'
    try { this.backend = backend() } catch { this.fail() }
  }
  subscribe = (listener: () => void) => {
    this.listeners.add(listener)
    return () => { this.listeners.delete(listener) }
  }
  private fail() {
    if (this.unavailable) return
    this.unavailable = true
    this.listeners.forEach(fn => fn())
  }
  private read(key: string) {
    key = this.prefix + key
    try {
      if (!this.unavailable && this.backend) {
        const value = this.backend.getItem(key)
        if (value !== null) this.memory.set(key, value)
        else this.memory.delete(key)
      }
    } catch { this.fail() }
    return this.memory.get(key)
  }
  private write(key: string, value?: string) {
    key = this.prefix + key
    if (value === undefined) this.memory.delete(key)
    else this.memory.set(key,value)
    try {
      if (value === undefined) this.backend?.removeItem(key)
      else this.backend?.setItem(key,value)
    } catch { this.fail() }
  }
  lastMode() { return this.read('last-mode') }
  remember(mode: Mode) { this.write('last-mode',mode) }
  load(mode: Mode): unknown {
    const raw = this.read(mode)
    if (raw) {
      try {
        const record = JSON.parse(raw)
        if (record?.version === 1) return record.snapshot
      } catch { /* Damaged mode can be restarted independently. */ }
    }
  }
  save(mode: Mode, snapshot: unknown) { this.write(mode,JSON.stringify({version:1,snapshot})) }
  clear(mode: Mode) { this.write(mode) }
}

export function resolveMode(hash: string, storage: ActivityStorage): Mode {
  const fragment = hash.slice(1)
  if (isMode(fragment)) return fragment
  const last = storage.lastMode()
  return isMode(last) ? last : 'open'
}
