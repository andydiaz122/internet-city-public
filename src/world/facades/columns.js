// Engaged columns, pilasters and shutters.
import { random } from '../../geometry/random.js';
import { Sculpt } from './sculpt.js';
import { n3, once } from './once.js';

/** Turned shape of which only the front half exists: points [radius, height] from bottom to top, centred on the wall plane. */
function halfTurn(m, points, sides) {
  const at = (i, r, y) => { const t = -Math.PI / 2 + (Math.PI * i) / sides; return [Math.sin(t) * r, y, Math.cos(t) * r]; };
  let v = 0;
  for (let k = 0; k < points.length - 1; k++) {
    const [r0, y0] = points[k], [r1, y1] = points[k + 1], l = Math.hypot(r1 - r0, y1 - y0);
    if (l < 1e-6) continue;
    const out = (y1 - y0) / l, up = -(r1 - r0) / l;
    for (let i = 0; i < sides; i++) {
      const n = (j) => { const t = -Math.PI / 2 + (Math.PI * j) / sides; return [Math.sin(t) * out, up, Math.cos(t) * out]; }, a = (i * Math.PI) / sides, b = ((i + 1) * Math.PI) / sides, r = Math.max(r0, r1);
      const q = m.vertex(at(i, r0, y0), n(i), [a * r, v]);
      m.vertex(at(i + 1, r0, y0), n(i + 1), [b * r, v]); m.vertex(at(i + 1, r1, y1), n(i + 1), [b * r, v + l]); m.vertex(at(i, r1, y1), n(i), [a * r, v + l]);
      m.index.push(q, q + 1, q + 2, q, q + 2, q + 3);
    }
    v += l;
  }
}

/** Round column half sunk in the wall: base, slightly swelling shaft, leafy capital under a square slab. y = 0 is its foot.
 *  `high`: it stands far above the street, where the finer rings cannot be told apart. */
export const halfColumn = (h, r = 0.12, order = 'leaf', high = false) => once(`column ${n3(h)} ${n3(r)} ${order} ${high}`, () => {
  const m = new Sculpt(), cap = order === 'leaf' ? r * 2.3 : r * 1.1, foot = r * 1.5, top = h - cap, round = high ? 6 : 8;
  m.block(-r * 1.45, r * 1.45, 0, foot * 0.4, 0, r * 1.45, 'flrt');
  halfTurn(m, high ? [[r * 1.4, foot * 0.4], [r * 1.36, foot * 0.7], [r, foot]] : [[r * 1.38, foot * 0.4], [r * 1.42, foot * 0.55], [r * 1.34, foot * 0.68], [r * 1.12, foot * 0.76], [r * 1.18, foot * 0.92], [r, foot]], round);
  halfTurn(m, high ? [[r, foot], [r * 0.85, top - r * 0.2]] : [[r, foot], [r * 0.98, h * 0.4], [r * 0.85, top - r * 0.2]], high ? 8 : 10);
  halfTurn(m, [[r * 0.98, top - r * 0.2], [r * 1.0, top - r * 0.05], [r * 0.86, top]].slice(high ? 1 : 0), round);
  if (order === 'leaf') {
    halfTurn(m, [[r * 0.86, top], [r * 0.9, top + cap * 0.55], [r * 1.25, h - r * 0.32]], round);
    // Two rows of leaves that curl away from the bell.
    for (const [row, y, tall, lean] of [[0, top, cap * 0.45, 0.32], [1, top + cap * 0.3, cap * 0.48, 0.52]]) for (let i = 0; i < 5; i++) {
      const t = -Math.PI / 2 + (Math.PI * (i + (row ? 0 : 0.5))) / (row ? 4 : 5), s = Math.sin(t), c = Math.cos(t), w = r * 0.3;
      if (!row && i > 4) continue;
      const p = (o, u, side) => [s * (r * 0.9 + o) + c * side, y + u, c * (r * 0.9 + o) - s * side];
      m.quad(p(0.004, 0, -w), p(0.004, 0, w), p(r * lean * 0.5, tall * 0.7, w), p(r * lean * 0.5, tall * 0.7, -w), [s * 0.95, -0.3, c * 0.95], [0, 0], [w, 0], [w, tall], [0, tall]);
      m.quad(p(r * lean * 0.5, tall * 0.7, -w), p(r * lean * 0.5, tall * 0.7, w), p(r * lean * 1.3, tall, w * 0.4), p(r * lean * 1.3, tall, -w * 0.4), [s * 0.6, -0.8, c * 0.6], [0, 0], [w, 0], [w, tall], [0, tall]);
    }
  } else halfTurn(m, [[r * 0.86, top], [r * 1.1, top + cap * 0.35], [r * 1.35, h - r * 0.32]], round);
  m.block(-r * 1.5, r * 1.5, h - r * 0.32, h, 0, r * 1.5, 'flru');
  return m.build();
});

