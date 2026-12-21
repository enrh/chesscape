// Layout studies. Only the illustrated transitions are interactive.
const get = id => document.getElementById(id);
const start = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR';
const opening = start.replace('8/8/PPPPPPPP','4P3/8/PPPP1PPP');
const puzzle = '2r2rk1/p2nqppp/8/1p1b4/1P1Q4/P5P1/1B2PP1P/R4RK1';
const glyph = {k:'♚',q:'♛',r:'♜',b:'♝',n:'♞',p:'♟'};
const settings = {};
const state = {open:'normal',vision:'start',puzzles:'try',game:'failed'};
let pausedOpen='normal';
const btn = (name,action,primary=false) => '<button class="'+(primary?'main':'')+'" data-action="'+action+'">'+name+'</button>';
const title = (label,heading,info='') => '<div><span class="label">'+label+'</span><h3>'+heading+'</h3><p>'+info+'</p></div>';
const row = (label,control) => '<div class="line"><span>'+label+'</span>'+control+'</div>';
const group = (...items) => '<div class="controls">'+items.join('')+'</div>';
function draw(id,fen,last=[],mark=''){
  const ranks = fen.split('/').map(rank=>rank.replace(/[1-8]/g,n=>'.'.repeat(Number(n))));
  const squares=[];
  for(let y=0;y<8;y++) for(let x=0;x<8;x++){
    const square='abcdefgh'[x]+(8-y),piece=ranks[y][x],flip=settings[id].flip;
    const coord=settings[id].coords;
    squares.push('<div class="sq '+((y+x)%2?'dark ':'')+(last.includes(square)?'last':'')+'" data-square="'+square+'">'+
      (coord&&x===(flip?7:0)?'<small>'+(8-y)+'</small>':'')+
      (coord&&y===(flip?0:7)?'<em>'+square[0]+'</em>':'')+
      (piece==='.'?'':'<span class="'+(piece===piece.toUpperCase()?'white':'')+'">'+glyph[piece.toLowerCase()]+'</span>')+
      (mark&&square===last[1]&&settings[id].eval?'<b aria-label="Book move">▤</b>':'')+'</div>');
  }
  get(id).querySelector('.board').innerHTML=(settings[id].flip?squares.reverse():squares).join('');
}
function boardOptions(id){
  return '<details><summary>Board options</summary>'+group(btn('Flip board','flip'),btn('Coordinates · '+(settings[id].coords?'on':'off'),'coords'),...(id==='vision'?[]:[btn('Move evaluation · '+(settings[id].eval?'on':'off'),'eval')]),btn('Reset board','reset'),btn('Clear saved activity','clear'))+'</details>';
}
const panel = (id,html) => get(id).querySelector('aside').innerHTML=html+boardOptions(id);
function render(id){
 const s=state[id];
 if(id==='open'){
  const free=s==='free'||s==='restore';
  draw(id,s==='reset'?start:free?opening.replace('4P3','2P5'):opening,s==='reset'?[]:free?[pausedOpen==='reset'?'e2':'e4','c4']:['e2','e4'],!free);
  panel(id,title('Across the table',free?'Free movement':s==='reset'?'White to move':'Black to move',free?'Move any piece to an empty square.':'Standard chess rules')+
   row('Move validation',btn(free?'Off':'On',free?'restore':'free'))+
   (s==='restore'?title('Paused game','Restore the validated position?','Your turn and move history will return with it.')+group(btn('Restore game','normal',true),btn('Keep exploring','free')):
   free?'<p>Your validated game is paused.</p>':row('Last move',s==='reset'?'—':settings.open.eval?'1. e4 · Book':'1. e4')));
 }
 if(id==='vision'){
  const target=settings.vision.hits%2?'d5':'f4';
  draw(id,'8/8/8/8/8/8/8/8');
  panel(id,title('Square practice','Find the square')+'<div class="target" style="'+(target==='f4'?'background:#141414;color:white':'')+'">'+target+'</div>'+
   '<p>'+(s==='miss'?'Miss. Try the same target again.':s==='hit'?'Correct. Find the next target.':'Select the target on the board.')+'</p>'+
   row('Hits / attempts',settings.vision.hits+' / '+settings.vision.attempts)+
   row('Starting side','<select aria-label="Starting side">'+['White','Black','Random'].map(v=>'<option '+(settings.vision.side===v?'selected':'')+'>'+v+'</option>').join('')+'</select>')+group(btn('New session','session')));
 }
 if(id==='puzzles'){
  draw(id,s==='solved'?puzzle.replace('qppp','qpQp').replace('1P1Q4','1P6'):puzzle,s==='solved'?['d4','g7']:['e6','d5']);
  panel(id,title('Puzzle haGiN · White',s==='solved'?'Checkmate':'Mate in one',s==='miss'?'Try again. The position has been restored.':s==='solved'?'Solved in one move.':'Find the finishing move.')+
   row('Difficulty', '<select aria-label="Puzzle rating"><option>500 Elo</option></select>')+
   group(btn('Show miss','miss'),btn('Show solution','solved'),btn('Restart puzzle','try'))+
   '<details><summary>Solution rules</summary><p>The first recorded move is already on the board. Follow the puzzle line or deliver any legal immediate mate.</p></details>');
 }
 if(id==='game'){
  const completed=s==='done';
  draw(id,completed?opening.replace('pppppppp/8/8','pppp1ppp/8/4p3'):opening,completed?['e7','e5']:['e2','e4'],true);
  panel(id,title(currentGame+' · '+ratings[currentGame]+' Elo',completed?'White to move':s==='thinking'?'Agent is thinking':s==='failed'?'Turn interrupted':'Agent to move',s==='failed'?'Your position and history are saved. Retry requests a new reply.':completed?'1. e4 e5':'1. e4')+
  group(...(s==='thinking'?[btn('Show completed turn','done'),btn('Show interruption','failed')]:s==='failed'?[btn('Retry reply','thinking',true)]:completed?[]:[btn('Show Agent turn','thinking')]))+
  row('Commentary',btn(settings.game.comment?'On':'Off','comment'))+(settings.game.comment&&completed?'<p>“The middle is where it gets interesting!”</p>':'')+
  row('Tool activity',btn(settings.game.tools?'On':'Off','tools'))+(settings.game.tools?'<p>'+((s==='thinking'||completed)?'Example event · Legal move check completed':'No events this turn.')+'</p>':'')+
  '<a href="#connected">Back to roster</a>');
 }
}
const ratings={Pip:800,Patch:950,Kite:1100,Mica:1250,Rivet:1400,Juno:1550,Flint:1700,Nyx:1850,Sable:2000,Cipher:2150,Vesper:2300,Axiom:2400};
const names=Object.keys(ratings);
const traits=['Impulsive attacker','Inventive experimenter','Adventurous developer','Cautious defender','Practical trader','Competitive tactician','Bold attacker','Elusive counterattacker','Disciplined strategist','Methodical calculator','Patient endgame specialist','Adaptive perfectionist'];
let saved='Pip',currentGame='Pip',picked={agents:0,connected:0};
function roster(id,confirm=false){
 const i=picked[id],name=names[i];
 get(id).querySelector('.roster').innerHTML=title(id==='agents'?'API unavailable':'API connected','Opponent roster',id==='agents'?'Browse all twelve opponents. Saved games stay on this device.':'Select an opponent to view their profile.')+
 '<div class="cards">'+names.map((n,j)=>'<button class="card '+(i===j?'selected':'')+'" data-profile="'+j+'"><i aria-hidden="true">'+n.slice(0,2)+'</i><span>'+n+'<small>'+ ratings[n]+' Elo</small></span></button>').join('')+'</div>'+
 (id==='agents'?title('Profile',name,traits[i]):'');
 if(id==='connected') get(id).querySelector('aside').innerHTML=title(confirm?'Saved game':'Profile',confirm?'Replace your game?':name,confirm?'The saved game with '+saved+' will be replaced.':traits[i]+' · '+ratings[name]+' Elo')+
 (confirm?group(btn('Replace and start','replace',true),btn('Keep saved game','cancel')):group(btn('Start game','start',true),...(saved?[btn('Resume '+saved,'resume')]:[])))+
 (saved?'<p>Reconnected games resume at the saved position. A pending reply waits for Retry.</p>':'');
}
for(const id of ['open','vision','puzzles','game']){
 settings[id]={coords:id!=='vision',flip:false,eval:true,tools:false,comment:true,hits:0,attempts:0,side:'White'};
 render(id);
}
roster('agents');roster('connected');
document.addEventListener('click',e=>{
 const section=e.target.closest('section');if(!section)return;
 const id=section.id,profile=e.target.closest('[data-profile]'),square=e.target.closest('[data-square]');
 if(profile){picked[id]=Number(profile.dataset.profile);roster(id);return;}
 if(id==='vision'&&square){
  const hit=square.dataset.square===(settings.vision.hits%2?'d5':'f4');
  settings.vision.attempts++;if(hit)settings.vision.hits++;
  state.vision=hit?'hit':'miss';render(id);return;
 }
 const button=e.target.closest('[data-action]');if(!button)return;
 const a=button.dataset.action;
 if(id==='connected'){
  if((a==='start'&&saved)||a==='cancel'){roster(id,a==='start');return;}
  if(a==='replace'||a==='start'){saved=names[picked.connected];state.game='turn';}
  if(a==='resume'&&state.game==='thinking')state.game='failed';
  currentGame=saved;get('game').hidden=false;render('game');roster(id);location.hash='game';return;
 }
 if(id==='game'&&a==='clear'){
  saved=null;get('game').hidden=true;roster('connected');location.hash='connected';return;
 }
 if(['coords','flip','eval','tools','comment'].includes(a)){settings[id][a]=!settings[id][a];}
 else if(id==='vision'&&['session','reset','clear'].includes(a)){
  settings.vision.attempts=settings.vision.hits=0;
  settings.vision.side=get(id).querySelector('select').value;
  settings.vision.flip=settings.vision.side==='Black'||(settings.vision.side==='Random'&&Math.random()<.5);
  state.vision='start';
 }else if(a==='reset'||a==='clear'){state[id]={open:'reset',puzzles:'try',game:'turn'}[id];}
 else if(id==='open'&&a==='free'){
  if(state.open==='normal'||state.open==='reset')pausedOpen=state.open;
  state.open='free';
 }else if(id==='open'&&a==='normal')state.open=pausedOpen;
 else state[id]=a;
 render(id);if(['coords','flip','eval'].includes(a))get(id).querySelector('details:last-child').open=true;
});
const observer=new IntersectionObserver(entries=>{for(const entry of entries)if(entry.isIntersecting){
 const mode=['connected','game'].includes(entry.target.id)?'agents':entry.target.id;
 document.querySelectorAll('nav a').forEach(a=>a.classList.toggle('current',a.hash==='#'+mode));
}},{rootMargin:'-10% 0px -55% 0px'});
document.querySelectorAll('section').forEach(s=>observer.observe(s));
