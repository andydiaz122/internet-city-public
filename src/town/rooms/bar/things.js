// What makes the bar somebody's: coats, a clock that is fast, a bucket under a stain, a cushion for a cat that is out.
import { Float32BufferAttribute } from 'three/webgpu';
import { linear, scaleTint } from '../../../geometry/colour.js';
import { random } from '../../../geometry/random.js';
import { Mesher, box, moulding, tube, turned } from '../../../geometry/shapes.js';
import { BRASS } from '../../../world/indoors/lamps.js';
import { circle, curve, cushion, slab, soft } from '../../../world/indoors/shapes.js';
import { clockFace, clockNote, dartboard, papers, picture } from './drawings.js';
import { FLOOR, GLASS, HIGH, ROOM, WINDOW } from './plan.js';
import { CEILING } from './shell.js';

const W = 'wood_varnished', WOOD = { tint: [0.8, 0.8, 0.88], grime: 0.15 };
/** The middle of the clock, its radius, and by how much it is fast. */
export const CLOCK = { x: -3.42, y: FLOOR + 2.56, z: ROOM.z0 + 0.05, r: 0.15, fast: 7 };
const DRIP = { x: -4.55, z: -10.75 };

export function things(b, signs) {
  const east = (z, y, o = {}) => b.at({ x: ROOM.x1 - 0.022, y: FLOOR + y, z, ry: -Math.PI / 2, ...o }), west = (z, y, o = {}) => b.at({ x: ROOM.x0 + 0.022, y: FLOOR + y, z, ry: Math.PI / 2, ...o });
  coats(east(-9.05, 1.62));
  // darts, on Thursdays
  const darts = east(-11.75, 1.73);
  darts.add('wood_painted', slab(circle(0.33, 40), 0.03, { bevel: 0.006 }), { rx: Math.PI / 2, z: -0.012, tint: linear('#2a2521'), grime: 0.3 });
  dartboard(darts.at({ z: 0.0205 }), signs, 0.225); darts.add('iron', tube(circle(0.226, 40).map(([x, y]) => [x, y, 0.02]), 0.004, { sides: 5, closed: true }), { tint: linear('#77736b') });
  for (const [x, y, a] of [[0.03, 0.11, 0.1], [-0.05, 0.02, -0.12], [0.12, -0.06, 0.16]]) { const d = darts.at({ x, y, z: 0.02, rx: -0.12, ry: a }); d.add('brass', tube([[0, 0, 0], [0, 0, 0.03], [0, 0, 0.075]], [0.001, 0.0035, 0.0035], { sides: 6 }), { tint: BRASS }); d.add('fabric', box(0.032, 0.0012, 0.04), { z: 0.125, tint: linear('#a33a2c') }); d.add('fabric', box(0.0012, 0.032, 0.04), { z: 0.125, tint: linear('#a33a2c') }); d.add('iron', tube([[0, 0, 0.07], [0, 0, 0.14]], 0.0016, { sides: 5 }), {}); }
  picture(west(-9.55, 1.75, { rz: 0.012 }), signs, 'boat', 0.44, 0.34); picture(west(-10.45, 1.98, { rz: -0.015 }), signs, 'canal', 0.36, 0.46); picture(west(-11.15, 1.92), signs, 'team', 0.4, 0.3);
  picture(east(-11.05, 1.62, { rz: -0.01 }), signs, 'team', 0.34, 0.26);
  clock(b.at({ x: CLOCK.x, y: CLOCK.y, z: CLOCK.z }), signs);
  leak(b, signs);
  onSill(b);
  notices(east(-8.02, 1.55), signs);
}

