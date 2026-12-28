// What stands about on a studio lot, each thing in a frame of its own: x and z are its middle, y = 0 the paving, the front faces +z.
import { CatmullRomCurve3, Vector3 } from 'three/webgpu';
import { linear } from '../../geometry/colour.js';
import { Mesher, box, moulding, tube, turned } from '../../geometry/shapes.js';
import { fitText } from '../../materials/signs.js';
import { lit } from '../shopfronts/room.js';
import { shade } from './kit.js';

export const CONDENSED = '"DIN Condensed", "Arial Narrow", sans-serif', SERIF = '"Times New Roman", Times, serif';
export const TIMBER = 'wood_painted', BATTEN = linear('#c39a66'), PLY = linear('#c9bda4'); // fir as it comes from the saw
const BLACK = linear('#1a1d1f'), ALU = linear('#b9bcbd'), CANVAS = linear('#5d5a46');

const round = (points, r, sides = 5) => tube(new CatmullRomCurve3(points.map((p) => new Vector3(...p))).getPoints(points.length * 5), r, { sides });
const lens = turned([[0.0001, 0], [0.15, 0.001]], 18);

/** A weight that keeps what stands on one leg from falling over. */
export function sandBag(at, { x = 0, z = 0, ry = 0, y = 0, tint = CANVAS } = {}) {
  at.add('fabric', box(0.4, 0.13, 0.24, { base: true, bevel: 0.055 }), { x, y, z, ry, tint, grime: 0.3 });
  at.add('fabric', box(0.1, 0.03, 0.27, { bevel: 0.01 }), { x, y: y + 0.13, z, ry, tint: shade(tint, 0.6), grime: 0.3 });
}

/** A film lamp on three legs. `tip`: how far it looks down; `on`: how bright the glass is, 0 for a lamp that only waits. */
export function lampStand(at, { high = 2.7, tip = 0.35, on = 0, size = 1, bag = true } = {}) {
  const steel = { tint: BLACK, grime: 0.16 };
  for (let i = 0; i < 3; i++) {
    const a = 0.5 + (i * Math.PI * 2) / 3, c = Math.cos(a), s = Math.sin(a);
    at.add('metal_painted', tube([[0, 0.95, 0], [c * 0.62, 0.02, s * 0.62]], 0.017, { sides: 6 }), steel);
    at.add('metal_painted', tube([[0, 0.32, 0], [c * 0.4, 0.34, s * 0.4]], 0.01, { sides: 5 }), steel);
  }
  at.add('metal_painted', tube([[0, 0.25, 0], [0, high * 0.6, 0]], 0.024, { sides: 8 }), steel);
  at.add('steel', tube([[0, high * 0.6, 0], [0, high - 0.24 * size, 0]], 0.015, { sides: 8 }), { grime: 0.1 });
  at.add('metal_painted', turned([[0.0001, -0.03], [0.045, -0.03], [0.045, 0.03], [0.0001, 0.03]], 10), { y: high * 0.6, ...steel });
  const head = at.at({ y: high, rx: tip, s: size }), body = { tint: linear('#26292b'), grime: 0.14 };
  at.add('metal_painted', tube([[-0.24 * size, 0, 0], [-0.24 * size, -0.24 * size, 0], [0.24 * size, -0.24 * size, 0], [0.24 * size, 0, 0]], 0.014, { sides: 6 }), { y: high, ...steel });
  head.add('metal_painted', turned([[0.0001, -0.24], [0.11, -0.23], [0.17, -0.16], [0.17, 0.12], [0.2, 0.14], [0.2, 0.2], [0.17, 0.2]], 18), { rx: Math.PI / 2, ...body });
  for (let i = 0; i < 4; i++) head.add('metal_painted', box(0.3, 0.012, 0.05), { y: 0.176, z: -0.14 + i * 0.07, tint: BLACK, grime: 0.2 }); // where the heat gets out
  for (const [x, y, rx, ry, w] of [[0, 0.27, -0.5, 0, 0.36], [0, -0.27, 0.5, 0, 0.36], [0.27, 0, 0, 0.5, 0], [-0.27, 0, 0, -0.5, 0]]) head.add('metal_painted', box(w || 0.008, w ? 0.008 : 0.36, 0.24), { x, y, z: 0.3, rx, ry, ...body });
  if (on) lit(head, lens, { z: 0.185, rx: -Math.PI / 2, glow: on, light: 0, tint: [1, 0.96, 0.88] });
  else head.add('window_glass', lens, { z: 0.185, rx: -Math.PI / 2 });
  if (bag) sandBag(at, { x: Math.cos(0.5) * 0.44, z: Math.sin(0.5) * 0.44, ry: 0.7, y: 0.02 });
}

