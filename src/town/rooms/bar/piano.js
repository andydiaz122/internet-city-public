// The piano this evening is about: an old upright against the west wall, with a lamp, a photograph and one key too few.
import { linear } from '../../../geometry/colour.js';
import { random } from '../../../geometry/random.js';
import { box, moulding, tube, turned } from '../../../geometry/shapes.js';
import { BRASS, bareCandle, deskLamp } from '../../../world/indoors/lamps.js';
import { cushion, slab } from '../../../world/indoors/shapes.js';
import { framed, laughing, makersName, scratches, sheetMusic } from './drawings.js';
import { FLOOR, PIANO, ROOM } from './plan.js';

const W = 'wood_varnished', CASE = [0.72, 0.72, 0.78], TRIM = [0.95, 0.95, 1], IVORY = linear('#efe5cb'), EBONY = linear('#191716');
const MISSING = 23, YELLOW = [9, 30, 31, 44]; // white keys from the left: one is gone, some are another piano's

/** Its front looks east (+z here), so the low notes and the scratched name are on the side of the window. Returns its lamp and its candle. */
export function piano(b, signs) {
  const at = b.at({ x: ROOM.x0 + 0.03, y: FLOOR, z: PIANO.z, ry: Math.PI / 2 }), w = PIANO.w, half = w / 2, o = { tint: CASE, grime: 0.12 }, trim = { tint: TRIM, grime: 0.12 };
  // below: a board that comes out, pedals before it
  at.add(W, box(w, 0.6, 0.32, { base: true, bevel: 0.006 }), { y: 0.05, z: 0.17, ...o });
  at.add(W, box(w + 0.02, 0.07, 0.38, { base: true, bevel: 0.01 }), { z: 0.2, ...o });
  panel(at, 0, 0.36, 0.332, w - 0.3, 0.4, trim);
  for (const x of [-0.075, 0.075]) at.add('brass', tube([[x, 0.075, 0.3], [x, 0.075, 0.42], [x, 0.066, 0.475]], [0.011, 0.012, 0.016], { sides: 8 }), { tint: BRASS, grime: 0.45 });
  for (const s of [-1, 1]) {
    at.add(W, box(0.06, 0.07, 0.62, { base: true, bevel: 0.01 }), { x: s * (half - 0.035), z: 0.33, ...o });
    at.add(W, turned([[0.0001, 0], [0.034, 0], [0.036, 0.03], [0.024, 0.05], [0.03, 0.075], [0.038, 0.16], [0.034, 0.28], [0.023, 0.41], [0.034, 0.435], [0.024, 0.455], [0.036, 0.5], [0.036, 0.52]], 16), { x: s * (half - 0.05), y: 0.07, z: 0.56, ...trim });
    at.add(W, box(0.07, 0.17, 0.27, { base: true, bevel: 0.014 }), { x: s * (half - 0.035), y: 0.66, z: 0.475, ...o }); // beside the keys
    at.add(W, box(0.05, 0.47, 0.35, { base: true, bevel: 0.006 }), { x: s * (half - 0.025), y: 0.72, z: 0.185, ...o });
  }
  at.add(W, box(w, 0.075, 0.3, { base: true, bevel: 0.01 }), { y: 0.59, z: 0.475, ...o });
  at.add(W, box(w - 0.13, 0.026, 0.025, { base: true, bevel: 0.006 }), { y: 0.665, z: 0.608, ...trim });
  keys(at.at({ y: 0.668, z: 0.452 }), w - 0.146);
  // the lid of the keys, open: the maker's name, and on the left another
  const lid = at.at({ y: 0.735, z: 0.368, rx: -0.16 });
  lid.add(W, box(w - 0.14, 0.14, 0.014, { base: true, bevel: 0.004 }), { tint: [0.6, 0.55, 0.55], grime: 0.05 });
  makersName(lid.at({ y: 0.075, z: 0.0085 }), signs); scratches(lid.at({ x: -half + 0.15, y: 0.045, z: 0.0085, rz: 0.06 }), signs);
  // above
  at.add(W, box(w - 0.08, 0.47, 0.02, { base: true }), { y: 0.72, z: 0.325, ...o });
  panel(at, 0, 1.03, 0.337, 0.5, 0.26, trim); for (const s of [-1, 1]) panel(at, s * 0.47, 1.03, 0.337, 0.32, 0.26, trim);
  at.add(W, slab([[half + 0.035, 0.2], [-half - 0.035, 0.2], [-half - 0.035, -0.2], [half + 0.035, -0.2]], 0.028, { bevel: 0.008, along: 'x' }), { y: 1.19, z: 0.19, ...trim, grime: 0.18 });
  at.add(W, moulding([[0, 0], [0.012, 0], [0.026, 0.03], [0, 0.03]], w), { y: 1.16, z: 0.355, ...o });
  music(at, signs);
  const flame = sconces(at);
  onTop(at.at({ y: 1.218, z: 0.19 }), signs);
  seat(b.at({ x: ROOM.x0 + 1.02, y: FLOOR, z: PIANO.z + 0.06, ry: 0.4 }));
  return { lamp: deskLamp(at.at({ x: 0.4, y: 1.218, z: 0.2, ry: -0.3 }), { strength: 1.05 }), candle: flame };
}