/** Coats that belong to people who are here, and one that does not. */
function coats(at) {
  const r = random('coats');
  at.add(W, box(1.24, 0.11, 0.024, { bevel: 0.006 }), { z: 0.0, ...WOOD });
  const hang = [[-0.5, '#46584d', 0.98, 0.3], [-0.24, '#83382f', 0.72, 0.26], [0.1, '#8a7a5c', 1.06, 0.31], [0.44, '#2f3b50', 0.84, 0.28]];
  for (let i = 0; i < 6; i++) { const x = -0.52 + i * 0.208; at.add('brass', tube([[x, 0.01, 0.012], [x, 0, 0.05], [x, 0.035, 0.075]], 0.0055, { sides: 7 }), { tint: BRASS, grime: 0.35 }); at.add('brass', turned([[0.0001, -0.009], [0.009, 0], [0.0001, 0.009]], 8), { x, y: 0.04, z: 0.077, tint: BRASS }); }
  for (const [x, hex, long, wide] of hang) coat(at, x, linear(hex), long, wide, r);
  // a hat on the hook that is left, a scarf over the red coat
  const hat = at.at({ x: 0.31, y: 0.05, z: 0.09, rx: 1.15 });
  hat.add('fabric', slab(soft(0.27, 0.3, 2.1, 30), 0.006, { bevel: 0.002 }), { tint: linear('#4a4036'), grime: 0.2 }); hat.add('fabric', cushion(0.17, 0.11, 0.2, { power: 2.4 }), { y: 0.0, tint: linear('#4a4036'), grime: 0.2 });
  for (const s of [-1, 1]) at.add('fabric', cloth(0.09, 0.5 + s * 0.08, 0.05, r), { x: -0.24 + s * 0.045, y: 0.045, z: 0.2, tint: linear('#b98b3e'), grime: 0.15 });
}

function coat(at, x, tint, long, wide, r) {
  const o = { tint, grime: 0.16 }, own = at.at({ x, y: 0.02 }), dark = { ...o, tint: scaleTint(tint, 0.55) };
  const z = (px, y) => 0.142 + 0.085 * (0.35 + 0.65 * Math.min(1, (-y / long) * 3)) * Math.sqrt(Math.max(0, 1 - (px / (wide * 0.5)) ** 2)); // the front of the cloth
  own.add('fabric', cloth(wide, long, 0.17, r), { z: 0.045, ...o });
  for (const s of [-1, 1]) {
    const out = (k) => s * wide * k, low = 0.6 + r() * 0.05;
    own.add('fabric', tube(curve([[out(0.3), -0.115, 0.12], [out(0.44), -0.2, 0.128], [out(0.5), -0.37, 0.14], [out(0.485), -low, 0.155 + r() * 0.02]], 4), [0.02, 0.034, 0.045, 0.05, 0.052, 0.051, 0.05, 0.049, 0.048, 0.047, 0.045, 0.044, 0.043], { sides: 9 }), o);
    // lapel: from the hook down to the first button
    const m = new Mesher(), flap = [[0.008, 0.004], [0.052, -0.045], [0.083, -0.125], [0.052, -0.14], [0.072, -0.165], [0.006, -0.33]];
    for (const [px, y] of flap) m.vertex([s * px, y, z(px, y) + 0.008], [s * 0.25, 0.1, 0.96], [px, y]);
    for (let i = 1; i < flap.length - 1; i++) m.index.push(...(s > 0 ? [0, i + 1, i] : [0, i, i + 1]));
    own.add('fabric', m.build(), { ...o, tint: scaleTint(tint, 0.82) });
  }
  own.add('fabric', tube(Array.from({ length: 7 }, (_, i) => { const y = -0.32 - (i / 6) * (long - 0.36); return [0.006, y, z(0, y) + 0.001]; }), 0.0024, { sides: 5 }), dark);
  for (let i = 0; i < 3; i++) { const y = -0.35 - i * 0.12; own.add('china', turned([[0.0105, 0], [0.0105, 0.003], [0.0001, 0.004]], 10), { x: -0.018, y, z: z(0, y) + 0.002, rx: Math.PI / 2, tint: scaleTint(tint, 0.35) }); }
}

/** A coat on a hook: gathered at the top, falling in folds. w and l at the foot. */
function cloth(w, l, d, r) {
  const m = new Mesher(), sides = 26, rows = 20, ids = [], f = [r() * 6, r() * 6, 5 + Math.floor(r() * 3)];
  for (let j = 0; j <= rows; j++) {
    const t = j / rows, y = -t * l, broad = (w / 2) * (0.09 + 0.77 * Math.min(1, (t * l) / 0.19) ** 0.85 + 0.14 * t), deep = (d / 2) * (0.35 + 0.65 * Math.min(1, t * 3)), fold = 0.12 * Math.min(1, t * 2.4);
    ids.push(Array.from({ length: sides + 1 }, (_, i) => { const a = (i / sides) * Math.PI * 2, k = 1 + fold * Math.sin(a * f[2] + f[0] + t * 0.8) + 0.05 * Math.sin(a * 3 + f[1]); return m.vertex([Math.cos(a) * broad * k + 0.012 * Math.sin(t * 4 + f[0]), y - 0.004 * Math.sin(a * f[2] + f[1]) * t, d / 2 + Math.sin(a) * deep * k], [0, 0, 0], [(a * (w + d)) / 4, y]); }));
  }
  for (let j = 0; j < rows; j++) for (let i = 0; i < sides; i++) { const a = ids[j][i], b = ids[j][i + 1], c = ids[j + 1][i], e = ids[j + 1][i + 1]; m.index.push(a, b, c, b, e, c); }
  const c = m.vertex([0, 0.01, d / 2], [0, 1, 0], [0, 0]); for (let i = 0; i < sides; i++) m.index.push(c, ids[0][i + 1], ids[0][i]);
  const g = m.build(); g.computeVertexNormals();
  return g;
}

