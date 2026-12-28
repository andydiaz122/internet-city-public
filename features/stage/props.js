// The twenty-six things of the kit in scenes.json. Each stands on the floor at the middle of its place with its front to +z, as large as the
// kit says. They are scenery: right from two metres, and no more triangles than they need.
import { box, tube, turned } from '../../src/geometry/shapes.js';
import { linear } from '../../src/geometry/colour.js';

const WOOD = linear('#9a6a42'), PALE = linear('#c9a06c'), DARK = linear('#2a2c2e'), STEEL = linear('#9aa0a4'), WHITE = linear('#efece4'), PAPER = linear('#f4f1e8'), LEAF = linear('#4c6a3c'), CLAY = linear('#a8623e'), BRASS = linear('#b08d4a');
const wood = (tint = WOOD, grime = 0.08) => ({ tint, grime }), paint = (tint, grime = 0.06) => ({ tint, grime });

const legs = (at, w, d, h, thick, o, material = 'wood_varnished') => { for (const x of [-1, 1]) for (const z of [-1, 1]) at.add(material, box(thick, h, thick, { base: true }), { x: x * (w / 2 - thick), z: z * (d / 2 - thick), ...o }); };
const table = (w, d, tint) => (at) => { at.add('plywood', box(w, 0.04, d, { bevel: 0.008 }), { y: 0.72, ...wood(tint) }); // oiled: varnish shows the sky, and a room has none
  at.add('wood_varnished', box(w - 0.14, 0.09, d - 0.14), { y: 0.655, ...wood(tint, 0.14) }); legs(at, w, d, 0.7, 0.055, wood(tint, 0.14)); };

