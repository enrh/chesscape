import {icon} from '../../ui.js';
import {badge} from '../../board.js';
import {matchingRoster,readReply} from './protocol.js';

class GameNotice extends Error {}
const retryCharge = 'Retry may incur a new charge.';
const locksMessage = 'Play requires Web Locks on HTTPS or localhost.';
const providerFailures = new Map([
  ['missing_provider_key','The server is missing a provider key.'],
  ['invalid_model_configuration','The server model is not configured.'],
  ['invalid_provider_configuration','The server provider is not configured.'],
  ['authentication','Provider authentication failed.'],
  ['authorization','The provider denied access.'],
  ['rate_limit','The provider rate limit was reached.'],
  ['model_unavailable','The requested model is unavailable.'],
  ['timeout','The reply timed out.'],
  ['usage_limit','The turn reached its usage limit.'],
  ['network','The server could not reach the provider.'],
  ['parameter_or_schema','The provider rejected the request format.'],
  ['stockfish_execution','The server engine could not finish.'],
  ['illegal_move','The proposed move was illegal.']
]);
const other = side => side === 'white' ? 'black' : 'white';
const title = value => value[0].toUpperCase()+value.slice(1);
const button = (id,label,symbol,primary=false) =>
  '<button type="button" class="button '+(primary?'primary':'')+'" data-action="'+id+'">'+(symbol?icon(symbol):'')+label+'</button>';
const portrait = p => '<img class="portrait" src="'+p.portrait+'" alt="" width="32" height="32">';
const body = p => '<div class="character-preview"><img src="'+p.body+'" alt="'+p.name+', full figure" width="48" height="64"></div>';
const description = p => '<div><span class="tag">'+p.elo+' Elo</span><h3>'+p.name+'</h3><p>'+p.about+'</p></div>';
const toggle = (key,label,on) => '<div class="row"><span>'+label+'</span><button type="button" role="switch" aria-label="'+label+'" aria-checked="'+on+'" class="switch '+(on?'on':'')+'" data-action="'+key+'"></button></div>';
const same = (left,right) => JSON.stringify(left) === JSON.stringify(right);

