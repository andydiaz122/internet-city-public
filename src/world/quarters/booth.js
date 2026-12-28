// The two things on the sunny side of the lot: the booth of the goal desk, with a number on a hook for everybody who starts, and a store of
// other people's front doors. Every one of them has been knocked on here first.
import { linear } from '../../geometry/colour.js';
import { box, tube, turned } from '../../geometry/shapes.js';
import { fitText } from '../../materials/signs.js';
import { lit } from '../shopfronts/room.js';
import { CONDENSED, SERIF, TIMBER, BATTEN } from './lot.js';
import { FLOOR, shade } from './kit.js';

const GREEN = linear('#2f4a3f'), CREAM = linear('#e9dfc8'), OCHRE = linear('#c9922e'), IRON = linear('#1f2326'), BRASS = linear('#b08d4a'), PAPER = linear('#efe9da');

/** The pane of the desk hangs `front` metres before the wall, `w` wide, from 1 m up to 1 m + `h`: the booth goes round it and never before it. */
export function goalDesk({ batch, block }, signs, { x, z, w, h }) {
  const at = batch.at({ x, y: FLOOR, z, ry: -Math.PI / 2 }), wide = w + 0.9, side = w / 2 + 0.24, top = 1 + h, green = { tint: GREEN, grime: 0.14 }, cream = { tint: CREAM, grime: 0.12 };
  at.add(TIMBER, box(wide, top + 0.2, 0.05, { base: true }), { z: 0.03, tint: shade(GREEN, 0.7), grime: 0.2 });
  for (const s of [-1, 1]) {
    at.add(TIMBER, box(0.22, top + 0.16, 0.3, { base: true, bevel: 0.02 }), { x: s * side, z: 0.16, ...green });
    at.add(TIMBER, box(0.3, 0.3, 0.38, { base: true, bevel: 0.02 }), { x: s * side, z: 0.17, ...green, grime: 0.34 });
    for (const y of [0.62, 2.3, top - 0.1]) at.add(TIMBER, box(0.26, 0.05, 0.34, { bevel: 0.015 }), { x: s * side, y, z: 0.17, ...cream });
  }
  // A counter to lean on, under the page.
  for (let i = 0, n = 16, step = w / n; i < n; i++) at.add(TIMBER, box(step - 0.012, 0.86, 0.04, { base: true, bevel: 0.006 }), { x: -w / 2 + (i + 0.5) * step, z: 0.32, tint: shade(GREEN, 0.88 + 0.07 * ((i * 5) % 4)), grime: 0.2 });
  at.add('wood_varnished', box(w + 0.1, 0.05, 0.46, { bevel: 0.014 }), { y: 0.895, z: 0.3, tint: linear('#9a6a42'), grime: 0.1 });
  at.add(TIMBER, box(w, 0.12, 0.05, { base: true }), { z: 0.34, tint: IRON, grime: 0.4 });
  block(x - 0.26, z, 0.6, wide, { top: 1 });
  bell(at.at({ x: 1.7, y: 0.92, z: 0.32 }));
  pencils(at.at({ x: -1.9, y: 0.92, z: 0.28 }));
  for (let i = 0; i < 7; i++) at.add('wood_painted', box(0.215, 0.012, 0.3, { base: true }), { x: -1.45 + ((i * 3) % 4) * 0.008, y: 0.92 + i * 0.012, z: 0.3, ry: 0.06 * ((i % 3) - 1), tint: PAPER, grime: 0.02 });
  // The name stands above the wall, so that it is read from the gate.
  at.add(TIMBER, box(wide + 0.1, 0.92, 0.1, { bevel: 0.02 }), { y: top + 0.62, z: 0.14, ...green });
  for (const y of [top + 0.17, top + 1.07]) at.add(TIMBER, box(wide + 0.24, 0.07, 0.2, { bevel: 0.02 }), { y, z: 0.15, ...cream });
  signs.add(at, { width: wide - 0.4, height: 0.74, y: top + 0.62, z: 0.2, sharpness: 110 }, (g, sw, sh) => { g.fillStyle = '#f0e6cd'; fitText(g, 'THE GOAL DESK', `700 {}px ${CONDENSED}`, sw * 0.94, sh, 0.05); g.fillText('THE GOAL DESK', sw / 2, sh * 0.56); });
  for (const s of [-1, 1]) at.add(TIMBER, tube([[s * side, top + 0.9, 0.08], [s * side, 2.6, -0.02]], 0.03, { sides: 6 }), green);
  awning(at, { wide, y: top + 0.14 });
  for (const s of [-1, 0, 1]) { // swan necks with a bulb each
    const lamp = at.at({ x: s * 1.9, y: top + 1.1, z: 0.12 });
    lamp.add('metal_painted', tube([[0, 0, 0], [0, 0.22, 0.02], [0, 0.34, 0.2], [0, 0.32, 0.42], [0, 0.22, 0.5]], 0.014, { sides: 7 }), { tint: IRON, grime: 0.1 });
    lamp.add('metal_painted', turned([[0.02, 0.1], [0.05, 0.08], [0.15, -0.02], [0.155, -0.03]], 18), { y: 0.14, z: 0.5, tint: GREEN, grime: 0.1 });
    lit(lamp, turned([[0.0001, -0.05], [0.035, -0.03], [0.04, 0.01], [0.0001, 0.03]], 12), { y: 0.13, z: 0.5, glow: 3.4, light: 0, tint: [1, 0.86, 0.62] });
  }
}