/** One bare bulb on a stand: it burns on every stage on which nobody is, so that nobody falls into the dark. */
export function ghostLight(at) {
  const steel = { tint: BLACK, grime: 0.16 };
  at.add('metal_painted', turned([[0.0001, 0], [0.24, 0], [0.24, 0.025], [0.05, 0.05], [0.022, 0.09], [0.0001, 0.09]], 22), steel);
  at.add('metal_painted', tube([[0, 0.05, 0], [0, 1.52, 0]], 0.014, { sides: 8 }), steel);
  at.add('brass', turned([[0.0001, 0], [0.026, 0], [0.026, 0.07], [0.0001, 0.075]], 12), { y: 1.5, grime: 0.1 });
  lit(at, turned([[0.0001, 0], [0.02, 0.012], [0.024, 0.04], [0.052, 0.085], [0.056, 0.12], [0.036, 0.155], [0.0001, 0.17]], 16), { y: 1.56, glow: 4.2, light: 0, tint: [1, 0.95, 0.82] });
  for (let i = 0; i < 5; i++) { const a = (i * Math.PI * 2) / 5, c = Math.cos(a), s = Math.sin(a); at.add('metal_painted', tube([[c * 0.03, 1.55, s * 0.03], [c * 0.085, 1.64, s * 0.085], [c * 0.07, 1.74, s * 0.07], [0, 1.78, 0]], 0.0035, { sides: 4, caps: false }), steel); }
}

/** A travelling box with metal edges on four wheels. What is inside is written on it. */
export function flightCase(at, signs, { w = 1.1, h = 0.72, d = 0.66, tint = '#20262c', label = '', open = false } = {}) {
  const foot = 0.13, body = { tint: linear(tint), grime: 0.18 }, edge = { tint: ALU, grime: 0.14 };
  at.add('metal_painted', box(w - 0.02, h, d - 0.02, { base: true }), { y: foot, ...body });
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    at.add('metal_painted', box(0.045, h + 0.02, 0.045, { base: true, bevel: 0.008 }), { x: sx * (w / 2 - 0.015), y: foot, z: sz * (d / 2 - 0.015), ...edge });
    at.add('metal_painted', turned([[0.0001, -0.02], [0.055, -0.02], [0.055, 0.02], [0.0001, 0.02]], 12), { x: sx * (w / 2 - 0.12), y: 0.055, z: sz * (d / 2 - 0.1), rz: Math.PI / 2, tint: BLACK, grime: 0.3 });
  }
  for (const y of [0.015, h * 0.7, h]) for (const s of [-1, 1]) {
    at.add('metal_painted', box(w, 0.035, 0.03, { bevel: 0.006 }), { y: foot + y, z: s * (d / 2 - 0.005), ...edge });
    at.add('metal_painted', box(0.03, 0.035, d, { bevel: 0.006 }), { x: s * (w / 2 - 0.005), y: foot + y, ...edge });
  }
  for (const x of [-w * 0.28, w * 0.28]) at.add('metal_painted', box(0.13, 0.13, 0.012, { bevel: 0.004 }), { x, y: foot + h * 0.7, z: d / 2 + 0.008, tint: shade(ALU, 0.8), grime: 0.1 });
  if (open) at.add('metal_painted', box(w - 0.02, 0.05, d, { bevel: 0.01 }), { y: foot + h + d * 0.42, z: -d / 2 - 0.1, rx: -1.25, ...body });
  if (label) signs.add(at, { width: w * 0.8, height: h * 0.3, y: foot + h * 0.34, z: d / 2 - 0.006, sharpness: 170 }, (g, a, b) => { g.fillStyle = '#ece6d6'; fitText(g, label, `700 {}px ${CONDENSED}`, a, b * 1.1, 0.04); g.fillText(label, a / 2, b * 0.56); });
}

