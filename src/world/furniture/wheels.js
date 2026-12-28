// Wheels: tyre, rim, brake behind it. Built round the x axis, the outside looks to +x, the middle of the wheel is the origin.
import { Mesher, tube, turned } from '../../geometry/shapes.js';
import { linear } from '../../geometry/colour.js';
import { stamp } from './prefab.js';
import { join, lerp, sheet, spread } from './sheet.js';

const TYRE = linear('#1c1b1a');
const lay = { rz: -Math.PI / 2 }; // turned shapes stand on y; a wheel lies on x
const DARK = linear('#0d0d0c');

/** A hole seen from afar: a dark patch on the rim. */
const patchOf = (outline) => { const m = new Mesher(); m.fan(outline); return m.build(); };

/** The recipe draws tread and ribs from uv: metres round the wheel, then metres from the middle of the tread, or on the
 *  side walls 1 + the distance from the rim. */
function tyre(radius, width, rim, sides, twoSided) {
  const w = width / 2, wall = radius - rim, turnedPart = (points, across) => {
    const g = turned(points, sides), { uv, position: p } = g.attributes;
    for (let i = 0; i < uv.count; i++) uv.setY(i, across(p.getY(i), Math.hypot(p.getX(i), p.getZ(i))));
    return g;
  };
  const side = (_, r) => 1 + Math.max(0, r - rim),
    outer = [[radius, w * 0.74], [radius - 0.014, w * 0.95], [rim + wall * 0.45, w * 1.02], [rim, w * 0.8]];
  const inner = twoSided ? outer.map(([r, y]) => [r, -y]).reverse() : [[rim * 0.9, -w * 0.9], [radius, -w * 0.74]];
  return [turnedPart([[radius, -w * 0.74], [radius, w * 0.74]], (y) => y), turnedPart(outer, side), turnedPart(inner, side)];
}

const RIMS = {
  /** Pressed steel with a row of holes and a small hub cap, painted. */
  steel(b, r, w, tint, fine) {
    b.add('chrome', turned([[r, w * 0.8], [r - 0.008, w * 0.84], [r - 0.014, w * 0.72], [r - 0.028, w * 0.5], [r * 0.82, w * 0.42],
      [r * 0.66, w * 0.56], [r * 0.5, w * 0.62], [r * 0.34, w * 0.5]], fine ? 28 : 20), { ...lay, tint, grime: 0.55 });
    const corners = fine ? 9 : 6, hole = patchOf(Array.from({ length: corners }, (_, i) => {
      const a = (i / corners) * Math.PI * 2; return [Math.cos(a) * r * 0.108, Math.sin(a) * r * 0.079];
    }));
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      b.add('rubber', hole, { x: w * 0.515 + 0.002, y: Math.cos(a) * r * 0.735, z: Math.sin(a) * r * 0.735, ry: Math.PI / 2, rx: 0, rz: 0,
        tint: DARK });
    }
    b.add('chrome', turned([[r * 0.36, 0], [r * 0.37, 0.012], [r * 0.27, 0.029], [0, 0.036]], 12),
      { ...lay, x: w * 0.5, tint: [0.95, 0.93, 0.9], grime: 0.3 });
  },
  /** Two-wheeler: a plain pressed disc with a nut, the same from both sides. */
  small(b, r, w, tint) {
    for (const c of [b, b.at({ ry: Math.PI })]) {
      c.add('chrome', turned([[r, w * 0.8], [r - 0.012, w * 0.86], [r - 0.022, w * 0.56], [r * 0.6, w * 0.14], [r * 0.2, w * 0.4]], 18),
        { ...lay, tint, grime: 0.45 });
      c.add('chrome', turned([[r * 0.22, 0], [r * 0.2, 0.012], [0, 0.017]], 8), { ...lay, x: w * 0.4, tint: [0.7, 0.68, 0.64], grime: 0.4 });
    }
  },
  /** Seven spokes in cast alloy. */
  alloy(b, r, w, tint) {
    b.add('chrome', turned([[r - 0.026, -w * 0.3], [r - 0.014, w * 0.72], [r - 0.004, w * 0.86], [r + 0.002, w * 0.84]].reverse(), 26),
      { ...lay, tint, grime: 0.4 });
    b.add('rubber', turned([[r - 0.02, -w * 0.1], [0, -w * 0.1]], 12), { ...lay, tint: DARK });
    b.add('chrome', turned([[r * 0.66, 0], [r * 0.66, 0.012], [r * 0.2, 0.014]], 12), { ...lay, x: 0, tint: [0.42, 0.38, 0.35], grime: 0.55 });
    const spoke = sheet((u, v) => {
      const at = lerp(r * 0.16, r - 0.012, v), half = lerp(0.034, 0.021, v ** 0.8), edge = Math.abs(u);
      return [w * lerp(0.62, 0.78, v) - (edge > 1 ? 0.02 * (edge - 1) : 0.003 * edge * edge) + 0.012 * Math.sin(v * Math.PI), at,
        -Math.sign(u) * Math.min(edge, 1) * half];
    }, [-2, -1, 0, 1, 2], [0, 0.5, 1]);
    for (let i = 0; i < 7; i++) b.add('chrome', spoke, { rx: (i / 7) * Math.PI * 2, tint, grime: 0.22 });
    b.add('chrome', turned([[r * 0.24, 0], [r * 0.25, 0.02], [r * 0.18, 0.031], [0, 0.037]], 9), { ...lay, x: w * 0.58, tint, grime: 0.3 });
  },
  /** Plastic wheel cover: a shallow dish with slots that get longer toward the rim. */
  cover(b, r, w, tint) {
    b.add('chrome', turned([[r + 0.004, w * 0.82], [r - 0.003, w * 0.9], [r - 0.016, w * 0.84], [r * 0.78, w * 0.8], [r * 0.52, w * 0.92],
      [r * 0.3, w * 0.9], [r * 0.26, w * 0.99], [0, w * 1.03]], 24), { ...lay, tint, grime: 0.5 });
    const slot = patchOf([[-0.011, -0.026], [0.011, -0.026], [0.017, 0.022], [0.01, 0.03], [-0.01, 0.03], [-0.017, 0.022]]);
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2; b.at({ rx: a }).add('rubber', slot, { x: w * 0.845 + 0.002, y: r * 0.7, ry: Math.PI / 2, tint: DARK });
    }
  },
};

