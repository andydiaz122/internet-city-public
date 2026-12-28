// The north side of the bar: the counter with its taps and its till, the shelf of bottles before the mirror, the blackboard, and
// the door to the kitchen that nobody uses.
import { PlaneGeometry } from 'three/webgpu';
import { linear } from '../../../geometry/colour.js';
import { random } from '../../../geometry/random.js';
import { box, moulding, tube, turned } from '../../../geometry/shapes.js';
import { stool } from '../../../world/indoors/chairs.js';
import { BRASS, light } from '../../../world/indoors/lamps.js';
import { slab, soft } from '../../../world/indoors/shapes.js';
import { BOTTLES, GLASSES, LABELS, bottle } from '../../../world/indoors/vessels.js';
import { chalk, debts, dial, kitchenNote, pumpClip } from './drawings.js';
import { wornAt } from './materials.js';
import { COUNTER, FLOOR, ROOM, SEATS, STOOL } from './plan.js';

const W = 'wood_varnished', CASE = [0.8, 0.8, 0.85], TRIM = [1, 1.05, 1.15], DOOR = linear('#7d8a72');
const HALF = COUNTER.w / 2, FRONT = COUNTER.d / 2;
const GREEN = [0.045, 0.19, 0.05], BROWN = [0.4, 0.15, 0.03], AMBER = [0.92, 0.42, 0.07], CLEAR = [0.72, 0.74, 0.66], ROSSO = [0.42, 0.035, 0.022], BLUE = [0.06, 0.13, 0.25];
/** What stands on the shelf, and how often: glass, how much light comes through it. */
const STOCK = [[GREEN, 0.7], [BROWN, 0.9], [AMBER, 0.9], [GREEN, 0.5], [CLEAR, 0.6], [AMBER, 0.65], [BROWN, 0.6], [CLEAR, 0.5], [AMBER, 0.8], [BROWN, 1], [CLEAR, 0.7], [GREEN, 0.8], [ROSSO, 0.7], [BROWN, 0.8], [AMBER, 0.75], [BLUE, 0.6]];

export function counter(b, signs) {
  const at = b.at({ x: COUNTER.x, y: FLOOR, z: COUNTER.z }), o = { tint: CASE, grime: 0.14 };
  front(at, o);
  // The top runs on to the wall in the west: that piece is hinged, and whoever serves goes in under it.
  const flap = COUNTER.x - HALF - ROOM.x0, extra = wornAt('counter'), top = (w, x, y = 0) => at.add('worn_wood', slab([[w / 2, FRONT + 0.1], [-w / 2, FRONT + 0.1], [-w / 2, -FRONT - 0.03], [w / 2, -FRONT - 0.03]], 0.046, { bevel: 0.012, along: 'x', shift: [x, 0.3] }), { x, y: COUNTER.h - 0.046 + y, tint: [1.05, 1.2, 1.3], grime: 0.1, extra });
  top(COUNTER.w + 0.06, 0.03); top(flap - 0.012, -HALF - flap / 2);
  for (const z of [-0.2, 0.2]) at.add('brass', box(0.09, 0.004, 0.035), { x: -HALF - 0.006, y: COUNTER.h + 0.001, z, tint: BRASS, grime: 0.35 });
  // a rail for the feet
  const rail = [[-HALF, 0.19, FRONT + 0.17], [HALF, 0.19, FRONT + 0.17]];
  at.add('brass', tube(rail, 0.019, { sides: 12 }), { tint: BRASS, grime: 0.2 });
  for (let i = 0; i < 6; i++) {
    const x = -HALF + 0.12 + (i * (COUNTER.w - 0.24)) / 5;
    at.add('brass', tube([[x, 0.19, FRONT + 0.17], [x, 0.17, FRONT + 0.06], [x, 0.17, FRONT]], 0.011, { sides: 7 }), { tint: BRASS, grime: 0.35 });
    at.add('brass', turned([[0.0001, -0.028], [0.02, -0.02], [0.028, 0], [0.02, 0.02], [0.0001, 0.028]], 12), { x, y: 0.19, z: FRONT + 0.17, tint: BRASS, grime: 0.2 });
  }
  taps(at.at({ x: 0.28, y: COUNTER.h, z: -0.1 }), signs);
  till(at.at({ x: HALF - 0.5, y: COUNTER.h, z: -0.06 }));
  onTop(at.at({ y: COUNTER.h }));
  for (const s of SEATS) if (s.kind === 'stool') stool(b.at({ x: s.x, y: FLOOR, z: s.z, ry: s.x * 3 }), STOOL);
}

