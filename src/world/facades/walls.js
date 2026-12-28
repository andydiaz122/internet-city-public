// Street walls: masonry with real openings, brick arches, quoins, and the dirt that rain draws on them.
import { Sculpt, arc, archSteps } from './sculpt.js';

const EPS = 1e-4;
const cuts = (values, lo, hi) => [...new Set(values.filter((v) => v > lo + 0.012 && v < hi - 0.012).map((v) => +v.toFixed(4))), lo, hi].sort((a, b) => a - b);
const thin = (list, keep) => list.filter((v, i, all) => i === 0 || keep.has(v) || v - all[i - 1] > 0.012);

/** Where rain leaves marks: two dark runs under the ends of every sill, soot under the cornice, damp at the foot.
 *  `ground`: level of the foot.
 *  Returns { x, y } grid lines the wall needs to show it, and at(x, y) = grime 0..1. */
export function weathering(openings, { top, rng, strength = 1, soot = 0.45, foot = 0.2, ground = 0, spread = 0.09, sill = 0.1 }) {
  const drips = [], lines = { x: [], y: [top - 1.3, ground + 0.5] };
  for (const o of openings) for (const side of [-1, 1]) {
    const s = strength * rng.range(-0.1, 1);
    if (s < 0.22) continue;
    const d = { x: o.x + side * (o.w / 2 + spread), y: o.y - sill, reach: rng.chance(0.4) ? 1.05 : 0.55, s: Math.min(0.85, s) };
    drips.push(d);
    lines.x.push(d.x, d.x + side * spread);
    lines.y.push(d.y, d.y - 0.55, d.y - 1.05);
  }
  const at = (x, y) => {
    let g = Math.max(0, 1 - Math.max(0, top - y) / 1.3) ** 1.4 * soot;
    g = Math.max(g, Math.min(1, Math.max(0, 1 - (y - ground) / 0.5)) * foot);
    for (const d of drips) {
      const dx = Math.abs(x - d.x), dy = d.y - y;
      if (dx < spread - EPS && dy > -EPS && dy < d.reach) g = Math.max(g, d.s * (1 - dx / spread) * (1 - dy / d.reach) ** 0.8);
    }
    return g;
  };
  return { ...lines, at };
}

/** Wall in the plane z = 0 facing +z from x0..x1, y0..y1. openings: { x (middle), y (bottom), w, h, rise } with sides going back by
 *  `reveal`. `stains` comes from weathering(). uv is metres on the wall; `lay` [u, v] moves the pattern, as no two masons start at the same brick. */
export function piercedWall({ x0, x1, y0 = 0, y1, openings = [], reveal = 0.2, stains = null, z = 0, lay = [0, 0] }) {
  const m = new Sculpt();
  const holes = openings.filter((o) => o.x + o.w / 2 > x0 && o.x - o.w / 2 < x1 && o.y + o.h > y0 && o.y < y1);
  const edgesX = holes.flatMap((o) => [o.x - o.w / 2, o.x + o.w / 2]).map((v) => +v.toFixed(4));
  const edgesY = holes.flatMap((o) => [o.y, o.y + o.h]).map((v) => +v.toFixed(4));
  const xs = thin(cuts([...edgesX, ...(stains ? stains.x : [])], x0, x1), new Set([...edgesX, x1]));
  const ys = thin(cuts([...edgesY, ...(stains ? stains.y : [])], y0, y1), new Set([...edgesY, y1]));
  if (stains) m.inked = true;
  const corner = (x, y) => { m.ink = [1, 1, 1, stains ? stains.at(x, y) : 0]; return m.vertex([x, y, z], [0, 0, 1], [x, y]); };
  for (let i = 0; i < xs.length - 1; i++) for (let j = 0; j < ys.length - 1; j++) {
    const cx = (xs[i] + xs[i + 1]) / 2, cy = (ys[j] + ys[j + 1]) / 2;
    if (holes.some((o) => Math.abs(cx - o.x) < o.w / 2 && cy > o.y && cy < o.y + o.h)) continue;
    const a = corner(xs[i], ys[j]);
    corner(xs[i + 1], ys[j]); corner(xs[i + 1], ys[j + 1]); corner(xs[i], ys[j + 1]);
    m.index.push(a, a + 1, a + 2, a, a + 2, a + 3);
  }
  m.ink = [1, 1, 1, stains ? 0.12 : 0];
  for (const o of holes) lining(m, o, o.reveal || reveal, archSteps(o.w, o.rise || 0), z);
  if (lay[0] || lay[1]) m.uv = m.uv.map((v, i) => v + lay[i % 2]);
  return m.build();
}

