export const pieceNames = {k:'king',q:'queen',r:'rook',b:'bishop',n:'knight',p:'pawn'};
export const symbols = {Book:'B',Excellent:'!',Good:'✓',Inaccuracy:'?!',Mistake:'?',Blunder:'??'};
export function pieceName(letter) {
  return (letter === letter.toUpperCase() ? 'white ' : 'black ')+pieceNames[letter.toLowerCase()];
}
export function badge(grade) {
  return Object.hasOwn(symbols,grade) ? '<b class="badge" aria-label="'+grade+'" style="--signal:var(--'+grade.toLowerCase()+')">'+symbols[grade]+'</b>' : '';
}

export function createBoard(element,onSquare) {
  element.classList.add('board');
  element.setAttribute('role','group');
  element.setAttribute('aria-label','Chessboard');
  const cells = Array.from({length:64},()=> {
    const cell = document.createElement('button');
    cell.type = 'button';
    cell.innerHTML = '<span class="square-marks" aria-hidden="true"></span>';
    element.append(cell);
    return cell;
  });
  let previous = null, previousSide;
  function click(event) {
    const square = event.target.closest('button')?.dataset.square;
    if (square) onSquare(square);
  }
  function keyboard(event) {
    const index = cells.indexOf(event.target);
    const direction = {ArrowLeft:-1,ArrowRight:1,ArrowDown:8,ArrowUp:-8}[event.key];
    if (index === -1 || !direction) return;
    event.preventDefault();
    if (Math.abs(direction) === 1 && Math.floor(index/8)!==Math.floor((index+direction)/8)) return;
    cells[index+direction]?.focus();
  }
  element.addEventListener('click',click);
  element.addEventListener('keydown',keyboard);
  function render({pieces={},orientation='white',coordinates=true,selected=null,legal=[],last=[],grade=null}) {
    const flip = orientation === 'black';
    const animate = previous && previousSide === orientation && last?.length === 2 &&
      previous[last[0]] && !pieces[last[0]] && pieces[last[1]] && !matchMedia('(prefers-reduced-motion: reduce)').matches;
    const slides = new Map();
    if (animate) {
      slides.set(last[1],last[0]);
      if (previous[last[0]].toLowerCase() === 'k' && Math.abs(last[0].charCodeAt(0)-last[1].charCodeAt(0)) === 2) {
        const kingside = last[1][0] === 'g';
        const from = (kingside?'h':'a')+last[1][1];
        const to = (kingside?'f':'d')+last[1][1];
        const rook = previous[last[0]]==='K'?'R':'r';
        if (previous[from]===rook && !pieces[from] && pieces[to]===rook && !previous[to]) slides.set(to,from);
      }
    }
    for (const [index,cell] of cells.entries()) {
      const position = flip ? 63-index : index;
      const file = 'abcdefgh'[position%8], rank = 8-Math.floor(position/8), square = file+rank;
      const letter = pieces[square], name = letter && pieceName(letter);
      const enPassant = selected && pieces[selected]?.toLowerCase()==='p' && square[0]!==selected[0];
      cell.className = ['sq',(position%8+Math.floor(position/8))%2?'dark':'',selected===square?'selected':'',
        last?.[0]===square?'origin':'',last?.[1]===square?'destination':'',
        legal.includes(square)?(letter || enPassant?'capture':'legal'):''].filter(Boolean).join(' ');
      cell.dataset.square = square;
      cell.setAttribute('aria-label',square+', '+(name||'empty'));
      cell.setAttribute('aria-pressed',String(square===selected));
      let image = cell.querySelector('.piece');
      if (name && image?.alt !== name) {
        image?.remove();
        image = document.createElement('img');
        image.className = 'piece';
        image.draggable = false;
        image.alt = name;
        image.src = 'assets/pieces/'+name.replace(' ','-')+'.svg';
        cell.prepend(image);
      } else if (!name) {
        image?.remove();
      }
      const marks = cell.querySelector('.square-marks');
      const markup = (coordinates && index%8===0?'<small>'+rank+'</small>':'')+
        (coordinates && index>=56?'<em>'+file+'</em>':'')+(last?.[1]===square?badge(grade):'');
      if (marks._markup !== markup) { marks.innerHTML = markup; marks._markup = markup; }
      if (slides.has(square)) {
        const origin = slides.get(square), factor = flip?-1:1;
        const x = factor*(origin.charCodeAt(0)-square.charCodeAt(0))*cell.offsetWidth;
        const y = factor*(Number(square[1])-Number(origin[1]))*cell.offsetHeight;
        cell.querySelector('img')?.animate([{transform:'translate('+x+'px,'+y+'px)',zIndex:2},{transform:'translate(0,0)',zIndex:2}],{duration:180,easing:'ease-out'});
      }
    }
    previous = {...pieces};
    previousSide = orientation;
  }
  return {render,destroy() {
    element.removeEventListener('click',click);
    element.removeEventListener('keydown',keyboard);
    element.replaceChildren();
  }};
}
