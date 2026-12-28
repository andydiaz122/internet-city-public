// Sheet metal roofs with standing seams: hipped for the library, gabled for the temple.
import { cross, scale, sub, Sculpt, unit } from './sculpt.js';

const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];

/** One slope: a and b are the ends of the eaves from left to right as seen from outside, c and d the ends of the upper edge above b and a. */
export function seamed(m, a, b, c, d, { every = 0.52, rib = 0.045 } = {}) {
  const u = unit(sub(b, a)), n = unit(cross(sub(b, a), sub(d, a))), v = cross(n, u), run = Math.hypot(...sub(b, a));
  const flat = (p) => { const q = sub(p, a); return [q[0] * u[0] + q[1] * u[1] + q[2] * u[2], q[0] * v[0] + q[1] * v[1] + q[2] * v[2]]; };
  const [cu, high] = flat(c), [du] = flat(d);
  m.quad(a, b, c, d, n, [0, 0], [run, 0], [cu, high], [du, high]);
  const count = Math.round(run / every);
  for (let i = 1; i < count; i++) {
    const s = (run * i) / count, end = s < du ? (high * s) / du : s > cu ? (high * (run - s)) / (run - cu) : high;
    if (end < 0.3) continue;
    const foot = add(a, scale(u, s)), p = add(foot, scale(v, 0.2)), q = add(foot, scale(v, end)); // set back, or the ends catch the sun over the eaves
    m.bar(add(p, scale(n, rib / 2)), add(q, scale(n, rib / 2)), 0.028, rib, n);
  }
  return m;
}

/** Rounded roll along a hip or a ridge. */
export const roll = (m, p, q, wide = 0.12) => m.bar(p, q, wide, wide, [0, 1, 0]);

/** Four slopes from a rectangle at y0 up to a smaller one at y1. Rectangles are [x0, x1, back, front]. */
export function hipped(outer, y0, inner, y1, options) {
  const m = new Sculpt(), [ax, bx, az, bz] = outer, [cx, dx, cz, dz] = inner;
  const low = [[ax, y0, bz], [bx, y0, bz], [bx, y0, az], [ax, y0, az]], top = [[cx, y1, dz], [dx, y1, dz], [dx, y1, cz], [cx, y1, cz]];
  for (let i = 0; i < 4; i++) { const k = (i + 1) % 4; seamed(m, low[i], low[k], top[k], top[i], options); roll(m, low[i], top[i]); }
  m.quad(top[0], top[1], top[2], top[3], [0, 1, 0], [cx, dz], [dx, dz], [dx, cz], [cx, cz]);
  return m.build();
}

/** Two slopes with the ridge along z at x = mid, from z1 (street) back to z0. */
export function gabled({ x0, x1, mid, y0, y1, z0, z1 }, options) {
  const m = new Sculpt();
  seamed(m, [x1, y0, z1], [x1, y0, z0], [mid, y1, z0], [mid, y1, z1], options);
  seamed(m, [x0, y0, z0], [x0, y0, z1], [mid, y1, z1], [mid, y1, z0], options);
  roll(m, [mid, y1 + 0.02, z0], [mid, y1 + 0.02, z1], 0.16);
  return m.build();
}