/** Striped canvas, short enough that it does not lie on the page as a shadow. */
function awning(at, { wide, y }) {
  const n = 22, step = wide / n, out = 0.72, drop = 0.3, slope = Math.atan2(drop, out);
  for (let i = 0; i < n; i++) {
    const x = -wide / 2 + (i + 0.5) * step, tint = i % 2 ? CREAM : OCHRE;
    at.add('fabric', box(step, 0.012, Math.hypot(out, drop)), { x, y: y - drop / 2 + 0.06, z: 0.24 + out / 2, rx: slope, tint, grime: 0.12 });
    at.add('fabric', turned([[0.0001, 0], [step / 2, 0], [step / 2, 0.01], [0.0001, 0.01]], 14), { x, y: y - drop - 0.06, z: 0.25 + out, rx: Math.PI / 2, tint, grime: 0.16 });
    at.add('fabric', box(step, 0.12, 0.01), { x, y: y - drop, z: 0.255 + out, tint, grime: 0.14 });
  }
}

const bell = (at) => { at.add('brass', turned([[0.0001, 0.062], [0.03, 0.058], [0.058, 0.03], [0.064, 0.012], [0.064, 0.008]].reverse(), 20), { tint: BRASS }); at.add('wood_painted', turned([[0.0001, 0], [0.075, 0], [0.075, 0.012], [0.0001, 0.012]], 20), { tint: IRON }); at.add('brass', turned([[0.0001, 0], [0.007, 0], [0.007, 0.016], [0.0001, 0.018]], 8), { y: 0.06, tint: BRASS }); };
const pencils = (at) => {
  at.add('wood_painted', turned([[0.0001, 0], [0.042, 0], [0.042, 0.1], [0.037, 0.1], [0.036, 0.01], [0.0001, 0.01]], 16), { tint: CREAM, grime: 0.05 });
  for (let i = 0; i < 5; i++) { const a = i * 1.3; at.add('wood_painted', tube([[Math.cos(a) * 0.012, 0.012, Math.sin(a) * 0.012], [Math.cos(a) * 0.036, 0.19 + (i % 3) * 0.014, Math.sin(a) * 0.036]], 0.0038, { sides: 5 }), { tint: linear(['#c9922e', '#8e2f24', '#2f4a57', '#c9922e', '#3f5a4c'][i]) }); }
};

/** A hundred hooks with a number on each. The ones that are gone are out there on somebody's back. */
export function hundredNumbers({ batch }, signs, { x, z }, r) {
  const at = batch.at({ x, y: FLOOR + 1.02, z, ry: -Math.PI / 2 }), size = 0.215, w = 10 * size + 0.16, h = 10 * size + 0.5;
  at.add('plywood', box(w, h, 0.03, { base: true }), { z: 0.03, tint: linear('#8a7450'), grime: 0.16 });
  for (const s of [-1, 1]) at.add(TIMBER, box(0.08, h + 0.08, 0.07, { base: true }), { x: (s * w) / 2, y: -0.04, z: 0.05, tint: GREEN, grime: 0.16 });
  for (const y of [0, h]) at.add(TIMBER, box(w + 0.08, 0.08, 0.07), { y, z: 0.05, tint: GREEN, grime: 0.16 });
  const away = new Set(Array.from({ length: 23 }, () => Math.floor(r.range(0, 100)))), hung = [];
  for (let i = 0; i < 100; i++) {
    const cx = ((i % 10) - 4.5) * size, cy = 0.1 + (9.5 - Math.floor(i / 10)) * size, turn = r.range(-0.07, 0.07);
    at.add('brass', box(0.012, 0.03, 0.03), { x: cx, y: cy + 0.084, z: 0.055, tint: BRASS });
    if (away.has(i)) continue;
    at.add('wood_painted', box(0.15, 0.165, 0.008), { x: cx, y: cy, z: 0.062, rz: turn, tint: shade(PAPER, r.range(0.82, 1.02)), grime: r.range(0, 0.16) });
    hung.push([i + 1, cx, cy, turn]);
  }
  signs.add(at, { width: 10 * size, height: 10 * size, y: 0.1 + 5 * size, z: 0.068, sharpness: 170 }, (g, sw) => {
    const k = sw / (10 * size);
    g.fillStyle = '#1c1b18'; g.font = `700 ${0.13 * k}px ${CONDENSED}`; g.textAlign = 'center'; g.textBaseline = 'middle';
    for (const [n, cx, cy, turn] of hung) { g.save(); g.translate((cx + 5 * size) * k, (10 * size + 0.1 - cy) * k); g.rotate(-turn); g.fillText(String(n), 0, 0.012 * k); g.restore(); }
  });
  signs.add(at, { width: w - 0.3, height: 0.2, y: h - 0.2, z: 0.05, sharpness: 170 }, (g, sw, sh) => { const words = 'TAKE A NUMBER'; g.fillStyle = '#f0e6cd'; fitText(g, words, `700 {}px ${CONDENSED}`, sw, sh * 1.25, 0.1); g.fillText(words, sw / 2, sh * 0.58); });
}

