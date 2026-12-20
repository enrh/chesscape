import { Chess } from 'chess.js'
export function validatePuzzles(rows: unknown, count = 5000) {
  if (!Array.isArray(rows) || rows.length !== count) throw Error('Expected '+count+' puzzles')
  const ids = new Set<string>()
  let plies = 0
  for (const row of rows) {
    if (!row || typeof row.id !== 'string' || !/^[A-Za-z0-9]{5}$/.test(row.id) || ids.has(row.id))
      throw Error('Invalid or duplicate puzzle ID')
    ids.add(row.id)
    try {
      if (!Number.isInteger(row.rating) || row.rating < 500 || row.rating > 2500) throw Error('Invalid rating')
      if (!Array.isArray(row.themes) || !row.themes.length || row.themes.some((t:unknown)=>typeof t !== 'string' || !t.trim())) throw Error('Invalid themes')
      if (typeof row.fen !== 'string' || !/^\S+ \S+ \S+ \S+ \d+ [1-9]\d*$/.test(row.fen)) throw Error('Invalid FEN')
      const game = new Chess(row.fen)
      if (!Array.isArray(row.moves) || !row.moves.length || row.moves.length % 2) throw Error('Expected setup and alternating solution')
      for (const uci of row.moves) {
        if (typeof uci !== 'string' || !/^[a-h][1-8][a-h][1-8][qrbn]?$/.test(uci) ||
            game.isGameOver() || game.move({from:uci.slice(0,2),to:uci.slice(2,4),promotion:uci[4]}).lan !== uci) throw Error('Invalid move '+uci)
        plies++
      }
    } catch (error) { throw Error(row.id+' '+String(error)) }
  }
  return {puzzles:ids.size,plies}
}