export const PROPS = {
  door(at) {
    at.add('wood_painted', box(0.82, 2.03, 0.045, { base: true, bevel: 0.006 }), paint(linear('#b9b1a0')));
    for (const y of [0.55, 1.45]) at.add('wood_painted', box(0.56, 0.7, 0.015, { bevel: 0.006 }), { y, z: 0.026, ...paint(linear('#a9a08e')) });
    for (const x of [-0.45, 0.45]) at.add('wood_painted', box(0.08, 2.1, 0.1, { base: true }), { x, ...paint(WHITE) });
    at.add('wood_painted', box(0.98, 0.08, 0.1), { y: 2.08, ...paint(WHITE) });
    at.add('brass', tube([[0.32, 1.02, 0.03], [0.32, 1.02, 0.08], [0.21, 1.02, 0.08]], 0.011, { sides: 6 }), { tint: BRASS });
  },
  window(at) {
    const glass = linear('#dfe9ee');
    at.add('wood_painted', box(1.28, 1.18, 0.02), { y: 1.55, ...paint(glass, 0) });
    for (const x of [-0.66, 0, 0.66]) at.add('wood_painted', box(x ? 0.08 : 0.045, 1.3, 0.07), { x, y: 1.55, z: 0.02, ...paint(WHITE) });
    for (const y of [0.94, 1.55, 2.16]) at.add('wood_painted', box(1.4, y === 1.55 ? 0.04 : 0.08, 0.07), { y, z: 0.02, ...paint(WHITE) });
    at.add('wood_painted', box(1.5, 0.035, 0.18, { bevel: 0.006 }), { y: 0.9, z: 0.08, ...paint(WHITE, 0.12) });
  },
  desk(at) {
    at.add('plywood', box(1.6, 0.04, 0.8, { bevel: 0.008 }), { y: 0.72, ...wood() });
    for (const x of [-0.58, 0.58]) at.add('wood_varnished', box(0.4, 0.7, 0.7, { base: true, bevel: 0.006 }), { x, ...wood(WOOD, 0.14) });
    at.add('wood_varnished', box(0.8, 0.42, 0.03), { y: 0.48, z: 0.28, ...wood(WOOD, 0.14) });
    for (const x of [-0.58, 0.58]) for (const y of [0.2, 0.42, 0.61]) at.add('brass', box(0.12, 0.014, 0.018), { x, y, z: -0.36, tint: BRASS });
  },
  long_table: table(3.2, 1.1, linear('#8a6446')), table: table(1.2, 0.8, PALE),
  counter(at) {
    at.add('plywood', box(2.4, 0.05, 0.6, { bevel: 0.01 }), { y: 1.03, ...wood(linear('#7a4f30')) });
    at.add('wood_painted', box(2.3, 1, 0.5, { base: true }), paint(linear('#5d6e69'), 0.12));
    for (const x of [-0.76, 0, 0.76]) at.add('wood_painted', box(0.68, 0.76, 0.02, { bevel: 0.008 }), { x, y: 0.55, z: 0.255, ...paint(linear('#6c7e78')) });
    at.add('wood_painted', box(2.32, 0.1, 0.52, { base: true }), paint(DARK, 0.3));
  },
  chair(at) {
    at.add('plywood', box(0.42, 0.035, 0.42, { bevel: 0.012 }), { y: 0.445, ...wood(PALE) });
    for (const x of [-0.18, 0.18]) { at.add('wood_varnished', box(0.036, 0.44, 0.036, { base: true }), { x, z: 0.17, ...wood(PALE, 0.14) }); at.add('wood_varnished', box(0.036, 0.9, 0.036, { base: true }), { x, z: -0.19, rx: -0.05, ...wood(PALE, 0.14) }); }
    for (const y of [0.62, 0.74, 0.85]) at.add('wood_varnished', box(0.36, 0.05, 0.018, { bevel: 0.006 }), { y, z: -0.215 - (y - 0.45) * 0.05, ...wood(PALE) });
  },
  armchair(at) {
    const cloth = paint(linear('#8a4f3a'), 0.1);
    at.add('fabric', box(0.6, 0.2, 0.66, { bevel: 0.05 }), { y: 0.33, z: 0.04, ...cloth });
    at.add('fabric', box(0.78, 0.24, 0.8, { base: true, bevel: 0.03 }), { y: 0.06, ...cloth });
    at.add('fabric', box(0.78, 0.74, 0.18, { base: true, bevel: 0.06 }), { y: 0.2, z: -0.33, rx: -0.12, ...cloth });
    for (const x of [-0.34, 0.34]) at.add('fabric', box(0.13, 0.42, 0.74, { base: true, bevel: 0.05 }), { x, y: 0.17, z: 0.02, ...cloth });
    legs(at, 0.7, 0.72, 0.08, 0.05, wood(DARK));
  },
  bench(at) { at.add('plywood', box(1.6, 0.05, 0.38, { bevel: 0.01 }), { y: 0.425, ...wood(linear('#7a4f30')) }); for (const x of [-0.66, 0.66]) at.add('wood_varnished', box(0.06, 0.41, 0.34, { base: true }), { x, ...wood(linear('#7a4f30'), 0.16) }); },
  lectern(at) { at.add('wood_varnished', box(0.44, 0.95, 0.34, { base: true, bevel: 0.01 }), wood(linear('#7a4f30'))); at.add('wood_varnished', box(0.6, 0.03, 0.48, { bevel: 0.008 }), { y: 1.06, rx: -0.2, ...wood(linear('#8a5c3a')) }); at.add('wood_varnished', box(0.6, 0.05, 0.02), { y: 1.03, z: -0.24, ...wood(linear('#8a5c3a')) }); at.add('wood_varnished', box(0.52, 0.06, 0.42, { base: true }), wood(DARK)); },
  screen(at) { at.add('wood_painted', box(2.4, 1.5, 0.03), { y: 1.75, ...paint(linear('#23272b')) }); at.add('wood_painted', box(2.3, 1.4, 0.01), { y: 1.75, z: 0.018, ...paint(linear('#4a5660'), 0) }); for (const x of [-0.8, 0.8]) at.add('metal_painted', box(0.05, 1.05, 0.05, { base: true }), { x, z: -0.03, ...paint(DARK) }); },
  whiteboard(at) { at.add('wood_painted', box(1.8, 1.2, 0.03), { y: 1.55, ...paint(STEEL) }); at.add('wood_painted', box(1.72, 1.12, 0.01), { y: 1.55, z: 0.018, ...paint(linear('#f6f7f5'), 0.04) }); at.add('metal_painted', box(1.2, 0.02, 0.07), { y: 0.95, z: 0.04, ...paint(STEEL) }); },
  clock(at) {
    at.add('metal_painted', turned([[0.0001, 0], [0.175, 0], [0.175, 0.04], [0.16, 0.05]], 22), { y: 1.86, rx: Math.PI / 2, ...paint(DARK) });
    at.add('wood_painted', turned([[0.0001, 0.042], [0.158, 0.042]].reverse(), 22), { y: 1.86, rx: Math.PI / 2, ...paint(WHITE, 0) });
    at.add('metal_painted', box(0.012, 0.1, 0.004, { base: true }), { y: 1.86, z: 0.05, rz: -2.2, ...paint(DARK) }); at.add('metal_painted', box(0.009, 0.135, 0.004, { base: true }), { y: 1.86, z: 0.053, rz: 0.5, ...paint(DARK) });
  },
  shelf(at) {
    for (const x of [-0.58, 0.58]) at.add('wood_varnished', box(0.03, 1.9, 0.33, { base: true }), { x, ...wood(PALE) });
    at.add('wood_varnished', box(1.16, 1.88, 0.015, { base: true }), { z: -0.155, ...wood(PALE, 0.16) });
    ['#7a3b2e', '#33475b', '#c9992e', '#4d5d56', '#e0dbcf'].forEach((_, row) => at.add('wood_varnished', box(1.14, 0.028, 0.32), { y: 0.06 + row * 0.455, ...wood(PALE) }));
    const spines = ['#7a3b2e', '#33475b', '#c9b48e', '#4d5d56', '#8a6a45', '#e0dbcf', '#5b3a4f'];
    for (let row = 0; row < 4; row++) for (let i = 0; i < 6; i++) if ((row * 5 + i * 3) % 7 !== 4) at.add('wood_painted', box(0.12, 0.25 + ((row * 3 + i * 5) % 4) * 0.03, 0.22, { base: true }), { x: -0.44 + i * 0.165, y: 0.08 + row * 0.455, z: -0.02, ...paint(linear(spines[(row * 2 + i) % 7])) });
  },
  coat_rack(at) {
    at.add('wood_varnished', tube([[0, 0.02, 0], [0, 1.78, 0]], 0.022, { sides: 8 }), wood(DARK));
    for (let i = 0; i < 4; i++) { const a = (i * Math.PI) / 2, c = Math.cos(a), s = Math.sin(a); at.add('wood_varnished', tube([[0, 0.14, 0], [c * 0.24, 0.02, s * 0.24]], 0.016, { sides: 5 }), wood(DARK)); at.add('wood_varnished', tube([[0, 1.62, 0], [c * 0.15, 1.6, s * 0.15], [c * 0.19, 1.7, s * 0.19]], 0.011, { sides: 5 }), wood(DARK)); }
    at.add('fabric', box(0.3, 0.86, 0.12, { bevel: 0.05 }), { x: 0.13, y: 1.16, z: 0.02, ry: 0.4, ...paint(linear('#33475b'), 0.1) });
  },
  plant(at) {
    at.add('wood_painted', turned([[0.0001, 0], [0.12, 0], [0.16, 0.26], [0.175, 0.26], [0.175, 0.3], [0.15, 0.3], [0.14, 0.26], [0.0001, 0.26]], 14), paint(CLAY, 0.2));
    for (let i = 0; i < 11; i++) { const a = i * 2.4, lift = 0.34 + ((i * 7) % 5) * 0.11, out = 0.13 + ((i * 3) % 4) * 0.03; at.add('wood_painted', box(0.075, lift, 0.012, { base: true, bevel: 0.004 }), { x: Math.cos(a) * 0.05, y: 0.25, z: Math.sin(a) * 0.05, ry: -a + Math.PI / 2, rx: out * 2.1, ...paint(LEAF.map((v) => v * (0.8 + (i % 3) * 0.2)), 0.05) }); }
  },
  lamp(at) {
    at.add('metal_painted', turned([[0.15, 0], [0.15, 0.02], [0.02, 0.035], [0.0001, 0.035]], 18), paint(DARK));
    at.add('metal_painted', tube([[0, 0.02, 0], [0, 1.36, 0]], 0.011, { sides: 7 }), paint(DARK));
    at.add('fabric', turned([[0.175, 1.3], [0.115, 1.6]], 20), { tint: linear('#f2ddb0'), grime: 0 });
  },
  rug(at) { at.add('fabric', box(2.4, 0.01, 1.6), { y: 0.006, ...paint(linear('#7d3a34'), 0.1) }); at.add('fabric', box(2.1, 0.012, 1.3), { y: 0.007, ...paint(linear('#a65a48'), 0.1) }); },
  box(at) { at.add('plywood', box(0.5, 0.35, 0.4, { base: true, bevel: 0.004 }), { tint: linear('#b58a58'), grime: 0.12 }); at.add('wood_painted', box(0.06, 0.004, 0.402), { y: 0.351, ...paint(linear('#d9c7a0')) }); },
  phone(at) { at.add('wood_painted', box(0.08, 0.012, 0.16, { base: true, bevel: 0.004 }), paint(DARK, 0)); at.add('wood_painted', box(0.07, 0.002, 0.145), { y: 0.013, ...paint(linear('#5d7687'), 0) }); },
  laptop(at) { at.add('metal_painted', box(0.33, 0.014, 0.23, { base: true, bevel: 0.004 }), paint(STEEL, 0)); at.add('metal_painted', box(0.33, 0.21, 0.01, { base: true }), { y: 0.012, z: 0.115, rx: 0.25, ...paint(STEEL, 0) }); at.add('wood_painted', box(0.27, 0.002, 0.09), { y: 0.015, z: 0.03, ...paint(DARK, 0) }); },
  folder(at) { at.add('wood_painted', box(0.24, 0.02, 0.32, { base: true, bevel: 0.003 }), { ry: 0.12, ...paint(linear('#b8934f')) }); at.add('wood_painted', box(0.215, 0.006, 0.3), { y: 0.022, ry: 0.15, ...paint(PAPER, 0) }); },
  paper(at) { at.add('wood_painted', box(0.21, 0.004, 0.3, { base: true }), { ry: -0.16, ...paint(PAPER, 0) }); at.add('wood_painted', box(0.21, 0.004, 0.3, { base: true }), { y: 0.004, ry: 0.06, ...paint(WHITE, 0) }); },
  pen(at) { at.add('wood_painted', tube([[0, 0.007, -0.07], [0, 0.007, 0.07]], 0.0055, { sides: 5 }), { ry: 0.7, ...paint(linear('#1f3550'), 0) }); },
  cup(at) { at.add('wood_painted', turned([[0.03, 0], [0.038, 0.02], [0.04, 0.095], [0.035, 0.095], [0.032, 0.02], [0.0001, 0.016]], 16), paint(WHITE, 0)); at.add('wood_painted', turned([[0.0001, 0.08], [0.036, 0.08]].reverse(), 14), paint(linear('#3a241a'), 0)); at.add('wood_painted', tube([[0.037, 0.078, 0], [0.062, 0.07, 0], [0.062, 0.035, 0], [0.036, 0.026, 0]], 0.006, { sides: 5 }), paint(WHITE, 0)); },
  bottle(at) { at.add('wood_painted', turned([[0.0001, 0], [0.036, 0], [0.038, 0.02], [0.038, 0.17], [0.014, 0.23], [0.013, 0.29], [0.016, 0.295], [0.0001, 0.3]], 14), paint(linear('#27452f'), 0)); at.add('wood_painted', turned([[0.0388, 0.06], [0.0388, 0.14]], 14), paint(PAPER, 0)); },
};
const framed = (at, x, y, w, h, tint) => { at.add('wood_varnished', box(w + 0.05, h + 0.05, 0.02, { bevel: 0.006 }), { x, y, ...wood(WOOD) }); at.add('wood_painted', box(w, h, 0.006), { x, y, z: 0.011, ...paint(PAPER, 0) }); at.add('wood_painted', box(w * 0.7, h * 0.66, 0.004), { x, y, z: 0.015, ...paint(linear(tint), 0) }); };
/** One thing more than the script asks for, so that a room is somebody's and not anybody's. Those on walls hang with their middle at y = 0;
 *  `coat` hangs over the back of a chair and stands where the chair stands. Which room has which: `own` in cast.js. */
