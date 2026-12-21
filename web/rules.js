import {Chess, DEFAULT_POSITION} from 'chess.js';

// The default FEN includes an en passant target only when a legal capture exists.
function repetitionKey(game) {
  return game.fen().split(' ').slice(0,4).join(' ');
}

function endState(game, occurrences) {
  if (game.isCheckmate()) return 'checkmate';
  if (game.isStalemate()) return 'stalemate';
  if (game.isInsufficientMaterial()) return 'insufficient material';
  if (occurrences >= 3) return 'threefold repetition';
  if (game.isDrawByFiftyMoves()) return 'fifty-move draw';
  return null;
}
export function replay(startFen=null,moves=[]) {
  if (!Array.isArray(moves)) throw Error('Invalid move history');
  const game = new Chess(startFen ?? DEFAULT_POSITION);
  const history = [];
  const counts = new Map([[repetitionKey(game),1]]);
  let occurrences = 1;
  for (const uci of moves) {
    if (typeof uci !== 'string' || !/^[a-h][1-8][a-h][1-8][qrbn]?$/.test(uci) || endState(game, occurrences)) throw Error('Invalid move history');
    const move = game.moves({square:uci.slice(0,2),verbose:true}).find(move=>move.lan === uci);
    if (!move) throw Error('Illegal move');
    history.push(game.move(move).san);
    const key = repetitionKey(game);
    occurrences = (counts.get(key) ?? 0) + 1;
    counts.set(key,occurrences);
  }
  const pieces = {};
  for (const piece of game.board().flat().filter(Boolean)) pieces[piece.square] = piece.color === 'w' ? piece.type.toUpperCase() : piece.type;
  const end = endState(game, occurrences);
  return {pieces,side:game.turn()==='w'?'white':'black',legal:end?[]:game.moves({verbose:true}).map(move=>move.lan),
    history,fen:game.fen(),end,check:game.isCheck()};
}
