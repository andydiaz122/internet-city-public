// The interface over a still picture. Open it with: node src/ui/demo/serve.mjs   Add #door, #map, ... for a state, ?bare for nothing else, ?plain for no picture, ?touch=1 for fingers.
import { createInterface } from '../index.js';
import { BEHIND, STATES, furnish } from './states.js';
import { choices, city, createActions, face, look, sites } from './pretendWorld.js';
import { createSheet } from '../../web/sheet.js';

const query = new URLSearchParams(location.search), state = decodeURIComponent(location.hash.slice(1)) || 'walking';
const calls = [], walked = [], back = document.getElementById('city');
// The pretend page comes from another origin, like every real one: Chrome then runs it in a process of its own, and who has the keyboard is told in another order.
const ELSEWHERE = `http://${location.hostname === 'localhost' ? '127.0.0.1' : 'localhost'}:${location.port}`;
document.body.classList.toggle('bare', query.has('bare'));

let inside = null, ui = null, lying = '';
const showPage = (on) => {
  const now = JSON.stringify(on && [on.address, on.filled, on.year, on.state]);
  if (now === lying) return;
  lying = now;
  document.getElementById('page')?.remove();
  if (!on) return;
  const frame = Object.assign(document.createElement('iframe'), { id: 'page', title: 'A pretend page', src: on.state === 'ready' ? `${ELSEWHERE}/page.html` : 'about:blank' });
  frame.setAttribute('sandbox', 'allow-scripts allow-forms'); // as in src/web/pages.js: it also decides who may take the keyboard
  const h = innerHeight, w = innerWidth, tall = Math.min(h * 0.851, (w * 0.94) / 1.6);
  frame.style.cssText = on.filled ? `left:0; top:${ui.room.top}px; width:100%; height:calc(100% - ${ui.room.top}px)` : `width:${tall * 1.6}px; height:${tall}px; left:${(w - tall * 1.6) / 2}px; top:${h * 0.522 - tall / 2}px`;
  document.body.insertBefore(frame, back.nextSibling);
};
const actions = createActions(calls, {
  leave: () => ui.inside(null),
  fill: (on) => { if (inside) ui.inside({ ...inside, filled: on }); },
  year: (year) => { if (inside) ui.inside({ ...inside, year }); },
  face: (what, value) => face.act(what, value),
});
ui = createInterface({
  root: document.body.appendChild(Object.assign(document.createElement('div'), { id: 'interface' })), sites, city, choices, look, name: 'Orla', actions,
  first: state === 'first', ...(query.has('touch') ? { touch: query.get('touch') === '1' } : {}),
});
face.ui = ui;
// The world is told about pages through ui.inside: here that also shows and hides the pretend page.
const tell = ui.inside;
ui.inside = (p) => { inside = p; showPage(p); tell(p); };

// The same order as in src/main.js and src/player/input.js, so that a key means here what it means in the city.
const WALKS = new Set(['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'ShiftLeft', 'ShiftRight']);
function onKey(e) {
  if (e.key === 'Escape' && inside) { if (inside.filled) actions.fill(false); else actions.leave(); return true; }
  if (ui.key(e)) return true;
  if (ui.typing || e.metaKey || e.ctrlKey || e.altKey || e.repeat || inside) return false;
  if (e.code === 'KeyE' || e.code === 'Enter') { calls.push(['world used', e.code]); return true; }
  if (e.code === 'KeyG') { calls.push(['world waved']); return true; }
  return false;
}
window.addEventListener('keydown', (e) => {
  if (onKey(e)) { e.preventDefault(); return; }
  if (ui.typing || inside || e.metaKey || e.ctrlKey || e.altKey) return;
  if (WALKS.has(e.code)) { walked.push(e.code); e.preventDefault(); }
});
back.addEventListener('pointerdown', () => walked.push('click'));

function go(name) {
  if (!query.has('plain')) back.style.backgroundImage = `url("/behind/${BEHIND[name] || 'arrival'}.jpg")`;
  STATES[name]?.(ui);
}
for (const name of Object.keys(STATES)) document.getElementById('states').append(Object.assign(document.createElement('a'), { href: `#${name}`, textContent: name }), ' ');
window.addEventListener('hashchange', () => location.reload());
furnish(ui);
ui.show(true);
go(state);
/** What a part of the city would do: demo.card({ title, draw, … }) lays a card at the side, and it can be drawn again. */
const card = (o) => { const sheet = createSheet({ address: '', follow: (to) => calls.push(['follow', to]), closed: () => calls.push(['closed', o.title]), ...o }); ui.card(sheet.card); return sheet; };
window.demo = { ui, calls, walked, go, card, states: Object.keys(STATES), ready: true };
