// Shapes for furniture: slabs of any outline with a softened edge, cushions, boards cut to a round. Metres; uv in metres too, and the
// grain of a wood runs along v.
import { Mesher } from '../../geometry/shapes.js';

const TAU = Math.PI * 2;
export const circle = (r, sides = 48, from = 0) => Array.from({ length: sides }, (_, i) => { const a = from + (i / sides) * TAU; return [Math.cos(a) * r, Math.sin(a) * r]; });
/** A rectangle whose sides swell: power 2 is an ellipse, 8 a tile with soft corners. */
export const soft = (w, d, power = 5, sides = 40) => Array.from({ length: sides }, (_, i) => {
  const a = (i / sides) * TAU, c = Math.cos(a), s = Math.sin(a), k = (Math.abs(c) ** power + Math.abs(s) ** power) ** (-1 / power);
  return [(w / 2) * c * k, (d / 2) * s * k];
});

/** A lying slab. outline: [[x, z] ...], star-shaped around its middle, from +x toward +z; its foot at y = 0.
 *  along: 'x' or 'z', where the grain runs; dish: how far the middle of the top is hollowed; shift: moves the grain, so that no two boards match */
export function slab(outline, h, { bevel = 0.004, along = 'z', dish = 0, shift = [0, 0], under = true, crisp = 0.35 } = {}) {
  const m = new Mesher(), n = outline.length, mid = outline.reduce((a, p) => [a[0] + p[0] / n, a[1] + p[1] / n], [0, 0]);
  const uv = (x, z) => (along === 'x' ? [z + shift[0], x + shift[1]] : [x + shift[0], z + shift[1]]);
  const edge = outline.map((p, i) => { const q = outline[(i + 1) % n], l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1; return [(q[1] - p[1]) / l, -(q[0] - p[0]) / l]; });
  const b = Math.min(bevel, h * 0.49), k = Math.SQRT1_2;
  // Where two sides meet flatly they share a normal; at a corner each keeps its own.
  const at = (i, side) => { const e = edge[(side + n) % n], f = edge[(i - 1 + n) % n], g = edge[i % n], dot = f[0] * g[0] + f[1] * g[1]; if (dot < 1 - crisp) return e; const s = [f[0] + g[0], f[1] + g[1]], l = Math.hypot(...s) || 1; return [s[0] / l, s[1] / l]; };
  const inner = outline.map((p, i) => { const f = edge[(i - 1 + n) % n], g = edge[i], s = 1 + f[0] * g[0] + f[1] * g[1]; return [p[0] - ((f[0] + g[0]) / s) * b, p[1] - ((f[1] + g[1]) / s) * b]; });
  let round = 0;
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n, p = outline[i], q = outline[j], P = inner[i], Q = inner[j], a = at(i, i), c = at(j, i), long = Math.hypot(q[0] - p[0], q[1] - p[1]);
    const strip = (p0, q0, y0, p1, q1, y1, tilt, v0, v1) => {
      const na = [a[0] * (tilt ? k : 1), tilt, a[1] * (tilt ? k : 1)], nc = [c[0] * (tilt ? k : 1), tilt, c[1] * (tilt ? k : 1)];
      const o = m.vertex([p0[0], y0, p0[1]], na, [v0, round]);
      m.vertex([q0[0], y0, q0[1]], nc, [v0, round + long]); m.vertex([q1[0], y1, q1[1]], nc, [v1, round + long]); m.vertex([p1[0], y1, p1[1]], na, [v1, round]);
      m.index.push(o, o + 2, o + 1, o, o + 3, o + 2);
    };
    strip(p, q, b, p, q, h - b, 0, b, h - b);
    strip(p, q, h - b, P, Q, h, k, h - b, h + b * 0.4);
    if (under) strip(P, Q, 0, p, q, b, -k, 0, b);
    round += long;
  }
  const cap = (y, up) => {
    const rings = up && dish ? [1, 0.93, 0.72, 0.4] : [1], hollow = (t) => (dish ? dish * (1 - t * t) ** 1.5 : 0), ids = [];
    for (const t of rings) ids.push(inner.map((p) => { const x = mid[0] + (p[0] - mid[0]) * t, z = mid[1] + (p[1] - mid[1]) * t, r = Math.hypot(p[0] - mid[0], p[1] - mid[1]) || 1;
      const slope = dish && up ? (-3 * dish * t * Math.sqrt(Math.max(0, 1 - t * t))) / r : 0, l = Math.hypot(slope, 1); // the normal leans toward the middle
      return m.vertex([x, y - hollow(t), z], [((p[0] - mid[0]) / r) * (slope / l), up ? 1 / l : -1, ((p[1] - mid[1]) / r) * (slope / l)], uv(x, z)); }));
    const c = m.vertex([mid[0], y - hollow(0), mid[1]], [0, up ? 1 : -1, 0], uv(...mid));
    for (let r = 0; r < ids.length; r++) for (let i = 0; i < n; i++) {
      const j = (i + 1) % n, A = ids[r][i], B = ids[r][j];
      if (r === ids.length - 1) { if (up) m.index.push(c, B, A); else m.index.push(c, A, B); } else m.index.push(A, ids[r + 1][i], B, B, ids[r + 1][i], ids[r + 1][j]);
    }
  };
  cap(h, true);
  if (under) cap(0, false);
  return m.build();
}

