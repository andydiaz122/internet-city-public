// The six houses behind the hedges. Each club has another roof, so that somebody in the alley sees over the wall that there is something, and
// not what. A small light burns in each of them; the large window toward the alley stays dark until features/clubs lights it.
import { Float32BufferAttribute } from 'three/webgpu';
import { linear } from '../../geometry/colour.js';
import { random } from '../../geometry/random.js';
import { Mesher, box, tube, turned, wallWithOpenings } from '../../geometry/shapes.js';
import { addPlants } from '../plants.js';
import { card, faceStreet, lit } from '../shopfronts/room.js';
import { HOUSE, WINDOWS, houseOf } from './houses.js';
import { FLOOR, shade } from './kit.js';

const IRON = linear('#1d2326'), CREAM = linear('#e4dac4'), DARK = linear('#2f2a25'), BRASS = [1.1, 1.02, 0.86], SLATE = linear('#5d6a75'), TILE = linear('#93573f'), GREEN = linear('#35473c'), GLOW = [1, 0.7, 0.36];
/** A roof over w x d. rings: [out, y] from the eaves to the top; `out` metres beyond the walls, negative inside them.
 *  course: height of one row of slate or tile. Every row lies over the one below it, so that its edge throws a line of shadow. */
function hip(w, d, rings, course = 0) {
  const m = new Mesher(), tones = [], r = random(`roof ${w} ${rings.length} ${rings[0]}`), lap = course ? 0.03 : 0;
  const quad = (tone, ...corners) => { m.quad(...corners); for (let i = 0; i < 12; i++) tones.push(tone); };
  for (let k = 0; k < 4; k++) {
    const along = (k % 2 ? d : w) / 2, across = (k % 2 ? w : d) / 2, c = Math.cos((k * Math.PI) / 2), s = Math.sin((k * Math.PI) / 2), turn = ([x, y, z]) => [x * c + z * s, y, z * c - x * s];
    let up = 0;
    for (let i = 1; i < rings.length; i++) {
      const [[o0, y0], [o1, y1]] = [rings[i - 1], rings[i]], a0 = Math.max(0.001, along + o0), a1 = Math.max(0.001, along + o1), z0 = Math.max(0.001, across + o0), z1 = Math.max(0.001, across + o1), l = Math.hypot(z0 - z1, y1 - y0) || 1;
      const rows = course ? Math.max(1, Math.round(l / course)) : 1, ny = (z0 - z1) / l, nz = (y1 - y0) / l, wide = (t) => a0 + (a1 - a0) * t;
      const point = (t, end, lift) => turn([end * wide(t), y0 + (y1 - y0) * t + ny * lift, z0 + (z1 - z0) * t + nz * lift]);
      for (let row = 0; row < rows; row++) {
        const t0 = row / rows, t1 = (row + 1) / rows, tone = course ? r.range(0.78, 1.16) : 1;
        quad(tone, point(t0, -1, lap), point(t0, 1, lap), point(t1, 1, 0), point(t1, -1, 0), turn([0, ny, nz]), [-wide(t0), up + l * t0], [wide(t0), up + l * t0], [wide(t1), up + l * t1], [-wide(t1), up + l * t1]);
        if (lap) quad(tone * 0.55, point(t0, -1, 0), point(t0, 1, 0), point(t0, 1, lap), point(t0, -1, lap), turn([0, -nz, ny]), [-wide(t0), 0], [wide(t0), 0], [wide(t0), lap], [-wide(t0), lap]);
      }
      up += l;
    }
  }
  return m.build().setAttribute('color', new Float32BufferAttribute(tones, 3));
}

/** What is in an opening: a dark or a lit pane and its bars. Its frame stands at the middle of the sill, at the back of the reveal. */
function sash(at, { w, h, cols = 2, rows = 3, glow = 0, picture = null, bars = CREAM, thin = 0.035 }) {
  if (picture) card(at, picture, w, h, { light: 1, glow: 0.42, tint: [1, 0.86, 0.66] });
  else if (glow) card(at, 'plain', w, h, { cols: 3, rows: 4, shadeKey: 'club window', shade: (s, t) => 0.55 + 0.45 * (1 - Math.abs(s - 0.5)) * (1 - 0.5 * t), glow, tint: GLOW });
  else at.add('metal_painted', box(w, h, 0.01, { base: true }), { tint: linear('#1c262b'), grime: 0.05 });
  for (let i = 0; i <= cols; i++) at.add('wood_painted', box(i % cols ? thin : 0.07, h, 0.05, { base: true }), { x: -w / 2 + (i * w) / cols, z: 0.05, tint: bars, grime: 0.12 });
  for (let i = 0; i <= rows; i++) at.add('wood_painted', box(w, i % rows ? thin : 0.07, 0.045), { y: (i * h) / rows, z: 0.05, tint: bars, grime: 0.12 });
}

