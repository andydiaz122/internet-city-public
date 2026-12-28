// Where passers-by walk: on every sidewalk one line up the street and one down, each winding round whatever stands there,
// zebra crossings, and the ways over the square. All of it is known before anybody sets off.
import { ARMS, SQUARE, along } from '../../world/plan.js';
import { CROSSING } from '../../world/ground/layout.js';

const STEP = 0.5; // metres between two points of a line
const T0 = 7.1, DT = 0.1, K = 25; // across the sidewalk, from the middle of the street
const BODY = 0.31;
export const ZEBRA = (CROSSING.from + CROSSING.to) / 2;

export class Streets {
  /** @param {import('./ground.js').Ground} ground @param ways from createWays() */
  constructor(ground, ways) {
    Object.assign(this, { ground, ways, lines: new Map(), overSquare: new Map() });
    // People keep to the right: seen walking up a street, that is away from the wall on its left side.
    for (const arm of Object.keys(ARMS)) for (const side of [1, -1]) for (const dir of [1, -1]) this.lines.set(`${arm}${side}${dir}`, this.wind(arm, side, 8.22 + 0.46 * side * dir));
  }

  /** The best line along one sidewalk: near `prefer`, no sharp swerves, through nothing that stands there. */
  wind(arm, side, prefer) {
    const n = Math.floor((ARMS[arm].length - 6) / STEP) + 1, cost = new Float32Array(n * K), from = new Int8Array(n * K);
    for (let i = 0; i < n; i++) for (let k = 0; k < K; k++) {
      const t = T0 + k * DT, p = along(arm, i * STEP, side * t), here = (t - prefer) ** 2 + (this.ground.free(p.x, p.z, BODY) ? 0 : 200);
      let best = i ? Infinity : 0;
      if (i) for (let j = Math.max(0, k - 3); j <= Math.min(K - 1, k + 3); j++) { const c = cost[(i - 1) * K + j] + 22 * ((k - j) * DT) ** 2; if (c < best) { best = c; from[i * K + k] = j - k; } }
      cost[i * K + k] = best + here;
    }
    let k = 0;
    for (let j = 1; j < K; j++) if (cost[(n - 1) * K + j] < cost[(n - 1) * K + k]) k = j;
    const t = new Float32Array(n);
    for (let i = n - 1; i >= 0; i--) { t[i] = T0 + k * DT; k += from[i * K + k]; }
    for (let pass = 0; pass < 3; pass++) for (let i = 1; i < n - 1; i++) { const v = (t[i - 1] + 2 * t[i] + t[i + 1]) / 4, p = along(arm, i * STEP, side * v); if (this.ground.free(p.x, p.z, BODY)) t[i] = v; }
    return t;
  }

  end(arm) { return (this.lines.get(`${arm}11`).length - 1) * STEP; }

  /** One place on a line; `aside` metres to the right of the walker, if there is room. */
  at(arm, side, dir, s, aside = 0) {
    const line = this.lines.get(`${arm}${side}${dir}`), f = Math.max(0, Math.min(line.length - 1.001, s / STEP)), i = Math.floor(f), t = line[i] + (line[i + 1] - line[i]) * (f - i);
    const p = along(arm, s, side * t);
    if (aside) { const q = along(arm, s, side * t + dir * aside); if (this.ground.free(q.x, q.z, BODY)) return [q.x, q.z]; }
    return [p.x, p.z];
  }

  /** Points from s0 to s1; the walker goes up the street if s1 is greater. */
  walk(arm, side, s0, s1, aside) {
    const dir = s1 >= s0 ? 1 : -1, n = Math.max(1, Math.round(Math.abs(s1 - s0) / STEP));
    return Array.from({ length: n + 1 }, (_, i) => this.at(arm, side, dir, s0 + ((s1 - s0) * i) / n, aside));
  }

  /** Over the zebra crossing, from one sidewalk to the other. */
  cross(arm, side, s) {
    return Array.from({ length: 29 }, (_, i) => { const p = along(arm, s, side * (7 - i * 0.5)); return [p.x, p.z]; });
  }

  /** From the foot of one sidewalk to the foot of another. */
  square(a, b, aside) {
    const key = `${a.arm}${a.side}>${b.arm}${b.side}`;
    if (!this.overSquare.has(key)) { const p = this.at(a.arm, a.side, -1, 0), q = this.at(b.arm, b.side, 1, 0); this.overSquare.set(key, this.between(p, q)); }
    return this.shift(this.overSquare.get(key), aside);
  }

  /** Any two places. The search takes a few milliseconds; a clear line takes none. */
  between([x0, z0], [x1, z1]) {
    const p = { x: x0, z: z0 }, q = { x: x1, z: z1 }, found = this.ways.clear(p, q) ? [p, q] : this.ways.path(p, q) || [p, q];
    let points = found.map((c) => [c.x, c.z]);
    if (points.length < 2) points = [[x0, z0], [x1, z1]];
    points[0] = [x0, z0]; points[points.length - 1] = [x1, z1];
    // Nobody turns on a corner: cut the corners twice, then space the points evenly.
    for (let k = 0; k < 2; k++) points = points.flatMap((c, i) => { const d = points[i + 1]; return !d ? [c] : i === 0 ? [c, mid(c, d, 0.75)] : i === points.length - 2 ? [mid(c, d, 0.25), d] : [mid(c, d, 0.25), mid(c, d, 0.75)]; });
    const out = [points[0]];
    for (let i = 1; i < points.length; i++) { const a = points[i - 1], b = points[i], n = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / STEP)); for (let k = 1; k <= n; k++) out.push(mid(a, b, k / n)); }
    return out;
  }

  shift(points, aside) {
    return points.map((p, i) => {
      const a = points[Math.max(0, i - 1)], b = points[Math.min(points.length - 1, i + 1)], dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz) || 1, end = Math.min(1, i / 6, (points.length - 1 - i) / 6), q = [p[0] - (dz / l) * aside * end, p[1] + (dx / l) * aside * end];
      return this.ground.free(q[0], q[1], BODY) ? q : p;
    });
  }
}

const mid = (a, b, k) => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k];

/** { arm, side, s } of a place on a sidewalk, or null on the square or the roadway */
export function whereOn(x, z) {
  if (Math.abs(x) <= SQUARE.half && Math.abs(z) <= SQUARE.half) return null;
  const arm = Math.abs(x) > Math.abs(z) ? (x > 0 ? 'com' : 'org') : z < 0 ? 'timeline' : 'localhost', a = ARMS[arm], t = x * a.right.x + z * a.right.z;
  return { arm, side: t < 0 ? -1 : 1, s: x * a.dir.x + z * a.dir.z - SQUARE.half, t: Math.abs(t) };
}