function front(at, o) {
  const high = COUNTER.h - 0.046, bays = 6, step = COUNTER.w / bays;
  at.add(W, box(COUNTER.w, high, 0.03, { base: true }), { z: FRONT - 0.04, ...o });
  at.add(W, box(COUNTER.w + 0.02, 0.14, 0.03, { base: true, bevel: 0.006 }), { z: FRONT - 0.012, tint: [0.4, 0.42, 0.45], grime: 0.4 });
  at.add(W, moulding([[0, 0], [0.012, 0.008], [0.02, 0.03], [0.045, 0.052], [0.05, 0.075], [0, 0.075]], COUNTER.w + 0.02), { y: high - 0.075, z: FRONT - 0.026, ...o, tint: TRIM });
  for (let i = 0; i <= bays; i++) at.add(W, box(0.1, high - 0.2, 0.026, { base: true, bevel: 0.005 }), { x: -HALF + i * step + (i === 0 ? 0.05 : i === bays ? -0.05 : 0), y: 0.14, z: FRONT - 0.014, ...o, tint: TRIM });
  for (let i = 0; i < bays; i++) {
    const x = -HALF + (i + 0.5) * step, w = step - 0.19, h = high - 0.36;
    at.add(W, box(w, h, 0.02, { bevel: 0.012 }), { x, y: 0.22 + h / 2, z: FRONT - 0.022, ...o });
    for (const y of [0.2, 0.24 + h]) at.add(W, box(w + 0.05, 0.022, 0.022, { bevel: 0.006 }), { x, y, z: FRONT - 0.018, ...o, tint: TRIM });
    for (const s of [-1, 1]) at.add(W, box(0.022, h + 0.06, 0.022, { bevel: 0.006 }), { x: x + (s * (w + 0.05)) / 2, y: 0.22 + h / 2, z: FRONT - 0.018, ...o, tint: TRIM });
  }
  for (const s of [-1, 1]) at.add(W, box(0.03, high, COUNTER.d - 0.04, { base: true }), { x: s * (HALF - 0.015), ...o });
  at.add(W, box(COUNTER.w - 0.06, 0.02, COUNTER.d - 0.08), { y: 0.62, ...o }); // where the clean glasses would stand
}

function taps(at, signs) {
  const o = { tint: BRASS, grime: 0.12 };
  for (const x of [-0.13, 0.13]) at.add('brass', turned([[0.0001, 0], [0.058, 0], [0.06, 0.008], [0.04, 0.02], [0.031, 0.05], [0.029, 0.2], [0.034, 0.21], [0.034, 0.225], [0.028, 0.235]], 22), { x, ...o });
  at.add('brass', tube([[-0.25, 0.26, 0], [0.25, 0.26, 0]], 0.036, { sides: 18, caps: false }), o);
  for (const s of [-1, 1]) at.add('brass', turned([[0.036, 0], [0.041, 0.006], [0.036, 0.016], [0.022, 0.03], [0.0001, 0.036]], 18), { x: s * 0.25, y: 0.26, rz: -s * Math.PI / 2, ...o });
  [-0.17, 0, 0.17].forEach((x, i) => {
    at.add('brass', tube([[x, 0.262, -0.02], [x, 0.262, -0.09], [x, 0.235, -0.115], [x, 0.18, -0.118]], [0.013, 0.013, 0.012, 0.009], { sides: 10 }), o);
    at.add('brass', turned([[0.012, 0], [0.014, 0.018], [0.008, 0.028], [0.008, 0.045]], 12), { x, y: 0.292, z: -0.012, ...o });
    at.add('china', turned([[0.0001, 0], [0.0085, 0.001], [0.011, 0.03], [0.0165, 0.1], [0.0155, 0.128], [0.0001, 0.14]], 16), { x, y: 0.335, z: -0.012, rx: i === 1 ? -0.05 : 0, tint: linear('#1b1a19'), grime: 0.05 });
    pumpClip(at.at({ x, y: 0.375, z: 0.012 }), signs, i);
  });
  // a grate under the spouts, wet
  at.add('steel', slab(soft(0.6, 0.17, 12, 28), 0.012, { bevel: 0.003 }), { z: -0.13, tint: linear('#8d9194'), grime: 0.3 });
  for (let i = 0; i < 17; i++) at.add('iron', box(0.012, 0.003, 0.13), { x: -0.264 + i * 0.033, y: 0.0125, z: -0.13, tint: linear('#2b2b2b') });
  for (const x of [-0.2, -0.105]) GLASSES.pint(at.at({ x, y: 0.166, z: -0.15, rx: Math.PI }), { left: 0, sides: 14 });
}

