// Static design specimens. Only navigation, disclosure and roster selection respond.
const icons = {
  open: 'M3 3h18v18H3z M3 12h18M12 3v18 M6 6h3v3H6zM15 15h3v3h-3z',
  vision: 'M2 12Q12 -3 22 12Q12 27 2 12ZM15.4 12a3.4 3.4 0 1 1-6.8 0a3.4 3.4 0 1 1 6.8 0Z',
  puzzles: 'M4 4h6a3 3 0 1 0 6 0h4v6a3 3 0 1 0 0 6v4H4v-5a3 3 0 1 0 0-6Z',
  agents: 'M3 19v-8l3-4h12l3 4v8ZM12 7V3M10 3h4M8 12v2m8-2v2',
  reset: 'M4 10a8 8 0 1 1 1 7 M4 4v6h6',
  flip: 'M3 8h17l-5-5M21 16H4l5 5',
  settings: 'M3 7h4m4 0h10M3 17h10m4 0h4M7 5h4v4H7zM13 15h4v4h-4z',
  down: 'm6 9 6 6 6-6',
  play: 'm8 4 12 8-12 8Z',
  arrow: 'M3 12h17m-6-6 6 6-6 6',
  back: 'M21 12H4m6-6-6 6 6 6',
  check: 'm4 12 5 5L20 6',
  cross: 'M5 5l14 14M19 5 5 19',
  warn: 'M12 3 2 20h20ZM12 10v3m0 3v.3',
  wait: 'M12 3a9 9 0 1 1-9 9',
  trash: 'M4 6h16M9 6V3h6v3M6 6l1 15h10l1-15M10 10v7m4-7v7',
  book: 'M3 5q5-2 9 1 4-3 9-1v14q-5-2-9 1-4-3-9-1zM12 6v14',
  tools: 'm7 6-5 6 5 6M17 6l5 6-5 6M14 4l-4 16',
  comment: 'M3 4h18v13H9l-6 4ZM8 9h8m-8 4h5',
};
const icon = key => `<svg viewBox="0 0 24 24" class="icon" aria-hidden="true">
  <path d="${icons[key]}" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round"/>
</svg>`;

const names = {k:'king', q:'queen', r:'rook', b:'bishop', n:'knight', p:'pawn'};
const signals = {Book:'B', Excellent:'!', Good:icon('check'), Inaccuracy:'?!', Mistake:'?', Blunder:'??'};
function piece(letter) {
  const side = letter === letter.toUpperCase() ? 'white' : 'black';
  const type = names[letter.toLowerCase()];
  return `<img class="piece" src="assets/pieces/${side}-${type}.svg" alt="${side} ${type}">`;
}
function badge(grade) {
  return `<b class="badge" style="--signal: var(--${grade.toLowerCase()})" aria-label="${grade}">${signals[grade]}</b>`;
}

function board(id, fen, {last = [], selected, legal = [], grade, coordinates = true} = {}) {
  const ranks = fen.split('/').map(rank => rank.replace(/[1-8]/g, n => '.'.repeat(Number(n))));
  const cells = ranks.flatMap((rank, y) => Array.from(rank, (letter, x) => {
    const square = 'abcdefgh'[x] + (8-y);
    const state = square === selected ? 'selected' :
      square === last[0] ? 'origin' : square === last[1] ? 'destination' :
      legal.includes(square) ? (letter === '.' ? 'legal' : 'capture') : '';
    return `<div class="sq ${(x+y)%2 ? 'dark' : ''} ${state}" data-square="${square}">
      ${letter === '.' ? '' : piece(letter)}
      ${coordinates && x === 0 ? '<small>'+(8-y)+'</small>' : ''}
      ${coordinates && y === 7 ? '<em>'+square[0]+'</em>' : ''}
      ${grade && state === 'destination' ? badge(grade) : ''}
    </div>`;
  }));
  document.querySelector('#'+id+' .board').innerHTML = cells.join('');
}

const title = (tag, heading, copy = '') => `
  <div><span class="tag">${tag}</span><h3>${heading}</h3>${copy && '<p>'+copy+'</p>'}</div>`;
const row = (label, control) => `<div class="row"><span>${label}</span>${control}</div>`;
const toggle = (label, on=true) => row(label, `<span class="switch ${on ? 'on' : ''}"><span>${on ? 'On' : 'Off'}</span></span>`);
const button = (label, glyph, style='') => `<span class="button ${style}">${glyph ? icon(glyph) : ''}${label}</span>`;
const feedback = (glyph, copy, style) => `<p class="feedback ${style}">${icon(glyph)}${copy}</p>`;
const two = (...children) => `<div class="two">${children.join('')}</div>`;
const options = (id) => `
  <details ${id === 'open' ? 'open' : ''}>
    <summary>${icon('settings')} Board options ${icon('down')}</summary>
    <div class="options">
      ${two(button('Flip board','flip'), button('Reset board','reset'))}
      ${toggle('Coordinates', id !== 'vision')}
      ${id === 'vision' ? '' : toggle('Move evaluation')}
      ${button('Clear saved activity','trash','quiet')}
    </div>
  </details>`;
