import {expect,it} from 'vitest'
import examples from '../../../tests/fixtures/positions.json'
import {START_FEN,replay} from './index'
for (const {id,request,expected,...fixture} of examples) it(id,()=>{
  const fen='startFen' in fixture ? fixture.startFen ?? START_FEN : START_FEN
  const moves=request.moves.slice(0,expected.rejectAt ?? undefined)
  const position=replay(fen,moves)
  expect(position.fen).toBe(expected.fen)
  expect(position.outcome).toBe(expected.outcome)
  expect(position.turn).toBe(expected.turn==='white'?'w':'b')
  if (expected.rejectAt!==null) expect(()=>replay(fen,request.moves)).toThrow()
})

it('counts a pinned en passant target as the same repetition position',()=>{
  const moves='e2e4 e7e5 d2d4 e5d4 e4e5 d8e7 g1f3 d7d5 f3g1 g8f6 g1f3 f6g8 f3g1 g8f6 g1f3 f6g8'.split(' ')
  expect(replay(START_FEN,moves).outcome).toBe('threefold')
  expect(()=>replay(START_FEN,[...moves,'f3g1'])).toThrow()
})