/** Older than whoever stands behind it. What one sees from the table is its back. */
function till(at) {
  const o = { tint: [0.92, 0.8, 0.56], grime: 0.36 }, dark = { tint: CASE, grime: 0.2 };
  at.add(W, box(0.46, 0.1, 0.42, { base: true, bevel: 0.008 }), dark);
  at.add(W, box(0.49, 0.018, 0.45, { base: true, bevel: 0.006 }), { y: 0.1, ...dark });
  const side = [[0.17, 0], [0.175, 0.05], [0.16, 0.15], [0.12, 0.235], [0.07, 0.262], [0.02, 0.27], [-0.05, 0.24], [-0.12, 0.13], [-0.17, 0.05], [-0.175, 0]];
  at.add('brass', moulding(side, 0.4), { y: 0.118, ...o });
  const cheek = slab([...side].reverse().map(([out, up]) => [up, out]), 0.014, { bevel: 0.003 }); // its flat ends
  for (const s of [-1, 1]) at.add('brass', cheek, { x: s * 0.2 + 0.007, y: 0.118, rz: Math.PI / 2, ...o });
  at.add('brass', box(0.34, 0.12, 0.12, { base: true, bevel: 0.012 }), { y: 0.375, z: -0.01, ...o });
  at.add('china', box(0.27, 0.07, 0.004), { y: 0.44, z: 0.052, tint: linear('#101010') });
  for (const x of [-0.07, 0, 0.055]) at.add('china', box(0.04, 0.052, 0.004, { bevel: 0.0015 }), { x, y: 0.436, z: 0.055, tint: linear('#efe6cf'), grime: 0.3 });
  for (let i = 0; i < 5; i++) at.add('brass', turned([[0.034, 0], [0.034, 0.004], [0.024, 0.008], [0.012, 0.005], [0.0001, 0.011]], 14), { x: -0.14 + i * 0.07, y: 0.205, z: 0.172, rx: Math.PI / 2 - 0.09, ...o });
  at.add('brass', tube([[0.205, 0.26, 0], [0.245, 0.27, 0], [0.25, 0.2, 0.02], [0.25, 0.14, 0.03]], 0.008, { sides: 8 }), o);
  at.add(W, turned([[0.0001, 0], [0.014, 0.004], [0.015, 0.03], [0.011, 0.055], [0.0001, 0.06]], 10), { x: 0.25, y: 0.09, z: 0.032, tint: [0.5, 0.5, 0.5] });
}

