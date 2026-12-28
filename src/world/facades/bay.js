// Angled bays that grow out of a front, and the corbel that carries them when the shop floor below is flat.
import { raiseWall } from './dress.js';
import { legs } from './house.js';
import { Sculpt } from './sculpt.js';

/** Plan of a bay `wide` across the wall and `deep` out of it; its sides slope over `slant`. */
export function bayPlan({ x, wide, deep = 0.62, slant = 0.55 }) {
  const a = wide / 2;
  return { x, wide, deep, slant, path: [[x - a, 0], [x - a + slant, deep], [x + a - slant, deep], [x + a, 0]] };
}

/** Walls of the bay from y0 to y1. windows(face, i) returns the openings of side 0 (left), 1 (front), 2 (right), x from the middle of
 *  that side. Returns the faces with the batch to build on, so that heads and sills can follow. */
export function raiseBay(b, plan, { y0, y1, windows, ...wall }) {
  return legs(plan.path).map((leg, i) => {
    const face = { batch: b.at({ x: leg.x, z: leg.z, ry: leg.ry }), length: leg.length, i };
    face.openings = windows(face, i);
    raiseWall(face.batch, face.openings, { ...wall, x0: -leg.length / 2, x1: leg.length / 2, y0, y1, lay: [(wall.lay?.[0] || 0) + i * 0.31, wall.lay?.[1] || 0] });
    return face;
  });
}

/** Skin between outlines of the same number of points: rings of [x, y, z], each walked from left to right, from bottom to top. */
export function loft(rings, m = new Sculpt()) {
  let v = 0;
  for (let k = 0; k < rings.length - 1; k++) {
    const a = rings[k], b = rings[k + 1];
    let u = 0, rise = 0;
    for (let i = 0; i < a.length - 1; i++) {
      const p = a[i], q = a[i + 1], r = b[i + 1], s = b[i];
      const e = [q[0] - p[0] || r[0] - s[0], q[1] - p[1] || r[1] - s[1], q[2] - p[2] || r[2] - s[2]], f = [(s[0] + r[0] - p[0] - q[0]) / 2, (s[1] + r[1] - p[1] - q[1]) / 2, (s[2] + r[2] - p[2] - q[2]) / 2];
      const n = [e[1] * f[2] - e[2] * f[1], e[2] * f[0] - e[0] * f[2], e[0] * f[1] - e[1] * f[0]], l = Math.hypot(...n);
      if (l < 1e-9) continue;
      const w = Math.hypot(...e), h = Math.hypot(...f);
      m.quad(p, q, r, s, n.map((t) => t / l), [u, v], [u + w, v], [u + w, v + h], [u, v + h]);
      u += w; rise = Math.max(rise, h);
    }
    v += rise;
  }
  return m;
}

/** The bay's outline at height y, drawn in toward the wall by `k` (1 = full size, 0 = flat on the wall). */
export const ringOf = (plan, y, k, over = 0) => plan.path.map(([x, z]) => [plan.x + (x - plan.x) * (0.72 + 0.28 * k) + Math.sign(x - plan.x) * over * k, y, Math.max(0, z * k + (z > 0 ? over * k : 0))]);

/** Stone or metal corbel under a bay, from the wall at y0 to the full plan at y1. */
export function corbelBay(plan, y0, y1) {
  const h = y1 - y0, steps = [[0, 0.02], [0.1, 0.12], [0.22, 0.2], [0.24, 0.34], [0.45, 0.46], [0.68, 0.66], [0.84, 0.88], [0.86, 1.06], [1, 1.06], [1.02, 1]];
  return loft(steps.map(([t, k]) => ringOf(plan, y0 + h * t, k))).build();
}

/** Low metal roof over a bay that ends below the cornice. */
export const bayRoof = (plan, y, high = 0.34) => loft([ringOf(plan, y, 1, 0.09), ringOf(plan, y + 0.05, 1, 0.1), ringOf(plan, y + high, 0.12)]).build();
/** Lid for a bay that runs up behind the cornice. */
export const bayLid = (plan, y) => new Sculpt().sheet(plan.path.map(([x, z]) => [x, -z]), [0, y, 0], [1, 0, 0], [0, 0, -1]).build();
