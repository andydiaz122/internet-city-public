// Signs on posts: the enamel street names at the corners, and the fingerpost in the middle of the square.
import { Vector3 } from 'three/webgpu';
import { turned } from '../../geometry/shapes.js';
import { linear } from '../../geometry/colour.js';
import { ARMS } from '../plan.js';
import { Prefab, remember, stamp } from './prefab.js';
import { facets, roundedRect, slab } from './sheet.js';
import { BOTTLE, CREAM, INK, enamel, fitted, line } from './lettering.js';
import { fallenLeaves, stickers } from './smallthings.js';
import { random } from '../../geometry/random.js';

const PAINT = linear('#22302b');

// ---- Street names --------------------------------------------------------------------------------------------
const BLADE = { w: 0.98, h: 0.235 };

function signpost(b) {
  const iron = (g, o = {}) => b.add('metal_painted', g, { tint: PAINT, ...o });
  iron(turned([[0.13, 0], [0.13, 0.03], [0.105, 0.045], [0.08, 0.08], [0.075, 0.3], [0.082, 0.32], [0.082, 0.345], [0.05, 0.38], [0.038, 0.42],
    [0.036, 3.2], [0.048, 3.215], [0.048, 3.235], [0.03, 3.25], [0.022, 3.28], [0.042, 3.315], [0.045, 3.34], [0.03, 3.375], [0.008, 3.395],
    [0, 3.42]], 16), { grime: 0.08 });
  for (const y of [2.62, 2.79, 2.9, 3.07]) iron(turned([[0.037, -0.018], [0.047, -0.014], [0.047, 0.014], [0.037, 0.018]], 12), { y });
}

function blade(b) {
  b.add('metal_painted', slab(roundedRect(BLADE.w + 0.016, BLADE.h + 0.016, 0.024, 3), { depth: 0.016, bevel: 0.004 }), { tint: linear('#18211d') });
  for (const x of [-0.44, 0.44]) for (const s of [1, -1]) b.add('chrome', turned([[0.009, 0], [0.007, 0.004], [0, 0.005]], 8),
    { x, y: 0, z: s * 0.0095, rx: (s * Math.PI) / 2, tint: [0.7, 0.66, 0.6], grime: 0.6 });
}

function nameplate(ctx, big, small) {
  return stamp(ctx, `street ${big}`, { width: BLADE.w, height: BLADE.h, sharpness: 420 }, (g, w, h) => {
    enamel(g, w, h, { radius: 2, border: 0.45, gap: 1.1, chips: random(`enamel ${big}`) });
    const size = fitted(g, big, w / 2, h * 0.42, w - 14, 12.5, { colour: CREAM, weight: '600', spacing: 0.01 });
    if (size) line(g, small, w / 2, h * 0.8, 3.1, { colour: '#cdc3a3', spacing: 0.04 });
  });
}

export function buildStreetsign(b, item, ctx, rng) {
  remember(ctx, 'signpost', () => new Prefab(signpost)).place(b);
  const plate = remember(ctx, 'sign blade', () => new Prefab(blade));
  const hang = (y, ry, big, small) => {
    const c = b.at({ y, ry }).at({ x: 0.055 + BLADE.w / 2 });
    plate.place(c);
    const sign = nameplate(ctx, big, small);
    sign.add(c, { z: 0.0092 }); sign.add(c, { z: -0.0092, ry: Math.PI });
  };
  const arm = ARMS[item.arm];
  hang(2.985, 0, item.text || arm.name, arm.line);
  hang(2.705, Math.PI / 2 + 0.03, 'X Square', 'All streets start here');
  stickers(b, ctx, rng, { radius: 0.0372, low: 1.1, high: 1.7, chance: 1 });
  // A flyer with strips to tear off, taped where everybody passes.
  stamp(ctx, 'lost password', { width: 0.105, height: 0.16, sharpness: 900 }, (g, w, h) => {
    g.fillStyle = '#ece6d6'; g.fillRect(0, 0, w, h);
    line(g, 'LOST', w / 2, 1.7, 2.3, { font: 'Impact, sans-serif', weight: '' });
    line(g, 'password', w / 2, 3.9, 1.7, { font: '"American Typewriter", serif' });
    g.strokeStyle = INK; g.lineWidth = 0.12; g.strokeRect(1.6, 5.2, w - 3.2, 3); line(g, '********', w / 2, 7.1, 1.9, { font: 'Menlo, monospace' });
    line(g, 'Eight characters, one capital.', w / 2, 9.2, 0.68); line(g, 'Answers to the name of my first pet.', w / 2, 10.2, 0.6);
    g.lineWidth = 0.06;
    for (let i = 0; i < 7; i++) {
      const x = (i * w) / 7;
      if (i === 2 || i === 5) { g.clearRect(x, 11.4, w / 7, 5); continue; } g.strokeRect(x, 11.4, w / 7, 5);
      g.save();
      g.translate(x + w / 14, 13.6);
      g.rotate(-Math.PI / 2);
      line(g, 'reset me', 0, 0, 0.8);
      g.restore();
    }
  }).wrap(b, 0.0385, { y: 1.42, ry: 0.25, grime: 0.1 });
  fallenLeaves(b, rng, 4, (u, v) => { const a = u * 6.28, r = 0.15 + v * 0.16; return { x: Math.sin(a) * r, y: 0.006, z: Math.cos(a) * r }; });
  return { obstacle: { w: 0.28, d: 0.28 } };
}

