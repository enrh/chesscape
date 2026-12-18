import {expect,it} from 'vitest'
import {Chess} from 'chess.js'
import puzzles from './puzzles.json'

it('each puzzle replays legally from setup through the final move',()=>{
  expect(new Set(puzzles.map(p=>p.id)).size).toBe(puzzles.length)
  for(const puzzle of puzzles){
    const game = new Chess(puzzle.fen)
    expect(puzzle.moves.length%2).toBe(0)
    for(const move of puzzle.moves) expect(game.move(move).lan).toBe(move)
  }
})
