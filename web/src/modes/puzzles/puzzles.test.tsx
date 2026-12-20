// @vitest-environment jsdom
import {afterEach,beforeEach,expect,test,vi} from 'vitest'
import {act,cleanup,fireEvent,render,screen} from '@testing-library/react'
import dataset from '../../../../puzzles.json'
import {Activity} from '../../app/mode'
import {ActivityStorage} from '../../app/storage'
import {choose,answer,position,restore,type Puzzle,type PuzzleState} from './model'
import {puzzleMode} from './index'
import {validatePuzzles} from './validate'

const rows:Puzzle[]=dataset
const long=rows.find(p=>p.id==='CyQ6i')!
const mate=rows.find(p=>p.id==='5VimD')!
const state=(p:Puzzle):PuzzleState=>({difficulty:500,id:p.id,accepted:[],flipped:false,evaluation:true,coordinates:true})
beforeEach(()=>{
  localStorage.clear()
  vi.stubGlobal('matchMedia',()=>({matches:true}))
})
afterEach(()=>{cleanup();vi.unstubAllGlobals()})

test('selects deterministically within 100 and repeats only when necessary',()=>{
  const candidates=[long,{...mate,rating:600},{...mate,id:'other',rating:601}]
  expect(choose(candidates,500,long.id,()=>0)).toBe(candidates[1])
  expect(choose(candidates,500,undefined,()=>0)).toBe(long)
  expect(choose([long],500,long.id,()=>0)).toBe(long)
})
test('rejects malformed puzzle fields, duplicates, and illegal moves',()=>{
  expect(validatePuzzles([long],1)).toEqual({puzzles:1,plies:6})
  expect(()=>validatePuzzles([long])).toThrow()
  expect(()=>validatePuzzles([long,long],2)).toThrow()
  for(const patch of [{id:''},{rating:'520'},{rating:499},{rating:2501},{fen:mate.fen.replace('5 41','5garbage 41')},{fen:mate.fen+'garbage'},{themes:[]},{themes:[1]},{fen:'invalid'},{moves:[]},{moves:['a1a8','b8e8']}])
    expect(()=>validatePuzzles([{...mate,...patch}],1)).toThrow()
})
test('restores each automatic reply once and rejects partial or altered replies',()=>{
  let accepted:string[]=[]
  for(let i=1;i<long.moves.length;i+=2) {
    accepted=answer(long,accepted,long.moves[i])!
    expect(accepted).toEqual(long.moves.slice(1,i+2))
    const saved={...state(long),accepted}
    expect(restore(rows,JSON.parse(JSON.stringify(saved)))).toEqual(saved)
  }
  expect(restore(rows,{...state(long),accepted:accepted.slice(0,1)})).toBeUndefined()
  expect(restore(rows,{...state(long),accepted:[accepted[0],'a1a2']})).toBeUndefined()
})
test.each(['b8e8','e1e8'])('records and evaluates actual 5VimD mate %s only after completion',async uci=>{
  const storage=new ActivityStorage('/',()=>localStorage)
  storage.save('puzzles',state(mate))
  const definition=puzzleMode(rows)
  const activity=new Activity('puzzles',definition,storage)
  const evaluate=vi.fn().mockResolvedValue('Excellent')
  render(<definition.View activity={activity} evaluate={evaluate}/>)
  const square=(sq:string)=>fireEvent.click(screen.getByRole('button',{name:new RegExp('^'+sq+',')}))
  expect(screen.getByRole('group',{name:'Chessboard, White at bottom'})).toBeTruthy()
  const prepared=position(mate,[])
  const wrong=prepared.legal.find(m=>!answer(mate,[],m))!
  square(wrong.slice(0,2));square(wrong.slice(2,4))
  expect(screen.getByText('Try another move.')).toBeTruthy()
  expect(activity.getSnapshot().accepted).toEqual([])
  expect(evaluate).not.toHaveBeenCalled()
  square(uci.slice(0,2));square(uci.slice(2,4))
  await screen.findByRole('img',{name:'Excellent'})
  expect(evaluate).toHaveBeenCalledWith(prepared.fen,uci,position(mate,[uci]).fen,'checkmate',expect.any(AbortSignal))
  expect(new Activity('puzzles',definition,storage).getSnapshot().accepted).toEqual([uci])
  fireEvent.click(screen.getByRole('button',{name:'Reset board'}))
  expect(activity.getSnapshot()).toEqual(state(mate))
  expect(screen.getByRole('button',{name:'b8, white queen'})).toBeTruthy()
  expect(screen.queryByRole('img',{name:'Excellent'})).toBeNull()
  fireEvent.click(screen.getByRole('button',{name:'Next puzzle'}))
  expect(activity.getSnapshot().id).not.toBe(mate.id)
  fireEvent.click(screen.getByRole('button',{name:'Clear saved activity'}))
  expect(storage.load('puzzles')).toBeUndefined()
})

test.each(['finish animation','reset','clear','navigate','reduce motion'])('sequences the automatic reply with %s',action=>{
  vi.useFakeTimers()
  vi.stubGlobal('matchMedia',()=>({matches:action==='reduce motion'}))
  Object.defineProperty(Element.prototype,'animate',{configurable:true,value:vi.fn()})
  try {
    const storage=new ActivityStorage('/',()=>localStorage)
    storage.save('puzzles',{...state(long),flipped:true})
    const definition=puzzleMode(rows)
    const activity=new Activity('puzzles',definition,storage)
    const view=<definition.View activity={activity} evaluate={vi.fn()}/>
    const mounted=render(view)
    const square=(sq:string)=>screen.getByRole('button',{name:new RegExp('^'+sq+',')})
    fireEvent.click(square('a3'))
    fireEvent.click(square('c1'))
    expect(storage.load('puzzles')).toMatchObject({accepted:['a3c1','d2d1']})
    if(action==='reduce motion') {
      expect(square('d1').getAttribute('aria-label')).toBe('d1, white rook')
      expect(screen.queryByText('Playing reply…')).toBeNull()
      return
    }
    const advance=(ms:number)=>act(()=>vi.advanceTimersByTime(ms))
    advance(154)
    expect(square('c1').getAttribute('aria-label')).toBe('c1, black queen')
    expect(square('d2').getAttribute('aria-label')).toBe('d2, white rook')
    fireEvent.click(square('d2'))
    expect(square('d2').getAttribute('aria-pressed')).toBe('false')
    if(action==='finish animation') {
      advance(1)
      expect(square('d1').getAttribute('aria-label')).toBe('d1, white rook')
      fireEvent.click(square('c1'))
      expect(square('c1').getAttribute('aria-pressed')).toBe('false')
      advance(155)
      fireEvent.click(square('c1'))
      expect(square('c1').getAttribute('aria-pressed')).toBe('true')
    } else if(action==='navigate') {
      mounted.unmount()
      render(view)
      expect(square('d1').getAttribute('aria-label')).toBe('d1, white rook')
    } else {
      fireEvent.click(screen.getByRole('button',{name:action==='reset'?'Reset board':'Clear saved activity'}))
      advance(310)
      expect(activity.getSnapshot().accepted).toEqual([])
      if(action==='reset') {
        expect(screen.getByRole('group',{name:'Chessboard, White at bottom'})).toBeTruthy()
        expect(square('a3').getAttribute('aria-label')).toBe('a3, black queen')
      } else expect(storage.load('puzzles')).toBeUndefined()
    }
    expect(screen.queryByText('Playing reply…')).toBeNull()
  } finally {
    Reflect.deleteProperty(Element.prototype,'animate')
    vi.useRealTimers()
  }
})
