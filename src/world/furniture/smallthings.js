// The things nobody planned: stickers, leaves, a cup somebody left, a cable.
import { tube, turned } from '../../geometry/shapes.js';
import { linear } from '../../geometry/colour.js';
import { Cards, v3 } from '../trees/cards.js';
import { Prefab, remember, stamp } from './prefab.js';
import { INK, line } from './lettering.js';
import { lerp, spread } from './sheet.js';

const PAPER = '#e9e3d2';
const STICKERS = [
  ['404', { width: 0.1, height: 0.07 }, (g, w, h) => {
    g.fillStyle = '#d9b13c';
    g.beginPath();
    g.roundRect(0, 0, w, h, 0.8);
    g.fill();
    line(g, '404', w / 2, h / 2 - 0.5, 4.6, { font: 'Rockwell, serif', weight: '700' });
    line(g, 'post not found', w / 2, h - 1.1, 1.15);
  }],
  ['ping', { width: 0.075, height: 0.075 }, (g, w, h) => {
    g.fillStyle = '#b8402c';
    g.beginPath();
    g.arc(w / 2, h / 2, w / 2, 0, 7);
    g.fill();
    line(g, 'ping?', w / 2, h / 2 + 0.1, 2.6, { font: 'Futura, sans-serif', weight: '700', colour: '#f6ead2' });
  }],
  ['brb', { width: 0.13, height: 0.045 }, (g, w, h) => {
    g.fillStyle = '#1b1b1a';
    g.fillRect(0, 0, w, h);
    line(g, 'BE RIGHT BACK', w / 2, h / 2 + 0.1, 1.5, { font: '"American Typewriter", serif', colour: '#efe6cf' });
  }],
  ['cat', { width: 0.085, height: 0.1 }, (g, w, h) => {
    g.fillStyle = PAPER; g.beginPath(); g.roundRect(0, 0, w, h, 1); g.fill();
    g.fillStyle = INK;
    g.beginPath();
    g.moveTo(2, 2.2);
    g.lineTo(3, 4);
    g.lineTo(5.5, 4);
    g.lineTo(6.5, 2.2);
    g.lineTo(6.9, 5.4);
    g.quadraticCurveTo(4.2, 8.6, 1.6, 5.4);
    g.fill();
    g.fillStyle = PAPER; for (const x of [3.2, 5.3]) { g.beginPath(); g.arc(x, 5.3, 0.4, 0, 7); g.fill(); }
    line(g, 'was here', w / 2, h - 1, 1.2);
  }],
  ['wifi', { width: 0.11, height: 0.08 }, (g, w, h) => {
    g.fillStyle = '#5d7f79';
    g.fillRect(0, 0, w, h);
    line(g, 'FREE WIFI', w / 2, 3, 1.95, { font: 'Futura, sans-serif', weight: '700', colour: '#f3ecd9' });
    line(g, 'in 2009', w / 2, 5.7, 1.5, { colour: '#f3ecd9' });
  }],
];

/** One to three stickers round a post, or on a flat plate when `radius` is missing. A tapering post gives its radius as a
 *  function of the height. */
export function stickers(b, ctx, rng, { radius, low, high, width = 0, z = 0, chance = 0.75 }) {
  if (!rng.chance(chance)) return;
  const count = rng.int(1, 3), first = rng.int(0, STICKERS.length - 1), step = rng.int(1, 2);
  for (let i = 0; i < count; i++) {
    const [key, size, draw] = STICKERS[(first + i * step) % STICKERS.length];
    const s = stamp(ctx, `sticker ${key}`, { ...size, sharpness: 520 }, draw), grime = rng.range(0.1, 0.5), y = rng.range(low, high);
    const round = typeof radius === 'function' ? radius(y - size.height / 2) : radius;
    if (round) s.wrap(b, round + 0.0005 + i * 0.0005, { y, ry: rng.range(-2.6, 2.6), grime });
    else s.add(b, { x: rng.range(-width / 2, width / 2), y, z: z + 0.001 + i * 0.0004, rz: rng.range(-0.25, 0.25), grime });
  }
}

/** Ginkgo leaves that came to rest on something, the same ones the trees drop: at(u, v) names the place of one (u, v random 0..1). */
export function fallenLeaves(b, rng, count, at) {
  const leaves = new Cards();
  for (let i = 0; i < count; i++) {
    const p = at(rng(), rng());
    if (!p) continue;
    leaves.leaf({
      at: v3(p.x, p.y + rng.range(0.001, 0.007), p.z), heading: rng.range(0, 6.283), size: rng.range(0.07, 0.108),
      kind: rng(), pick: rng.int(0, 3), slope: (p.slope ?? 0) + rng.range(-0.1, 0.12),
      dry: rng.chance(0.35) ? rng.range(0.4, 1) : rng.range(0, 0.25), green: rng.chance(0.15) ? 0.6 : rng.range(0, 0.15),
      curl: rng.chance(0.6) ? rng.range(0.1, 0.5) : 0,
    });
  }
  if (leaves.triangles) b.add('leaf_litter', leaves.build());
}

/** Paper cup, lid on, forgotten. */
export function coffeeCup(b, ctx, place) {
  const c = b.at(place);
  remember(ctx, 'cup', () => new Prefab((p) => {
    p.add('metal_painted', turned([[0.027, 0], [0.028, 0.004], [0.039, 0.098]], 11), { tint: linear('#e8e2d4') });
    p.add('rubber', turned([[0.0405, 0.096], [0.0425, 0.1], [0.041, 0.107], [0.036, 0.113], [0, 0.114]], 11), { tint: linear('#2a2522') });
    p.add('metal_painted', turned([[0.0325, 0.03], [0.0374, 0.074]], 11), { tint: linear('#a37a4e') });
  })).place(c);
  const words = stamp(ctx, 'cup sleeve', { width: 0.06, height: 0.03, sharpness: 700 }, (g, w, h) => {
    line(g, 'LOADING BAR', w / 2, 1.1, 0.95, { font: 'Futura, sans-serif', weight: '700', colour: '#3a2414' });
    g.strokeStyle = '#3a2414';
    g.lineWidth = 0.12;
    g.strokeRect(0.9, 1.9, w - 1.8, 0.55);
    g.fillStyle = '#3a2414';
    g.fillRect(0.9, 1.9, (w - 1.8) * 0.7, 0.55);
  });
  c.add(words.material, remember(ctx, 'cup words', () => words.laid((x, y) => { // the sleeve widens upward like the cup
    const r = lerp(0.0325, 0.0374, (0.023 + y) / 0.044) + 0.0008; return [Math.sin(x / r) * r, 0.053 + y, Math.cos(x / r) * r];
  }, 5)));
}

/** A length of network cable that nobody came back for. */
export function tangledCable(b, ctx, rng, place, tint = linear('#8c8f86')) {
  const path = [], turns = 3.4, wobble = [rng.range(0, 6), rng.range(0, 6)];
  for (const t of spread(0, 1, 46)) {
    const a = t * turns * Math.PI * 2, r = 0.13 + 0.05 * Math.sin(a * 0.73 + wobble[0]) + 0.03 * Math.sin(a * 2.3 + wobble[1]);
    path.push([Math.cos(a) * r * 1.25, 0.006 + 0.012 * (1 + Math.sin(a * 1.31 + wobble[1])), Math.sin(a) * r]);
  }
  const end = path.at(-1);
  path.push([end[0] + 0.1, 0.007, end[2] + 0.06], [end[0] + 0.24, 0.006, end[2] + 0.05]);
  b.at(place).add('rubber', tube(path, 0.0036, { sides: 3 }), { tint });
}
