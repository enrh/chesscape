// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, renderHook, screen } from '@testing-library/react'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { useAvailability } from './availability'
import { Roster } from './Roster'
import { profiles } from './profiles'

const projection = profiles.map(({id, intro, name, elo, about}) => ({id, intro, name, elo, about})).reverse()
const response = (list: unknown = projection, headers = {}) => Response.json(list, {headers})
const request = vi.fn<typeof fetch>()
beforeEach(() => {
  vi.useFakeTimers()
  vi.stubGlobal('fetch', request.mockReset())
})
afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
  vi.useRealTimers()
})
async function settle() { await act(async () => {}) }
async function notify(event: string) {
  await act(async () => { window.dispatchEvent(new Event(event)) })
}

test('rejects missing, HTML, incompatible, duplicate and flagged rosters, then recovers', async () => {
  request.mockResolvedValueOnce(new Response('', {status:404}))
  const {result} = renderHook(useAvailability)
  await settle()
  expect(result.current.available).toBe(false)
  for (const invalid of [
    new Response('<html>fallback</html>', { headers: {'Content-Type':'text/html'} }),
    response(projection.slice(1)), response([...projection.slice(1), projection[1]]),
    response(projection.map(entry => ({...entry, intro:null}))),
    response(projection, {'X-Chesscape-Play':'unavailable'}),
  ]) {
    request.mockResolvedValueOnce(invalid)
    await notify('focus')
    expect(result.current.available).toBe(false)
  }
  request.mockResolvedValueOnce(response())
  await notify('online')
  expect(result.current.available).toBe(true)
  request.mockRejectedValueOnce(Error('offline'))
  await act(async () => result.current.transportFailed())
  expect(result.current.available).toBe(false)
  for (const [url, options] of request.mock.calls) {
    expect(String(url)).toBe(new URL('./api/agents', document.baseURI).href)
    expect(options?.cache).toBe('no-store')
    expect(options?.method ?? 'GET').toBe('GET')
  }
})

test('ignores stale successes after a newer probe or timeout and polls only while visible', async () => {
  let resolve!: (response: Response) => void
  const stalled = () => new Promise<Response>(done => { resolve = done })
  request.mockImplementationOnce(stalled)
  const {result, unmount} = renderHook(useAvailability)
  const first = resolve
  request.mockResolvedValueOnce(new Response('', {status:503}))
  await notify('focus')
  await act(async () => first(response()))
  expect(result.current.available).toBe(false)
  request.mockResolvedValueOnce(response())
  await notify('online')
  expect(result.current.available).toBe(true)
  request.mockImplementationOnce(stalled)
  await act(async () => vi.advanceTimersByTime(15000))
  await act(async () => vi.advanceTimersByTime(3000))
  expect(result.current.available).toBe(false)
  await act(async () => resolve(response()))
  expect(result.current.available).toBe(false)
  const hidden = vi.spyOn(document, 'hidden', 'get').mockReturnValue(true)
  await act(async () => vi.advanceTimersByTime(15000))
  hidden.mockRestore()
  unmount()
  await notify('online')
  expect(request).toHaveBeenCalledTimes(4)
})

test('delivers the selected and saved opponents to their respective game callbacks', () => {
  const onStart = vi.fn(), onResume = vi.fn()
  render(<Roster available selectedId="pip" savedOpponentId="juno" onClear={vi.fn()} onSelect={vi.fn()} onStart={onStart} onResume={onResume}/>)
  fireEvent.click(screen.getByRole('button', {name:'Start game'}))
  fireEvent.click(screen.getByRole('button', {name:'Resume game with Juno'}))
  expect(onStart).toHaveBeenCalledWith('pip')
  expect(onResume).toHaveBeenCalledWith('juno')
  expect(request).not.toHaveBeenCalled()
})
