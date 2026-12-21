export const difficulties = Array.from({length:21}, (_,i)=>500+100*i);

export function choosePuzzle(corpus, difficulty, previous, random=Math.random) {
  const nearest = corpus.filter(p=>p.id !== previous && Math.abs(p.rating-difficulty)<=50);
  return nearest[Math.floor(random()*nearest.length)];
}

export function position(puzzle, accepted, replay) {
  return replay(puzzle.fen,[puzzle.moves[0], ...accepted]);
}

export function attempt(puzzle, accepted, uci, replay) {
  const moves = [...accepted,uci];
  let game = position(puzzle,moves,replay);
  const solverGame = game;
  const mate = game.end === 'checkmate';
  if (!mate && uci !== puzzle.moves[moves.length]) return null;
  const reply = puzzle.moves[moves.length+1];
  if (!mate && reply) {
    moves.push(reply);
    game = position(puzzle,moves,replay);
  }
  return {accepted:moves, solved:mate || moves.length===puzzle.moves.length-1, game, solverGame};
}

export function restorePosition(puzzle, state, replay) {
  const {accepted,solved,orientation,coordinates,evaluation,difficulty} = state;
  if (!puzzle || !Array.isArray(accepted) || !difficulties.includes(difficulty) ||
      !['white','black'].includes(orientation) || typeof coordinates!=='boolean' ||
      typeof evaluation!=='boolean' || typeof solved!=='boolean' || accepted.length>=puzzle.moves.length) throw Error();
  const game = position(puzzle,accepted,replay);
  const solverGame = game;
  const mate = game.end==='checkmate' && accepted.length%2===1;
  if (accepted.some((uci,i)=>uci!==puzzle.moves[i+1] && !(mate && i===accepted.length-1)) ||
      solved !== (mate || accepted.length===puzzle.moves.length-1) || (!solved && accepted.length%2)) throw Error();
  return game;
}