function panel(at, x, y, z, w, h, o) {
  at.add(W, box(w, h, 0.01, { bevel: 0.008 }), { x, y, z, ...o, tint: CASE });
  for (const s of [-1, 1]) { at.add(W, box(w + 0.03, 0.016, 0.014, { bevel: 0.005 }), { x, y: y + (s * (h + 0.016)) / 2, z, ...o }); at.add(W, box(0.016, h, 0.014, { bevel: 0.005 }), { x: x + (s * (w + 0.016)) / 2, y, z, ...o }); }
}

function keys(at, w) {
  const step = w / 52, r = random('eighty-seven');
  at.add('plywood', box(w, 0.03, 0.15, { base: true }), { tint: [0.45, 0.4, 0.36], grime: 0.5 });
  at.add('fabric', box(w, 0.004, 0.014), { y: 0.062, z: -0.068, tint: linear('#7a2323') }); // red felt where the keys go in
  for (let i = 0; i < 52; i++) {
    if (i === MISSING) continue;
    const old = YELLOW.includes(i) ? [0.86, 0.72, 0.46] : [1, 1, 1], low = i === 17 ? 0.008 : 0, k = 0.88 + r() * 0.12; // one stays down
    at.add('china', box(step - 0.0012, 0.022, 0.147, { base: true, bevel: 0.0012 }), { x: (i + 0.5) * step - w / 2, y: 0.036 - low, tint: IVORY.map((v, c) => v * old[c] * k), grime: 0.15 + r() * 0.3 });
  }
  for (let i = 0; i < 51; i++) if ([0, 2, 3, 5, 6].includes(i % 7)) at.add('china', box(0.0125, 0.014, 0.095, { base: true, bevel: 0.0022 }), { x: (i + 1) * step - w / 2, y: 0.058, z: -0.027, tint: EBONY, grime: 0.05 });
}

function music(at, signs) {
  at.add(W, box(0.62, 0.014, 0.055, { bevel: 0.004 }), { y: 0.898, z: 0.372, tint: TRIM });
  sheetMusic(at.at({ x: -0.112, y: 1.05, z: 0.374, rx: -0.13, ry: 0.05 }), signs, 'Slow Waltz', 'waltz');
  sheetMusic(at.at({ x: 0.105, y: 1.05, z: 0.374, rx: -0.13, ry: -0.05 }), signs, 'for the left hand', 'left hand');
}

/** Two arms for candles from before there was a lamp. One is lit tonight: it is for the notes, the keys and the man in the photograph. */
function sconces(at) {
  const o = { tint: BRASS, grime: 0.4 };
  let lit;
  for (const s of [-1, 1]) {
    const a = at.at({ x: s * 0.29, y: 1.0, z: 0.342 });
    a.add('brass', turned([[0.0001, 0.008], [0.018, 0.006], [0.022, 0]].reverse(), 12), { rx: Math.PI / 2, ...o });
    a.add('brass', tube([[0, 0, 0], [s * 0.03, -0.02, 0.04], [s * 0.05, 0.005, 0.085], [s * 0.05, 0.03, 0.085]], 0.0045, { sides: 6 }), o);
    a.add('brass', turned([[0.0001, 0], [0.02, 0.002], [0.026, 0.01], [0.011, 0.008], [0.0115, 0.03]], 12), { x: s * 0.05, y: 0.03, z: 0.085, ...o });
    if (s < 0) lit = bareCandle(a.at({ x: s * 0.05, y: 0.05, z: 0.085 }));
  }
  return lit;
}