function clock(at, signs) {
  at.add(W, turned([[CLOCK.r + 0.045, 0], [CLOCK.r + 0.045, 0.012], [CLOCK.r + 0.028, 0.034], [CLOCK.r + 0.006, 0.04], [CLOCK.r, 0.03]], 40), { rx: Math.PI / 2, z: -0.03, ...WOOD });
  clockFace(at, signs, CLOCK.r);
  clockNote(at.at({ x: 0.012, y: -CLOCK.r - 0.075, z: 0.012, rz: -0.03 }), signs);
}

/** What water left on the plaster: once more the plaster of the ceiling, browner from ring to ring and at the rim as it is everywhere. */
function stain() {
  const m = new Mesher(), colour = [], sides = 84, rim = (a) => 0.8 + 0.13 * Math.sin(2 * a + 1) + 0.075 * Math.sin(3 * a + 4) + 0.045 * Math.sin(7 * a + 2) + 0.022 * Math.sin(15 * a), young = (a) => 0.86 + 0.15 * Math.sin(2 * a + 3) + 0.08 * Math.sin(5 * a + 1) + 0.03 * Math.sin(11 * a);
  // how far out, and how brown
  const rings = [[0.01, 0.34], [0.2, 0.3], [0.36, 0.26], [0.46, 0.34], [0.505, 0.62], [0.525, 0.95], [0.545, 0.3], [0.66, 0.14], [0.82, 0.18], [0.93, 0.36], [0.965, 0.8], [0.985, 0.42], [1.02, 0.1], [1.12, 0]];
  rings.forEach(([t, brown], j) => { for (let i = 0; i <= sides; i++) {
    const a = (i / sides) * Math.PI * 2, q = t * (t < 0.6 ? young(a) : rim(a)), k = brown * (0.72 + 0.28 * Math.sin(3 * a + j * 0.2) + 0.12 * Math.sin(8 * a + 1)), x = Math.cos(a) * q * 0.48, z = Math.sin(a) * q * 0.36;
    m.vertex([x, 0, z], [0, -1, 0], [x, z]);
    colour.push(1 - 0.36 * k, 1 - 0.54 * k, 1 - 0.74 * k, k * 0.1);
    if (i && j) { const d = j * (sides + 1) + i, c = d - 1, f = d - sides - 1, e = f - 1; m.index.push(e, c, f, f, c, d); }
  } });
  const g = m.build();
  g.setAttribute('color', new Float32BufferAttribute(colour, 4));
  return g;
}

/** The roof of this house is a story of its own. */
function leak(b, signs) {
  b.add('stucco', stain(), { x: DRIP.x, y: FLOOR + HIGH - 0.0015, z: DRIP.z, ry: 0.4, tint: CEILING, grime: 0.18 });
  const at = b.at({ x: DRIP.x + 0.03, y: FLOOR, z: DRIP.z - 0.02, ry: 0.6 }); // enamel, blue along the rim
  at.add('china', turned([[0.0001, 0.006], [0.102, 0.006], [0.106, 0], [0.11, 0.004], [0.1455, 0.258]], 30), { tint: linear('#dcd8cc'), grime: 0.5 });
  at.add('china', turned([[0.1455, 0.258], [0.151, 0.268], [0.147, 0.277], [0.141, 0.268], [0.1395, 0.25]], 30), { tint: linear('#26406e'), grime: 0.4 });
  at.add('china', turned([[0.1395, 0.25], [0.106, 0.012], [0.0001, 0.012]], 30), { tint: linear('#cfcabd'), grime: 0.6 });
  at.add('drink', turned([[0.116, 0.092], [0.0001, 0.0921]], 26), { tint: linear('#6f7a78'), grime: 0.05 });
  at.add('iron', tube(Array.from({ length: 15 }, (_, i) => { const a = (i / 14) * Math.PI; return [Math.cos(a) * 0.15, 0.255 - Math.sin(a) * 0.055, 0.02 + Math.sin(a) * 0.14]; }), 0.0032, { sides: 6 }), { tint: linear('#6b6d6e') });
  at.add('china', turned([[0.0001, 0], [0.013, 0.001], [0.0135, 0.09], [0.0001, 0.092]], 10), { x: 0, y: 0.2, z: 0.16, rz: Math.PI / 2, tint: linear('#6a4a30') });
}

