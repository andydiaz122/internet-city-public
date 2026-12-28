// Ironwork: fire escapes, balconettes, tie-rod stars, ladders. All flat bar and rod, six or eight triangles a piece.
import { Sculpt } from './sculpt.js';
import { n3, once } from './once.js';

const UP = [0, 1, 0];

/** Railing from a to b ([x, z]) standing on height y. */
function fence(m, a, b, y, high, { gap = 0.135, picket = 0.016, rail = 0.036, mids = [0.06, 0.5], posts = true } = {}) {
  const l = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.round(l / gap));
  for (let i = 0; i <= n; i++) {
    const t = i / n, x = a[0] + (b[0] - a[0]) * t, z = a[1] + (b[1] - a[1]) * t, end = posts && (i === 0 || i === n);
    if (end) m.bar([x, y, z], [x, y + high, z], 0.03); else m.rod([x, y, z], [x, y + high, z], picket);
  }
  for (const r of [...mids, high]) m.bar([a[0], y + r, a[1]], [b[0], y + r, b[1]], r === high ? rail * 1.2 : rail, 0.012, UP);
}

/** Two rails with rungs, from foot to head along a list of [y, z] points at x. */
function ladder(m, x, points, { wide = 0.4, rung = 0.3 } = {}) {
  for (let i = 0; i < points.length - 1; i++) {
    const [y0, z0] = points[i], [y1, z1] = points[i + 1], l = Math.hypot(y1 - y0, z1 - z0), n = Math.round(l / rung);
    for (const s of [-1, 1]) m.bar([x + (s * wide) / 2, y0, z0], [x + (s * wide) / 2, y1, z1], 0.012, 0.045);
    for (let k = 0; k < n; k++) { const t = (k + 0.5) / n; m.rod([x - wide / 2, y0 + (y1 - y0) * t, z0 + (z1 - z0) * t], [x + wide / 2, y0 + (y1 - y0) * t, z0 + (z1 - z0) * t], 0.02); }
  }
}

/** Fire escape for one front. levels: heights of the platforms from bottom to top; x0..x1: how wide; roof: height of the wall top.
 *  `out` is how far the cornice above projects, so that the last ladder can go round it. */
export function fireEscape({ x0, x1, levels, roof, out = 0.6, deep = 1.04, flip = false }) {
  const m = new Sculpt(), wide = 0.52, inner = deep - wide, start = 0.05;
  levels.forEach((y, k) => {
    const far = k > 1, grate = far ? 0.15 : 0.095, bars = far ? { mids: [0.5] } : {}; // nobody counts the slats twelve metres up
    const rise = k ? y - levels[k - 1] : 0, run = Math.min(x1 - x0 - 0.75, rise * 0.62);
    // The stair from below arrives through a slot in the outer half of the platform.
    const up = flip ? k % 2 === 0 : k % 2 === 1, slot = k ? (up ? [x0 + 0.35, x0 + 0.35 + run * 0.72] : [x1 - 0.35 - run * 0.72, x1 - 0.35]) : null;
    for (let z = start; z < deep - 0.02; z += grate) {
      const cut = slot && z > inner, pieces = cut ? [[x0, slot[0]], [slot[1], x1]] : [[x0, x1]];
      for (const [a, b] of pieces) if (b - a > 0.05) m.block(a, b, y - 0.01, y, z, z + grate * 0.55, 'tuf');
    }
    const joists = Math.max(2, Math.round((x1 - x0) / (far ? 1.6 : 1.2)));
    for (let i = 0; i <= joists; i++) {
      const x = x0 + ((x1 - x0) * i) / joists;
      m.bar([x, y - 0.03, 0], [x, y - 0.03, deep], 0.04, 0.04);
      m.bar([x, y - 0.75, 0.01], [x, y - 0.05, deep - 0.16], 0.03, 0.03);
      if (!far) m.block(x - 0.05, x + 0.05, y - 0.86, y - 0.7, 0, 0.018, 'flrtu');
    }
    m.bar([x0, y - 0.03, deep], [x1, y - 0.03, deep], 0.012, 0.075, UP);
    fence(m, [x0, deep], [x1, deep], y, 0.92, { gap: far ? 0.18 : 0.135, ...bars });
    for (const x of [x0, x1]) { fence(m, [x, 0.03], [x, deep], y, 0.92, { gap: far ? 0.21 : 0.17, ...bars }); m.bar([x, y - 0.03, 0], [x, y - 0.03, deep], 0.012, 0.075, UP); }
    if (k) {
      const low = levels[k - 1], [ax, bx] = up ? [x0 + 0.35 + run, x0 + 0.35] : [x1 - 0.35 - run, x1 - 0.35], z = deep - wide / 2 - 0.03, n = Math.round(rise / 0.26);
      for (const s of [-1, 1]) {
        const zs = z + s * wide * 0.4;
        m.bar([ax, low, zs], [bx, y, zs], 0.012, 0.13, UP);
        m.rod([ax, low + 0.8, zs], [bx, y + 0.8, zs], 0.024);
        for (const t of [0.03, 0.36, 0.7]) m.rod([ax + (bx - ax) * t, low + rise * t, zs], [ax + (bx - ax) * t, low + rise * t + 0.8, zs], 0.016);
      }
      for (let i = 1; i < n; i++) { const t = i / n, x = ax + (bx - ax) * t; m.block(x - 0.085, x + 0.085, low + rise * t - 0.012, low + rise * t, z - wide * 0.4, z + wide * 0.4, far ? 'tu' : 'tulr'); }
    }
  });
  const last = levels.at(-1), side = flip ? x1 - 0.35 : x0 + 0.35, clear = Math.max(deep - 0.16, out + 0.14);
  ladder(m, side, [[last, clear], [roof + 0.75, clear], [roof + 0.98, clear - 0.3], [roof + 0.98, -0.18], [roof + 0.35, -0.34]]);
  // The lowest ladder hangs on its hooks, out of reach.
  ladder(m, flip ? x0 + 0.5 : x1 - 0.5, [[levels[0] - 0.42, deep - 0.05], [levels[0] + 2.5, deep - 0.05]], { wide: 0.38 });
  return m.build();
}