function panel(id, body) {
  document.querySelector('#'+id+' aside').innerHTML = body + options(id);
}

// Italian Game, after 3...Bc5.
const italian = 'r1bqk1nr/pppp1ppp/2n5/2b1p3/2B1P3/5N2/PPPP1PPP/RNBQK2R';
board('open', italian, {last:['f8','c5'], grade:'Book', selected:'d2', legal:['d3','d4']});
panel('open', `
  <div class="identity">
    <div class="side">${piece('K')}</div>
    ${title('Across the table','White to move')}
  </div>
  ${toggle('Move validation')}
  <div class="history">
    <div class="row"><span>Move history</span><span class="rating">${badge('Book')} Book</span></div>
    <ol>
      <li><span>e4</span><span>e5</span></li>
      <li><span>Nf3</span><span>Nc6</span></li>
      <li><span>Bc4</span><span class="latest">Bc5</span></li>
    </ol>
  </div>`);

const target = (square, tone, note) => `
  <div class="prompt">
    <span class="target ${tone}">${square}</span>
    <div><h3>Find the square</h3>${note}</div>
  </div>`;
board('vision', '8/8/8/8/8/8/8/8', {coordinates:false});
panel('vision', `
  ${target('d5','light',feedback('check','Correct. Next target.','success'))}
  <div class="stats">
    <div><span>Hits</span><strong>18</strong></div>
    <div><span>Attempts</span><strong>20</strong></div>
    <div><span>Accuracy</span><strong>90%</strong></div>
  </div>
  <div class="group">
    <p>Starting side</p>
    <div class="sides"><span class="active">White</span><span>Black</span><span>Random</span></div>
  </div>
  ${button('New session','reset','primary')}`);

// puzzles.json, haGiN after 18...Bxd5.
board('puzzles', '2r2rk1/p2nqppp/8/1p1b4/1P1Q4/P5P1/1B2PP1P/R4RK1', {last:['e6','d5']});
panel('puzzles', `
  ${title('Puzzle <span style="text-transform:none">haGiN</span>','Mate in one','White to move. Find the finishing move.')}
  ${row('Difficulty','<span class="button">500 Elo '+icon('down')+'</span>')}
  ${button('Next puzzle','arrow','primary disabled')}
  ${button('Restart puzzle','reset')}
  <details>
    <summary>${icon('book')} Solution rules ${icon('down')}</summary>
    <p>The first move is on the board. Follow the puzzle line or deliver any legal immediate mate.</p>
  </details>`);

const profiles = [
  ['Pip',800,'Attacks quickly and often overlooks threats at home.'],
  ['Patch',950,'Experiments with unconventional moves and sacrifices.'],
  ['Kite',1100,'Develops quickly and can push too far ahead.'],
  ['Mica',1250,'Protects the king first and sometimes lets an opportunity slip.'],
  ['Rivet',1400,'Trades readily and likes a clear material advantage.'],
  ['Juno',1550,'Hunts for forks and pins. A loose piece rarely goes unnoticed.'],
  ['Flint',1700,'Gives up material to keep an attack moving.'],
  ['Nyx',1850,'Invites an attack and waits for a chance to strike back.'],
  ['Sable',2000,'Builds pressure on small weaknesses until the position cracks.'],
  ['Cipher',2150,'Calculates long sequences and thrives in complex positions.'],
  ['Vesper',2300,'Maneuvers patiently and excels at precise endgames.'],
  ['Axiom',2400,'Adapts to each opponent and prizes accuracy above all.']
];
const portrait = name =>
  `<img class="portrait" src="assets/agents/${name.toLowerCase()}-portrait.png" alt="" width="32" height="32">`;
const fullBody = name =>
  `<div class="character-preview"><img src="assets/agents/${name.toLowerCase()}-body.png" alt="${name}, full figure" width="48" height="64"></div>`;
