// The window of a shop for old computers: beige boxes, deep glass screens, keyboards, floppy disks and prices nobody pays any more.
import { linear } from '../../../geometry/colour.js';
import { once, post, slab, Shape } from '../kit.js';
import { card, lit } from '../room.js';
import { many, shelf, spread, ticket, wide } from './parts.js';

const BEIGE = ['#d8cfb6', '#cfc4a6', '#dcd6c4', '#c9bb98'];
const PIXELS = 'bold {}px Verdana, sans-serif';
const PRICES = [['486 DX2', '8 MB', '1,999'], ['MODEM', '56 k', 'very loud'], ['PENTIUM', 'turbo key', '2,499'], ['MOUSE', 'ball incl.', '29']];

/** What runs on the screens. Drawn in pixels, like the originals. @type {((g:CanvasRenderingContext2D, w:number, h:number) => void)[]} */
const PROGRAMS = [
  // a desktop with a window that asks something nobody can answer
  (g, w, h) => {
    g.fillStyle = '#2f7f7c'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#c3c1ba'; g.fillRect(0, h * 0.9, w, h * 0.1); g.fillRect(w * 0.16, h * 0.24, w * 0.68, h * 0.46);
    g.fillStyle = '#46506a'; g.fillRect(w * 0.18, h * 0.265, w * 0.64, h * 0.09);
    write(g, 'Are you still there?', w * 0.5, h * 0.46, h * 0.08, '#1c1b19');
    for (const x of [0.33, 0.67]) { g.fillStyle = '#dedcd5'; g.fillRect(w * (x - 0.12), h * 0.55, w * 0.24, h * 0.1); }
    write(g, 'Yes', w * 0.33, h * 0.602, h * 0.065, '#1c1b19'); write(g, 'Yes', w * 0.67, h * 0.602, h * 0.065, '#1c1b19');
    write(g, 'Start', w * 0.09, h * 0.952, h * 0.06, '#1c1b19');
  },
  // a home page
  (g, w, h) => {
    g.fillStyle = '#e9e3cf'; g.fillRect(0, 0, w, h);
    write(g, 'WELCOME', w * 0.5, h * 0.2, h * 0.17, '#b5342a'); write(g, 'to my home page', w * 0.5, h * 0.36, h * 0.09, '#2b4a3a');
    g.fillStyle = '#b8862a'; g.fillRect(w * 0.1, h * 0.46, w * 0.8, h * 0.02);
    write(g, 'you are visitor', w * 0.5, h * 0.57, h * 0.075, '#1c1b19');
    g.fillStyle = '#15140f'; g.fillRect(w * 0.27, h * 0.65, w * 0.46, h * 0.15);
    write(g, '0004127', w * 0.5, h * 0.727, h * 0.12, '#7fd05a');
    write(g, 'best viewed standing up', w * 0.5, h * 0.9, h * 0.065, '#5a564c');
  },
  // stars that fly past while nobody types
  (g, w, h) => {
    g.fillStyle = '#050608'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#f0ede2';
    for (let i = 0; i < 46; i++) {
      const a = i * 2.4, d = ((i * 37) % 46) / 46, s = h * (0.006 + 0.02 * d);
      g.fillRect(w * 0.5 + Math.cos(a) * d * w * 0.55, h * 0.5 + Math.sin(a) * d * h * 0.55, s, s);
    }
  },
  // a modem at work
  (g, w, h) => {
    g.fillStyle = '#0c1410'; g.fillRect(0, 0, w, h);
    const lines = ['ATDT 555 0142', 'CONNECT 56000', '', 'downloading picture', '3 % . 41 min left', '', 'please do not', 'pick up the phone_'];
    lines.forEach((t, i) => write(g, t, w * 0.07, h * (0.13 + i * 0.11), h * 0.078, '#83d66a', 'left'));
  },
];

function write(g, text, x, y, size, ink, align = 'center') {
  g.textAlign = align;
  g.fillStyle = ink;
  g.font = PIXELS.replace('{}', size.toFixed(1));
  g.fillText(text, x, y);
}

