// Slate roofs that can be seen from the street, and the dormers that stand in them.
import { random } from '../../geometry/random.js';
import { hood } from './heads.js';
import { Sculpt } from './sculpt.js';
import { n3, once } from './once.js';

/** Slope of slates, `wide` along x, rising from (y0, z0) to (y1, z1) with z1 < z0. Rows overlap; every slate has its own grey.
 *  shape: 'square' or 'mixed' (two rows of pointed slates now and then) */
export function slateSlope(wide, y0, z0, y1, z1, { row = 0.21, slate = 0.27, shape = 'square', seed = 'slate' } = {}) {
  const m = new Sculpt(), r = random(seed), l = Math.hypot(y1 - y0, z1 - z0), rows = Math.max(1, Math.round(l / row)), up = [(y1 - y0) / l, (z1 - z0) / l], out = [-up[1], up[0]];
  const n = [0, out[0], out[1]], a = wide / 2, lift = 0.022, step = l / rows;
  const at = (x, t, o) => [x, y0 + up[0] * t + out[0] * o, z0 + up[1] * t + out[1] * o];
  for (let k = 0; k < rows; k++) {
    const t0 = k * step, t1 = t0 + step * 1.12, odd = (k % 2) * 0.5, count = Math.ceil(wide / slate) + 1, pointed = shape === 'mixed' && Math.floor(k / 2) % 3 === 1;
    for (let i = 0; i < count; i++) {
      const x0 = Math.max(-a, -a + (i - odd) * slate), x1 = Math.min(a, -a + (i + 1 - odd) * slate);
      if (x1 - x0 < 0.02) continue;
      const g = r.range(0.72, 1.18), warm = r.chance(0.12) ? 1.12 : 1;
      m.shade(g * warm, g, g * (2 - warm), r.range(0, 0.25));
      if (pointed && x1 - x0 > slate * 0.9) {
        const c = (x0 + x1) / 2, d = step * 0.42, ids = [[c, t0 - 0.01], [x1 - 0.004, t0 + d], [x1 - 0.004, t1], [x0 + 0.004, t1], [x0 + 0.004, t0 + d]].map(([x, t]) => m.vertex(at(x, t, lift * (1 - (t - t0) / (t1 - t0))), n, [x, t]));
        m.index.push(ids[0], ids[1], ids[2], ids[0], ids[2], ids[3], ids[0], ids[3], ids[4]);
        continue;
      }
      m.quad(at(x0 + 0.003, t0, lift), at(x1 - 0.003, t0, lift), at(x1 - 0.003, t1, 0), at(x0 + 0.003, t1, 0), n, [x0, t0], [x1, t0], [x1, t1], [x0, t1]);
    }
    m.shade(0.55);
    m.quad(at(-a, t0, 0), at(a, t0, 0), at(a, t0, lift), at(-a, t0, lift), [0, -up[0], -up[1]], [0, 0], [wide, 0], [wide, lift], [0, lift]);
  }
  return m.build();
}

/** Dormer around a window w x h: { trim, cheeks, roof } with x = 0 in the middle, y = 0 at the sill, z = 0 on its face; `deep` runs back. */
export const dormer = (w, h, deep, crown = 'gable') => once(`dormer ${n3(w)} ${n3(h)} ${n3(deep)} ${crown}`, () => {
  const trim = new Sculpt(), cheeks = new Sculpt(), roof = new Sculpt(), a = w / 2 + 0.15, top = h + 0.16;
  trim.block(-a, -w / 2, -0.12, top, -0.16, 0, 'flr').block(w / 2, a, -0.12, top, -0.16, 0, 'flr').block(-w / 2, w / 2, h, top, -0.16, 0, 'fu').slab(-a - 0.05, a + 0.05, -0.2, -0.06, -0.14, 0.07, 0.012);
  for (const s of [-1, 1]) trim.slab(s < 0 ? -a + 0.03 : w / 2 + 0.03, s < 0 ? -w / 2 - 0.03 : a - 0.03, 0.06, h - 0.05, 0, 0.022, 0.008, 'lrtu');
  cheeks.block(-a, a, -0.4, top, -deep, -0.16, 'lr');
  const e = a + 0.13, rise = crown === 'flat' ? 0.1 : 0.42, y = top + 0.17;
  const cut = Math.hypot(e, rise), ny = e / cut, nx = rise / cut;
  roof.quad([-e, y, 0.14], [0, y + rise, 0.14], [0, y + rise, -deep], [-e, y, -deep], [-nx, ny, 0], [0, 0], [cut, 0], [cut, deep], [0, deep]);
  roof.quad([0, y + rise, 0.14], [e, y, 0.14], [e, y, -deep], [0, y + rise, -deep], [nx, ny, 0], [0, 0], [cut, 0], [cut, deep], [0, deep]);
  return { trim: trim.build(), cheeks: cheeks.build(), roof: roof.build(), head: hood(w, { crown, out: 0.14, frieze: 0.03, ear: 0.15, consoles: 0, pitch: rise - 0.06 }), headY: top - 0.02 };
});