/** @param o radius of the tyre, width, rim radius, kind of rim, tint of the rim, sides of the tyre, fine: a rounder steel rim */
export function buildWheel(b, { radius = 0.295, width = 0.165, rim = 0.19, kind = 'cover', tint = [0.72, 0.72, 0.72], sides = 30, fine = false }) {
  for (const g of tyre(radius, width, rim, sides, kind === 'small')) b.add('tyre', g, { ...lay, tint: TYRE, grime: 0.2 });
  RIMS[kind](b, rim, width / 2, tint, fine);
}

/** Raised lettering on the outer side wall. c = the frame of the wheel; one drawing serves every size of tyre. */
export function tyreLetters(ctx, c, { radius, rim, width }) {
  const middle = lerp(rim, radius, 0.56), scale = middle / 0.248;
  stamp(ctx, 'tyre wall', { width: 0.56, height: 0.56, sharpness: 330 }, (g, w, h) => {
    g.font = '700 2.1px "Gill Sans", Futura, sans-serif'; g.fillStyle = '#3b3936'; g.textAlign = 'center'; g.textBaseline = 'middle';
    [['LOSSLESS', 0], ['185/60 R14', 1.5], ['TUBELESS', Math.PI], ['MAX 1500 BYTES', 4.71]].forEach(([word, at]) => [...word].forEach((letter, i) => {
      g.save(); g.translate(w / 2, h / 2); g.rotate(at + (i - (word.length - 1) / 2) * 0.072); g.fillText(letter, 0, -24.8); g.restore();
    }));
  }).add(c, { x: width * 0.51 + 0.0015, ry: Math.PI / 2, s: scale, grime: 0.3 });
}

/** Inside of a wheel arch: a painted lip that turns in, then the dark house of the wheel. edge(t) = point on the body, t = 0
 *  at the front end of the arch and PI at the back; a, y, r = middle and radius. The outside looks to +x. */
export function wheelHouse(add, edge, { a, y, r, from = 0, to = Math.PI, slot = 'body', depth = 0.4, steps = 12 }) {
  const round = spread(from, to, steps), wide = (t, q, more) => [y + Math.sin(t) * (r + more * q), a + Math.cos(t) * (r + more * q)];
  add('car_paint', sheet((t, q) => { const p = edge(t); return [p[0] - q * 0.03, p[1] - Math.sin(t) * q * 0.006, p[2] - Math.cos(t) * q * 0.006]; },
    round, [0, 1], { flip: true }), { slot, grime: 0.2 });
  add('rubber', sheet((t, q) => { const p = edge(t), [h, z] = wide(t, Math.min(1, q * 8), 0.02); return [lerp(p[0] - 0.03, depth, q), h, z]; }, round,
    [0, 0.125, 1], { flip: true }), { tint: DARK, grime: 0.08 });
  add('rubber', sheet((x, h) => [depth, h, a - x], [-r - 0.03, r + 0.03], [0.16, y + r + 0.03]), { tint: DARK });
}

/** Thin wheel with wire spokes, for bicycles. @param o plain: half as fine, for one that only stands there */
export function buildSpokedWheel(b, { radius = 0.34, tyre: thick = 0.018, plain = false, spokes = plain ? 16 : 28, tint = [0.8, 0.79, 0.76] }) {
  const ring = (r, t, sides) => sheet((a, c) => { const q = r + Math.cos(c) * t; return [Math.sin(c) * t, Math.cos(a) * q, Math.sin(a) * q]; },
    spread(0, Math.PI * 2, plain ? 22 : 34), spread(0, Math.PI * 2, sides));
  b.add('rubber', ring(radius - thick, thick, plain ? 4 : 5), { tint: TYRE, grime: 0.25 });
  b.add('chrome', ring(radius - thick * 2.05, thick * 0.62, plain ? 3 : 4), { tint, grime: 0.35 });
  const out = radius - thick * 2.4, wires = Array.from({ length: spokes }, (_, i) => {
    const a = (i / spokes) * Math.PI * 2, x = i % 2 ? 0.028 : -0.028, from = a + (i % 4 < 2 ? 1.1 : -1.1);
    return [tube([[x, Math.cos(from) * 0.018, Math.sin(from) * 0.018], [x * 0.1, Math.cos(a) * out, Math.sin(a) * out]], 0.0012,
      { sides: 3, caps: false })];
  });
  b.add('chrome', join(wires), { tint, grime: 0.3 });
  b.add('chrome', turned([[0.021, -0.031], [0.021, -0.026], [0.011, -0.022], [0.011, 0.022], [0.021, 0.026], [0.021, 0.031], [0.006, 0.034],
    [0.006, 0.05]], plain ? 4 : 7), { ...lay, tint, grime: 0.45 });
}