/** The window is deep enough for a cat. */
function onSill(b) {
  const at = b.at({ x: WINDOW.x, y: FLOOR + WINDOW.sill, z: ROOM.z1 }), out = GLASS - ROOM.z1, half = WINDOW.w / 2;
  at.add(W, slab([[half + 0.07, 0], [half - 0.004, 0], [half - 0.004, out], [-half + 0.004, out], [-half + 0.004, 0], [-half - 0.07, 0], [-half - 0.07, -0.19], [half + 0.07, -0.19]], 0.034, { bevel: 0.007, along: 'x' }), { y: 0, tint: [0.95, 1, 1.05], grime: 0.22 });
  for (const x of [-1.5, -0.5, 0.5, 1.5]) at.add(W, moulding([[0, -0.19], [0.03, -0.18], [0.045, -0.1], [0.14, -0.03], [0.15, 0], [0, 0]], 0.05), { x, z: -0.03, ry: Math.PI, tint: [0.7, 0.72, 0.8], grime: 0.15 });
  const bed = at.at({ x: 1.42, y: 0.034, z: -0.032, ry: 0.06 });
  bed.add('fabric', cushion(0.46, 0.085, 0.28, { power: 3.2, sink: 0.05 }), { tint: linear('#8c4a3a'), grime: 0.25 }); // still hollow
  bed.add('fabric', tube(soft(0.42, 0.245, 3, 30).map(([x, z]) => [x, 0.045, z]), 0.004, { sides: 5, closed: true }), { tint: linear('#d8c39a'), grime: 0.2 });
  const plant = at.at({ x: -1.62, y: 0.034, z: -0.01 }), r = random('geranium'); // it wants water
  plant.add('china', turned([[0.0001, 0], [0.05, 0], [0.068, 0.1], [0.075, 0.1], [0.075, 0.122], [0.066, 0.122], [0.062, 0.1], [0.0001, 0.1]], 20), { tint: linear('#a5583a'), grime: 0.7 });
  for (let i = 0; i < 15; i++) { const a = r() * 6.3, h = 0.09 + r() * 0.19, q = 0.03 + r() * 0.09, x = Math.cos(a) * q, z = Math.sin(a) * q * 0.8; plant.add('fabric', tube([[x * 0.2, 0.1, z * 0.2], [x * 0.7, 0.1 + h * 0.6, z * 0.7], [x, 0.1 + h, z]], 0.0025, { sides: 4, caps: false }), { tint: linear('#6d7a42') }); plant.add('fabric', slab(circle(0.032 + r() * 0.014, 9).map(([u, v], k) => [u * (k % 2 ? 1 : 0.86), v * (k % 2 ? 1 : 0.86)]), 0.0015, { bevel: 0.0004, dish: 0.004 }), { x, y: 0.1 + h, z, rx: (r() - 0.3) * 1.3, rz: (r() - 0.5) * 1.3, tint: scaleTint(linear('#5f8244'), 0.7 + r() * 0.6), grime: 0.2 }); }
  for (const [x, z, h, hex] of [[-0.95, 0.02, 0.2, '#5d2a24'], [-0.918, 0.015, 0.17, '#2f4a3e'], [-0.885, 0.02, 0.185, '#a08a5c']]) at.add('fabric', box(0.028, h, 0.135, { base: true, bevel: 0.003 }), { x, y: 0.034, z, tint: linear(hex), grime: 0.3 });
}

/** Paper by the door, one over the other. */
function notices(at, signs) {
  at.add('plywood', box(0.5, 0.4, 0.014), { tint: [0.75, 0.6, 0.45], grime: 0.3 });
  papers(at.at({ z: 0.0085 }), signs);
}
