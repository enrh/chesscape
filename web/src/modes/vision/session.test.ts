import { expect, it, vi } from 'vitest'
import { Activity } from '../../app/mode'
import { ActivityStorage } from '../../app/storage'
import { definition } from './index'
import { initial, restart, attempt, isDark, restore } from './session'

it.each([[0, 'White'], [0.9, 'Black']] as const)('fixes random orientation for the session (%s)', (roll, orientation) => {
  const random = vi.fn().mockReturnValueOnce(roll).mockReturnValue(0)
  const state = restart({ ...initial(), preference: 'Random' }, random)
  expect(state).toMatchObject({ target: 'a8', orientation, correct: 0, attempts: 0, feedback: null })
  const miss = attempt(state, 'a1', random)
  expect(miss).toMatchObject({ target: 'a8', orientation, attempts: 1, correct: 0 })
  const hit = attempt(miss, 'a8', random)
  expect(hit).toMatchObject({ target: 'b8', orientation, attempts: 2, correct: 1, feedback: { result: 'correct', square: 'a8' } })
  expect(random).toHaveBeenCalledTimes(3)
})

it('matches the color of every board square', () => {
  for (const rank of [1,2,3,4,5,6,7,8] as const) {
    for (const file of ['a','b','c','d','e','f','g','h'] as const) {
      expect(isDark(`${file}${rank}`)).toBe((rank % 2 ? 'aceg' : 'bdfh').includes(file))
    }
  }
})

it('restores the activity, restarts using the next preference and clears only Vision', () => {
  const storage = new ActivityStorage('/', () => { throw Error() })
  storage.save('open', { existing: true })
  const load = () => new Activity('vision', definition, storage)
  const view = load()
  const state = attempt({ ...initial(), preference: 'Black' }, 'c3')
  view.commit(state)
  const reloaded = load()
  expect(reloaded.getSnapshot()).toEqual(state)
  reloaded.reset()
  expect(load().getSnapshot()).toMatchObject({ preference: 'Black', orientation: 'Black', correct: 0, attempts: 0, feedback: null })
  reloaded.clear()
  expect(storage.load('vision')).toBeUndefined()
  expect(load().getSnapshot()).toEqual(initial())
  expect(storage.load('open')).toEqual({ existing: true })
})

it('rejects damaged session data', () => {
  for (const patch of [{ orientation: 'Random' }, { target: 'i5' }, { attempts: -1 }, { correct: 1 }, { feedback: {} }, { preference: null }]) {
    expect(restore({ ...initial(), ...patch })).toBeUndefined()
  }
})
