import { useCallback, useEffect, useRef, useState } from 'react'
import { compatible } from './profiles'

export function useAvailability() {
  const [available, setAvailable] = useState<boolean|null>(null)
  const current = useRef<AbortController | null>(null)

  const probe = useCallback(async () => {
    current.current?.abort()
    const controller = new AbortController()
    current.current = controller
    const timer = window.setTimeout(() => {
      controller.abort()
      if (current.current === controller) setAvailable(false)
    }, 3000)
    try {
      const response = await fetch(new URL('./api/agents', document.baseURI), {
        cache: 'no-store', signal: controller.signal, mode: 'same-origin',
      })
      const ready = response.status === 200 &&
        response.headers.get('X-Chesscape-Play')?.toLowerCase() !== 'unavailable' &&
        response.headers.get('Content-Type')?.split(';')[0].trim().toLowerCase() === 'application/json' &&
        compatible(await response.json())
      if (!controller.signal.aborted) setAvailable(ready)
    } catch {
      if (!controller.signal.aborted) setAvailable(false)
    } finally {
      window.clearTimeout(timer)
    }
  }, [])

  const transportFailed = useCallback(() => {
    setAvailable(false)
    void probe()
  }, [probe])

  useEffect(() => {
    const visibleProbe = () => { if (!document.hidden) void probe() }
    void probe()
    window.addEventListener('focus', probe)
    window.addEventListener('online', probe)
    window.addEventListener('agent-transport-failure', transportFailed)
    document.addEventListener('visibilitychange', visibleProbe)
    const timer = window.setInterval(visibleProbe, 15000)
    return () => {
      window.clearInterval(timer)
      window.removeEventListener('focus', probe)
      window.removeEventListener('online', probe)
      window.removeEventListener('agent-transport-failure', transportFailed)
      document.removeEventListener('visibilitychange', visibleProbe)
      current.current?.abort()
    }
  }, [probe,transportFailed])

  return { available:available === true, unavailable:available === false, transportFailed }
}
