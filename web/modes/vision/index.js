import {icon} from '../../ui.js';
import {answer, darkSquare, newSession, sides, validSession} from './session.js';

const button = (action, label, glyph, style = '') =>
  `<button class="button ${style}" data-action="${action}">${icon(glyph)}${label}</button>`;
const feedback = {
  ready:'Select the target square.',
  hit:icon('check') + 'Correct. Next target.',
  miss:icon('cross') + 'Miss. Try again.'
};

export function mount(root, {createBoard, storage}) {
  root.innerHTML = `<div class="play vision"><div class="board"></div><aside aria-label="Vision practice">
    <div class="prompt" aria-live="polite" aria-atomic="true"><span class="target"></span><div>
      <h3>Find the square</h3><p class="orientation"></p><p class="feedback"></p></div></div>
    <div class="stats">${['Hits','Attempts','Accuracy'].map(label =>
      '<div><span>'+label+'</span><strong></strong></div>').join('')}</div>
    <div class="group"><p id="vision-sides">Starting side</p><div class="sides" role="group" aria-labelledby="vision-sides">
    ${sides.map(side => '<button data-side="'+side+'">'+side[0].toUpperCase()+side.slice(1)+'</button>').join('')}</div></div>
    ${button('new','New session','reset','primary')}
    <details><summary>${icon('settings')} Board options ${icon('down')}</summary><div class="options">
      <div class="two">${button('flip','Flip board','flip')}${button('reset','Reset board','reset')}</div>
      <div class="row"><span>Coordinates</span><button data-action="coordinates" aria-label="Coordinates" role="switch" class="switch"><span></span></button></div>
      ${button('clear','Clear saved activity','trash','quiet')}</div></details>
    <p class="storage-note" role="status" hidden></p></aside></div>`;
  const find = selector => root.querySelector(selector);
  let session, warning, preserveRecord;
  const board = createBoard(find('.board'), square => update(answer(session, square)));

  function render() {
    board.render({orientation:session.orientation, coordinates:session.coordinates});
    find('.orientation').textContent = session.orientation === 'white' ? 'White at bottom' : 'Black at bottom';
    const tile = find('.target');
    tile.textContent = session.target;
    tile.classList.toggle('dark', darkSquare(session.target));
    const note = find('.feedback');
    note.className = 'feedback ' + ({hit:'success',miss:'error',ready:''}[session.feedback]);
    note.innerHTML = feedback[session.feedback];
    const accuracy = session.attempts ? Math.round(100 * session.hits / session.attempts) : 0;
    const values = [session.hits, session.attempts, accuracy + '%'];
    root.querySelectorAll('.stats strong').forEach((stat, i) => stat.textContent = values[i]);
    for (const side of root.querySelectorAll('[data-side]')) {
      const active = session.preference === side.dataset.side;
      side.classList.toggle('active', active);
      side.setAttribute('aria-pressed', String(active));
    }
    const toggle = find('.switch');
    toggle.classList.toggle('on', session.coordinates);
    toggle.setAttribute('aria-checked', String(session.coordinates));
    toggle.firstElementChild.textContent = session.coordinates ? 'On' : 'Off';
    find('.storage-note').hidden = !warning;
    find('.storage-note').textContent = warning;
  }

  function update(next) {
    session = next;
    if (!preserveRecord) {
      try { storage.save(session); warning = ''; }
      catch { warning = 'Progress could not be saved. You can keep practising here.'; }
    }
    render();
  }

  function restore(initial = false) {
    warning = '';
    preserveRecord = false;
    try {
      const saved = storage.load();
      if (saved === null) {
        session = newSession();
        if (initial) update(session);
        else render();
        return;
      }
      if (!validSession(saved)) throw Error('Invalid session');
      session = saved;
    } catch {
      preserveRecord = true;
      session = newSession();
      warning = 'Saved practice is unavailable. Clear saved activity in Board options to save again.';
    }
    render();
  }
  function controls(event) {
    const control = event.target.closest('button');
    if (!control) return;
    if (control.dataset.side) update({...session, preference:control.dataset.side});
    switch (control.dataset.action) {
      case 'new':
      case 'reset': update(newSession(session.preference, session.coordinates)); break;
      case 'flip': update({...session, orientation:session.orientation === 'white' ? 'black' : 'white'}); break;
      case 'coordinates': update({...session, coordinates:!session.coordinates}); break;
      case 'clear':
        try {
          storage.clear();
          session = newSession();
          warning = '';
          preserveRecord = false;
        } catch { warning = 'Saved practice could not be cleared.'; }
        render();
        break;
    }
  }
  restore(true);
  find('aside').addEventListener('click', controls);
  const unsubscribe = storage.subscribe(restore);
  return () => {
    unsubscribe();
    find('aside').removeEventListener('click', controls);
    board.destroy();
  };
}