function roster(id, initial) {
  const offline = id === 'agents';
  const root = document.querySelector('#'+id+' .roster');
  root.innerHTML = title(offline ? 'API unavailable' : 'API connected','Opponent roster',
    offline ? 'Browse all twelve opponents. Your saved game stays on this device.' : 'Select an opponent to view their profile.') +
    '<div class="cards">' + profiles.map(([name, elo]) => `
      <button class="card" type="button">
        ${portrait(name)}
        <span>${name}<small>${elo} Elo</small></span>
      </button>`).join('') + '</div>' + (offline ? '<div class="profile"></div>' : '');
  const cards = root.querySelectorAll('button');
  function select(index) {
    cards.forEach((card, i) => card.setAttribute('aria-pressed', String(index === i)));
    const [name, elo, copy] = profiles[index];
    const profile = title(elo+' Elo',name,copy);
    if (offline) {
      root.querySelector('.profile').innerHTML = fullBody(name) + profile;
    } else {
      document.querySelector('#connected aside').innerHTML = `
        ${fullBody(name)} ${profile}
        ${button('Start game','play','primary')}
        ${button('Resume Juno','reset')}
        <p>Your saved game with Juno is ready to resume.</p>`;
    }
  }
  cards.forEach((card, i) => card.addEventListener('click', () => select(i)));
  select(initial);
}
roster('agents',0);
roster('connected',7);

// 4.c3 Nf6 5.d4 exd4 6.cxd4 Bb4+
board('game', 'r1bqk2r/pppp1ppp/2n2n2/8/1bBPP3/5N2/PP3PPP/RNBQK2R',
  {last:['c5','b4'],grade:'Book'});
panel('game', `
  <div class="identity">
    ${portrait('Juno')}
    ${title('Juno · 1550 Elo','White in check')}
  </div>
  ${row('<code>6… Bb4+</code>','<span class="rating">'+badge('Book')+' Book</span>')}
  <div class="group">
    ${toggle(icon('comment')+'Commentary')}
    <blockquote>“You’ve got the center. I’ve got your king in check. Let’s see who blinks first.”</blockquote>
  </div>
  <div class="group">
    ${toggle(icon('tools')+'Tool activity')}
    ${feedback('check','Legal move check complete','success')}
  </div>
  ${button('Back to roster','back')}`);

const samples = [
  title('Open Board · Free movement','Restore your game?',
        'Return to the paused position with its turn and move history. Your free moves will be discarded.') +
    button('Restore game','reset','primary') + button('Keep exploring'),
  '<span class="tag">Vision · Retry</span>' +
    target('f4','dark',feedback('cross','Miss. Try again.','error')) +
    row('Hits / attempts','<code>18 / 21</code>'),
  title('Puzzles · <span style="text-transform:none">haGiN</span>','Checkmate') +
    feedback('check','Solved in one move.','success') +
    row('Your move','<code>19. Qxg7#</code>') + button('Next puzzle','arrow','primary'),
  title('Agents · Saved game','Replace your game?',
        'Starting a game with Nyx will replace your saved game with Juno.') +
    button('Replace and start','play','primary') + button('Keep saved game'),
  title('Agents · Juno','Juno is thinking') +
    toggle('Commentary', false) + toggle('Tool activity') +
    feedback('wait','Checking legal moves…','pending') + button('Back to roster','back'),
  title('Agents · Juno','Turn interrupted') +
    feedback('warn','Your position and history are saved. Retry requests a new reply.','warning') +
    button('Retry reply','reset','primary') + button('Back to roster','back')
];
document.querySelector('.samples').innerHTML = samples.map(body => '<aside>'+body+'</aside>').join('');

function study(letter, tone, grade='') {
  return `<div class="study"><div class="sq ${tone}">${piece(letter)}${grade && badge(grade)}</div></div>`;
}
document.querySelector('.sheet').innerHTML = Object.entries(names).map(([letter, name]) =>
  `<figure><figcaption>${name}</figcaption>
    ${study(letter.toUpperCase(),'light')}${study(letter.toUpperCase(),'dark')}
    ${study(letter,'dark')}${study(letter,'light')}
  </figure>`).join('');
document.querySelector('.quality').innerHTML = Object.keys(signals).map((grade,i) =>
  `<figure>${study('KqRbNp'[i],i%2 ? 'light' : 'dark',grade)}<figcaption>${grade}</figcaption></figure>`).join('');

const links = [...document.querySelectorAll('nav a')];
links.forEach(link => link.insertAdjacentHTML('afterbegin',icon(link.hash.slice(1))));
const sections = [...document.querySelectorAll('main section')];
function highlight() {
  const section = sections.filter(node => node.getBoundingClientRect().top < Math.min(250,innerHeight * .35)).pop();
  const mode = ['connected','game'].includes(section?.id) ? 'agents' : section?.id;
  links.forEach(link => {
    if (link.hash === '#'+mode) link.setAttribute('aria-current','location');
    else link.removeAttribute('aria-current');
  });
}
window.addEventListener('scroll',highlight,{passive:true});
highlight();