/** Clothes of people who somebody will be for an hour. `r` decides who. */
export function costumeRail(at, r, { long = 2.2 } = {}) {
  const steel = { tint: linear('#8d9293'), grime: 0.12 }, half = long / 2;
  for (const s of [-1, 1]) {
    at.add('metal_painted', tube([[s * half, 0.09, 0], [s * half, 1.72, 0]], 0.017, { sides: 8 }), steel);
    at.add('metal_painted', tube([[s * half, 0.1, -0.3], [s * half, 0.1, 0.3]], 0.017, { sides: 8 }), steel);
    for (const z of [-0.3, 0.3]) at.add('metal_painted', turned([[0.0001, -0.015], [0.045, -0.015], [0.045, 0.015], [0.0001, 0.015]], 10), { x: s * half, y: 0.045, z, rz: Math.PI / 2, tint: BLACK, grime: 0.3 });
  }
  for (const y of [0.2, 1.72]) at.add('metal_painted', tube([[-half, y, 0], [half, y, 0]], 0.017, { sides: 8 }), steel);
  const cloth = ['#7c2f2a', '#2f4257', '#c9b48a', '#3d4a3a', '#d9d2c4', '#8a5a34', '#54606b', '#b9863a', '#2b2b30', '#a86f6a', '#5f7480'];
  for (let i = 0, n = Math.floor(long / 0.15); i < n; i++) {
    const x = -half + 0.14 + i * 0.15 + r.range(-0.02, 0.02), tall = r.range(0.7, 1.32), wide = r.range(0.4, 0.5), thick = r.range(0.06, 0.11), one = at.at({ x, y: 1.6, ry: Math.PI / 2 + r.range(-0.16, 0.16), rz: r.range(-0.015, 0.015) }), look = { tint: linear(cloth[(i * 7 + 3) % cloth.length]), grime: 0.08 };
    one.add('metal_painted', tube([[0, 0.13, 0], [0, 0.03, 0]], 0.005, { sides: 4, caps: false }), steel);
    one.add('fabric', garment(wide, tall, thick), look);
    for (const s of [-1, 1]) one.add('fabric', box(0.09, Math.min(0.62, tall * 0.8), thick * 0.9, { bevel: 0.03 }), { x: s * (wide / 2 + 0.02), y: -0.4, rz: s * 0.09, ...look });
  }
}

/** Something with shoulders, hanging: narrow at the neck, wider toward the hem. */
function garment(w, h, d) {
  const m = new Mesher(), half = w / 2, line = [[0.05, 0], [half * 0.86, -0.07], [half, -0.12], [half * 0.9, -h * 0.45], [half * 1.06, -h]];
  for (const z of [1, -1]) {
    const outline = [...line.map(([x, y]) => [x, y]), ...line.toReversed().map(([x, y]) => [-x, y])], ids = outline.map(([x, y]) => m.vertex([x * z, y, (z * d) / 2], [0, 0, z], [x, y]));
    const n = ids.length;
    for (let i = 0; i < line.length - 1; i++) { const a = ids[i], b = ids[i + 1], c = ids[n - 2 - i], e = ids[n - 1 - i]; m.index.push(a, e, c, a, c, b); }
  }
  for (const s of [1, -1]) line.slice(1).forEach(([bx, by], i) => {
    const [ax, ay] = line[i], l = Math.hypot(bx - ax, by - ay), n = [(s * -(by - ay)) / l, (bx - ax) / l, 0], a = [s * ax, ay], b = [s * bx, by], z = (s * d) / 2;
    m.quad([...a, z], [...a, -z], [...b, -z], [...b, z], n, [0, 0], [d, 0], [d, l], [0, l]);
  });
  return m.build();
}

