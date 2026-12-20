// @vitest-environment jsdom
import { beforeEach, expect, test, vi } from 'vitest'
import { Activity } from '../src/app/mode'
import { sample } from './sample'
import { ActivityStorage, resolveMode } from '../src/app/storage'

beforeEach(()=>localStorage.clear())
const store = (path='/project/') => new ActivityStorage(path,()=>localStorage)

test('restores validated actions and scopes records by base, mode and version',()=>{
  const storage = store()
  const open = new Activity('open',sample,storage)
  open.commit({actions:4,coordinates:false})
  storage.remember('vision')
  expect(resolveMode('#invalid',storage)).toBe('vision')
  expect(resolveMode('#agents',storage)).toBe('agents')
  expect(resolveMode('',store('/other/'))).toBe('open')
  expect(new Activity('open',sample,store('/other/')).getSnapshot()).toEqual(sample.initial())
  for (const invalid of ['{','{"version":2}','{"version":1,"snapshot":{"actions":-1,"coordinates":false}}']) {
    localStorage.setItem(storage.prefix+'vision',invalid)
    expect(new Activity('vision',sample,storage).getSnapshot()).toEqual(sample.initial())
    expect(new Activity('open',sample,storage).getSnapshot()).toEqual(open.getSnapshot())
  }
})

test('reset and clear invalidate work while navigation preserves the activity',()=>{
  const storage = store()
  const activity = new Activity('agents',sample,storage)
  activity.commit({actions:2,coordinates:false})
  const first = activity.signal
  storage.remember('open')
  expect(first.aborted).toBe(false)
  activity.reset()
  expect(first.aborted).toBe(true)
  expect(storage.load('agents')).toEqual({actions:0,coordinates:false})
  const second = activity.signal
  activity.clear()
  expect(second.aborted).toBe(true)
  expect(storage.load('agents')).toBeUndefined()
  expect(activity.getSnapshot()).toEqual(sample.initial())
  expect(storage.lastMode()).toBe('open')
})

test('clear removes the last durable record after quota exhaustion',()=>{
  const storage = store()
  const activity = new Activity('open',sample,storage)
  activity.commit({actions:2,coordinates:true})
  const write = vi.spyOn(Storage.prototype,'setItem').mockImplementation(()=>{ throw Error('quota') })
  try {
    activity.commit({actions:3,coordinates:true})
    expect(storage.unavailable).toBe(true)
    expect(storage.load('open')).toEqual(activity.getSnapshot())
    activity.clear()
    expect(new Activity('open',sample,store()).getSnapshot()).toEqual(sample.initial())
  } finally { write.mockRestore() }
})