/** Flat pilaster with base and moulded cap; `sunk` cuts a long panel into its face. */
export const pilaster = (h, w = 0.42, out = 0.09, sunk = true) => once(`pilaster ${n3(h)} ${n3(w)} ${n3(out)} ${sunk}`, () => {
  const m = new Sculpt(), a = w / 2, f = Math.min(0.24, h * 0.1), c = Math.min(0.3, h * 0.12), y0 = f + 0.1, y1 = h - c - 0.1, b = a - 0.07;
  m.block(-a - 0.03, a + 0.03, 0, f, 0, out + 0.035, 'flrt').block(-a, a, f, h - c, 0, out, 'lr');
  if (sunk) {
    const d = out - 0.022;
    m.block(-a, a, f, y0, out, out, 'f').block(-a, a, y1, h - c, out, out, 'f').block(-a, -b, y0, y1, out, out, 'f').block(b, a, y0, y1, out, out, 'f');
    m.shade(0.86).block(-b, b, y0, y1, d, d, 'f').shade(1);
    m.quad([-b, y0, out], [-b, y0, d], [-b, y1, d], [-b, y1, out], [1, 0, 0], [0, y0], [0.02, y0], [0.02, y1], [0, y1]);
    m.quad([b, y0, d], [b, y0, out], [b, y1, out], [b, y1, d], [-1, 0, 0], [0, y0], [0.02, y0], [0.02, y1], [0, y1]);
    m.quad([-b, y0, out], [b, y0, out], [b, y0, d], [-b, y0, d], [0, 1, 0], [-b, 0], [b, 0], [b, 0.02], [-b, 0.02]);
    m.quad([-b, y1, d], [b, y1, d], [b, y1, out], [-b, y1, out], [0, -1, 0], [-b, 0], [b, 0], [b, 0.02], [-b, 0.02]);
  } else m.block(-a, a, f, h - c, out, out, 'f');
  m.block(-a - 0.02, a + 0.02, h - c, h - c * 0.8, 0, out + 0.025, 'flrtu').block(-a, a, h - c * 0.8, h - c * 0.35, 0, out + 0.004, 'flr').block(-a - 0.045, a + 0.045, h - c * 0.35, h, 0, out + 0.05, 'flrtu');
  return m.build();
});

/** One slat between x = -a and a. It is dark where it slips under the next one, or the panel would look like a single sheet. */
function slat(m, a, y, step, z, tilt) {
  const n = [0, Math.sin(tilt), Math.cos(tilt)], back = y + step * 1.05;
  m.shade(1, 1, 1, 0.1);
  const i = m.vertex([-a, y, z], n, [0, 0]); m.vertex([a, y, z], n, [2 * a, 0]);
  m.shade(0.3, 0.3, 0.3, 0.45);
  m.vertex([a, back, 0.012], n, [2 * a, step]); m.vertex([-a, back, 0.012], n, [0, step]);
  m.index.push(i, i + 1, i + 2, i, i + 2, i + 3);
  m.quad([-a, y, 0.012], [a, y, 0.012], [a, y, z], [-a, y, z], [0, -1, 0], [0, 0], [2 * a, 0], [2 * a, 0.03], [0, 0.03]);
}

/** Louvred shutter leaning open against the wall, w x h, hinge side at x = 0 when `side` is 1 (opens to the right) or -1. */
export const shutter = (w, h) => once(`shutter ${n3(w)} ${n3(h)}`, () => {
  const m = new Sculpt(), a = w / 2, s = 0.05, z = 0.045, mid = h * 0.46, rng = random('slats');
  m.block(-a, -a + s, 0, h, 0.01, z, 'flrtu').block(a - s, a, 0, h, 0.01, z, 'flrtu');
  for (const [y, t] of [[0, 0.09], [mid, 0.07], [h - 0.06, 0.06]]) m.block(-a + s, a - s, y, y + t, 0.015, z - 0.004, 'ftu');
  for (const [y0, y1] of [[0.09, mid], [mid + 0.07, h - 0.06]]) {
    const n = Math.max(3, Math.round((y1 - y0) / 0.062)), step = (y1 - y0) / n;
    for (let i = 0; i < n; i++) slat(m, a - s, y0 + i * step, step, z - 0.008, 0.47 + rng.range(-0.11, 0.11));
  }
  return m.build();
});