function lining(m, o, r, steps, z) {
  const x0 = o.x - o.w / 2, x1 = o.x + o.w / 2, y0 = o.y, top = o.y + o.h, rise = o.rise || 0, y1 = top - rise, back = z - r;
  m.quad([x0, y0, z], [x0, y0, back], [x0, y1, back], [x0, y1, z], [1, 0, 0], [x0, y0], [x0 + r, y0], [x0 + r, y1], [x0, y1]);
  m.quad([x1, y0, back], [x1, y0, z], [x1, y1, z], [x1, y1, back], [-1, 0, 0], [x1 - r, y0], [x1, y0], [x1, y1], [x1 - r, y1]);
  m.quad([x0, y0, z], [x1, y0, z], [x1, y0, back], [x0, y0, back], [0, 1, 0], [x0, y0], [x1, y0], [x1, y0 + r], [x0, y0 + r]);
  if (rise < EPS) {
    m.quad([x0, top, back], [x1, top, back], [x1, top, z], [x0, top, z], [0, -1, 0], [x0, top + r], [x1, top + r], [x1, top], [x0, top]);
    return;
  }
  const a = o.w / 2, R = (a * a + rise * rise) / (2 * rise), cy = top - R, line = arc(a, rise, steps, { x: o.x, y: y1 });
  for (let i = 0; i < steps; i++) {
    const [ax, ay] = line[i], [bx, by] = line[i + 1];
    const na = [(o.x - ax) / R, (cy - ay) / R, 0], nb = [(o.x - bx) / R, (cy - by) / R, 0];
    const k = m.vertex([ax, ay, back], na, [ax, ay + r]);
    m.vertex([bx, by, back], nb, [bx, by + r]); m.vertex([bx, by, z], nb, [bx, by]); m.vertex([ax, ay, z], na, [ax, ay]);
    m.index.push(k, k + 1, k + 2, k, k + 2, k + 3);
    if (Math.max(top - ay, top - by) > EPS) m.quad([ax, ay, z], [bx, by, z], [bx, top, z], [ax, top, z], [0, 0, 1], [ax, ay], [bx, by], [bx, top], [ax, top]);
  }
}

/** Ring of upright bricks (or cut stones) over an arched or flat opening. The bricks point at the centre of the arch. */
export function brickArch({ w, rise = 0, thick = 0.22, proud = 0.012, steps = 10, splay = 0.05, ends = 0 }) {
  const m = new Sculpt();
  const a = w / 2 + ends;
  let inner, outer;
  if (rise < EPS) {
    inner = [[-a, 0], [a, 0]];
    outer = [[-a - splay, thick], [a + splay, thick]];
  } else {
    const R = (a * a + rise * rise) / (2 * rise), cy = rise - R;
    inner = arc(a, rise, steps);
    outer = inner.map(([x, y]) => [x * (R + thick) / R, cy + (y - cy) * (R + thick) / R]);
  }
  let run = 0;
  for (let i = 0; i < inner.length - 1; i++) {
    const [p, q, s, t] = [inner[i], inner[i + 1], outer[i + 1], outer[i]];
    const len = (Math.hypot(q[0] - p[0], q[1] - p[1]) + Math.hypot(s[0] - t[0], s[1] - t[1])) / 2;
    // The brick texture is laid on its side: courses run across the band.
    m.quad([p[0], p[1], proud], [q[0], q[1], proud], [s[0], s[1], proud], [t[0], t[1], proud], [0, 0, 1], [0, run], [0, run + len], [thick, run + len], [thick, run]);
    const up = [t[0] - p[0], t[1] - p[1]], l = Math.hypot(...up) || 1;
    m.quad([t[0], t[1], proud], [s[0], s[1], proud], [s[0], s[1], 0], [t[0], t[1], 0], [up[0] / l, up[1] / l, 0], [0, run], [0, run + len], [proud, run + len], [proud, run]);
    m.quad([q[0], q[1], proud], [p[0], p[1], proud], [p[0], p[1], 0], [q[0], q[1], 0], [-up[0] / l, -up[1] / l, 0], [0, run + len], [0, run], [proud, run], [proud, run + len]);
    run += len;
  }
  return m.build();
}

