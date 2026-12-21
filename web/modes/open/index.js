import {icon} from '../../ui.js';
import {badge,pieceNames} from '../../board.js';

const defaults = ()=>({moves:[],orientation:'white',coordinates:true,evaluation:true,free:null});
const squareName = /^[a-h][1-8]$/;
const button = (action,label,glyph,style='')=>'<button type="button" class="button '+style+'" data-action="'+action+'">'+(glyph?icon(glyph):'')+label+'</button>';
const toggle = (action,label,on)=>'<div class="row"><span>'+label+'</span><button type="button" class="switch '+(on?'on':'')+'" role="switch" aria-label="'+label+'" aria-checked="'+on+'" data-action="'+action+'"><span>'+(on?'On':'Off')+'</span></button></div>';
const capital = value=>value[0].toUpperCase()+value.slice(1);

function validate(state,game) {
  if (!Array.isArray(state.moves) || !['white','black'].includes(state.orientation) ||
      typeof state.coordinates !== 'boolean' || typeof state.evaluation !== 'boolean') throw Error();
  if (state.free === null) return;
  const {pieces,last} = state.free;
  if (!Array.isArray(last) || ![0,2].includes(last.length) || !last.every(s=>typeof s==='string' && squareName.test(s)) ||
      !pieces || Array.isArray(pieces) || Object.entries(pieces).some(([s,p])=>!squareName.test(s)||typeof p!=='string'|| !/^[KQRBNPkqrbnp]$/.test(p)) ||
      Object.values(pieces).sort().join('') !== Object.values(game.pieces).sort().join('') ||
      (last.length ? pieces[last[0]] || !pieces[last[1]] : Object.keys(game.pieces).some(s=>pieces[s]!==game.pieces[s]))) throw Error();
}
export function mount(root,{createBoard,replay,storage,analyze}) {
  root.innerHTML = '<div class="play"><div class="board"></div><aside></aside></div><span class="screen-reader" role="status" aria-live="polite"></span>';
  const live = root.querySelector('.screen-reader');
  const panel = root.querySelector('aside');
  const board = createBoard(root.querySelector('.board'),activate);
  let state,game,selected,promotion,confirm,grade,controller,message,warning,corrupt,optionsOpen=true;
  function invalidate() {
    controller?.abort();
    controller = null;
    selected = promotion = grade = null;
    message = '';
    confirm = false;
  }
  function restore() {
    invalidate();
    warning = '';
    corrupt = false;
    try {
      state = storage.load() ?? defaults();
      game = replay(null,state.moves);
      validate(state,game);
    } catch (error) {
      corrupt = error.name !== 'SecurityError';
      warning = corrupt ? 'Saved activity could not be restored. Clear saved activity to start saving again.' : 'Storage unavailable. You can play in this tab.';
      state = defaults();
      game = replay();
    }
    evaluate();
    render();
  }
  function persist() {
    if (corrupt) return;
    try { storage.save(state); warning=''; }
    catch { warning='Could not save activity. You can keep playing in this tab.'; }
  }
  function evaluate() {
    controller?.abort();
    controller = null;
    grade = null;
    if (!state.evaluation || state.free || !state.moves.length) return;
    const request = controller = new AbortController();
    const moves = [...state.moves];
    Promise.resolve().then(()=>request.signal.aborted ? null : analyze(null,moves,request.signal)).catch(()=>null).then(result=>{
      if (request.signal.aborted) return;
      grade = result;
      if (!result) message='Move evaluation unavailable.';
      render();
    });
  }
  function commit(uci) {
    const moves = [...state.moves,uci];
    game = replay(null,moves);
    state.moves = moves;
    invalidate();
    persist();
    evaluate();
    render();
  }
  function activate(square) {
    if (confirm || promotion || (!state.free && game.end)) return;
    const pieces = state.free?.pieces ?? game.pieces;
    if (selected && selected !== square) {
      if (state.free && !pieces[square]) {
        pieces[square] = pieces[selected];
        delete pieces[selected];
        state.free.last = [selected,square];
        selected=null;
        persist();
        render();
        return;
      }
      const moves = state.free ? [] : game.legal.filter(uci=>uci.startsWith(selected+square));
      if (moves.length===1) return commit(moves[0]);
      if (moves.length>1) { promotion=moves; render(); panel.querySelector('[data-action^="promote-"]').focus(); return; }
    }
    selected = selected!==square && pieces[square] && (state.free || game.legal.some(uci=>uci.startsWith(square))) ? square : null;
    render();
  }
  function render() {
    const focus = panel.contains(document.activeElement) && document.activeElement.dataset.action;
    const latest = state.moves.at(-1);
    const last = state.free?.last ?? (latest?[latest.slice(0,2),latest.slice(2,4)]:[]);
    const legal = selected && !state.free ? game.legal.filter(move=>move.startsWith(selected)).map(move=>move.slice(2,4)) : [];
    board.render({...state,pieces:state.free?.pieces ?? game.pieces,selected,last,legal,grade});
    const status = state.free?'Free movement':game.end?capital(game.end):capital(game.side)+(game.check?' in check':' to move');
    const feedback = confirm ? 'Restore your game or keep exploring.' : promotion ? 'Choose a promotion piece.' :
      selected ? selected+' selected.' : state.free ? state.free.last.join(' to ') : game.history.at(-1) ?? '';
    const announcement = [status,feedback,message,warning].filter(Boolean).join('. ');
    if (live.textContent !== announcement) live.textContent = announcement;
    const identity = '<div class="identity"><div class="side"><img alt="" src="assets/pieces/'+game.side+'-king.svg"></div><div><span class="tag">Across the table</span><h3>'+status+'</h3></div></div>';
    const history = game.history.map((san,i)=>(i%2===0?'<li>':'')+'<span class="'+(i===game.history.length-1?'latest':'')+'">'+san+'</span>'+(i%2===1||i===game.history.length-1?'</li>':'')).join('');
    panel.innerHTML = identity+
      (warning?'<p role="alert">'+warning+'</p>':'')+
      (confirm?'<div><h3>Restore your game?</h3><p>Return to the paused position with its turn and move history. Your free moves will be discarded.</p></div>'+button('restore','Restore game','reset','primary')+button('keep','Keep exploring'):toggle('validation','Move validation',!state.free))+
      (promotion?'<div class="group"><h3>Choose promotion</h3>'+promotion.map(move=>button('promote-'+move,capital(pieceNames[move[4]]))).join('')+button('cancel','Cancel')+'</div>':'')+
      (state.free?'<p>Move either side to an empty square. Your game is paused.</p>':'<div class="history"><div class="row"><span>Move history</span>'+(grade?'<span class="rating">'+badge(grade)+' '+grade+'</span>':'')+'</div>'+(history?'<ol>'+history+'</ol>':'<p>Select a piece to make the first move.</p>')+'</div>')+
      (message?'<p role="status">'+message+'</p>':'')+
      '<details '+(optionsOpen?'open':'')+'><summary>'+icon('settings')+' Board options '+icon('down')+'</summary><div class="options"><div class="two">'+button('flip','Flip board','flip')+button('reset','Reset board','reset')+'</div>'+toggle('coordinates','Coordinates',state.coordinates)+(state.free?'':toggle('evaluation','Move evaluation',state.evaluation))+button('clear','Clear saved activity','trash','quiet')+'</div></details>';
    const list = panel.querySelector('ol');
    if (list) list.scrollTop = list.scrollHeight;
    panel.querySelector('details').ontoggle = event=>{if(event.target.isConnected) optionsOpen=event.target.open};
    if (focus) panel.querySelector('[data-action="'+focus+'"]')?.focus({preventScroll:true});
  }
  function action(event) {
    const action = event.target.closest('[data-action]')?.dataset.action;
    if (!action) return;
    if (action.startsWith('promote-') && promotion?.includes(action.slice(8))) return commit(action.slice(8));
    if (action==='clear') {
      invalidate();
      state=defaults();
      game=replay();
      try {storage.clear(); corrupt=false; warning='';} catch {warning='Could not clear saved activity.';}
      render();
      return;
    }
    if (action==='flip') state.orientation=state.orientation==='white'?'black':'white';
    if (action==='coordinates') state.coordinates=!state.coordinates;
    if (action==='reset') {invalidate(); state.moves=[]; state.free=null; game=replay();}
    if (action==='keep') confirm=false;
    if (action==='cancel') promotion=null;
    if (action==='evaluation') {state.evaluation=!state.evaluation; message=''; evaluate();}
    if (action==='validation' || action==='restore') {
      invalidate();
      if (!state.free) state.free={pieces:{...game.pieces},last:[]};
      else if (!state.free.last.length || action==='restore') state.free=null;
      else confirm=true;
      evaluate();
    }
    persist();
    render();
  }
  panel.addEventListener('click',action);
  const unsubscribe = storage.subscribe(restore);
  restore();
  return ()=>{ invalidate(); unsubscribe(); panel.removeEventListener('click',action); board.destroy(); root.replaceChildren(); };
}