const DOORS = [
  ['#2c5c5f', '14', 'panels'], ['#6f2f28', '3', 'glass'], ['#d3c7ad', 'ROOM 209', 'plain'], ['#2c3a4e', '221', 'panels'], ['#a87a38', '8 A', 'glass'],
  ['#63755c', '47', 'panels'], ['#b9b4a8', 'DEAN', 'plain'], ['#4b3743', '1', 'panels'], ['#a87668', '12', 'glass'], ['#26282a', '10', 'panels'],
];
/** Doors, each on its own two feet of timber, a little ajar from the wall. x, z: where the first one stands; they go on toward +x. */
export function doorStore({ batch, block }, signs, { x, z }, r) {
  const step = 1.24, long = DOORS.length * step;
  for (const y of [1.5, 0.28]) batch.add(TIMBER, box(long + 0.3, 0.09, 0.05), { x: x + long / 2 - step / 2, y: FLOOR + y, z: z - 0.12, tint: BATTEN, grime: 0.16 });
  DOORS.forEach(([colour, words, kind], i) => {
    const at = batch.at({ x: x + i * step, y: FLOOR + 0.03, z: z + r.range(0, 0.05), ry: r.range(-0.05, 0.05), rx: -0.045 }), tint = linear(colour), paint = { tint, grime: 0.12 }, w = 0.9, h = 2.05;
    at.add(TIMBER, box(w, h, 0.045, { base: true, bevel: 0.006 }), paint);
    if (kind === 'panels') for (const [py, ph] of [[0.42, 0.52], [1.02, 0.42], [1.62, 0.58]]) for (const s of [-1, 1]) {
      at.add(TIMBER, box(0.31, ph, 0.012, { bevel: 0.005 }), { x: s * 0.2, y: py, z: 0.024, tint: shade(tint, 0.72), grime: 0.2 });
      at.add(TIMBER, box(0.24, ph - 0.07, 0.02, { bevel: 0.009 }), { x: s * 0.2, y: py, z: 0.027, ...paint });
    }
    if (kind === 'glass') {
      at.add(TIMBER, box(0.62, 0.86, 0.02, { bevel: 0.008 }), { y: 1.48, z: 0.024, tint: shade(tint, 0.8), grime: 0.16 });
      at.add('metal_painted', box(0.52, 0.76, 0.01), { y: 1.48, z: 0.032, tint: linear('#7f939a'), grime: 0.1 });
      for (const o of [[0.02, 0.76, 0, 1.48], [0.52, 0.02, 0, 1.48]]) at.add(TIMBER, box(o[0], o[1], 0.016), { x: o[2], y: o[3], z: 0.038, ...paint });
      at.add(TIMBER, box(0.6, 0.5, 0.016, { bevel: 0.007 }), { y: 0.56, z: 0.026, tint: shade(tint, 0.86), grime: 0.18 });
    }
    if (kind === 'plain') at.add('metal_painted', box(0.8, 0.22, 0.006), { y: 0.2, z: 0.025, tint: BRASS, grime: 0.3 });
    for (const s of [-1, 1]) at.add(TIMBER, box(0.07, h + 0.09, 0.11, { base: true }), { x: s * (w / 2 + 0.04), tint: shade(CREAM, 0.86), grime: 0.2 });
    at.add(TIMBER, box(w + 0.16, 0.08, 0.11), { y: h + 0.05, tint: shade(CREAM, 0.86), grime: 0.2 });
    at.add('brass', turned([[0.0001, 0.07], [0.02, 0.066], [0.03, 0.045], [0.022, 0.024], [0.012, 0.012], [0.03, 0]].reverse(), 14), { x: 0.36, y: 1, z: 0.024, rx: Math.PI / 2, tint: BRASS });
    at.add('metal_painted', box(0.5, 0.26, 0.05, { base: true }), { x: 0, y: -0.03, z: 0.1, tint: IRON, grime: 0.4, sy: 0.18 });
    const long2 = words.length > 3;
    signs.add(at, { width: long2 ? 0.42 : 0.17, height: 0.12, y: kind === 'glass' ? 1.98 : 1.9, z: kind === 'panels' ? 0.041 : 0.026, sharpness: 260 }, (g, sw, sh) => { g.fillStyle = kind === 'plain' ? '#26282a' : '#e8d9b0'; fitText(g, words, `700 {}px ${long2 ? CONDENSED : SERIF}`, sw * 0.96, sh, 0.02); g.fillText(words, sw / 2, sh * 0.55); });
  });
  block(x + long / 2 - step / 2, z, long, 0.5, { top: 2.1 });
}
