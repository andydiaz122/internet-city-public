// One shop window with a page from the private browser in it, without the rest of the city.
//   ?url=https://news.ycombinator.com/&w=1280&h=800&steady=5000 (ms after which a connection counts as good)
import { createStream } from '../../stream.js';

const asked = new URLSearchParams(location.search), form = document.forms[0], pane = document.getElementById('window'), state = document.getElementById('state');
const { url: field, back, forward, reload, inside, tilt } = form.elements;
const width = Number(asked.get('w')) || 1280, height = Number(asked.get('h')) || 800, steady = Number(asked.get('steady')) || undefined;
let stream = null, active = false, slanted = true;

/** Fits the page into the window, seen from the side (where its near edge is taller) or from the front. */
function place() {
  const { clientWidth, clientHeight } = pane.parentElement, scale = Math.min((clientWidth * 0.92) / width, (clientHeight * (slanted ? 0.86 : 0.98)) / height);
  Object.assign(pane.style, { width: `${width}px`, height: `${height}px`, transform: `${slanted ? 'rotateY(-13deg) rotateX(3deg) ' : ''}scale(${scale}) translate(-50%, -50%)` });
}

function show(info) {
  const { url, title, loading, canGoBack, canGoForward, message, blocked, link } = info;
  if (document.activeElement !== field) field.value = url;
  back.disabled = !canGoBack;
  forward.disabled = !canGoForward;
  document.title = title || 'The private browser';
  state.textContent = link || message || blocked?.message || `${info.state}${loading ? ', loading' : ''}: ${title || url}`;
}

function step(on) {
  active = on;
  inside.textContent = on ? 'Step outside' : 'Step inside';
  stream?.setActive(on);
}

async function open(url) {
  stream?.close();
  stream = createStream({ url, width, height, steady });
  window.demo.stream = stream;
  pane.replaceChildren(stream.element);
  stream.onInfo((info) => { window.demo.infos.push(info); show(info); });
  show(stream.info);
  try { await stream.ready; step(true); } catch (error) { state.textContent = error.message; }
}

window.demo = { stream: null, infos: [], open, step, createStream }; // for the browser checks
form.addEventListener('submit', (e) => {
  e.preventDefault();
  const url = /^[a-z]+:/i.test(field.value) ? field.value : `https://${field.value}`;
  if (stream && stream.info.state !== 'failed') { stream.navigate(url); step(true); } else open(url);
});
back.addEventListener('click', () => stream?.back());
forward.addEventListener('click', () => stream?.forward());
reload.addEventListener('click', () => stream?.reload());
inside.addEventListener('click', () => step(!active));
tilt.addEventListener('click', () => { slanted = !slanted; tilt.textContent = slanted ? 'From the front' : 'From the side'; place(); });
addEventListener('keydown', (e) => { if (e.key === 'Escape') step(false); });
addEventListener('resize', place);
place();
if (asked.get('url')) open(asked.get('url'));