/** A folding chair with canvas for a seat and a back. `name` is written on the back, where others read it. */
export function canvasChair(at, signs, { tint = '#2f4a57', name = '' } = {}) {
  const wood = { tint: linear('#c79a62'), grime: 0.14 }, cloth = { tint: linear(tint), grime: 0.1 };
  for (const x of [-0.27, 0.27]) {
    at.add('wood_varnished', box(0.03, 0.62, 0.04), { x, y: 0.31, z: 0.02, rx: 0.62, ...wood });
    at.add('wood_varnished', box(0.03, 0.62, 0.04), { x: x * 0.92, y: 0.31, z: 0.02, rx: -0.62, ...wood });
    at.add('wood_varnished', box(0.045, 0.03, 0.5, { bevel: 0.008 }), { x, y: 0.68, ...wood });
    at.add('wood_varnished', box(0.03, 0.44, 0.035, { base: true }), { x, y: 0.55, z: -0.21, ...wood });
  }
  at.add('fabric', box(0.52, 0.02, 0.4), { y: 0.47, ...cloth });
  at.add('fabric', box(0.56, 0.2, 0.024), { y: 0.88, z: -0.21, ...cloth });
  if (name) signs.add(at, { width: 0.46, height: 0.12, y: 0.88, z: -0.224, ry: Math.PI, sharpness: 260 }, (g, w, h) => { g.fillStyle = '#f1ead8'; fitText(g, name, `700 {}px ${CONDENSED}`, w, h, 0.06); g.fillText(name, w / 2, h * 0.56); });
}

/** Cables from one place to another, lying as they fell. points: [x, z] on the paving. */
export function cable(batch, points, { r = 0.013, y = 0.163, tint = BLACK } = {}) {
  batch.add('metal_painted', round(points.map(([x, z]) => [x, y, z]), r), { tint, grime: 0.3 });
}

/** Where people walk, cables go under a hump of black rubber with a yellow lid. */
export function cableRamp(at, { long = 2.7 } = {}) {
  for (let i = 0, n = Math.round(long / 0.9); i < n; i++) {
    const x = (i - (n - 1) / 2) * 0.9;
    at.add('metal_painted', moulding([[0.24, 0], [0.09, 0.05], [-0.09, 0.05], [-0.24, 0]], 0.89), { x, tint: BLACK, grime: 0.34 });
    at.add('metal_painted', box(0.88, 0.006, 0.17), { x, y: 0.052, tint: linear('#d9a520'), grime: 0.3 });
  }
}