/** Four walls with holes. holes[k]: what is in the front, right, back and left wall. */
function shell(at, { w, d, h, y = 0, material, tint, grime = 0.12, trim = 'limestone', trimTint, holes = [], reveal = 0.2 }) {
  for (let k = 0; k < 4; k++) {
    const long = k % 2 ? d : w, across = (k % 2 ? w : d) / 2, face = at.at({ ry: (k * Math.PI) / 2, y }), mine = holes[k] ?? [];
    face.add(material, wallWithOpenings(long, h, mine, { reveal }), { z: across, tint, grime });
    for (const o of mine) {
      sash(face.at({ x: o.x, y: o.y, z: across - reveal }), o);
      face.add(trim, box(o.w + 0.24, 0.1, 0.16, { bevel: 0.02 }), { x: o.x, y: o.y - 0.05, z: across + 0.04, tint: trimTint, grime: 0.24 });
      if (!o.rise) face.add(trim, box(o.w + 0.3, 0.16, 0.08, { bevel: 0.02 }), { x: o.x, y: o.y + o.h + 0.08, z: across + 0.02, tint: trimTint, grime: 0.12 });
    }
  }
}
const band = (at, w, d, y, high, out, material, o) => at.add(material, box(w + 2 * out, high, d + 2 * out, { bevel: Math.min(0.04, high / 3) }), { y, ...o });
const rod = (at, points, r, o, material = 'metal_painted') => at.add(material, tube(points, r, { sides: 7 }), o);
const door = (x) => ({ x, y: 0.02, w: 1, h: 2.2, cols: 2, rows: 4 });
const main = (n, o = {}) => ({ ...WINDOWS[n], ...o });