/** Corner stones, long and short in turn, on one edge of a wall. `side` is -1 for the left edge, 1 for the right; `turn` also dresses the
 *  return face when the corner is a street corner. */
export function quoins({ x, y0, y1, side, course = 0.34, long = 0.46, short = 0.28, proud = 0.03, turn = false, into = new Sculpt() }) {
  const n = Math.round((y1 - y0) / course), step = (y1 - y0) / n;
  for (let i = 0; i < n; i++) {
    const l = i % 2 ? short : long, a = side < 0 ? x : x - l, b = side < 0 ? x + l : x, y = y0 + i * step + 0.008, t = y0 + (i + 1) * step - 0.008;
    into.block(a - (turn && side < 0 ? proud : 0), b + (turn && side > 0 ? proud : 0), y, t, 0, proud, side < 0 ? 'frtu' : 'fltu');
    if (turn) {
      const k = i % 2 ? long : short;
      into.block(side < 0 ? x - proud : x, side < 0 ? x : x + proud, y, t, -k, proud, side < 0 ? 'lbtu' : 'rbtu');
    }
  }
  return into;
}

/** Raised or sunk rectangular panel with a moulded edge, for friezes, spandrels and piers. */
export function panel(w, h, { rim = 0.04, depth = 0.025, sunk = false, into = new Sculpt(), x = 0, y = 0, z = 0 } = {}) {
  const a = w / 2, b = h / 2, i = rim, d = sunk ? -depth : depth, s = Math.SQRT1_2 * Math.sign(d);
  const o = [[-a, -b], [a, -b], [a, b], [-a, b]], n = [[-a + i, -b + i], [a - i, -b + i], [a - i, b - i], [-a + i, b - i]];
  const nrm = [[0, -s], [s, 0], [0, s], [-s, 0]];
  for (let k = 0; k < 4; k++) {
    const [p, q, r, t] = [o[k], o[(k + 1) % 4], n[(k + 1) % 4], n[k]];
    into.quad([x + p[0], y + p[1], z], [x + q[0], y + q[1], z], [x + r[0], y + r[1], z + d], [x + t[0], y + t[1], z + d], [nrm[k][0], nrm[k][1], Math.SQRT1_2], p, q, r, t);
  }
  into.quad([x - a + i, y - b + i, z + d], [x + a - i, y - b + i, z + d], [x + a - i, y + b - i, z + d], [x - a + i, y + b - i, z + d], [0, 0, 1], n[0], n[1], n[2], n[3]);
  return into;
}

/** Pier: a strip of wall `w` wide that stands `out` in front of it, with its brick courses running on. */
export function pier({ x, w, y0, y1, out = 0.1, lay = [0, 0], faces = 'lr' }) {
  const m = new Sculpt(), a = x - w / 2, b = x + w / 2;
  m.block(a, b, y0, y1, 0, out, 'f' + faces);
  if (lay[0] || lay[1]) m.uv = m.uv.map((v, i) => v + lay[i % 2]);
  return m.build();
}
