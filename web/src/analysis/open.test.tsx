// @vitest-environment jsdom
import {act,cleanup,fireEvent,render} from '@testing-library/react'
import {expect,it,vi,afterEach} from 'vitest'
import open from '../modes/open'
import {ActivityStorage} from '../app/storage'
import type {Quality} from '../app/contracts'

afterEach(()=>{cleanup();vi.unstubAllGlobals()})
it('ignores superseded results and aborts on toggle, editing and unmount',async()=>{
  vi.stubGlobal('matchMedia',()=>({matches:true}))
  const jobs:{signal:AbortSignal,resolve:(quality:Quality)=>void}[]=[]
  const Open=open(new ActivityStorage('/quality',()=>localStorage),
    (_before,_uci,_after,_outcome,signal)=>new Promise(resolve=>jobs.push({signal,resolve})))
  const view=render(<Open/>)
  const click=(sq:string)=>fireEvent.click(view.container.querySelector('[data-square="'+sq+'"]')!)
  click('e2');click('e4');click('e7');click('e5')
  expect(jobs[0].signal.aborted).toBe(true)
  await act(async()=>{jobs[1].resolve('Good');jobs[0].resolve('Blunder')})
  expect(view.getByRole('img',{name:'Good'}).closest('button')?.dataset.square).toBe('e5')
  const toggle=view.getByRole('switch',{name:'Move evaluation'})
  fireEvent.click(toggle)
  expect(view.queryByRole('img',{name:'Good'})).toBeNull()
  fireEvent.click(toggle)
  fireEvent.click(view.getByRole('switch',{name:'Move validation'}))
  expect(jobs[2].signal.aborted).toBe(true)
  fireEvent.click(view.getByRole('switch',{name:'Move validation'}))
  fireEvent.click(view.getByRole('button',{name:'Restore game'}))
  view.unmount()
  expect(jobs[3].signal.aborted).toBe(true)
})