function onTop(at) {
  const cloth = { tint: linear('#b9b2a0'), grime: 0.3 };
  // a towel over the edge, where it always hangs
  const E = FRONT + 0.1, over = (out) => [[E + 0.005 + out, -0.215], [E + 0.0055 + out, -0.12], [E + 0.0075 + out, -0.03], [E + 0.0055 + out, -0.004], [E - 0.006, 0.0062 + out], [E - 0.03, 0.0066 + out], [0.2, 0.0066 + out], [0.12, 0.0075 + out], [0.115, 0]];
  const towel = at.at({ x: 1.12, ry: 0.035 });
  towel.add('fabric', moulding(over(0), 0.24, { smooth: true }), cloth);
  for (const x of [-0.085, -0.07, 0.07, 0.085]) towel.add('fabric', moulding(over(0.0005), 0.006, { smooth: true }), { x, tint: linear('#7b352f'), grime: 0.25 });
  for (let i = 0; i < 9; i++) at.add('wood_painted', slab(soft(0.094, 0.094, 7, 20), 0.0016, { bevel: 0.0004 }), { x: -0.62 + Math.sin(i * 5) * 0.003, y: i * 0.0017, z: 0.12, ry: Math.sin(i * 3) * 0.05, tint: linear(i % 3 ? '#c9b48e' : '#8a3a2e'), grime: 0.3 });
  const bowl = at.at({ x: -1.62, z: -0.05 }); // lemons, for those who drink tea
  bowl.add('china', turned([[0.0001, 0], [0.05, 0], [0.054, 0.008], [0.09, 0.034], [0.122, 0.066], [0.119, 0.069], [0.086, 0.04], [0.0001, 0.016]], 30), { tint: linear('#8fa3a6'), grime: 0.2 });
  [[-0.04, 0.055, 0.03], [0.045, 0.054, 0.02], [0.0, 0.056, -0.05], [0.01, 0.098, 0.0]].forEach(([x, y, z], i) => bowl.add('china', turned([[0.0001, -0.043], [0.009, -0.037], [0.026, -0.02], [0.0315, 0], [0.026, 0.02], [0.009, 0.036], [0.0001, 0.042]], 14), { x, y, z, rx: 1.2 + i, ry: i * 1.9, tint: linear('#e0b02a'), grime: 0.55 }));
}

export function backShelf(b, signs) {
  const at = b.at({ x: COUNTER.x, y: FLOOR, z: ROOM.z0 }), r = random('nobody counts them'), w = 4.3, o = { tint: CASE, grime: 0.12 }, bays = 3, step = w / bays;
  at.add(W, box(w, 0.92, 0.38, { base: true }), { z: 0.21, ...o });
  at.add(W, slab([[w / 2 + 0.03, 0.225], [-w / 2 - 0.03, 0.225], [-w / 2 - 0.03, -0.2], [w / 2 + 0.03, -0.2]], 0.035, { bevel: 0.008, along: 'x' }), { y: 0.92, z: 0.21, tint: TRIM, grime: 0.15 });
  for (let i = 0; i < 7; i++) { const wide = w / 7, x = -w / 2 + (i + 0.5) * wide; at.add(W, box(wide - 0.03, 0.74, 0.02, { bevel: 0.008 }), { x, y: 0.5, z: 0.408, ...o }); at.add('brass', turned([[0.0001, 0.02], [0.011, 0.014], [0.006, 0]].reverse(), 9), { x: x + (i % 2 ? 1 : -1) * (wide / 2 - 0.06), y: 0.62, z: 0.418, rx: Math.PI / 2, tint: BRASS }); }
  at.add('plywood', box(w, 1.5, 0.02), { y: 1.7, z: 0.012, tint: [0.18, 0.12, 0.09], grime: 0.3 });
  for (let i = 0; i <= bays; i++) at.add(W, box(0.085, 1.42, i % bays ? 0.23 : 0.27, { base: true, bevel: 0.008 }), { x: -w / 2 + i * step + (i === 0 ? 0.043 : i === bays ? -0.043 : 0), y: 0.955, z: i % bays ? 0.125 : 0.145, ...o, tint: TRIM });
  at.add(W, moulding([[0, 0], [0.02, 0], [0.026, 0.05], [0.05, 0.08], [0.056, 0.12], [0.09, 0.15], [0.095, 0.18], [0, 0.18]], w + 0.1), { y: 2.36, z: 0.27, ...o, tint: TRIM });
  at.add(W, box(w + 0.1, 0.03, 0.34), { y: 2.365, z: 0.13, ...o }); at.add(W, box(w + 0.28, 0.02, 0.4, { bevel: 0.004 }), { y: 2.55, z: 0.17, ...o });
  for (let i = 0; i < bays; i++) {
    const x = -w / 2 + (i + 0.5) * step, wide = step - 0.1;
    at.add('old_mirror', new PlaneGeometry(wide, 1.34), { x, y: 1.67, z: 0.024 });
    for (const y of i === 1 ? [1.36] : [1.36, 1.72]) at.add(W, box(wide, 0.022, 0.17, { bevel: 0.004 }), { x, y, z: 0.115, ...o, tint: TRIM });
    for (const [y, z, thin] of [[0.956, 0.24, 1], [0.956, 0.11, 0.8], [1.372, 0.12, 1], ...(i === 1 ? [] : [[1.732, 0.12, 0.9]])]) row(at, r, x - wide / 2 + 0.07, x + wide / 2 - 0.06, y, z, thin);
  }
  for (let i = 0; i < 7; i++) GLASSES.pint(at.at({ x: 0.36 + i * 0.088, y: 1.107 + 0.0, z: 0.33, rx: Math.PI }), { left: 0, sides: 12 });
  radio(at.at({ x: -1.35, y: 2.56, z: 0.18, ry: 0.12 }), signs); trophy(at.at({ x: 0.3, y: 2.56, z: 0.18 }), 1); trophy(at.at({ x: 0.52, y: 2.56, z: 0.15, ry: 0.5 }), 0.72);
  // Hidden under the ledge: what makes a row of bottles worth looking at.
  return [light(at, [0, 2.24, 0.7], 1.35, { size: 0.16, along: [0, -0.45, -0.89], edge: [0.05, 0.75] })];
}

