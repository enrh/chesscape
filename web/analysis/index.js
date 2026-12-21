// Exact standard-start prefixes of the illustrated Italian Game.
export const italian = 'e2e4 e7e5 g1f3 b8c6 f1c4 f8c5 c2c3 g8f6 d2d4 e5d4 c3d4 c5b4'.split(' ');

export function gradeLoss(best, played) {
  const loss = Math.max(0,best-played);
  if (loss <= 10) return 'Excellent';
  if (loss <= 50) return 'Good';
  if (loss <= 100) return 'Inaccuracy';
  if (loss <= 200) return 'Mistake';
  return 'Blunder';
}

function exactScore(line) {
  if (!/^info depth 10\b/.test(line) || /\b(?:upperbound|lowerbound)\b/.test(line)) return null;
  const match = line.match(/\bscore (cp|mate) (-?\d+)\b/);
  if (!match) return null;
  const value = Number(match[2]);
  return match[1] === 'mate' ? (value > 0 ? 100000 : -100000) : Math.max(-99999,Math.min(99999,value));
}

export function createAnalyzer(makeWorker, timeout = 30000) {
  return async function analyze(startFen,moves,signal) {
    if (!moves.length || signal?.aborted) return null;
    if (startFen == null && moves.every((move,index)=>move===italian[index])) return 'Book';
    const history = moves.slice(0,-1);
    const position = 'position '+(startFen ? 'fen '+startFen : 'startpos')+
      (history.length ? ' moves '+history.join(' ') : '');
    let worker;
    try { worker = makeWorker(); } catch { return null; }
    return new Promise(resolve=>{
      let phase = 'init', score = null, best;
      function finish(grade) {
        clearTimeout(timer);
        signal?.removeEventListener('abort',unavailable);
        worker.onmessage = worker.onerror = worker.onmessageerror = null;
        worker.terminate();
        resolve(grade);
      }
      const unavailable = ()=>finish(null);
      const timer = setTimeout(unavailable,timeout);
      signal?.addEventListener('abort',unavailable,{once:true});
      worker.onerror = worker.onmessageerror = unavailable;
      function search(restricted) {
        phase = restricted ? 'played' : 'unrestricted';
        score = null;
        worker.postMessage(position);
        worker.postMessage('go depth 10'+(restricted ? ' searchmoves '+moves.at(-1) : ''));
      }
      worker.onmessage = ({data})=>{
        if (typeof data !== 'string') return;
        if (phase === 'init' && data === 'uciok') {
          phase = 'ready';
          worker.postMessage('isready');
        } else if (phase === 'ready' && data === 'readyok') {
          search(false);
        } else if (phase === 'played' || phase === 'unrestricted') {
          if (data.startsWith('bestmove ')) {
            if (score === null) return unavailable();
            if (phase === 'played') return finish(gradeLoss(best,score));
            best = score;
            search(true);
          } else {
            score = exactScore(data) ?? score;
          }
        }
      };
      worker.postMessage('uci');
    });
  };
}

export const analyze = createAnalyzer(()=>new Worker(new URL('../engine/stockfish-19-lite-single.js',import.meta.url)));