export const OWN = {
  coat(at) {
    const cloth = paint(linear('#57503f'), 0.12);
    at.add('fabric', box(0.42, 0.56, 0.035, { bevel: 0.015 }), { y: 0.63, z: -0.268, rx: 0.03, ...cloth });
    at.add('fabric', box(0.4, 0.2, 0.03, { bevel: 0.013 }), { y: 0.82, z: -0.19, rx: -0.05, ...cloth });
    at.add('fabric', box(0.42, 0.05, 0.12, { bevel: 0.022 }), { y: 0.924, z: -0.23, ...cloth });
    at.add('fabric', box(0.2, 0.09, 0.05, { bevel: 0.02 }), { y: 0.955, z: -0.25, ...cloth }); // the collar
    for (const x of [-0.2, 0.2]) at.add('fabric', box(0.075, 0.46, 0.05, { bevel: 0.022 }), { x, y: 0.68, z: -0.29, rz: x * 0.3, ...cloth });
    at.add('fabric', box(0.08, 0.52, 0.018, { bevel: 0.007 }), { x: 0.07, y: 0.68, z: -0.322, rz: 0.05, ...paint(linear('#a8442f'), 0.05) }); // a scarf
  },
  calendar(at) {
    at.add('wood_painted', box(0.3, 0.46, 0.008), paint(PAPER, 0));
    at.add('wood_painted', box(0.27, 0.18, 0.003), { y: 0.125, z: 0.006, ...paint(linear('#6f94a8'), 0) }); at.add('wood_painted', box(0.27, 0.07, 0.003), { y: 0.07, z: 0.007, ...paint(linear('#5f7a4c'), 0) });
    for (let i = 0; i < 28; i++) at.add('wood_painted', box(0.026, 0.024, 0.002), { x: -0.114 + (i % 7) * 0.038, y: -0.03 - Math.floor(i / 7) * 0.044, z: 0.005, ...paint(i === 17 ? linear('#c4382a') : linear('#c9c3b4'), 0) }); // the day is marked
    at.add('metal_painted', box(0.28, 0.012, 0.012), { y: 0.23, z: 0.004, ...paint(DARK) });
  },
  photos(at) { framed(at, -0.3, 0.02, 0.2, 0.26, '#8a6f58'); framed(at, 0, -0.04, 0.24, 0.18, '#5f7a80'); framed(at, 0.31, 0.05, 0.18, 0.22, '#b08a5a'); },
  drawing(at) { // by somebody of six
    at.add('wood_painted', box(0.36, 0.27, 0.003), { rz: 0.05, ...paint(WHITE, 0) });
    for (const [x, y, w, h, tint] of [[0, -0.09, 0.32, 0.05, '#6fa04a'], [-0.05, 0, 0.13, 0.12, '#d2563c'], [-0.05, 0.075, 0.16, 0.025, '#4a5fa0'], [0.11, 0.08, 0.05, 0.05, '#f0c23a'], [0.09, -0.03, 0.02, 0.09, '#7a4a2a'], [0.09, 0.02, 0.07, 0.05, '#4f8a3a']]) at.add('wood_painted', box(w, h, 0.002), { x, y, z: 0.003, rz: 0.05, ...paint(linear(tint), 0) });
    for (const x of [-0.16, 0.16]) at.add('metal_painted', box(0.014, 0.014, 0.006), { x, y: 0.12 + x * 0.05, z: 0.004, ...paint(linear('#c4382a'), 0) });
  },
  mug(at) { const glaze = paint(linear('#c9702f'), 0); at.add('wood_painted', turned([[0.036, 0], [0.041, 0.012], [0.041, 0.095], [0.036, 0.095], [0.034, 0.02], [0.0001, 0.014]], 16), glaze); at.add('wood_painted', turned([[0.0001, 0.082], [0.036, 0.082]].reverse(), 14), paint(linear('#3a241a'), 0)); at.add('wood_painted', tube([[0.04, 0.02, 0], [0.068, 0.03, 0], [0.068, 0.07, 0], [0.04, 0.08, 0]], 0.006, { sides: 6 }), glaze); },
  flowers(at) {
    at.add('wood_painted', turned([[0.0001, 0], [0.04, 0], [0.058, 0.07], [0.032, 0.15], [0.04, 0.17], [0.034, 0.17], [0.0001, 0.12]], 14), paint(linear('#5f8a96'), 0));
    for (let i = 0; i < 7; i++) { const a = i * 2.4, out = 0.05 + (i % 3) * 0.035, y = 0.3 + ((i * 5) % 4) * 0.035, x = Math.cos(a) * out, z = Math.sin(a) * out; at.add('wood_painted', tube([[0, 0.14, 0], [x * 0.6, y * 0.8, z * 0.6], [x, y, z]], 0.004, { sides: 4, caps: false }), paint(LEAF, 0)); at.add('wood_painted', turned([[0.0001, -0.02], [0.022, -0.012], [0.027, 0.012], [0.016, 0.034], [0.0001, 0.02]], 9), { x, y, z, ...paint(linear(['#e2b43a', '#d2563c', '#efe6d0'][i % 3]), 0) }); }
  },
  bag(at) { const hide = paint(linear('#7a4a2c'), 0.12); at.add('fabric', box(0.4, 0.29, 0.13, { base: true, bevel: 0.03 }), hide); at.add('fabric', box(0.41, 0.17, 0.02, { bevel: 0.008 }), { y: 0.21, z: 0.07, rx: -0.05, ...hide }); at.add('wood_varnished', tube([[-0.12, 0.28, 0], [-0.1, 0.39, 0], [0.1, 0.39, 0], [0.12, 0.28, 0]], 0.011, { sides: 6 }), wood(DARK)); for (const x of [-0.11, 0.11]) at.add('brass', box(0.03, 0.035, 0.012), { x, y: 0.15, z: 0.084, tint: BRASS }); },
  shoes(at) { for (const [x, z, ry] of [[-0.07, 0, 0.1], [0.08, 0.03, -0.25]]) { at.add('fabric', box(0.075, 0.05, 0.18, { base: true, bevel: 0.022 }), { x, z, ry, ...paint(linear('#c4382a'), 0.14) }); at.add('fabric', box(0.075, 0.08, 0.075, { base: true, bevel: 0.022 }), { x: x - Math.sin(ry) * 0.05, z: z - 0.05, ry, ...paint(linear('#c4382a'), 0.14) }); at.add('wood_painted', box(0.08, 0.014, 0.19, { base: true, bevel: 0.004 }), { x, z, ry, ...paint(WHITE, 0.2) }); } },
  radio(at) { at.add('wood_varnished', box(0.32, 0.19, 0.13, { base: true, bevel: 0.018 }), wood(linear('#c98f5a'))); at.add('fabric', box(0.16, 0.13, 0.004), { x: -0.055, y: 0.095, z: 0.066, ...paint(linear('#d9cba6'), 0) }); for (const y of [0.13, 0.065]) at.add('brass', turned([[0.0001, 0], [0.017, 0], [0.015, 0.016], [0.0001, 0.017]], 12), { x: 0.09, y, z: 0.065, rx: Math.PI / 2, tint: BRASS }); },
  papers(at) { for (let i = 0; i < 9; i++) at.add('wood_painted', box(0.215, 0.016 + (i % 3) * 0.012, 0.3, { base: true, bevel: 0.002 }), { x: ((i * 7) % 5) * 0.012 - 0.02, y: i * 0.027, z: ((i * 3) % 4) * 0.01, ry: ((i * 5) % 7) * 0.05 - 0.14, ...paint(i % 4 === 1 ? linear('#b8934f') : PAPER, 0.04) }); },
};
/** What stands in the way of whoever walks, and what other things can lie on: [width, depth, height]. */
export const SOLID = { desk: [1.6, 0.8, 0.74], long_table: [3.2, 1.1, 0.74], table: [1.2, 0.8, 0.74], counter: [2.4, 0.6, 1.055], armchair: [0.8, 0.85, 0.95], bench: [1.6, 0.4, 0.45], lectern: [0.6, 0.5, 1.1], shelf: [1.2, 0.35, 1.9], plant: [0.4, 0.4, 0.9], coat_rack: [0.5, 0.5, 1.8], box: [0.5, 0.4, 0.35], chair: [0.45, 0.5, 0.9] };
/** Where small things lie, in metres from the middle of what carries them, so that they do not lie in one another. */
export const LIES = { folder: [-0.25, 0.02], paper: [0.05, 0.05], pen: [0.27, 0.05], cup: [0.52, -0.05], laptop: [-0.42, -0.12], phone: [0.4, 0.14], bottle: [0.32, -0.05] };

/** Two chairs in the middle, before anybody has come. The ladder and the tape stay where they are. */
export function idleChairs(batch) { PROPS.chair(batch.at({ x: -0.75, z: 0.3, ry: 1.2 })); PROPS.chair(batch.at({ x: 0.85, z: 0, ry: -1.4 })); }
export function ladder(at) {
  for (const s of [-1, 1]) { for (const x of [-0.24, 0.24]) at.add('wood_varnished', tube([[x, 0.01, s * 0.55], [x * 0.7, 2.35, 0.03 * s]], 0.024, { sides: 6 }), wood(PALE, 0.2)); }
  for (let i = 0; i < 7; i++) { const t = (i + 0.7) / 7.4; at.add('wood_varnished', box(0.46 * (1 - t * 0.28), 0.03, 0.08), { y: 2.35 * t, z: 0.55 * (1 - t) + 0.02, ...wood(PALE, 0.2) }); }
  at.add('wood_varnished', box(0.4, 0.035, 0.24, { bevel: 0.006 }), { y: 2.36, ...wood(PALE, 0.2) });
}