const CAPS = ['#5a1c1a', '#1d1d1d', '#a8863f', '#3a2a1c', '#2c3a30'].map(linear);
/** Bottles from x0 to x1, no two gaps alike; here and there one is out. */
function row(at, r, x0, x1, y, z, share) {
  for (let x = x0 + r() * 0.05; x < x1;) {
    if (r() < 0.86 * share) {
      const kind = r.pick(BOTTLES), [tint, behind] = r.pick(STOCK), k = 0.82 + r() * 0.36;
      bottle(at.at({ x, y, z: z + (r() - 0.5) * 0.035, ry: (r() - 0.5) * 1.3 }), kind, { tint: tint.map((v) => v * k), behind, left: 0.35 + r() * 0.75, label: r() < 0.9 ? Math.floor(r() * LABELS) : null, cap: r.pick(CAPS) });
    }
    x += 0.094 + r() * 0.05;
  }
}

function radio(at, signs) {
  at.add(W, box(0.4, 0.24, 0.17, { base: true, bevel: 0.02 }), { tint: TRIM, grime: 0.2 });
  at.add('fabric', box(0.2, 0.17, 0.006), { x: -0.075, y: 0.125, z: 0.086, tint: linear('#8a7752'), grime: 0.35 });
  dial(at.at({ x: 0.105, y: 0.17, z: 0.0885 }), signs);
  for (const x of [0.075, 0.135]) at.add('china', turned([[0.0001, 0.018], [0.014, 0.017], [0.016, 0]].reverse(), 12), { x, y: 0.075, z: 0.086, rx: Math.PI / 2, tint: linear('#2a211a') });
}
function trophy(at, s) {
  at.add('china', box(0.09 * s, 0.05 * s, 0.09 * s, { base: true, bevel: 0.004 }), { tint: linear('#191715') });
  at.add('brass', turned([[0.03, 0.05], [0.012, 0.062], [0.009, 0.09], [0.026, 0.115], [0.05, 0.17], [0.056, 0.225], [0.053, 0.226], [0.045, 0.17], [0.0001, 0.12]].map(([a, y]) => [a * s, y * s]), 20), { tint: linear('#d6cfc0'), grime: 0.35 });
  for (const k of [-1, 1]) at.add('brass', tube([[k * 0.052, 0.2, 0], [k * 0.085, 0.205, 0], [k * 0.08, 0.16, 0], [k * 0.044, 0.15, 0]].map((p) => p.map((v) => v * s)), 0.004 * s, { sides: 6 }), { tint: linear('#d6cfc0'), grime: 0.35 });
}

