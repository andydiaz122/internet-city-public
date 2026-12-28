// The free-standing column of the temple: attic base, fluted shaft that swells a little, Ionic capital with its two scrolls.
import { turned } from '../../geometry/shapes.js';
import { append } from './heads.js';
import { n3, once } from './once.js';
import { Sculpt, surround } from './sculpt.js';

const FLUTES = 20, CUT = 3; // flutes, and pieces per flute

/** Fluted shaft around the y axis; radii: [radius, height] from bottom to top. */
function shaft(m, radii) {
  const land = 0.2, hollow = 0.085; // share of a flute that stays flat, depth as a part of the radius
  const step = (2 * Math.PI) / FLUTES;
  const point = (f, u) => {
    const t = f * step + step * (land + (1 - land) * u), cut = 1 - hollow * Math.sin(Math.PI * u), slope = -hollow * Math.PI * Math.cos(Math.PI * u) / (step * (1 - land));
    const nr = cut, nt = -slope, l = Math.hypot(nr, nt), s = Math.sin(t), c = Math.cos(t);
    return { at: (r, y) => [s * r * cut, y, c * r * cut], n: [(s * nr + c * nt) / l, 0, (c * nr - s * nt) / l], t };
  };
  for (let k = 0; k < radii.length - 1; k++) {
    const [r0, y0] = radii[k], [r1, y1] = radii[k + 1];
    for (let f = 0; f < FLUTES; f++) {
      const strips = [];
      for (let j = 0; j < CUT; j++) strips.push([point(f, j / CUT), point(f, (j + 1) / CUT)]);
      const a = point(f, 1), b = point(f + 1, 0), mid = (f + 1) * step + (step * land) / 2, flat = [Math.sin(mid), 0, Math.cos(mid)];
      strips.push([{ ...a, n: flat }, { ...b, n: flat }]);
      for (const [p, q] of strips) {
        const v = m.vertex(p.at(r0, y0), p.n, [p.t * r0, y0]);
        m.vertex(q.at(r0, y0), q.n, [q.t * r0, y0]); m.vertex(q.at(r1, y1), q.n, [q.t * r0, y1]); m.vertex(p.at(r1, y1), p.n, [p.t * r0, y1]);
        m.index.push(v, v + 1, v + 2, v, v + 2, v + 3);
      }
    }
  }
}

/** Scroll as a raised ribbon that winds inwards; `hand` 1 winds to the right, -1 is its mirror image; `relief` is its height as a part of r. */
export function scroll(m, x, y, z, r, hand, relief = 0.1) {
  const turns = 2.2, n = 26, wide = r * 0.17, path = [];
  for (let i = 0; i <= n; i++) { const t = i / n, a = Math.PI / 2 - hand * t * turns * 2 * Math.PI, q = r * (1 - 0.8 * t ** 0.85); path.push([x + Math.cos(a) * q, y + Math.sin(a) * q]); }
  surround([[-wide / 2, 0], [-wide / 2, r * relief], [wide / 2, r * relief], [wide / 2, 0]], hand > 0 ? path : path.reverse(), { into: m, z });
  const eye = Array.from({ length: 8 }, (_, i) => [x + Math.cos((i * Math.PI) / 4) * r * 0.19, y + Math.sin((i * Math.PI) / 4) * r * 0.19]);
  m.sheet(eye, [0, 0, z + r * relief * 1.2], [1, 0, 0], [0, 1, 0]);
}

/** Barrel between the front and the back scroll, along z. */
function bolster(m, x, y, r, half) {
  const n = 12, at = (i) => { const a = (i / n) * 2 * Math.PI; return [Math.cos(a), Math.sin(a)]; };
  for (const [z0, z1, r0, r1] of [[-half, 0, r, r * 0.74], [0, half, r * 0.74, r]]) for (let i = 0; i < n; i++) {
    const [c0, s0] = at(i), [c1, s1] = at(i + 1), p = (c, s, q, z) => [x + c * q, y + s * q, z];
    const v = m.vertex(p(c0, s0, r1, z1), [c0, s0, 0], [0, z1]);
    m.vertex(p(c0, s0, r0, z0), [c0, s0, 0], [0, z0]); m.vertex(p(c1, s1, r0, z0), [c1, s1, 0], [0.1, z0]); m.vertex(p(c1, s1, r1, z1), [c1, s1, 0], [0.1, z1]);
    m.index.push(v, v + 1, v + 2, v, v + 2, v + 3);
  }
  const face = Array.from({ length: n }, (_, i) => { const [c, s] = at(i); return [x + c * r, y + s * r]; });
  m.sheet(face, [0, 0, half], [1, 0, 0], [0, 1, 0]);
}

/** Ionic column of height h on the y axis, r = radius of the shaft at its foot. */
export const ionic = (h, r) => once(`ionic ${n3(h)} ${n3(r)}`, () => {
  const m = new Sculpt(), foot = r * 1.0, cap = r * 1.15, top = h - cap;
  m.block(-r * 1.4, r * 1.4, 0, r * 0.32, -r * 1.4, r * 1.4, 'fblrt');
  append(m, turned([[r * 1.36, r * 0.32], [r * 1.42, r * 0.44], [r * 1.36, r * 0.56], [r * 1.2, r * 0.6], [r * 1.12, r * 0.72], [r * 1.18, r * 0.8], [r * 1.24, r * 0.88], [r * 1.16, r * 0.96], [r * 1.02, foot]], 20));
  shaft(m, [[r, foot], [r * 0.985, h * 0.36], [r * 0.93, h * 0.68], [r * 0.85, top]]);
  append(m, turned([[r * 0.85, top - 0.01], [r * 0.95, top + r * 0.04], [r * 0.95, top + r * 0.1], [r * 0.86, top + r * 0.14], [r * 0.88, top + r * 0.3], [r * 1.08, top + r * 0.5], [r * 1.1, top + r * 0.62]], 20));
  const y = top + r * 0.52, x = r * 1.02, q = r * 0.47, half = r * 0.98;
  m.block(-x, x, y + q * 0.35, y + q, -half, half, 'fbu');
  for (const s of [-1, 1]) { bolster(m, s * x, y, q, half); scroll(m, s * x, y, half, q * 0.93, -s); }
  m.slab(-r * 1.22, r * 1.22, y + q, h, -r * 1.1, r * 1.16, 0.02, 'lrtu').block(-r * 1.22, r * 1.22, y + q, h, -r * 1.1, 0, 'b');
  return m.build();
});
