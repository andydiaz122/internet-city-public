// The mason's work on a row house: worn steps, the hood over the door, and which stone he used.
import { scaleTint } from '../../../geometry/colour.js';
import { collar, once, Shape, slab } from '../kit.js';

/** Worn stone steps, w wide, n risers up to `floor`; the last riser is the wall line. Feet have hollowed the middle of every tread. */
export const flight = (w, n, floor, tread) =>
  once('flight', [w, n, floor, tread], () => {
    const m = new Shape(), rise = floor / n, reach = (n - 1) * tread, cols = 6, x = w / 2, nose = 0.028;
    const worn = (s) => Math.exp(-(((s - 0.5) / 0.2) ** 2));
    for (let k = 1; k < n; k++) {
      const top = rise * k, z = reach - (k - 1) * tread, back = z - tread - 0.03;
      for (let c = 0; c < cols; c++) {
        const s0 = c / cols, s1 = (c + 1) / cols, a = -x + w * s0, b = -x + w * s1, d0 = worn(s0) * 0.013, d1 = worn(s1) * 0.013;
        const row = (y0, z0, y1, z1, normal, dirt, tone) => {
          // one strip across the step, from low to high
          const first = m.position.length / 3, uv = (px, y, q) => [px, y - q];
          for (const [px, py, pz, d, s] of [[a, y0, z0, d0, s0], [b, y0, z0, d1, s1], [b, y1, z1, d1, s1], [a, y1, z1, d0, s0]]) {
            const t = tone * (1 + 0.16 * worn(s));
            m.paint(t, t, t, dirt * (1 - 0.7 * worn(s)));
            m.vertex([px, py - (y1 === y0 || normal[1] > 0.5 ? d : 0), pz], normal, uv(px, py, pz));
          }
          m.index.push(first, first + 1, first + 2, first, first + 2, first + 3);
        };
        row(top - rise, z - nose, top - 0.05, z - nose, [0, 0, 1], 0.42, 0.9);
        row(top - 0.05, z - nose, top - 0.045, z, [0, -1, 0.1], 0.3, 0.8);
        row(top - 0.045, z, top - 0.014, z, [0, 0, 1], 0.12, 1.04);
        row(top - 0.014, z, top, z - 0.014, [0, 0.707, 0.707], 0.0, 1.14);
        row(top, z - 0.014, top, back, [0, 1, 0], 0.26, 1);
      }
      m.paint(0.95, 0.95, 0.95, 0.24);
      for (const q of [-1, 1]) {
        const e = q * (x - 0.02), f = q * x;
        m.face([e, 0, back], [e, 0, z - nose], [e, top - 0.05, z - nose], [e, top - 0.05, back], [q, 0, 0], [[back, 0], [z, 0], [z, top], [back, top]]);
        m.face(
          [f, top - 0.05, z - tread - 0.03],
          [f, top - 0.05, z],
          [f, top, z - 0.004],
          [f, top, z - tread - 0.03],
          [q, 0, 0],
          [[back, 0], [z, 0], [z, 0.05], [back, 0.05]],
        );
        m.face([e, top - 0.05, back], [e, top - 0.05, z], [f, top - 0.05, z], [f, top - 0.05, back], [0, -1, 0], [[0, 0], [1, 0], [1, 0.02], [0, 0.02]]);
      }
    }
    return m.build();
  });

/** Stone for steps and window surrounds: on a brownstone the wall itself, a shade darker; on brick houses mostly sandstone too. */
export function trimStone(spec, wall, r) {
  if (spec.style === 'brownstone') return { material: 'brownstone', tint: scaleTint(wall.tint, r.range(0.84, 1.02)) };
  return r.chance(0.5)
    ? { material: 'brownstone', tint: scaleTint([1.05, 1, 0.98], r.range(0.7, 1.05)) }
    : { material: 'limestone', tint: scaleTint([1, 0.98, 0.94], r.range(0.62, 0.95)) };
}

const HOOD = [[0, 0], [0.02, 0.012], [0.03, 0.045], [0.075, 0.075], [0.085, 0.085], [0.085, 0.135], [0.1, 0.15], [0.115, 0.185], [0, 0.215]];

/** Flat stone hood, w wide, reaching `out` from the wall, its underside at y. */
export function hood(b, { x, y, w, out, stone, k = 1 }) {
  const o = { ...stone, tint: stone.tint, grime: 0.12 };
  b.add(stone.material, collar('hood', HOOD.map(([a, h]) => [a * k, h * k]), w, out), { x, y, tint: o.tint, grime: 0.12 });
  b.add(stone.material, slab(w, 0.02, out), { x, y: y + 0.01, z: out / 2, tint: o.tint, grime: 0.25 });
  // sheet lead
  b.add('stone_trim', slab(w + 0.1 * k, 0.012, out + 0.05 * k), { x, y: y + 0.205 * k, z: (out + 0.05 * k) / 2, tint: [0.3, 0.31, 0.33], grime: 0.5 });
}
