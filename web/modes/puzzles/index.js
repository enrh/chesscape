import {icon} from '../../ui.js';
import {badge,pieceNames} from '../../board.js';
import {attempt,choosePuzzle,difficulties,position,restorePosition} from './game.js';

const corpus = await fetch(new URL('../../puzzles.json',import.meta.url)).then(r=>r.json()).catch(()=>null);
const button = (action,label,glyph,style='',disabled=false)=>
  `<button class="button ${style}" data-action="${action}" ${disabled?'disabled':''}>${glyph?icon(glyph):''}${label}</button>`;
const toggle = (name,label,on)=>`<div class="row"><span>${label}</span><button class="switch ${on?'on':''}" role="switch" aria-label="${label}" aria-checked="${on}" data-action="${name}"><span>${on?'On':'Off'}</span></button></div>`;
const first = ()=>({difficulty:500,id:'haGiN',accepted:[],solved:false,orientation:'white',coordinates:true,evaluation:true});

export function mount(root,{createBoard,replay,storage,analyze}) {
  if (!corpus) {
    root.textContent='Puzzle data unavailable. Reload to try again.';
    return ()=>root.replaceChildren();
  }
  root.innerHTML='<div class="play puzzles"><div class="board"></div><aside></aside></div><span class="screen-reader" role="status"></span>';
  const panel=root.querySelector('aside'), live=root.querySelector('[role=status]');
  const board=createBoard(root.querySelector('.board'),activate);
  let state,puzzle,game,selected,promotion,message,grade,request,blocked,warning;
  let preview, replyTimer;
  function resetView() {
    clearTimeout(replyTimer);
    preview=null;
    request?.abort();
    selected=promotion=grade=null;
    message='';
  }
  function save() {
    if (blocked) return;
    try {storage.save(state); warning='';}
    catch {warning='Could not save activity. You can keep playing in this tab.';}
  }
  function restore() {
    resetView();
    warning=''; blocked=false;
    try {
      state=storage.load() ?? first();
      puzzle=corpus.find(p=>p.id===state.id);
      game=restorePosition(puzzle,state,replay);
    } catch (error) {
      blocked=error.name!=='SecurityError';
      warning=blocked?'Saved activity could not be restored. Clear saved activity to resume saving.':'Storage unavailable. You can play in this tab.';
      state=first();
      puzzle=corpus.find(p=>p.id===state.id);
      game=position(puzzle,[],replay);
    }
    evaluate();
    render();
  }
  function evaluate() {
    request?.abort();
    grade=null;
    if (preview || !state.evaluation || !state.accepted.length) return;
    const job=request=new AbortController();
    analyze(puzzle.fen,[puzzle.moves[0],...state.accepted],job.signal).catch(()=>null).then(value=>{
      if (job.signal.aborted) return;
      grade=value;
      render();
    });
  }
  function restart(next=false) {
    resetView();
    if(next) puzzle=choosePuzzle(corpus,state.difficulty,puzzle.id);
    game=position(puzzle,[],replay);
    Object.assign(state,{id:puzzle.id,accepted:[],solved:false});
    if(next) state.orientation=game.side;
  }
  function commit(uci) {
    const result=attempt(puzzle,state.accepted,uci,replay);
    selected=promotion=null;
    if (!result) message='Try again. Find another move.';
    else {
      if (result.solverGame!==result.game && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
        preview={game:result.solverGame,uci};
        replyTimer=setTimeout(()=>{
          preview=null;
          evaluate();
          render();
        },200);
      }
      game=result.game;
      state.accepted=result.accepted;
      state.solved=result.solved;
      message=state.solved?'':'Correct. Find the next move.';
      save();
      evaluate();
    }
    render();
  }
  function activate(square) {
    if(preview || state.solved || promotion) return;
    const choices=game.legal.filter(m=>selected && m.startsWith(selected+square));
    if(choices.length===1) return commit(choices[0]);
    if(choices.length>1) {
      promotion=choices;
      render();
      panel.querySelector('[data-action^="promote-"]').focus();
      return;
    }
    selected=selected!==square && game.legal.some(m=>m.startsWith(square))?square:null;
    render();
  }
  function render() {
    const focus=panel.contains(document.activeElement) && document.activeElement.dataset.action;
    const open=[...panel.querySelectorAll('details')].map(d=>d.open);
    const latest=preview?.uci ?? state.accepted.at(-1) ?? puzzle.moves[0];
    board.render({...state,pieces:(preview?.game ?? game).pieces,selected,last:[latest.slice(0,2),latest.slice(2,4)],grade,
      legal:game.legal.filter(m=>selected && m.startsWith(selected)).map(m=>m.slice(2,4))});
    const side=puzzle.fen.split(' ')[1]==='b'?'White':'Black';
    const mate=puzzle.themes.find(t=>/^mateIn[1-5]$/.test(t));
    const goal=mate?'Mate in '+['','one','two','three','four','five'][Number(mate.at(-1))-Math.floor(state.accepted.length/2)]:'Find the best continuation';
    const heading=state.solved?(game.end==='checkmate'?'Checkmate':'Puzzle solved'):goal;
    const count=Math.ceil(state.accepted.length/2);
    const moveNumber=Number(game.fen.split(' ')[5])-(game.side==='white'?1:0);
    const finalMove=moveNumber+(game.side==='white'?'... ':'. ')+game.history.at(-1);
    const countText=['','one','two','three','four','five','six','seven','eight'][count];
    const copy=state.solved?'Solved in '+countText+(count===1?' move.':' moves.'):preview?'Opponent to move.':side+' to move. '+(mate?'Find the finishing move.':'Play the strongest line.');
    panel.innerHTML=`<div><span class="tag">Puzzle <span class="puzzle-id">${puzzle.id}</span></span><h3>${heading}</h3><p>${copy}</p></div>
      ${state.solved?'<div class="row"><span>Your move</span><code>'+finalMove+'</code></div>':''}
      ${message && !preview?'<p class="feedback '+(message.startsWith('Try')?'error':'success')+'">'+icon(message.startsWith('Try')?'cross':'check')+message+'</p>':''}
      ${grade?'<div class="row"><span>Last move</span><span class="rating">'+badge(grade)+' '+grade+'</span></div>':''}
      ${warning?'<p role="alert">'+warning+'</p>':''}
      ${promotion?'<div class="group"><h3>Choose promotion</h3>'+promotion.map(m=>button('promote-'+m,pieceNames[m[4]])).join('')+button('cancel','Cancel')+'</div>':''}
      <label class="row">Difficulty<select class="button" data-action="difficulty">${difficulties.map(n=>`<option value="${n}" ${state.difficulty===n?'selected':''}>${n} Elo</option>`).join('')}</select></label>
      ${button('next','Next puzzle','arrow','primary',!state.solved)}${button('restart','Restart puzzle','reset')}
      <details><summary>${icon('book')} Solution rules ${icon('down')}</summary><p>The first move is on the board. Follow the puzzle line or deliver any legal immediate mate.</p></details>
      <details><summary>${icon('settings')} Board options ${icon('down')}</summary><div class="options">${button('flip','Flip board','flip')}${toggle('coordinates','Coordinates',state.coordinates)}${toggle('evaluation','Move evaluation',state.evaluation)}${button('clear','Clear saved activity','trash','quiet')}</div></details>`;
    const status=[heading,copy,message,selected && selected+' selected.',grade,warning].filter(Boolean).join(' ');
    if(live.textContent!==status) live.textContent=status;
    panel.querySelectorAll('details').forEach((d,i)=>d.open=!!open[i]);
    if(focus) panel.querySelector('[data-action="'+focus+'"]')?.focus({preventScroll:true});
  }
  panel.onchange=event=>{
    if(event.target.dataset.action!=='difficulty') return;
    state.difficulty=Number(event.target.value);
    restart(true); save(); render();
  };
  panel.onclick=event=>{
    const action=event.target.closest('button')?.dataset.action;
    if (!action) return;
    if(action.startsWith('promote-') && promotion?.includes(action.slice(8))) return commit(action.slice(8));
    if(action==='clear') {
      try {storage.clear(); restore();} catch {warning='Could not clear saved activity.'; render();}
      return;
    }
    if(action==='cancel') promotion=null;
    if(action==='next' && state.solved) restart(true);
    if(action==='restart') restart();
    if(action==='flip') state.orientation=state.orientation==='white'?'black':'white';
    if(action==='coordinates') state.coordinates=!state.coordinates;
    if(action==='evaluation') {state.evaluation=!state.evaluation; evaluate();}
    save(); render();
  };
  const unsubscribe=storage.subscribe(restore);
  restore();
  return ()=>{resetView(); unsubscribe(); board.destroy(); root.replaceChildren();};
}