function onTop(at, signs) {
  const photo = at.at({ x: -0.13, y: 0.112, z: 0.075, rx: -0.2, ry: -0.3 }); // turned to the table where they talk about him
  framed(photo, 0.13, 0.17, 0.014, 0.014, { tint: [1, 1.1, 1.1], grime: 0.1 }); laughing(photo.at({ z: -0.002 }), signs);
  photo.add('plywood', box(0.155, 0.195, 0.004), { z: -0.008, tint: [0.3, 0.25, 0.2] }); photo.add('plywood', box(0.04, 0.16, 0.004), { y: -0.02, z: -0.045, rx: 0.42, tint: [0.3, 0.25, 0.2] });
  const r = random('music nobody plays');
  for (let i = 0; i < 9; i++) at.add('wood_painted', slab([[0.11, 0.15], [-0.11, 0.15], [-0.11, -0.15], [0.11, -0.15]], 0.004 + r() * 0.006, { bevel: 0.0008 }), { x: -0.52 + (r() - 0.5) * 0.02, y: i * 0.0072, z: (r() - 0.5) * 0.02, ry: (r() - 0.5) * 0.24, tint: linear(r.pick(['#d9ccae', '#cfc0a0', '#8a5a48', '#6f7d78', '#e2d8c0'])), grime: 0.25 });
  // a metronome that has stopped
  const m = at.at({ x: 0.16, z: -0.02, ry: 0.25 });
  m.add(W, box(0.115, 0.02, 0.115, { base: true, bevel: 0.004 }), { tint: TRIM });
  m.add(W, flat(turned([[0.074, 0], [0.036, 0.19], [0.022, 0.208], [0.0001, 0.21]], 4)), { y: 0.02, ry: Math.PI / 4, tint: TRIM });
  m.add('brass', box(0.003, 0.15, 0.003, { base: true }), { y: 0.036, z: 0.0535, rx: -0.142, rz: 0.12, tint: BRASS });
  m.add('brass', box(0.015, 0.018, 0.006), { x: -0.0115, y: 0.135, z: 0.0405, rx: -0.142, rz: 0.12, tint: BRASS });
}

/** Every face for itself, for things with corners. */
function flat(geometry) { const g = geometry.toNonIndexed(); g.computeVertexNormals(); g.setIndex([...Array(g.attributes.position.count).keys()]); return g; }

function seat(at) {
  at.add('fabric', cushion(0.36, 0.07, 0.36, { power: 2.05, sink: 0.014, sides: 26 }), { y: 0.45, tint: linear('#4c5a46'), grime: 0.3 });
  at.add(W, turned([[0.165, 0], [0.172, 0.012], [0.172, 0.03], [0.16, 0.036]], 28), { y: 0.425, tint: TRIM, grime: 0.15 });
  at.add('steel', turned([[0.017, 0], [0.017, 0.12]], 12), { y: 0.32, tint: linear('#5a5a5a'), grime: 0.5 });
  at.add(W, turned([[0.0001, 0.16], [0.05, 0.165], [0.056, 0.19], [0.034, 0.23], [0.05, 0.28], [0.052, 0.32], [0.03, 0.335], [0.0001, 0.336]], 18), { tint: TRIM, grime: 0.15 });
  for (let i = 0; i < 3; i++) at.at({ ry: i * 2.094 }).add(W, tube([[0.03, 0.2, 0], [0.12, 0.16, 0], [0.19, 0.045, 0], [0.22, 0.012, 0]], [0.021, 0.019, 0.015, 0.018], { sides: 8 }), { tint: TRIM, grime: 0.2 });
}