/** The outline of one board of a round top: what lies of a circle between x0 and x1. */
export function boardOfRound(r, x0, x1, steps = 14) {
  const a = Math.max(-r * 0.9999, x0), e = Math.min(r * 0.9999, x1), z = (x) => Math.sqrt(Math.max(0, r * r - x * x)), points = [];
  const xs = Array.from({ length: steps + 1 }, (_, i) => a + ((e - a) * (1 - Math.cos((i / steps) * Math.PI))) / 2);
  for (let i = steps; i >= 0; i--) points.push([xs[i], z(xs[i])]); // from +x toward -x along the near side
  for (let i = 0; i <= steps; i++) points.push([xs[i], -z(xs[i])]);
  return points.filter((p, i) => { const q = points[(i + 1) % points.length]; return Math.hypot(p[0] - q[0], p[1] - q[1]) > 1e-4; });
}

/** An upright board bent back in the middle, as in the back of a chair: w wide, h high, d thick, `deep` its bow toward -z, its ends rounded by `ends`. */
export function bent(w, h, d, deep, ends = 0.012, steps = 14) {
  const m = new Mesher(), rows = [], at = (t) => { const x = (t * w) / 2, slope = (4 * deep * t) / w, l = Math.hypot(slope, 1), y = h / 2 - ends * Math.abs(t) ** 6; return { x, z: -deep * (1 - t * t), n: [-slope / l, 0, 1 / l], y }; };
  for (let i = 0; i <= steps; i++) {
    const { x, z, n, y } = at((i / steps) * 2 - 1), f = [x + (n[0] * d) / 2, z + (n[2] * d) / 2], b = [x - (n[0] * d) / 2, z - (n[2] * d) / 2], back = n.map((v) => -v), e = 0.0025;
    // front, top edge, back, bottom edge; the grain lies along the board
    const v = (p, yy, normal, u) => m.vertex([p[0], yy, p[1]], normal, [u, x]);
    rows.push([v(f, -y + e, n, 0), v(f, y - e, n, 2 * y), v(f, y, [0, 1, 0], 0), v(b, y, [0, 1, 0], d), v(b, y - e, back, 0.3), v(b, -y + e, back, 0.3 + 2 * y), v(b, -y, [0, -1, 0], 0), v(f, -y, [0, -1, 0], d)]);
  }
  for (let i = 0; i < steps; i++) for (let k = 0; k < 8; k++) { const a = rows[i][k], b = rows[i][(k + 1) % 8], c = rows[i + 1][k], f = rows[i + 1][(k + 1) % 8]; m.index.push(a, c, b, b, c, f); }
  for (const s of [-1, 1]) { const { x, z, n, y } = at(s), c = [[1, -1], [1, 1], [-1, 1], [-1, -1]].map(([q, u]) => m.vertex([x + (n[0] * d * q) / 2, u * y, z + (n[2] * d * q) / 2], [s * n[2], 0, -s * n[0]], [q * d, u * y])); if (s > 0) m.index.push(c[0], c[2], c[1], c[0], c[3], c[2]); else m.index.push(c[0], c[1], c[2], c[0], c[2], c[3]); }
  return m.build();
}

/** Something stuffed: w x h x d with its foot at y = 0. power: 2 is an egg, 4 a cushion; sink: how far somebody has sat it in */
export function cushion(w, h, d, { power = 3.4, sides = 28, rings = 9, sink = 0 } = {}) {
  const m = new Mesher(), e = 2 / power, bend = (v) => Math.sign(v) * Math.abs(v) ** e, ids = [];
  for (let j = 0; j <= rings; j++) {
    const lat = -Math.PI / 2 + (j / rings) * Math.PI, y = Math.sign(Math.sin(lat)) * Math.abs(Math.sin(lat)) ** 0.75, c = Math.max(1e-4, Math.cos(lat)) ** 0.42;
    ids.push(Array.from({ length: sides + 1 }, (_, i) => {
      const a = (i / sides) * TAU, x = bend(Math.cos(a)) * c * (w / 2), z = bend(Math.sin(a)) * c * (d / 2), dent = y > 0 ? sink * Math.exp(-((x / (w * 0.27)) ** 2) - (z / (d * 0.27)) ** 2) : 0;
      return m.vertex([x, h / 2 + (y * h) / 2 - dent, z], [0, 0, 0], [x, z]);
    }));
  }
  for (let j = 0; j < rings; j++) for (let i = 0; i < sides; i++) { const a = ids[j][i], b = ids[j][i + 1], c = ids[j + 1][i], f = ids[j + 1][i + 1]; m.index.push(a, c, b, b, c, f); }
  const g = m.build();
  g.computeVertexNormals();
  const { normal } = g.attributes;
  for (const ring of ids) { const [a, b] = [ring[0], ring[sides]], n = [0, 1, 2].map((c) => (normal.getComponent(a, c) + normal.getComponent(b, c)) / 2), l = Math.hypot(...n) || 1; for (const id of [a, b]) normal.setXYZ(id, n[0] / l, n[1] / l, n[2] / l); }
  return g;
}

/** Points on a soft curve through all the given ones. */
export function curve(points, steps = 6, closed = false) {
  const n = points.length, out = [], p = (i) => (closed ? points[((i % n) + n) % n] : points[Math.max(0, Math.min(n - 1, i))]);
  for (let i = 0; i < (closed ? n : n - 1); i++) for (let s = 0; s < steps; s++) {
    const t = s / steps, [a, b, c, d] = [p(i - 1), p(i), p(i + 1), p(i + 2)];
    out.push(b.map((_, k) => 0.5 * (2 * b[k] + (c[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t * t + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * t * t * t)));
  }
  if (!closed) out.push(points.at(-1));
  return out;
}
