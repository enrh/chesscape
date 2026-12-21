import {createBoard} from './board.js';
import {replay} from './rules.js';
import {createStorage} from './storage.js';
import {icon} from './ui.js';
import {analyze} from './analysis/index.js';

const profiles = await fetch('./assets/agents.json').then(response=>response.json());
const links = [...document.querySelectorAll('nav a')];
for (const link of links) link.insertAdjacentHTML('afterbegin',icon(link.hash.slice(1)));
const root = document.querySelector('#activity');
let cleanup, stylesheet, generation = 0;
async function route() {
  const token = ++generation;
  cleanup?.();
  cleanup = null;
  root.replaceChildren();
  stylesheet?.remove();
  const active = links.find(link=>link.hash === location.hash) || links[0];
  for (const link of links) {
    if (link === active) link.setAttribute('aria-current','page');
    else link.removeAttribute('aria-current');
  }
  const mode = active.hash.slice(1);
  const title = active.textContent.trim();
  document.querySelector('h1').textContent = title;
  document.title = title+' · Chesscape';
  stylesheet = Object.assign(document.createElement('link'),{rel:'stylesheet',href:'./modes/'+mode+'/style.css'});
  document.head.append(stylesheet);
  const {mount} = await import('./modes/'+mode+'/index.js');
  if (generation === token) cleanup = mount(root,{createBoard,replay,analyze,profiles,storage:createStorage(mode)});
}
window.addEventListener('hashchange',route);
route();

if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('./sw.js').then(() => navigator.serviceWorker.ready)
    .then(registration => {
      const channel = new MessageChannel();
      channel.port1.onmessage = ({data}) => {
        document.querySelector('#offline-state').textContent = data ? 'Available offline' : 'Offline download incomplete';
        channel.port1.close();
      };
      registration.active.postMessage('check-offline',[channel.port2]);
    })
    .catch(() => {});
}
