import {describe, expect, it} from 'vitest'
import positions from '../../shared/positions.json'
import {replay, status, restore} from './game'

describe('Open Board', () => {
  for (const position of positions) {
    it(position.name, () => {
      const game = replay(position.moves, position.fen)
      if (position.last) expect(game.history().at(-1)).toBe(position.last)
      if (position.outcome) expect(status(game)).toBe(position.outcome)
    })
  }
})

it('recovers from unreadable or illegal saved activity', () => {
  for (const raw of ['{', JSON.stringify({version:1,moves:['e2e5'], flipped:true, coordinates:false})]) {
    expect(restore(raw)).toEqual({version:1,moves:[],flipped:false,coordinates:true})
  }
})