export function mount(root,{profiles,createBoard,replay,storage,analyze}) {
  let live = true, connected = false, checking = true, playing = false, active = profiles[0], side = 'white';
  let record = null, board, selected = null, promotions = [], message = '', activity = [];
  let operation, generation = 0;
  let turn, busy = false, details = false, probe, storageOK = true, locksOK = !!navigator.locks;
  let evaluation, analyzed = '', grade = null, invalidBytes;
  const position = () => replay(null,record.moves);
  const profile = () => profiles.find(p=>p.id === record?.agentId);
  function reload() {
    try {
      record = storage.load();
      if (record && (!profile() || typeof record.gameId !== 'string' || !['black','white'].includes(record.side) ||
        !Array.isArray(record.moves) || typeof record.observation !== 'string' ||
        !['white','black'].includes(record.orientation) ||
        !['coordinates','evaluation','commentary','tools'].every(key=>typeof record[key] === 'boolean'))) throw Error();
      if (record) position();
      storageOK = true; invalidBytes = undefined;
    } catch {
      storageOK = false; record = null; message = 'The saved game could not be read.';
      try { invalidBytes = localStorage.getItem(storage.key); } catch { invalidBytes = undefined; }
    }
    if (!record) playing = false;
  }
  function save(next) {
    try { storage.save(next); }
    catch { throw new GameNotice('The game could not be saved on this device.'); }
    record = next;
  }
  function resetSelection() { selected = null; promotions = []; }
  function analyzeMove() {
    const key = playing && record?.evaluation && record.moves.length ? JSON.stringify([record.gameId,record.moves]) : '';
    if (key === analyzed) return;
    analyzed = key;
    evaluation?.abort();
    grade = null;
    if (!key) return;
    const controller = evaluation = new AbortController();
    analyze(null,[...record.moves],controller.signal).then(value=>{
      if (live && !controller.signal.aborted) { grade = value; draw(); }
    }).catch(()=>{});
  }
  function draw() {
    if (!live) return;
    const hadBoard = !!board;
    analyzeMove();
    const focus = root.contains(document.activeElement) ? document.activeElement.dataset : {};
    let showRetry = false;
    if (!playing || !connected || !record) {
      board?.destroy(); board = null;
      const cards = profiles.map(p=>'<button type="button" class="card" data-agent="'+p.id+'" aria-pressed="'+(p===active)+'">'+portrait(p)+'<span>'+p.name+'<small>'+p.elo+' Elo</small></span></button>').join('');
      const roster = '<div class="roster agent-roster"><span class="tag">'+(connected?'API connected':checking?'Checking API':'API unavailable')+'</span><h3>Opponent roster</h3><p>'+(connected?'Select an opponent to view their profile.':'Browse all twelve opponents. Your saved game stays on this device.')+'</p><div class="cards">'+cards+'</div>';
      const controls = locksOK && storageOK ? '<label class="row">Play as <select aria-label="Play as"><option value="white">White</option><option value="black">Black</option></select></label>'+button('start','Start game','play',true)+(record?button('resume','Resume '+profile().name,'reset'):'') :
        locksOK && invalidBytes != null ? button('clear','Clear saved game','trash') : '';
      root.innerHTML = connected ? '<div class="play">'+roster+'</div><aside class="agent-panel">'+body(active)+description(active)+controls+'<p role="status"></p></aside></div>' :
        roster+'<div class="profile">'+body(active)+description(active)+'</div><p role="status"></p></div>';
      const select = root.querySelector('select');
      if (select) select.value = side;
    } else {
      if (!board) {
        root.innerHTML = '<div class="play"><div class="agent-board"></div><aside class="agent-panel"></aside></div>';
        board = createBoard(root.querySelector('.agent-board'),square);
      }
      const state = position(), name = profile(), latest = record.moves.at(-1);
      board.render({...record,pieces:state.pieces,selected,legal:selected?state.legal.filter(m=>m.startsWith(selected)).map(m=>m.slice(2,4)):[],
        last:latest?[latest.slice(0,2),latest.slice(2,4)]:[],grade});
      showRetry = state.side !== record.side && !state.end && !busy;
      const status = state.end?title(state.end):title(state.side)+(state.check?' in check':' to move');
      const history = state.history.map((san,i)=> (i%2===0?'<li>':'')+'<span>'+san+'</span>'+(i%2 || i===state.history.length-1?'</li>':'')).join('');
      root.querySelector('aside').innerHTML = '<div class="identity">'+portrait(name)+'<div><span class="tag">'+name.name+' · '+name.elo+' Elo</span><h3>'+status+'</h3></div></div>'+
        (latest?'<div class="row"><code>'+Math.ceil(state.history.length/2)+(state.history.length%2?'. ':'… ')+state.history.at(-1)+'</code><span class="rating">'+(grade?badge(grade)+' '+grade:'')+'</span></div>':'')+
        '<p role="status"></p>'+(showRetry?button('retry','Retry reply','reset',true):'')+
        (promotions.length?'<div class="group">Promote to'+promotions.map(m=>button(m,({q:'Queen',r:'Rook',b:'Bishop',n:'Knight'})[m[4]])).join('')+'</div>':'')+
        '<div class="group">'+toggle('commentary','Commentary',record.commentary)+(record.commentary?'<blockquote></blockquote>':'')+'</div>'+
        '<div class="group">'+toggle('tools','Tool activity',record.tools)+(record.tools?activity.map(a=>'<p>'+a+'</p>').join(''):'')+'</div>'+
        '<details '+(details?'open':'')+'><summary>'+icon('settings')+'Game controls '+icon('down')+'</summary><div class="options">'+
        toggle('coordinates','Coordinates',record.coordinates)+toggle('evaluation','Move evaluation',record.evaluation)+
        '<div class="two">'+button('flip','Flip','flip')+button('reset','Reset board','reset')+'</div>'+button('clear','Clear saved game','trash')+
        '<div class="history">Move history<ol>'+history+'</ol></div></div></details>'+button('back','Back to roster','back');
      const quote = root.querySelector('blockquote');
      if (quote) quote.textContent = record.observation || name.intro || '';
      const disclosure = root.querySelector('details');
      disclosure.ontoggle = () => { if (disclosure.isConnected) details = disclosure.open; };
    }
    if (hadBoard !== !!board) window.scrollTo(0,0);
    let status = message || (!locksOK && connected ? locksMessage : '');
    if (showRetry) status = (status || 'Reply pending.')+' '+retryCharge;
    root.querySelector('[role=status]').textContent = status;
    const attr = focus.action?'data-action':focus.agent?'data-agent':null;
    if (attr) root.querySelector('['+attr+'="'+CSS.escape(focus.action || focus.agent)+'"]')?.focus({preventScroll:true});
  }
  function write(fn,clearInvalid=false) {
    if (!connected || !live || busy || (!storageOK && !clearInvalid)) return;
    const version = generation;
    operation = writeLocked(fn,clearInvalid,version);
    return operation;
  }
  async function writeLocked(fn,clearInvalid,version) {
    const expectedInvalid = invalidBytes;
    const expected = record;
    busy = true;
    try {
      if (!navigator.locks) throw new GameNotice(locksMessage);
      let entered = false;
      try {
        await navigator.locks.request(storage.key,{mode:'exclusive',ifAvailable:true},async lock=>{
          entered = true;
          if (!live || !connected || generation !== version) return;
          if (!lock) throw new GameNotice('Another tab is using this game.');
          const current = clearInvalid ? localStorage.getItem(storage.key) === expectedInvalid : same(storage.load(),expected);
          if (!current) { reload(); resetSelection(); throw new GameNotice('The saved game changed. Review it and try again.'); }
          message = '';
          await fn();
        });
      } catch (e) { if (!entered) { locksOK = false; playing = false; throw new GameNotice(locksMessage); } throw e; }
    } catch (e) { message = e instanceof GameNotice ? e.message : 'Could not access the saved game on this device.'; }
    finally { busy = false; draw(); }
  }
  async function reply() {
    const version = generation, snapshot = record, controller = turn = new AbortController();
    const timer = setTimeout(()=>controller.abort(),315000);
    activity = []; message = profile().name+' is thinking…'; draw();
    try {
      let response;
      try {
        response = await fetch('./agent/'+snapshot.agentId+'/move',{
          method:'POST', redirect:'error', headers:{'Content-Type':'application/json'},
          body:JSON.stringify({moves:snapshot.moves}), signal:controller.signal
        });
      } catch (error) {
        if (!controller.signal.aborted) check();
        throw error;
      }
      if (!response.ok && !controller.signal.aborted) check();
      const result = await readReply(response,event=>{
        if (!controller.signal.aborted) { activity.push(event.tool+' · '+event.status); draw(); }
      },controller.signal,check);
      if (!live || !playing || turn !== controller || controller.signal.aborted) return;
      if (result.event !== 'result') {
        message = providerFailures.get(result.category) ?? 'Reply unavailable.';
        return;
      }
      if (!same(storage.load(),record) || record.gameId !== snapshot.gameId || !same(record.moves,snapshot.moves)) { reload(); throw Error(); }
      if (!position().legal.includes(result.move)) throw Error();
      try { save({...record,moves:[...record.moves,result.move],observation:result.about}); }
      catch { message = 'Could not save the reply on this device.'; return; }
      message = '';
    } catch {
      if (live && version === generation && turn === controller && playing) message = 'Reply unavailable.';
    } finally { clearTimeout(timer); controller.abort(); if (turn===controller) turn = null; }
  }
  function human(move) {
    write(async ()=>{
      const state = position();
      if (state.side !== record.side || !state.legal.includes(move)) return;
      save({...record,moves:[...record.moves,move]}); resetSelection();
      if (!position().end) await reply();
    });
  }
  function square(key) {
    if (busy || !playing) return;
    const state = position();
    if (state.side !== record.side || state.end) return;
    const moves = state.legal.filter(m=>selected && m.startsWith(selected+key));
    if (moves.length === 1) return human(moves[0]);
    promotions = moves;
    if (!moves.length) selected = key !== selected && state.legal.some(m=>m.startsWith(key)) ? key : null;
    draw();
  }
  function preference(id) {
    if (id === 'flip') return {...record,orientation:other(record.orientation)};
    if (['coordinates','evaluation','commentary','tools'].includes(id)) return {...record,[id]:!record[id]};
  }
  function invalidate() { generation++; turn?.abort(); }
  async function click(event) {
    const card = event.target.closest('[data-agent]');
    if (card) { active = profiles.find(p=>p.id === card.dataset.agent); draw(); return; }
    const id = event.target.closest('[data-action]')?.dataset.action;
    if (!id || !connected) return;
    if (id === 'back') { invalidate(); playing = false; message = ''; resetSelection(); draw(); return; }
    if (id === 'resume') { invalidate(); reload(); playing = !!record; message = ''; resetSelection(); draw(); return; }
    if (busy && !turn) return;
    if (id === 'start') {
      const opponent = active, playerSide = side;
      if (record && !confirm('Replace your saved game against '+profile().name+' with a new game against '+opponent.name+'?')) return;
      return write(async ()=>{
        save({gameId:crypto.randomUUID(),agentId:opponent.id,side:playerSide,moves:[],observation:'',orientation:playerSide,coordinates:true,evaluation:true,commentary:true,tools:true});
        playing = true; activity = []; details = false; resetSelection();
        if (playerSide === 'black') await reply();
      });
    }
    if ((id === 'clear' || id === 'reset') && !confirm(id==='clear'?'Clear this saved game and its preferences?':'Reset this game to the starting position?')) return;
    if (busy) {
      if (turn.signal.aborted) return;
      if (id === 'reset' || id === 'clear') {
        invalidate();
        const version = generation;
        await operation;
        if (generation !== version || !live || !connected || !playing) return;
      } else {
        const next = preference(id);
        if (next) {
          try {
            if (!same(storage.load(),record)) {
              invalidate(); reload(); resetSelection(); message = 'The saved game changed. Review it and try again.';
            } else save(next);
          } catch { message = 'The game could not be saved on this device.'; }
          draw();
        }
        return;
      }
    }
    if (promotions.includes(id)) return human(id);
    write(async ()=>{
      if (id === 'retry') { if (!position().end && position().side !== record.side) await reply(); }
      else if (id === 'clear') { storage.clear(); reload(); side = 'white'; playing = false; activity = []; resetSelection(); }
      else if (id === 'reset') { save({...record,gameId:crypto.randomUUID(),moves:[],observation:''}); activity = []; resetSelection(); }
      else { const next = preference(id); if (next) save(next); }
    },id === 'clear' && !storageOK && invalidBytes != null);
  }
  async function check() {
    if (!navigator.onLine) return offline();
    probe?.abort();
    const controller = probe = new AbortController();
    const timer = setTimeout(()=>controller.abort(),5000);
    let match = false;
    try {
      const response = await fetch('./agents',{cache:'no-store',redirect:'error',signal:controller.signal});
      if (response.ok && response.headers.get('content-type')?.split(';')[0].trim().toLowerCase() === 'application/json') match = matchingRoster(await response.json(),profiles);
    } catch {} finally { clearTimeout(timer); }
    if (!live || probe !== controller) return;
    if (!match || controller.signal.aborted) return offline();
    if (!connected) {
      connected = true; checking = false; draw();
    }
  }
  function offline() {
    probe?.abort(); probe = null; connected = false; checking = false;
    invalidate(); playing = false; message = ''; resetSelection(); draw();
  }
  function visible() { if (!document.hidden) check(); }
  const interval = setInterval(visible,30000);
  document.addEventListener('visibilitychange',visible);
  window.addEventListener('online',check);
  window.addEventListener('offline',offline);
  function change(event) { if (event.target.matches('select')) side = event.target.value; }
  const unsubscribe = storage.subscribe(()=>{ invalidate(); message = ''; reload(); resetSelection(); activity = []; draw(); });
  root.addEventListener('click',click);
  root.addEventListener('change',change);
  reload(); draw(); check();
  return ()=>{
    clearInterval(interval); document.removeEventListener('visibilitychange',visible);
    window.removeEventListener('online',check); window.removeEventListener('offline',offline);
    live = false; turn?.abort(); probe?.abort(); evaluation?.abort(); board?.destroy(); unsubscribe();
    root.removeEventListener('click',click); root.removeEventListener('change',change);
  };
}
