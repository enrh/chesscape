const squares = Array.from({length:64}, (_, i) => 'abcdefgh'[i % 8] + (1 + Math.floor(i / 8)));
export const sides = ['white', 'black', 'random'];

function chooseTarget(previous, random) {
  const choices = squares.filter(square => square !== previous);
  return choices[Math.floor(random() * choices.length)];
}

export function newSession(preference = 'white', coordinates = false, random = Math.random) {
  const orientation = preference === 'random' ? (random() < 0.5 ? 'white' : 'black') : preference;
  return {preference, orientation, coordinates, target:chooseTarget(null, random),
    attempts:0, hits:0, feedback:'ready'};
}

export function answer(session, square, random = Math.random) {
  const hit = session.target === square;
  return {...session, attempts:session.attempts + 1, hits:session.hits + Number(hit),
    feedback:hit ? 'hit' : 'miss', target:hit ? chooseTarget(square, random) : session.target};
}

export function validSession(s) {
  return s && sides.includes(s.preference) && ['white','black'].includes(s.orientation)
    && typeof s.coordinates === 'boolean' && squares.includes(s.target)
    && Number.isSafeInteger(s.hits) && Number.isSafeInteger(s.attempts)
    && s.hits >= 0 && s.hits <= s.attempts
    && ((s.feedback === 'ready' && s.attempts === 0) || (s.feedback === 'hit' && s.hits > 0)
      || (s.feedback === 'miss' && s.attempts > s.hits));
}

export function darkSquare(square) {
  return ('abcdefgh'.indexOf(square[0]) + Number(square[1])) % 2 === 1;
}
