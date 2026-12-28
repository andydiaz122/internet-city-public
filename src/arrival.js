// The opening. You begin where everybody begins, on a flat white page. Its one link leads outside: the camera backs
// away, the page turns out to be a sheet in the window of a house with the address 127.0.0.1, and there is a city around it.
import { Vector3 } from 'three/webgpu';
import { frontOf, smooth } from './player/camera.js';

const STYLE = `
#arrival, .arrival-sheet { position: absolute; inset: 0; background: #fff; color: #000; font: 22px/1.45 "Times New Roman", Times, serif; user-select: none; }
.arrival-sheet main { position: absolute; left: clamp(24px, 11vw, 220px); top: 50%; transform: translateY(-54%); max-width: 34em; }
.arrival-sheet h1 { font-size: clamp(46px, 7.4vw, 124px); line-height: .95; letter-spacing: -.022em; font-weight: 700; margin: 0 0 .32em -.04em; }
.arrival-sheet p { margin: 0 0 1em; }
.arrival-sheet a { color: #00e; text-decoration: underline; text-underline-offset: .12em; cursor: pointer; font-size: 1.36em; }
.arrival-sheet a:active { color: #e00; }
.arrival-sheet a:focus-visible { outline: 2px solid #000; outline-offset: 5px; }
.arrival-sheet .wait { color: #555; font-size: 1.36em; font-variant-numeric: tabular-nums; }
.arrival-sheet hr { border: 0; border-top: 1px solid #000; margin: 2.1em 0 1em; width: 100%; }
.arrival-sheet .small { font-size: 17px; color: #555; }
.arrival-sheet kbd { font: inherit; color: #000; }
@media (max-width: 620px) { .arrival-sheet { font-size: 19px; } }
`;

const make = (tag, text, className) => Object.assign(document.createElement(tag), text ? { textContent: text } : {}, className ? { className } : {});

/** The first page. `ready()` swaps the progress line for the link; `clicked` resolves when somebody follows it. */
export function createArrivalSheet(root = document.getElementById('arrival')) {
  document.head.append(make('style', STYLE));
  root.className = 'arrival-sheet';
  const main = make('main');
  const wait = make('p', 'The streets are being laid.', 'wait');
  const link = Object.assign(make('a', 'Step outside'), { href: '#', id: 'step-outside' });
  const keys = make('p', '', 'small');
  const touch = matchMedia('(pointer: coarse)').matches;
  for (const [k, what] of touch ? [['Tap', 'where you want to go.'], ['Drag', 'to look around.']] : [['W A S D', 'or a click walks.'], ['E', 'steps inside.'], ['/', 'goes to any address.']]) keys.append(make('kbd', k), ` ${what}  `);
  main.append(make('h1', 'The Internet'), make('p', 'Every site is a building. Every link is a door. Until now you have only seen it through a window.'), wait, make('hr'), keys);
  root.replaceChildren(main);
  const clicked = new Promise((ok) => link.addEventListener('click', (e) => { e.preventDefault(); ok(); }));
  const enter = (e) => { if (e.key === 'Enter' && link.isConnected) { window.removeEventListener('keydown', enter); link.click(); } };
  window.addEventListener('keydown', enter);
  return {
    root, clicked,
    progress(share, words = 'The streets are being laid.') { wait.textContent = `${words} ${Math.round(share * 100)}%`; },
    fail(message) { wait.textContent = message; },
    ready() { const p = make('p'); p.append(link); wait.replaceWith(p); },
  };
}

// Where the camera is after `t` seconds: height in metres, yaw 0 looks north and grows to the left, so the picture sweeps
// from the house over the library and the big screen to the open street. It rises early, over the lamp on this corner.
const S = Math.PI;
const PATH = [
  { t: 2.1, p: [-14.8, 2.6, 14.9], yaw: S + 0.16, pitch: 0.05, fov: 50 },
  { t: 3.3, p: [-12.6, 5.9, 12.6], yaw: S * 0.86, pitch: -0.06, fov: 52 },
  { t: 4.4, p: [-9.4, 6.4, 11.6], yaw: S * 0.66, pitch: -0.05, fov: 54 },
  { t: 6.4, p: [-3.2, 6.6, 17.4], yaw: S * 0.2, pitch: -0.14, fov: 55 },
  { t: 8.4, p: [0.2, 6.0, 20.6], yaw: 0.12, pitch: -0.13, fov: 53 },
];
/** When the link on the square starts to be painted: the camera has just turned toward it. */
export const PAINT_AT = 4.6;

/** Camera path from the page in the window out over the square. Returns { duration, at(seconds) -> pose }. */
export function openingShot(pane, aspect, quaternionOf) {
  const start = frontOf(pane, aspect, { fill: 1, room: 2.2, shift: 0 });
  const out = new Vector3().setFromMatrixColumn(pane.matrix, 2);
  const keys = [{ t: 0, p: start.position.toArray(), yaw: Math.atan2(out.x, out.z), pitch: 0, fov: start.fov }, ...PATH];
  if (keys[0].yaw < 1) keys[0].yaw += 2 * S;
  const channels = ['x', 'y', 'z', 'yaw', 'pitch', 'fov'];
  const rows = keys.map((k) => ({ t: k.t, x: k.p[0], y: k.p[1], z: k.p[2], yaw: k.yaw, pitch: k.pitch, fov: k.fov }));
  // Speeds at the keys (monotone cubic), standing still at the first one so that the start is felt.
  const speed = Object.fromEntries(channels.map((c) => [c, rows.map((r, i) => {
    if (i === 0 || i === rows.length - 1) return 0;
    const a = (r[c] - rows[i - 1][c]) / (r.t - rows[i - 1].t), b = (rows[i + 1][c] - r[c]) / (rows[i + 1].t - r.t);
    return a * b <= 0 ? 0 : (2 * a * b) / (a + b);
  })]));
  const duration = rows.at(-1).t;
  return {
    duration,
    at(seconds) {
      const t = duration * easeEnds(Math.min(1, seconds / duration));
      let i = 0;
      while (i < rows.length - 2 && t > rows[i + 1].t) i++;
      const a = rows[i], b = rows[i + 1], h = b.t - a.t, k = (t - a.t) / h;
      const v = Object.fromEntries(channels.map((c) => {
        const k2 = k * k, k3 = k2 * k;
        return [c, a[c] * (2 * k3 - 3 * k2 + 1) + speed[c][i] * h * (k3 - 2 * k2 + k) + b[c] * (-2 * k3 + 3 * k2) + speed[c][i + 1] * h * (k3 - k2)];
      }));
      return { position: new Vector3(v.x, v.y, v.z), quaternion: quaternionOf(v.yaw, v.pitch), fov: v.fov };
    },
  };
}
const easeEnds = (t) => t * 0.62 + smooth(t) * 0.38;