const HOUSES = {
  /** An observatory. Its dome is open a hand's breadth. */
  1(at) {
    const R = 1.86, n = 8, wide = 2 * R * Math.tan(Math.PI / n), stone = { tint: linear('#d9cdb6'), grime: 0.12 };
    for (let i = 0; i < n; i++) {
      const face = at.at({ ry: (i * Math.PI * 2) / n }), hole = i % 2 ? null : i === 0 ? main(1, { rise: 0.55, cols: 2, rows: 3 }) : i === 4 ? { ...door(0), rise: 0.5, h: 2.4 } : { x: 0, y: 3.5, w: 0.8, h: 1.4, rise: 0.4, glow: i === 2 ? 0.85 : 0, cols: 2, rows: 3 };
      face.add('brick', wallWithOpenings(wide + 0.01, 5.2, hole ? [hole] : [], { reveal: 0.16 }), { z: R, tint: linear('#7d4a3b'), grime: 0.14 });
      if (hole) { sash(face.at({ x: 0, y: hole.y, z: R - 0.16 }), { ...hole, bars: GREEN }); face.add('limestone', box(hole.w + 0.24, 0.1, 0.18, { bevel: 0.02 }), { y: hole.y - 0.05, z: R + 0.04, ...stone, grime: 0.3 }); }
      face.add('limestone', box(0.2, 5.2, 0.12, { base: true, bevel: 0.02 }), { x: wide / 2, z: R, ...stone });
    }
    at.add('limestone', turned([[2.02, 5.05], [2.1, 5.2], [2.26, 5.28], [2.3, 5.42], [1.8, 5.46]], 40), stone);
    for (let i = 0; i < 28; i++) { const a = (i / 28) * Math.PI * 2; at.add('limestone', turned([[0.05, 0], [0.03, 0.08], [0.055, 0.2], [0.03, 0.36], [0.05, 0.42]], 7), { x: Math.cos(a) * 2.12, y: 5.42, z: Math.sin(a) * 2.12, ...stone }); }
    at.add('limestone', turned([[2.03, 5.84], [2.21, 5.84], [2.21, 5.93], [2.03, 5.93]], 40), stone);
    const dome = Array.from({ length: 13 }, (_, i) => { const a = (i / 12) * (Math.PI / 2); return [Math.max(0.0001, 1.72 * Math.cos(a)), 5.75 + 1.72 * Math.sin(a)]; });
    at.add('copper_patina', turned([[1.72, 5.42], ...dome], 40), { grime: 0.12 });
    const slit = dome.map(([q, y]) => [0, y + 0.015, q + 0.02]);
    for (let i = 2; i < 12; i++) { const [a, b] = [slit[i], slit[i + 1] ?? slit[i]], l = Math.hypot(b[1] - a[1], b[2] - a[2]) + 0.03; lit(at, box(0.4, l, 0.02), { y: (a[1] + b[1]) / 2, z: (a[2] + b[2]) / 2, rx: Math.atan2(b[2] - a[2], b[1] - a[1]), glow: 0.8, light: 0, tint: GLOW }); }
    for (const x of [-0.24, 0.24]) rod(at, slit.slice(1).map(([, y, z]) => [x, y + 0.02, z]), 0.035, { grime: 0.1 }, 'copper_patina');
    const tubeAt = at.at({ y: 6.62, z: 1.05, rx: Math.atan2(1.25, 0.95) }); // it looks at the same piece of the sky as last night
    tubeAt.add('metal_painted', turned([[0.0001, 0.62], [0.085, 0.62], [0.11, 0.66], [0.11, 1.06], [0.095, 1.06], [0.095, 0.7], [0.0001, 0.7]], 18), { tint: IRON, grime: 0.1 });
    tubeAt.add('brass', turned([[0.075, -0.3], [0.075, 0.64], [0.06, 0.64]], 18), { tint: BRASS, grime: 0.16 });
    for (const y of [0.02, 0.34, 0.6]) tubeAt.add('brass', turned([[0.075, 0], [0.092, 0.01], [0.092, 0.05], [0.075, 0.06]], 18), { y, tint: BRASS });
  },
  /** A house of timber and paper, and a roof that is larger than it. */
  2(at) {
    const w = 3.7, d = 3.7, wood = { tint: linear('#4a3224'), grime: 0.14 };
    shell(at, { w, d, h: 2.75, material: 'wood_painted', tint: linear('#3a2a21'), trim: 'wood_painted', trimTint: linear('#4a3224'), holes: [[], [], [{ ...door(0), glow: 0.5 }], []] });
    band(at, w, d, 0.2, 0.4, 0.07, 'granite', { tint: [0.46, 0.48, 0.48], grime: 0.34 }); // it stands on stone, boarded upright with a batten over every joint
    at.add('granite', box(1.5, 0.2, 0.6, { base: true, bevel: 0.03 }), { z: -d / 2 - 0.34, tint: [0.5, 0.52, 0.52], grime: 0.3 });
    for (let k = 0; k < 4; k++) for (let i = 0; i <= 11; i++) {
      const x = -w / 2 + 0.03 + (i * (w - 0.06)) / 11, tint = shade(linear('#5a4030'), 0.86 + 0.3 * ((i * 0.618 + k * 0.3) % 1));
      if (k !== 2 || Math.abs(x) > 0.62) at.at({ ry: (k * Math.PI) / 2 }).add('wood_painted', box(0.06, 2.34, 0.04, { base: true }), { x, y: 0.4, z: w / 2 + 0.012, tint, grime: 0.24 });
    }
    band(at, w, d, 2.8, 0.14, 0.34, 'wood_painted', wood);
    for (let k = 0; k < 4; k++) {
      const face = at.at({ ry: (k * Math.PI) / 2, y: 2.87 }), edge = w / 2 - 0.12;
      for (let i = 0; i < 4; i++) { const x = -1.32 + i * 0.88; card(face, 'plain', 0.82, 1.95, { x, z: edge, cols: 3, rows: 5, shadeKey: 'paper', shade: (s, t) => 0.5 + 0.5 * Math.exp(-(((s - 0.5) * 1.5) ** 2 + ((t - 0.42) * 2) ** 2)), glow: 0.62 + 0.2 * ((i + k) % 2), tint: [1, 0.84, 0.6] }); for (const y of [0.4, 0.8, 1.2, 1.6]) face.add('wood_painted', box(0.82, 0.022, 0.02), { x, y, z: edge + 0.012, ...wood }); for (const dx of [-0.14, 0.14]) face.add('wood_painted', box(0.022, 1.95, 0.02, { base: true }), { x: x + dx, z: edge + 0.012, ...wood }); }
      for (let i = 0; i < 5; i++) face.add('wood_painted', box(0.1, 2.05, 0.12, { base: true }), { x: -1.76 + i * 0.88, z: edge + 0.02, ...wood });
      face.add('wood_painted', box(w + 0.5, 0.07, 0.07), { y: 0.5, z: w / 2 + 0.28, ...wood });
      for (let i = 0; i < 9; i++) face.add('wood_painted', box(0.04, 0.5, 0.04, { base: true }), { x: -w / 2 - 0.2 + (i * (w + 0.4)) / 8, z: w / 2 + 0.28, ...wood });
    }
    band(at, w, d, 4.95, 0.2, 0.02, 'wood_painted', wood);
    at.add('brick_painted', hip(w, d, [[0.95, 4.86], [0.55, 5.05], [0.1, 5.42], [-0.45, 6.02], [-1.1, 6.95], [-1.55, 7.75]], 0.26), { tint: linear('#4d5358'), grime: 0.24 });
    at.add('wood_painted', hip(w, d, [[0.02, 4.98], [0.95, 4.85]]), { ...wood });
    at.add('metal_painted', turned([[0.34, 7.7], [0.3, 7.85], [0.09, 7.95], [0.16, 8.15], [0.08, 8.3], [0.02, 8.7], [0.0001, 8.72]], 14), { tint: BRASS });
    for (const x of [-1, 1]) { rod(at, [[x * 2.4, 4.9, 2.4], [x * 2.4, 4.5, 2.4]], 0.006, { tint: IRON }); lit(at, turned([[0.0001, 0], [0.09, 0], [0.17, 0.09], [0.18, 0.2], [0.17, 0.31], [0.09, 0.4], [0.0001, 0.4]], 14), { x: x * 2.4, y: 4.1, z: 2.4, glow: 1.05, light: 0, tint: [1, 0.6, 0.32] }); for (const [y, q] of [[4.12, 0.12], [4.19, 0.172], [4.3, 0.184], [4.41, 0.172], [4.48, 0.12]]) at.add('wood_painted', turned([[q, 0], [q + 0.004, 0.006], [q, 0.012]], 16), { x: x * 2.4, y, z: 2.4, ...wood }); }
  },
  /** A tower full of books. */
  3(at) {
    const w = 3.4, d = 3.4, h = 7.1, stone = { tint: linear('#cfc2aa'), grime: 0.14 };
    shell(at, { w, d, h, material: 'brick', tint: linear('#6f4438'), trimTint: stone.tint, holes: [[main(3, { rise: 0.75, cols: 3, rows: 6, bars: DARK, picture: null })], [{ x: 0, y: 4.4, w: 0.5, h: 1.9, rise: 0.25, glow: 0.9, cols: 1, rows: 4 }], [{ ...door(0), rise: 0.5, h: 2.5 }, { x: 0, y: 3.4, w: 1.4, h: 2.9, rise: 0.7, cols: 3, rows: 6, bars: DARK, picture: 'books' }], [{ x: 0, y: 3.4, w: 0.5, h: 1.9, rise: 0.25, glow: 0.9, cols: 1, rows: 4 }]] });
    for (const x of [-1, 1]) for (const z of [-1, 1]) for (let i = 0; i < 16; i++) at.add('limestone', box(i % 2 ? 0.4 : 0.28, 0.4, i % 2 ? 0.28 : 0.4, { base: true, bevel: 0.015 }), { x: x * (w / 2 - (i % 2 ? 0.17 : 0.11)), y: i * 0.444, z: z * (d / 2 - (i % 2 ? 0.11 : 0.17)), ...stone });
    band(at, w, d, h + 0.08, 0.2, 0.12, 'limestone', stone); band(at, w, d, h + 0.27, 0.18, 0.26, 'limestone', stone);
    at.add('brick_painted', hip(w, d, [[0.3, h + 0.36], [0.02, h + 0.72], [-0.7, h + 2.5], [-1.66, h + 5]], 0.3), { tint: SLATE, grime: 0.24 });
    rod(at, [[0, h + 4.9, 0], [0, h + 6.2, 0]], 0.02, { tint: IRON }); at.add('brass', turned([[0.0001, -0.09], [0.08, -0.04], [0.08, 0.04], [0.0001, 0.09]], 14), { y: h + 5.3, tint: BRASS });
    const vane = at.at({ y: h + 5.85, ry: 0.6 }); vane.add('brass', box(0.9, 0.03, 0.02), { tint: BRASS }); vane.add('brass', box(0.34, 0.26, 0.015), { x: -0.32, y: 0.08, rz: 0.2, tint: BRASS }); vane.add('brass', box(0.16, 0.16, 0.015), { x: 0.44, rz: Math.PI / 4, tint: BRASS });
  },
  /** Ochre plaster under tiles, with a clock on the ridge. */
  4(at) {
    const { w, d } = HOUSE, h = 5.15, plaster = linear('#c79a62'), white = { tint: CREAM, grime: 0.12 };
    shell(at, { w, d, h, material: 'stucco', tint: plaster, trim: 'stucco', trimTint: CREAM, holes: [[main(4), main(4, { x: 0.95, glow: 0.85 })], [{ x: 0, y: 3.25, w: 0.9, h: 1.5 }], [door(-0.9), { x: 0.8, y: 0.9, w: 1, h: 1.4 }, { x: 0, y: 3.25, w: 1, h: 1.5, glow: 0.85 }], [{ x: 0, y: 3.25, w: 0.9, h: 1.5 }]] });
    for (const x of [-0.95, 0.95]) for (const s of [-1, 1]) { const leaf = at.at({ x: x + s * 0.76, y: 3.22, z: d / 2 + 0.03 }); leaf.add('wood_painted', box(0.44, 1.66, 0.04, { base: true, bevel: 0.008 }), { tint: GREEN, grime: 0.14 }); for (let i = 0; i < 11; i++) leaf.add('wood_painted', box(0.34, 0.05, 0.02), { y: 0.14 + i * 0.138, z: 0.028, rx: 0.5, tint: shade(GREEN, 1.25), grime: 0.1 }); }
    band(at, w, d, 2.85, 0.12, 0.05, 'stucco', white); band(at, w, d, h + 0.02, 0.16, 0.16, 'stucco', white);
    at.add('brick_painted', hip(w, d, [[0.55, h + 0.02], [0.45, h + 0.14], [-1.35, h + 1.35]], 0.28), { tint: TILE, grime: 0.26 });
    at.add('wood_painted', hip(w, d, [[0, h + 0.08], [0.55, h + 0.01]]), white);
    shell(at, { w: 1.5, d: 1.4, h: 1.35, y: h + 1.1, material: 'stucco', tint: CREAM });
    const dial = at.at({ y: h + 1.82, z: 0.72 });
    lit(dial, turned([[0.0001, 0], [0.52, 0], [0.52, 0.03]].reverse(), 32), { rx: Math.PI / 2, z: 0.01, glow: 0.85, light: 0, tint: [1, 0.93, 0.76] });
    dial.add('metal_painted', turned([[0.52, 0], [0.6, 0], [0.6, 0.08], [0.52, 0.08]], 32), { rx: Math.PI / 2, tint: IRON });
    for (let i = 0; i < 12; i++) { const a = (i * Math.PI) / 6; dial.add('metal_painted', box(0.03, i % 3 ? 0.07 : 0.13, 0.01), { x: Math.sin(a) * 0.43, y: Math.cos(a) * 0.43, z: 0.05, rz: -a, tint: IRON }); }
    for (const [a, l, thick] of [[-1.05, 0.26, 0.045], [1.05, 0.4, 0.03]]) dial.add('metal_painted', box(thick, l, 0.01, { base: true }), { z: 0.065, rz: -a, tint: IRON });
    band(at.at({ y: h + 2.5 }), 1.5, 1.4, 0, 0.12, 0.12, 'stucco', white);
    for (const x of [-0.5, 0.5]) for (const z of [-0.45, 0.45]) at.add('wood_painted', box(0.12, 0.8, 0.12, { base: true }), { x, y: h + 2.55, z, ...white });
    at.add('brass', turned([[0.27, 0], [0.24, 0.05], [0.16, 0.2], [0.13, 0.32], [0.0001, 0.38]], 18), { y: h + 2.75, tint: BRASS, grime: 0.2 });
    at.add('wood_painted', box(1.24, 0.1, 1.14, { base: true }), { y: h + 3.3, ...white });
    at.add('copper_patina', turned([[0.0001, 0], [0.86, 0], [0.8, 0.06], [0.5, 0.3], [0.2, 0.62], [0.05, 0.9], [0.03, 1.4], [0.0001, 1.42]], 24), { y: h + 3.33, grime: 0.12 });
  },
  /** Stone below, and on its roof a cage for birds that has stood open for a long time. */
  5(at) {
    const { w, d } = HOUSE, h = 4.45, stone = { tint: linear('#cdbfa6'), grime: 0.14 }, iron = { tint: linear('#3c5a50'), grime: 0.16 };
    shell(at, { w, d, h, material: 'limestone', tint: stone.tint, trimTint: stone.tint, holes: [[main(5, { cols: 4, rows: 2, bars: GREEN }), { x: -1.4, y: 3.1, w: 0.6, h: 1.1, glow: 0.85, bars: GREEN, rows: 2 }, { x: 1.4, y: 3.1, w: 0.6, h: 1.1, bars: GREEN, rows: 2 }], [{ x: 0, y: 1, w: 1.2, h: 2.4, rise: 0.6, rows: 4, bars: GREEN }], [{ ...door(0), w: 1.5, h: 2.7, rise: 0.75, cols: 4, rows: 5, glow: 0.6, bars: GREEN }], [{ x: 0, y: 1, w: 1.2, h: 2.4, rise: 0.6, rows: 4, bars: GREEN }]] });
    band(at, w, d, h + 0.08, 0.2, 0.1, 'limestone', stone); band(at, w, d, h + 0.24, 0.14, 0.24, 'limestone', stone);
    for (let k = 0; k < 4; k++) { const face = at.at({ ry: (k * Math.PI) / 2, y: h + 0.31 }), long = k % 2 ? d : w, edge = (k % 2 ? w : d) / 2 + 0.05; for (let i = 0; i < 11; i++) face.add('limestone', turned([[0.06, 0], [0.035, 0.08], [0.065, 0.2], [0.035, 0.38], [0.06, 0.46]], 7), { x: -long / 2 + (i * long) / 11, z: edge, ...stone }); face.add('limestone', box(long + 0.24, 0.11, 0.2, { bevel: 0.02 }), { y: 0.51, z: edge, ...stone }); }
    const cage = at.at({ y: h + 0.3 }), R = 1.62, rib = [[R, 0], [R, 1.5], [R * 0.96, 1.9], [R * 0.78, 2.35], [R * 0.5, 2.7], [R * 0.2, 2.95], [0.05, 3.2]];
    for (let i = 0; i < 16; i++) { const a = (i / 16) * Math.PI * 2; rod(cage, rib.map(([q, y]) => [Math.cos(a) * q, y, Math.sin(a) * q]), i % 4 ? 0.018 : 0.032, iron); }
    for (const [q, y] of [[R, 0.62], [R, 1.5], [R * 0.78, 2.35]]) cage.add('metal_painted', tube(Array.from({ length: 28 }, (_, i) => { const a = (i / 28) * Math.PI * 2; return [Math.cos(a) * q, y, Math.sin(a) * q]; }), 0.026, { sides: 6, closed: true }), iron);
    cage.add('brass', turned([[0.05, 3.15], [0.12, 3.24], [0.12, 3.32], [0.03, 3.42], [0.02, 3.75], [0.0001, 3.77]], 14), { tint: BRASS });
    rod(cage, [[0, 3.1, 0], [0, 1.95, 0]], 0.006, { tint: IRON }); lit(cage, turned([[0.0001, 0], [0.13, 0.02], [0.17, 0.16], [0.13, 0.32], [0.0001, 0.35]], 16), { y: 1.6, glow: 2, light: 0, tint: GLOW });
    for (const [x, z, plant, size] of [[-0.8, 0.8, 'laurel', 1.1], [0.85, 0.7, 'fern', 0.9], [0.1, -0.9, 'conifer', 1.3], [-1.9, 1.86, 'mums', 0.6], [1.9, 1.86, 'grass', 0.7]]) addPlants(cage, { kind: 'pot', plant, size, seed: `cage ${x}`, x, z });
    for (const [x, ry] of [[-1.1, 0.5], [1.2, -0.4]]) addPlants(cage, { kind: 'ivy', width: 1.4, height: 1.5, seed: `cage ivy ${x}`, x, y: 0.4, z: Math.sqrt(R * R - x * x) + 0.03, ry: Math.atan2(x, Math.sqrt(R * R - x * x)) + ry * 0.1 });
  },
  /** Timber and plaster with a gable toward the alley and a chimney that has been used today. */
  6(at) {
    const { w, d } = HOUSE, h = 4.9, up = 2.75, wood = { tint: linear('#3b2c23'), grime: 0.16 }, plaster = { tint: linear('#d3c6a8'), grime: 0.16 };
    shell(at, { w, d, h: 2.75, material: 'brick', tint: linear('#7a4a3a'), holes: [[], [{ x: 0, y: 1, w: 1.1, h: 1.3, cols: 3, bars: DARK }], [door(1), { x: -0.8, y: 0.95, w: 1.4, h: 1.35, cols: 3, bars: DARK, glow: 0.85 }], [{ x: 0, y: 1, w: 1.1, h: 1.3, cols: 3, bars: DARK }]] });
    shell(at, { w: w + 0.3, d: d + 0.3, h: h - 2.75, y: 2.75, material: 'stucco', ...plaster, trim: 'wood_painted', trimTint: wood.tint, reveal: 0.35, holes: [[{ ...main(6), y: 0.6, cols: 4, rows: 3, bars: DARK }, { x: -1.5, y: 0.75, w: 0.55, h: 1, bars: DARK, glow: 0.85, rows: 3 }], [], [{ x: 0, y: 0.6, w: 1.4, h: 1.2, cols: 4, bars: DARK, glow: 0.85 }], []] });
    const W = w / 2 + 0.15, D = d / 2 + 0.15;
    for (const [s, ry] of [[1, 0], [-1, Math.PI]]) { // the gables and the frame on them
      const face = at.at({ ry }), g = new Mesher(); g.fan([[-W, h], [W, h], [0, h + up]], D - 0.02); face.add('stucco', g.build(), plaster);
      for (const [a, b] of [[[-W, 2.78], [W, 2.78]], [[-W, h], [W, h]], [[-W * 0.5, h + up * 0.5], [W * 0.5, h + up * 0.5]], [[0, h], [0, h + up]], [[-W * 0.62, h], [-W * 0.3, h + up * 0.5]], [[W * 0.62, h], [W * 0.3, h + up * 0.5]], [[-W, 2.8], [-W, h]], [[W, 2.8], [W, h]], [[-1.06, 2.8], [-1.06, h]], [[1.06, 2.8], [1.06, h]], [[1.2, 2.8], [W, h - 0.1]]]) { const l = Math.hypot(b[0] - a[0], b[1] - a[1]); face.add('wood_painted', box(l + 0.12, 0.15, 0.07), { x: (a[0] + b[0]) / 2, y: (a[1] + b[1]) / 2, z: D + 0.01, rz: Math.atan2(b[1] - a[1], b[0] - a[0]), ...wood }); }
      const slope = Math.hypot(W, up);
      for (const e of [-1, 1]) face.add('wood_painted', box(slope + 0.6, 0.24, 0.06), { x: e * (W / 2 + 0.12), y: h + up / 2 - 0.06, z: D + 0.36, rz: -e * Math.atan2(up, W), ...wood });
    }
    const slope = Math.hypot(W, up) + 0.55, lean = Math.atan2(up, W);
    for (const e of [-1, 1]) { // tiles in rows, each lying over the one below it
      const slab = at.at({ x: e * (W / 2 + 0.13), y: h + up / 2 + 0.02, ry: (e * Math.PI) / 2, rx: -(Math.PI / 2 - lean) }), rows = Math.round(slope / 0.29);
      slab.add('brick_painted', box(d + 1.1, slope, 0.12), { tint: shade(TILE, 0.7), grime: 0.28 });
      for (let i = 0; i < rows; i++) slab.add('brick_painted', box(d + 1.13, slope / rows + 0.05, 0.03), { y: -slope / 2 + ((i + 0.5) * slope) / rows, z: 0.075, rx: -0.1, tint: shade(TILE, 0.84 + 0.34 * ((i * 0.618) % 1)), grime: 0.16 + 0.2 * ((i * 0.381) % 1) });
    }
    for (const [z, x] of [[-0.9, 1.1]]) { at.add('brick', box(0.8, 3.4, 0.62, { base: true }), { x, y: h + 0.6, z, tint: linear('#7a4a3a'), grime: 0.26 }); at.add('limestone', box(0.96, 0.12, 0.78, { bevel: 0.02 }), { x, y: h + 4, z, grime: 0.4 }); for (const s of [-0.2, 0.2]) at.add('stucco', turned([[0.13, 0], [0.11, 0.3], [0.14, 0.4], [0.1, 0.4]], 14), { x: x + s, y: h + 4.05, z, tint: linear('#a5613f'), grime: 0.3 }); }
  },
};