// ---- Fingerpost ----------------------------------------------------------------------------------------------
const FINGER = { w: 1.2, h: 0.21 };
// Round trips measured on foot, in the unit the city thinks in.
const TIMES = { timeline: '31 ms', com: '24 ms', org: '27 ms', localhost: '0 ms' };

const fingerShape = () => { const x = FINGER.w / 2, y = FINGER.h / 2; return [[-x, -y], [x - 0.09, -y], [x, 0], [x - 0.09, y], [-x, y]]; };

function fingerpost(b) {
  const iron = (g, o = {}) => b.add('metal_painted', g, { tint: PAINT, ...o });
  iron(facets([[0.205, 0], [0.205, 0.05], [0.178, 0.078], [0.13, 0.102]], 8), { ry: Math.PI / 8, grime: 0.35 });
  iron(turned([[0.15, 0.1], [0.12, 0.14], [0.11, 0.5], [0.122, 0.525], [0.122, 0.56], [0.09, 0.6], [0.066, 0.66], [0.06, 0.74], [0.05, 3.5],
    [0.066, 3.52], [0.066, 3.55], [0.04, 3.575], [0.03, 3.62], [0.074, 3.68], [0.09, 3.74], [0.078, 3.8], [0.04, 3.84], [0.014, 3.87], [0.01, 3.93],
    [0, 3.96]], 18));
  for (const y of [2.42, 2.66, 2.9, 3.14, 3.38]) iron(turned([[0.052, -0.014], [0.064, -0.01], [0.064, 0.01], [0.052, 0.014]], 14), { y });
}

export function buildFingerpost(b, item, ctx, rng) {
  remember(ctx, 'fingerpost', () => new Prefab(fingerpost)).place(b);
  const finger = remember(ctx, 'finger', () => slab(fingerShape(), { depth: 0.03, bevel: 0.005 }));
  const x = new Vector3().setFromMatrixColumn(item.matrix, 0), z = new Vector3().setFromMatrixColumn(item.matrix, 2);
  ['timeline', 'com', 'org', 'localhost'].forEach((id, i) => {
    const arm = ARMS[id], lx = arm.dir.dot(x), lz = arm.dir.dot(z); // which way the street lies, as the post sees it
    const c = b.at({ y: 3.26 - i * 0.24, ry: Math.atan2(-lz, lx) }).at({ x: FINGER.w / 2 + 0.03 });
    c.add('wood_painted', finger, { tint: linear('#e9e1cb'), grime: 0.1 });
    for (const [side, ry] of [['front', 0], ['back', Math.PI]]) {
      stamp(ctx, `finger ${id} ${side}`, { width: FINGER.w, height: FINGER.h, sharpness: 380 }, (g, w, h) => {
        const back = side === 'back', put = (text, from, to, high, o) => fitted(g, text, back ? w - (from + to) / 2 : (from + to) / 2, h / 2 + 0.3,
          to - from, high, { weight: '700', ...o });
        g.strokeStyle = BOTTLE; g.lineWidth = 0.5; g.beginPath();
        const pts = [[-1, 1], [w - 9.4, 1], [w - 1.2, h / 2], [w - 9.4, h - 1], [-1, h - 1]].map(([px, py]) => [back ? w - px : px, py]);
        pts.forEach((p, k) => (k ? g.lineTo(...p) : g.moveTo(...p))); g.stroke();
        put(arm.name, 5, 82, 14, { colour: BOTTLE }); put(TIMES[id], 88, 109, 8.4, { colour: '#7d2a1c' });
      }).add(c, { z: ry ? -0.0155 : 0.0155, ry });
    }
  });
  stamp(ctx, 'fingerpost ring', { width: 0.3, height: 0.1, sharpness: 600 }, (g, w, h) => {
    enamel(g, w, h, { radius: 1, border: 0.22, gap: 0.6 });
    line(g, 'X SQUARE', w / 2, 4.2, 3.4, { colour: CREAM, weight: '600', spacing: 0.08 });
    line(g, 'you are here', w / 2, 7.4, 1.6, { colour: '#cdc3a3' });
  }).wrap(b, 0.0585, { y: 1.62 });
  fallenLeaves(b, rng, 7, (u, v) => { const a = u * 6.28, r = 0.22 + v * 0.3; return { x: Math.sin(a) * r, y: 0.006, z: Math.cos(a) * r }; });
  return { obstacle: { w: 0.42, d: 0.42 } };
}