/** Flat ring in the plane of a railing: two faces are enough for something a centimetre thick. */
function hoop(m, x, y, z, r, wide) {
  const at = (j, q) => { const t = (j / 8) * 2 * Math.PI; return [x + Math.cos(t) * q, y + Math.sin(t) * q]; };
  for (let j = 0; j < 8; j++) {
    const [a, b, c, d] = [at(j, r + wide / 2), at(j + 1, r + wide / 2), at(j + 1, r - wide / 2), at(j, r - wide / 2)];
    m.quad([...a, z + 0.006], [...b, z + 0.006], [...c, z + 0.006], [...d, z + 0.006], [0, 0, 1], a, b, c, d);
    m.quad([...b, z - 0.006], [...a, z - 0.006], [...d, z - 0.006], [...c, z - 0.006], [0, 0, -1], b, a, d, c);
  }
}

/** Small balcony in front of one window: a railing with scrolled feet on a thin slab. */
export function balconette(w, { deep = 0.3, high = 0.78, belly = 0.1, gap = 0.115, rings = true } = {}) {
  return once(`balconette ${n3(w)} ${n3(deep)} ${n3(high)} ${n3(belly)} ${n3(gap)} ${rings}`, () => {
    const m = new Sculpt(), a = w / 2, r = 0.014;
    // Pickets swell outwards near the foot, as wrought railings do to make room for a knee.
    const shape = belly ? [[0, 0], [0.14, belly * 0.85], [0.3, belly], [0.5, belly * 0.35], [high, 0]] : [[0, 0], [high, 0]];
    const picket = (x, z, dx, dz) => { for (let i = 0; i < shape.length - 1; i++) { const [y0, o0] = shape[i], [y1, o1] = shape[i + 1]; m.rod([x + dx * o0, y0, z + dz * o0], [x + dx * o1, y1, z + dz * o1], r); } };
    const n = Math.round(w / gap), k = Math.max(1, Math.round(deep / gap));
    for (let i = 0; i <= n; i++) picket(-a + (w * i) / n, deep, 0, 1);
    for (const s of [-1, 1]) for (let i = 0; i < k; i++) picket(s * a, (deep * (i + 0.3)) / k, s, 0);
    for (const y of [0.01, high * 0.8, high]) {
      m.bar([-a, y, deep], [a, y, deep], y === high ? 0.045 : 0.026, 0.014, UP);
      for (const s of [-1, 1]) m.bar([s * a, y, 0], [s * a, y, deep], y === high ? 0.045 : 0.026, 0.014, UP);
    }
    const count = rings ? Math.max(2, Math.round(w / 0.24)) : 0;
    for (let i = 0; i < count; i++) hoop(m, -a + (w * (i + 0.5)) / count, high * 0.9, deep, high * 0.082, 0.013);
    return m.build();
  });
}

/** Cast star at the end of a tie rod that holds an old wall. */
export const star = (r = 0.17) => once(`star ${n3(r)}`, () => {
  const m = new Sculpt(), tip = (i) => { const t = Math.PI / 2 + (i * Math.PI) / 5, q = i % 2 ? r * 0.42 : r; return [Math.cos(t) * q, Math.sin(t) * q]; };
  for (let i = 0; i < 10; i++) {
    const [ax, ay] = tip(i), [bx, by] = tip(i + 1), nx = (ay - by) * -1, ny = (ax - bx), l = Math.hypot(nx, ny), o = 0.05;
    const n = [(nx / l) * 0.45, (ny / l) * 0.45, 0.89], k = m.vertex([0, 0, o], n, [0, 0]);
    m.vertex([ax, ay, 0.012], n, [ax, ay]); m.vertex([bx, by, 0.012], n, [bx, by]);
    m.index.push(k, k + 1, k + 2);
    m.quad([bx, by, 0], [bx, by, 0.012], [ax, ay, 0.012], [ax, ay, 0], [nx / l, ny / l, 0], [0, 0], [0, 0.01], [0.1, 0.01], [0.1, 0]);
  }
  return m.build();
});
