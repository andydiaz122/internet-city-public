// Black iron of the row houses: stair railings, newel posts, area fences, window grilles and the gate under the stoop.
import { tube } from '../../geometry/shapes.js';
import { lathe, once, panelled, post, sawn, Shape, slab } from './kit.js';

const minus = (a, b) => a.map((v, i) => v - b[i]);

const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

const unit = (a) => {
  const l = Math.hypot(...a) || 1;
  return a.map((v) => v / l);
};

/** Many square bars as one shape. */
class Bars extends Shape {
  /** From a to b, `r` = half its thickness. Ends stay open: they are always let into something. */
  bar(a, b, r) {
    const d = unit(minus(b, a)), u = unit(cross(Math.abs(d[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0], d)), v = cross(d, u), l = Math.hypot(...minus(b, a));
    for (const [n, t] of [[u, v], [v, u.map((q) => -q)], [u.map((q) => -q), v.map((q) => -q)], [v.map((q) => -q), u]]) {
      const p = (q, s) => q.map((c, i) => c + n[i] * r + t[i] * r * s);
      this.face(p(a, -1), p(a, 1), p(b, 1), p(b, -1), n, [[0, 0], [2 * r, 0], [2 * r, l], [0, l]]);
    }
    return this;
  }

  /** Pointed tip on a picket. Its faces look the same way as those of the bars: set diagonally they all caught the sun at once and glittered like new steel. */
  spear([x, y, z], r, h) {
    const q = r * 0.8, waist = [[x - q, y + h * 0.35, z - q], [x - q, y + h * 0.35, z + q], [x + q, y + h * 0.35, z + q], [x + q, y + h * 0.35, z - q]];
    for (let i = 0; i < 4; i++) {
      const p = waist[i], q = waist[(i + 1) % 4], n = unit([(p[0] + q[0]) / 2 - x, r * 0.3, (p[2] + q[2]) / 2 - z]);
      this.face(p, q, [x, y + h, z], [x, y + h, z], n, [[0, 0], [r, 0], [r, h], [0, h]]);
      this.face([x, y, z], [x, y, z], q, p, [n[0], -0.3, n[2]], [[0, 0], [r, 0], [r, h], [0, h]]);
    }
    return this;
  }
}

/** Heights along a flight of n risers up to `floor`: the tread under z, and the handrail over it. */
export const treadUnder = (n, floor, tread, z) => (floor / n) * (n - 1 - Math.floor(Math.max(0, z) / tread));

const railOver = (n, floor, tread, z) => floor + 0.9 - (z / tread) * (floor / n);

const scroll = (h) =>
  once('rail-scroll', [h], () =>
    tube(
      Array.from({ length: 8 }, (_, i) => {
        const t = i / 7, a = t * Math.PI * 2;
        return [0, h * t, Math.sin(a) * 0.052 * (1 - 0.25 * t)];
      }),
      0.008,
      { sides: 3 },
    ),
  );

const ring = (r) =>
  once('rail-ring', [r], () =>
    tube(
      Array.from({ length: 8 }, (_, i) => {
        const a = (i / 8) * Math.PI * 2;
        return [0, Math.sin(a) * r, Math.cos(a) * r];
      }),
      0.008,
      { sides: 3, closed: true },
    ),
  );

/** Railing of one side of the steps, in the plane x = 0: from the newel at z = foot up to the wall. style 'plain' | 'rings' | 'scrolls' */
export function railing(b, { n, floor, tread, foot, style = 'plain', tint }) {
  const over = (z) => railOver(n, floor, tread, z), under = (z) => treadUnder(n, floor, tread, z), o = { tint, grime: 0.1 }, end = 0.05;
  const bars = once('railing', [n, floor, tread, foot, style], () => {
    const m = new Bars(), drop = style === 'rings' ? 0.13 : 0;
    for (let i = 0; i < n - 1; i++)
      for (const t of style === 'scrolls' ? [0.18] : [0.25, 0.75]) {
        const z = (i + t) * tread;
        if (z < foot - 0.08 && z > end) m.bar([0, under(z) - 0.02, z], [0, over(z) - drop, z], 0.0085);
      }
    if (drop) m.bar([0, over(end) - drop, end], [0, over(foot) - drop, foot], 0.008);
    return m.build();
  });
  b.add('metal_painted', bars, o);
  b.add(
    'metal_painted',
    once('handrail', [n, floor, tread, foot], () =>
      tube([[0, over(end) + 0.012, end - 0.05], [0, over(end) + 0.012, end + 0.02], [0, over(foot) + 0.012, foot]], 0.023, { sides: 7 }),
    ),
    { ...o, grime: 0.02 },
  );
  for (let i = 0; i < n - 1; i++) {
    const z = (i + (style === 'scrolls' ? 0.62 : 0.5)) * tread;
    if (z > foot - 0.1) continue;
    if (style === 'scrolls') b.add('metal_painted', scroll(+(over(z) - under(z)).toFixed(2)), { y: under(z), z, ...o });
    if (style === 'rings') b.add('metal_painted', ring(0.057), { y: over(z) - 0.066, z, ...o });
  }
  return over;
}

/** Square cast-iron newel with sunk panels and a ball. Its top is where the handrail arrives. */
export function newel(b, { x, y, z, h, tint, k = 1 }) {
  const v = b.at({ x, y, z }), o = { tint, grime: 0.14 }, w = 0.15 * k, shaft = h - 0.2;
  v.add('metal_painted', post(w + 0.075, 0.09, w + 0.075, 0.01), { ...o, grime: 0.4 });
  v.add('metal_painted', post(w + 0.035, 0.05, w + 0.035, 0.008), { y: 0.09, ...o, grime: 0.3 });
  v.add('metal_painted', post(w - 0.022, shaft, w - 0.022), { y: 0.14, ...o });
  const side = once('newel-side', [w, shaft], () =>
    panelled(
      w,
      shaft,
      [{ x: 0, y: 0.05, w: w - 0.055, h: shaft * 0.55 - 0.06 }, { x: 0, y: shaft * 0.55 + 0.03, w: w - 0.055, h: shaft * 0.45 - 0.08 }],
      { sink: 0.01, slope: 0.01, flat: 0.01, raise: 0.008, fieldSlope: 0.012 },
    ),
  );
  for (const ry of [0, Math.PI / 2, -Math.PI / 2]) v.at({ ry }).add('metal_painted', side, { y: 0.14, z: w / 2, ...o });
  v.add('metal_painted', slab(w + 0.05, 0.045, w + 0.05, 0.012), { y: h - 0.03, ...o });
  v.add(
    'metal_painted',
    lathe('newel-ball', [[0.05, 0], [0.028, 0.02], [0.03, 0.035], [0.058, 0.055], [0.071, 0.095], [0.058, 0.136], [0.025, 0.158], [0, 0.163]], 12),
    { y: h - 0.008, s: k, ...o },
  );
}

/** Fence along x, its middle at the origin. */
export const fence = (length, h = 0.92) =>
  once('fence', [length, h], () => {
    const m = new Bars(), n = Math.max(2, Math.round(length / 0.118)), step = length / n, x = length / 2;
    for (let i = 1; i < n; i++) {
      const p = -x + i * step;
      m.bar([p, 0.02, 0], [p, h - 0.1, 0], 0.0072);
      m.spear([p, h - 0.11, 0], 0.017, 0.11);
    }
    m.bar([-x, 0.11, 0], [x, 0.11, 0], 0.012);
    m.bar([-x, h - 0.17, 0], [x, h - 0.17, 0], 0.012);
    return m.build();
  });

export function fencePost(b, { x, z, h = 0.98, tint }) {
  b.add('metal_painted', post(0.045, h, 0.045), { x, z, tint, grime: 0.2 });
  b.add('metal_painted', lathe('fence-ball', [[0.02, 0], [0.014, 0.012], [0.036, 0.045], [0.027, 0.074], [0, 0.085]], 8), { x, y: h, z, tint });
}

/** Bars before a basement window, w x h, bottom at y = 0, standing a hand's breadth off the glass. */
export const grille = (w, h) =>
  once('grille', [w, h], () => {
    const m = new Bars(), n = Math.max(3, Math.round(w / 0.115)), x = w / 2;
    for (let i = 0; i <= n; i++) {
      const p = -x + 0.012 + ((w - 0.024) * i) / n;
      m.bar([p, -0.01, 0], [p, h + 0.01, 0], 0.0075);
    }
    for (const t of h > 0.6 ? [0.14, 0.5, 0.86] : [0.2, 0.8]) m.bar([-x, h * t, 0.006], [x, h * t, 0.006], 0.0085);
    return m.build();
  });

/** Way into the basement, let into the side of the steps: a dark arch that follows the stairs, closed by an iron gate.
 *  Its frame: x runs from the wall (0) toward the street (w), y up, facing +z. */
export function underStoop(b, { w, high, low, tint, stone }) {
  const rise = (t) => low + (high - low) * Math.cos((t * Math.PI) / 2),
    steps = 8,
    arc = Array.from({ length: steps + 1 }, (_, i) => [(w * i) / steps, rise(i / steps)]);
  const outline = [[0, 0], ...arc, [w, 0]], key = [w, high, low];
  b.add('wood_painted', once('gate-dark', key, () => sawn([[0, 0], [w, 0], ...[...arc].reverse()], 0.004, { back: false })), { tint: [0.012, 0.011, 0.01] });
  b.add(stone.material, once('gate-stone', key, () => tube(outline.map(([x, y]) => [x, y, 0.008]), 0.03, { sides: 6 })), { tint: stone.tint, grime: 0.3 });
  const gate = once('gate-bars', key, () => {
    const m = new Bars(), n = 7;
    for (let i = 0; i <= n; i++) {
      const t = 0.05 + (0.9 * i) / n;
      m.bar([w * t, 0.02, 0], [w * t, rise(t) - 0.03, 0], 0.0075);
    }
    for (const y of [0.09, low * 0.92]) m.bar([w * 0.04, y, 0], [w * 0.96, y, 0], 0.011);
    return m.build();
  });
  b.add('metal_painted', gate, { z: 0.03, tint, grime: 0.2 });
  b.add('brass', slab(0.05, 0.09, 0.02, 0.004), { x: w * 0.86, y: low * 0.6, z: 0.045, grime: 0.3 });
}