/** Housing of a glass screen: the front full size, the back drawn in, as deep as it is wide. */
const housing = (w, h, d) => once('crt', [w, h, d], () => {
  const m = new Shape(), x = w / 2, k = 0.62, z = d / 2;
  const ring = (s, y0, y1, q) => [[-x * s, y0, q], [x * s, y0, q], [x * s, y1, q], [-x * s, y1, q]];
  const front = ring(1, 0, h, z), step = ring(1, 0, h, z - d * 0.3), back = ring(k, h * 0.1, h * 0.78, -z), unit = [[0, 0], [1, 0], [1, 1], [0, 1]];
  m.face(...front, [0, 0, 1], unit);
  m.face(...back, [0, 0, -1], unit);
  const sides = [[0, -1, 0], [1, 0, 0], [0, 1, 0], [-1, 0, 0]];
  for (const [a, b] of [[front, step], [step, back]]) sides.forEach((out, i) => { const j = (i + 1) % 4; m.face(a[i], a[j], b[j], b[i], out, unit); });
  return m.build();
});

export function computers(s) {
  const { b, r } = s, first = r.int(0, PROGRAMS.length - 1);
  let shown = 0;
  /** A computer standing at x, y, z: the box, the screen on top of it and what lies before it. */
  const machine = (x, y, z, k, { keyboard = true } = {}) => {
    const v = b.at({ x, y, z, s: k, ry: r.range(-0.2, 0.2) }), tint = linear(r.pick(BEIGE)), dark = [0.05, 0.048, 0.042];
    lit(v, post(0.42, 0.12, 0.4, 0.008), { tint, light: 0.78 });
    for (const [q, w, y0] of [[0.1, 0.13, 0.075], [0.1, 0.13, 0.04]]) lit(v, slab(w, 0.012, 0.006), { x: q, y: y0, z: 0.201, tint: dark });
    lit(v, slab(0.018, 0.018, 0.006), { x: -0.17, y: 0.055, z: 0.201, tint: linear('#6fbf4a'), glow: 1.4 });
    lit(v, housing(0.38, 0.33, 0.36), { y: 0.135, tint, light: 0.85 });
    lit(v, slab(0.32, 0.25, 0.006, 0.003), { y: 0.31, z: 0.181, tint: dark, light: 0.6, rough: 0.3 });
    s.ctx.signs.add(v, { width: 0.292, height: 0.222, y: 0.311, z: 0.186, sharpness: 640, lit: 1.15 }, PROGRAMS[(first + shown++) % PROGRAMS.length]);
    if (!keyboard) return;
    lit(v, slab(0.44, 0.022, 0.15, 0.006), { y: 0.014, z: 0.31, rx: 0.06, tint, light: 0.85 });
    for (let i = 0; i < 4; i++) lit(v, slab(0.4 - i * 0.012, 0.01, 0.024, 0.002), { x: -0.004, y: 0.027 + i * 0.0017, z: 0.355 - i * 0.03, rx: 0.06, tint: linear('#ece6d6'), light: 0.9 });
  };
  shelf(s, 0.86, s.z - s.d * 0.66, 0.44);
  spread(s, many(s, 0.72, 0.36), 0.36).forEach((x) => machine(x, s.y + 0.875, s.z - s.d * 0.66, r.range(0.86, 0.98), { keyboard: false }));
  spread(s, many(s, 0.95, 0.42), 0.42).forEach((x, i) => {
    machine(x, s.y, s.z - 0.52, r.range(1.02, 1.12));
    ticket(s, x + 0.36, s.y, s.z - 0.16, PRICES[(i + first) % 4], { w: 0.2, h: 0.16, ink: '#a8322a' });
  });
  // A box of floppy disks, one of them out of it.
  const x = wide(s) > 1.5 ? s.x1 - 0.3 : s.x0 + 0.2, tones = ['#2b2a27', '#a93a3a', '#d8b13f', '#3b6b58'];
  lit(b, post(0.12, 0.05, 0.16), { x, y: s.y, z: s.z - 0.2, ry: 0.3, tint: [0.4, 0.38, 0.34], light: 0.7 });
  for (let i = 0; i < 6; i++) lit(b, post(0.09, 0.09, 0.004), { x: x + 0.004 * i, y: s.y + 0.02, z: s.z - 0.25 + i * 0.017, ry: 0.3, rx: -0.12, tint: linear(tones[i % 4]), light: 0.8 });
  card(b, 'paper', 0.09, 0.03, { x: x + 0.03, y: s.y + 0.07, z: s.z - 0.143, ry: 0.3, rx: -0.12, light: 0.8 });
}