/** The end of the wall by the window's side: what there is to eat, who owes what, and a door behind crates. */
export function kitchenEnd(b, signs) {
  const at = b.at({ x: 0, y: FLOOR, z: ROOM.z0 }), frame = { tint: CASE, grime: 0.12 };
  chalk(at.at({ x: -4.4, y: 1.98, z: 0.03, rz: 0.012 }), signs);
  debts(at.at({ x: -4.44, y: 1.337, z: 0.024, rz: -0.03 }), signs);
  const door = at.at({ x: -3.42 }), w = 0.84, h = 2.04, paint = { tint: DOOR, grime: 0.3 };
  door.add('wood_painted', box(w, h, 0.04, { base: true, bevel: 0.004 }), { z: 0.03, ...paint });
  for (const [y, tall] of [[0.52, 0.72], [1.02, 0.12]]) for (const x of [-0.2, 0.2]) door.add('wood_painted', box(0.29, tall, 0.012, { bevel: 0.006 }), { x, y, z: 0.052, ...paint });
  door.add('china', new PlaneGeometry(0.62, 0.66), { y: 1.53, z: 0.0515, tint: [0.012, 0.013, 0.011], grime: 1 });
  for (const y of [1.19, 1.87]) door.add('wood_painted', box(0.68, 0.035, 0.022, { bevel: 0.006 }), { y, z: 0.055, ...paint });
  for (const x of [-0.325, 0, 0.325]) door.add('wood_painted', box(x ? 0.035 : 0.02, 0.68, 0.022, { bevel: 0.006 }), { x, y: 1.53, z: 0.055, ...paint });
  door.add('brass', box(0.075, 0.26, 0.004), { x: 0.36, y: 1.04, z: 0.053, tint: BRASS, grime: 0.5 });
  door.add('brass', turned([[0.0001, 0.055], [0.02, 0.05], [0.026, 0.036], [0.012, 0.02], [0.011, 0]].reverse(), 14), { x: 0.36, y: 1.0, z: 0.054, rx: Math.PI / 2, tint: BRASS, grime: 0.3 });
  for (const s of [-1, 1]) door.add(W, box(0.09, h + 0.09, 0.05, { base: true, bevel: 0.008 }), { x: s * (w / 2 + 0.045), z: 0.03, ...frame });
  door.add(W, box(w + 0.24, 0.11, 0.06, { bevel: 0.01 }), { y: h + 0.1, z: 0.035, ...frame });
  kitchenNote(door.at({ y: 1.56, z: 0.072, rz: 0.02 }), signs);
  // nobody has gone through it for a long time
  crate(b.at({ x: -3.52, y: FLOOR, z: ROOM.z0 + 0.36, ry: 0.07 }), '#8a3b2a', 5); crate(b.at({ x: -3.49, y: FLOOR + 0.29, z: ROOM.z0 + 0.35, ry: -0.05 }), '#3d5a4a', 9);
  crate(b.at({ x: -3.05, y: FLOOR, z: ROOM.z0 + 0.62, ry: 1.45 }), '#8a3b2a', 0);
  const broom = b.at({ x: -2.93, y: FLOOR, z: ROOM.z0 + 0.2, rz: -0.06, rx: -0.05 });
  broom.add('plywood', tube([[0, 0.12, 0], [0, 1.45, 0]], 0.012, { sides: 8 }), { tint: [0.7, 0.6, 0.5], grime: 0.4 });
  broom.add('fabric', box(0.1, 0.16, 0.26, { base: true, bevel: 0.02 }), { tint: linear('#8a6a3a'), grime: 0.5 });
}

function crate(at, hex, full) {
  const tint = linear(hex), o = { tint, grime: 0.42 }, w = 0.42, d = 0.31, h = 0.27;
  at.add('wood_painted', box(w, 0.012, d), { y: 0.012, ...o });
  for (const s of [-1, 1]) {
    for (const [y, tall] of [[0.05, 0.1], [0.245, 0.05]]) { at.add('wood_painted', box(w, tall, 0.012, { bevel: 0.003 }), { y, z: (s * d) / 2, ...o }); at.add('wood_painted', box(0.012, tall, d, { bevel: 0.003 }), { x: (s * w) / 2, y, ...o }); }
    for (const x of [-1, 0, 1]) at.add('wood_painted', box(0.03, h, 0.016), { x: x * (w / 2 - 0.014), y: h / 2, z: (s * d) / 2, ...o });
    at.add('wood_painted', box(0.016, h, 0.03), { x: (s * w) / 2, y: h / 2, ...o });
  }
  for (let i = 0; i < full; i++) bottle(at.at({ x: -0.15 + (i % 4) * 0.1, y: 0.02, z: -0.1 + Math.floor(i / 4) * 0.1 }), 'stout', { tint: i % 3 ? BROWN : GREEN, behind: 0.1, sides: 10 });
}