/** What stands over the gate of each club: seen against the sky all the way down the alley. */
const EMBLEMS = {
  1(at) { const ring = (r) => tube(Array.from({ length: 30 }, (_, i) => { const a = (i / 30) * Math.PI * 2; return [Math.cos(a) * r, Math.sin(a) * r, 0]; }), 0.018, { sides: 6, closed: true }); for (const [r, rx, ry] of [[0.36, 0, 0.3], [0.36, Math.PI / 2, 0], [0.33, 0.5, 1.4], [0.33, 1.1, 0.4]]) at.add('brass', ring(r), { y: 0.5, rx, ry, tint: BRASS }); at.add('brass', turned([[0.0001, -0.1], [0.07, -0.07], [0.1, 0], [0.07, 0.07], [0.0001, 0.1]], 16), { y: 0.5, tint: BRASS }); rod(at, [[0, 0, 0], [0, 0.98, 0]], 0.014, { tint: BRASS }, 'brass'); },
  2(at) { at.add('limestone', turned([[0.24, 0], [0.24, 0.08], [0.1, 0.14], [0.09, 0.34], [0.22, 0.4], [0.22, 0.46]], 6), { grime: 0.24 }); lit(at, box(0.24, 0.26, 0.24, { base: true }), { y: 0.46, glow: 1.6, light: 0, tint: GLOW }); for (const x of [-1, 1]) for (const z of [-1, 1]) at.add('limestone', box(0.06, 0.28, 0.06, { base: true }), { x: x * 0.13, y: 0.46, z: z * 0.13, grime: 0.2 }); at.add('limestone', hip(0.3, 0.3, [[0.17, 0.73], [0.13, 0.78], [-0.08, 0.92], [-0.149, 1.04]]), { grime: 0.24 }); at.add('limestone', box(0.62, 0.02, 0.62), { y: 0.73, grime: 0.3 }); },
  3(at) { [[0.74, 0.15, 0.5, 0.1, '#6d3a30'], [0.66, 0.12, 0.46, -0.16, '#3b4c45'], [0.7, 0.17, 0.44, 0.22, '#8a6f3f'], [0.52, 0.1, 0.4, -0.3, '#2f3f55']].reduce((y, [w, h, d, ry, tint]) => { const b = at.at({ y, ry }); b.add('limestone', box(w - 0.05, h - 0.03, d - 0.03, { base: true }), { y: 0.015, x: 0.02, tint: linear('#cfc4aa'), grime: 0.1 }); for (const e of [0, h - 0.022]) b.add('metal_painted', box(w, 0.022, d, { base: true }), { y: e, tint: linear(tint), grime: 0.2 }); b.add('metal_painted', box(0.03, h, d, { base: true, bevel: 0.01 }), { x: -w / 2 + 0.015, tint: linear(tint), grime: 0.2 }); return y + h; }, 0); },
  4(at) { for (const y of [0, 0.86]) at.add('brass', turned([[0.0001, 0], [0.26, 0], [0.26, 0.07], [0.0001, 0.07]], 18), { y, tint: BRASS }); for (let i = 0; i < 3; i++) { const a = (i * Math.PI * 2) / 3; rod(at, [[Math.cos(a) * 0.22, 0.05, Math.sin(a) * 0.22], [Math.cos(a) * 0.22, 0.88, Math.sin(a) * 0.22]], 0.016, { tint: BRASS }, 'brass'); } at.add('metal_painted', turned([[0.15, 0.07], [0.17, 0.16], [0.14, 0.32], [0.02, 0.46], [0.14, 0.6], [0.17, 0.76], [0.15, 0.86]], 18), { tint: linear('#b9c4c4'), grime: 0.05 }); at.add('metal_painted', turned([[0.0001, 0.3], [0.05, 0.25], [0.166, 0.12], [0.16, 0.08]].reverse(), 16), { s: 1.02, tint: linear('#c9a05a') }); },
  5(at) { at.add('limestone', turned([[0.22, 0], [0.22, 0.06], [0.08, 0.12], [0.07, 0.2], [0.2, 0.3], [0.32, 0.5], [0.36, 0.56], [0.3, 0.57], [0.0001, 0.5]], 22), { grime: 0.24 }); addPlants(at, { kind: 'pot', plant: 'laurel', size: 0.62, seed: 'urn', y: 0.3 }); },
  6(at) { const key = at.at({ y: 0.03, rz: 0.06 }); rod(key, [[0, 0, 0], [0, 0.66, 0]], 0.035, { tint: BRASS }, 'brass'); for (const [y, w] of [[0.06, 0.2], [0.17, 0.15]]) key.add('brass', box(w, 0.07, 0.05), { x: w / 2, y, tint: BRASS }); key.add('brass', tube(Array.from({ length: 20 }, (_, i) => { const a = (i / 20) * Math.PI * 2; return [Math.cos(a) * 0.17, 0.82 + Math.sin(a) * 0.17, 0]; }), 0.035, { sides: 7, closed: true }), { tint: BRASS }); key.add('brass', turned([[0.05, 0], [0.065, 0.03], [0.05, 0.06]], 12), { y: 0.6, tint: BRASS }); },
};

/** Puts the house of one club on its lawn and its emblem over its gate. */
export function clubHouse({ batch, block }, plot, { over }) {
  const { n, x, z, ry } = houseOf(plot), at = batch.at({ x, y: FLOOR, z, ry });
  faceStreet(at);
  HOUSES[n](at);
  block(x, z, HOUSE.w, HOUSE.d, { top: 5 });
  EMBLEMS[n](batch.at({ x: plot.gate.x, y: FLOOR + over, z: plot.gate.z, ry }));
}