/** The day, hour by hour, on a board everybody walks past. */
export function callSheet(at, signs) {
  const wood = { tint: linear('#b98d5a'), grime: 0.16 };
  for (const s of [-1, 1]) {
    at.add('wood_varnished', box(0.06, 2.05, 0.05, { base: true, bevel: 0.008 }), { x: s * 0.66, rx: -0.09, z: 0.06, ...wood });
    at.add('wood_varnished', box(0.05, 1.95, 0.04, { base: true }), { x: s * 0.62, rx: 0.32, z: -0.72, ...wood });
  }
  const face = at.at({ y: 1.3, z: -0.03, rx: -0.09 });
  face.add('wood_painted', box(1.36, 1.44, 0.04, { bevel: 0.01 }), { tint: linear('#a9814f'), grime: 0.14 });
  face.add('wood_varnished', box(1.44, 0.07, 0.07, { bevel: 0.012 }), { y: 0.74, ...wood });
  face.add('wood_varnished', box(1.44, 0.07, 0.07, { bevel: 0.012 }), { y: -0.74, ...wood });
  signs.add(face, { width: 1.22, height: 1.34, z: 0.023, sharpness: 420 }, (g, w, h) => {
    g.fillStyle = '#f3eee1'; g.fillRect(3, 2, w - 6, h - 4);
    g.fillStyle = '#1b1916'; g.font = `700 14px ${CONDENSED}`; g.fillText('CALL SHEET', w / 2, 12);
    g.font = `italic 5.4px ${SERIF}`; g.fillText('Whoever comes early may go over it once more.', w / 2, 22);
    g.fillRect(9, 27, w - 18, 0.5);
    const rows = [['8:00', 'Set 2: the kitchen, before the call', 'Hall 3, closed set'], ['9:30', 'Rain', 'behind the street front'], ['10:15', 'The first sentence', 'Stage 1'], ['10:16', 'The first sentence, again', 'Stage 1'], ['11:40', 'A pause that is long enough', 'Stage 1'], ['13:00', 'Lunch. Nobody rehearses lunch.', 'where the sun is'], ['14:00', 'A hundred people', 'the long way'], ['16:20', 'The door opens. You are ready.', 'taped floor'], ['17:00', 'What if it goes well', 'Hall 2']];
    rows.forEach(([time, what, where], i) => {
      const y = 34.5 + i * 10.6;
      g.textAlign = 'left'; g.fillStyle = '#7d2418'; g.font = `700 6.2px ${CONDENSED}`; g.fillText(time, 9, y);
      g.fillStyle = '#1b1916'; g.font = `5.3px ${SERIF}`; g.fillText(what, 25, y - 0.6);
      g.fillStyle = '#6b655a'; g.font = `italic 3.7px ${SERIF}`; g.fillText(where, 25, y + 4);
      g.fillStyle = 'rgba(27,25,22,.25)'; g.fillRect(9, y + 6.6, w - 18, 0.2);
    });
    g.strokeStyle = '#2b4c9b'; g.lineWidth = 0.7; g.beginPath(); g.ellipse(17, 34.5 + 3 * 10.6, 10, 4.2, -0.06, 0, 6.6); g.stroke(); // somebody has marked the one that matters
    g.textAlign = 'center';
  });
  for (const [x, y, tint] of [[-0.55, 0.62, '#b23a2a'], [0.55, 0.62, '#2f5d8a'], [-0.55, -0.62, '#d9a520'], [0.55, -0.62, '#b23a2a']]) face.add('metal_painted', turned([[0.0001, 0], [0.012, 0], [0.014, 0.012], [0.0001, 0.018]], 8), { x, y, z: 0.024, rx: Math.PI / 2, tint: linear(tint) });
}

/** A piece of scenery from both sides: a painted wall, and behind it plywood on battens, held up by braces with a weight on their foot.
 *  `faces` is the paint of the front; `label` is stencilled on the back, so that it finds its way home. */
export function flat(at, signs, { wide, high = 3.6, tint, label = '', window = null, reach = 1.25 }) {
  const n = Math.max(1, Math.round(wide / 1.22)), step = (wide - 0.06) / n, wood = { tint: BATTEN, grime: 0.14 };
  const pieces = window ? [[-wide / 2, window.x - window.w / 2, 0, high], [window.x + window.w / 2, wide / 2, 0, high], [window.x - window.w / 2, window.x + window.w / 2, 0, window.y], [window.x - window.w / 2, window.x + window.w / 2, window.y + window.h, high]] : [[-wide / 2, wide / 2, 0, high]];
  for (const [x0, x1, y0, y1] of pieces) {
    at.add('stucco', box(x1 - x0, y1 - y0, 0.02, { base: true }), { x: (x0 + x1) / 2, y: y0, z: 0.05, tint: linear(tint), grime: 0.1 });
    at.add('plywood', box(x1 - x0, y1 - y0, 0.02, { base: true }), { x: (x0 + x1) / 2, y: y0, z: 0.02, tint: shade(PLY, 0.8), grime: 0.14 });
  }
  if (window) for (const [w, h, x, y] of [[window.w + 0.16, 0.08, 0, -0.04], [window.w + 0.16, 0.08, 0, window.h + 0.04], [0.08, window.h, -window.w / 2 - 0.04, window.h / 2], [0.08, window.h, window.w / 2 + 0.04, window.h / 2], [0.04, window.h, 0, window.h / 2], [window.w, 0.04, 0, window.h / 2]]) at.add('wood_painted', box(w, h, 0.12), { x: window.x + x, y: window.y + y, z: 0.03, tint: linear('#efe8d8'), grime: 0.1 });
  for (let i = 0; i <= n; i++) at.add(TIMBER, box(0.06, high, 0.08, { base: true }), { x: -wide / 2 + 0.03 + i * step, z: -0.03, ...wood });
  for (const y of [0.05, high * 0.5, high - 0.05]) at.add(TIMBER, box(wide, 0.06, 0.08), { y, z: -0.03, ...wood });
  for (let i = 0; i < n; i++) at.add(TIMBER, box(Math.hypot(step, high * 0.44), 0.05, 0.05), { x: -wide / 2 + (i + 0.5) * step, y: high * (i % 2 ? 0.26 : 0.74), z: -0.03, rz: (i % 2 ? 1 : -1) * Math.atan2(high * 0.44, step), ...wood });
  for (const x of wide > 3 ? [-wide / 3, wide / 3] : [0]) {
    at.add(TIMBER, tube([[x, high * 0.74, -0.06], [x, 0.05, -reach]], 0.03, { sides: 6 }), { tint: BATTEN, grime: 0.16 });
    at.add(TIMBER, box(0.07, 0.05, reach, { base: true }), { x, z: -reach / 2, tint: BATTEN, grime: 0.2 });
    sandBag(at, { x, z: -reach + 0.1, y: 0.05 });
  }
  if (label) signs.add(at, { width: Math.min(1.5, wide * 0.4), height: 0.26, x: -wide / 2 + step * 0.5 + 0.03, y: high * 0.6, z: 0.008, ry: Math.PI, sharpness: 120 }, (g, w, h) => { g.fillStyle = '#3a2f22'; fitText(g, label, `700 {}px ${CONDENSED}`, w * 0.96, h); g.fillText(label, w / 2, h * 0.56); });
}

const TAPE = { white: linear('#efe9da'), yellow: linear('#e3ac2a'), blue: linear('#5fa8c4'), pink: linear('#d9707e') };

/** The plan of a room in tape, as large as the room will be. lines: [x0, z0, x1, z1, colour]; doors: [x, z, width, from, to, colour] with angles. */
export function tape(batch, y, { lines, doors = [] }) {
  const strip = ([x0, z0, x1, z1, colour = 'white']) => batch.add('road_paint', box(Math.hypot(x1 - x0, z1 - z0) + 0.05, 0.004, 0.055), { x: (x0 + x1) / 2, y, z: (z0 + z1) / 2, ry: Math.atan2(z0 - z1, x1 - x0), tint: TAPE[colour], grime: 0.16 });
  lines.forEach(strip);
  for (const [x, z, w, a, b, colour] of doors) {
    const at = (t) => [x + Math.cos(t) * w, z + Math.sin(t) * w], n = 7;
    strip([x, z, ...at(b), colour]);
    for (let i = 0; i < n; i += 1) strip([...at(a + ((b - a) * i) / n), ...at(a + ((b - a) * (i + 0.6)) / n), colour]); // the way of a door, in pieces
  }
}
