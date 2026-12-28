// What the houses of the town are put together from, on top of the city's facade kit: closed bodies, shutters, gutters, old timber, worn steps.
// A house stands in its own frame: the middle of its front on the paving is the origin, the square lies on +z.
import { BufferAttribute } from 'three/webgpu';
import { linear } from '../../geometry/colour.js';
import { random } from '../../geometry/random.js';
import { painter } from '../../world/facades/paint.js';
import { Sculpt, sweep } from '../../world/facades/sculpt.js';
import { n3, once } from '../../world/facades/once.js';
import { downpipe } from '../../world/facades/clutter.js';

/** Everything a builder of one house needs. `b` throws shadows, `fine` is for what is too small or too flat to. */
export function site(ctx, name, { x, z, ry = 0, w, d }, h, paving = 0.15) {
  const place = { x, y: paving, z, ry }, b = ctx.batch.at(place), fine = ctx.fine.at(place);
  const line = (y, { back = 0.3, forward = 0 } = {}) => [[-w / 2, -back], [-w / 2, forward], [w / 2, forward], [w / 2, -back]];
  return { name, ctx, b, up: b, fine, w, d, h, sx: 0, line, rng: random(`town ${name}`), paint: painter(ctx.materials.kit.surfaces), signs: ctx.signs, place };
}

/** Flanks and back of a house up to h, closed, so that no daylight comes through. from: where they begin behind the front. */
export function flanks(house, { material, tint, h = house.h, grime = 0.3, from = 0, sides = 'lrb', lay = 0 }) {
  const { w, d, b } = house, m = new Sculpt();
  const rows = Math.max(2, Math.round(h / 2.4)), across = Math.max(2, Math.round(d / 3));
  const wall = (n, at) => {
    for (let i = 0; i < across; i++) for (let k = 0; k < rows; k++) {
      const [s0, s1] = [i / across, (i + 1) / across], [y0, y1] = [(h * k) / rows, (h * (k + 1)) / rows];
      m.quad(at(s0, y0), at(s1, y0), at(s1, y1), at(s0, y1), n, [s0 * d + lay, y0], [s1 * d + lay, y0], [s1 * d + lay, y1], [s0 * d + lay, y1]);
    }
  };
  if (sides.includes('l')) wall([-1, 0, 0], (s, y) => [-w / 2, y, -d + (d - from) * s]);
  if (sides.includes('r')) wall([1, 0, 0], (s, y) => [w / 2, y, -from - (d - from) * s]);
  if (sides.includes('b')) m.block(-w / 2, w / 2, 0, h, -d, -d, 'b');
  b.add(material, m.build(), { tint, grime });
}

/** The frame of one flank, 'l' or 'r' as seen from the square: its middle on the paving is the origin, +x to the right for whoever stands before it. */
export const beside = ({ b, w, d }, side, from = b) => from.at({ x: (side === 'l' ? -w : w) / 2, z: -d / 2, ry: ((side === 'l' ? -1 : 1) * Math.PI) / 2 });

/** One leaf of a louvred shutter w x h, its hinge at x = 0, reaching to +x; z = 0 is its back. */
const louvred = (w, h) => once(`shutter ${n3(w)} ${n3(h)}`, () => {
  const m = new Sculpt(), s = 0.055, t = 0.034, mid = h * 0.44;
  m.slab(0, s, 0, h, 0, t, 0.006, 'lrtub').slab(w - s, w, 0, h, 0, t, 0.006, 'lrtub');
  for (const [a, c] of [[0, 0.09], [mid - 0.035, mid + 0.035], [h - 0.07, h]]) m.slab(s, w - s, a, c, 0, t, 0.006, 'tu');
  for (const [a, c] of [[0.09, mid - 0.035], [mid + 0.035, h - 0.07]]) {
    const n = Math.max(2, Math.round((c - a) / 0.052)), step = (c - a) / n;
    m.shade(0.42).block(s, w - s, a, c, 0.004, 0.004, 'f').shade(1);
    for (let i = 0; i < n; i++) {
      const y = a + step * i, up = step * 0.92;
      m.quad([s, y, 0.03], [w - s, y, 0.03], [w - s, y + up, 0.008], [s, y + up, 0.008], [0, 0.4, 0.92], [0, 0], [w, 0], [w, up], [0, up]);
    }
  }
  return m.build();
});

/** Two shutters folded back against the wall beside an opening, each a little differently. lean: radians away from the wall. */
export function shutters(b, o, { tint, grime = 0.18, rng, lean = 0.1, z = 0.012, wide = o.w / 2 }) {
  for (const s of [-1, 1]) {
    const g = louvred(wide, o.h + 0.02), a = lean * rng.range(0.5, 1.6);
    // The right one is the left one turned round: its louvres then look to the wall, as they do when it stands open.
    if (s > 0) b.add('wood_painted', g, { x: o.x + o.w / 2 + 0.015, y: o.y - 0.01, z, ry: -a, tint, grime: grime + rng.range(-0.06, 0.1) });
    else b.add('wood_painted', g, { x: o.x - o.w / 2 - 0.015 - Math.cos(a) * wide, y: o.y - 0.01, z: z + Math.sin(a) * wide, ry: a, tint, grime: grime + rng.range(-0.06, 0.1) });
    for (const y of [0.2, o.h - 0.22]) b.add('iron', once(`shutter hinge ${s}`, () => new Sculpt().slab(s > 0 ? -0.02 : -0.13, s > 0 ? 0.13 : 0.02, -0.016, 0.016, 0, 0.012, 0.004).build()), { x: o.x + s * (o.w / 2 + 0.01), y: o.y + y, z: z + 0.034, tint: [1.2, 1.2, 1.15], grime: 0.3 });
  }
}

/** Half round gutter along the front from x0 to x1, its back at z, on brackets, with a rain pipe at each x of `pipes`. */
export function gutter(b, { x0, x1, y, z, tint, pipes = [], foot = 0, wall = 0.075 }) {
  const r = 0.068, bowl = Array.from({ length: 9 }, (_, i) => { const a = Math.PI * (1 + i / 8); return [r + Math.cos(a) * r, Math.sin(a) * r]; });
  const profile = [...bowl, [2 * r + 0.012, 0.008], [2 * r - 0.01, 0.002], ...bowl.slice(1, -1).reverse().map(([o, u]) => [r + (o - r) * 0.88, u * 0.88 + 0.002])];
  b.add('metal_painted', sweep(profile, [[x0, z], [x1, z]], { y, soft: 0.6 }).build(), { tint, grime: 0.22 });
  for (let x = x0 + 0.35; x < x1 - 0.1; x += 0.78) b.add('metal_painted', once('gutter bracket', () => new Sculpt().block(-0.012, 0.012, -0.088, -0.066, -0.02, 0.16, 'flrtu').block(-0.012, 0.012, -0.07, 0.03, 0.142, 0.16, 'flrtb').build()), { x, y, z, tint, grime: 0.3 });
  for (const x of pipes) downpipe(b, { x, y0: foot, y1: y - 0.36, z: wall, tint, hopper: true });
}

/** A squared, hand-hewn timber from p to q [x, y] on the wall, `w` wide, standing `out` from z. No two edges are quite straight. */
export function timber(b, p, q, { w = 0.2, out = 0.035, z = 0, tint, rng, grime = 0.25, back = 0.02 }) {
  const l = Math.hypot(q[0] - p[0], q[1] - p[1]), n = Math.max(2, Math.round(l / 0.7)), m = new Sculpt(), v = rng.range(0, 7), u = rng.range(0, 3);
  const edge = Array.from({ length: n + 1 }, (_, i) => [(l * i) / n, -w / 2 + rng.range(-0.012, 0.012), w / 2 + rng.range(-0.012, 0.012), out + rng.range(-0.006, 0.006)]), c = 0.012;
  for (let i = 0; i < n; i++) {
    const [y0, a0, b0, o0] = edge[i], [y1, a1, b1, o1] = edge[i + 1];
    const face = (xa, xb, xc, xd, za, zb, zc, zd, normal) => m.quad([xa, y0, za], [xb, y0, zb], [xc, y1, zc], [xd, y1, zd], normal, [xa + u, y0 + v], [xb + u, y0 + v], [xc + u, y1 + v], [xd + u, y1 + v]);
    face(a0 + c, b0 - c, b1 - c, a1 + c, o0, o0, o1, o1, [0, 0, 1]);
    face(a0, a0 + c, a1 + c, a1, o0 - c, o0, o1, o1 - c, [-0.7, 0, 0.7]); face(b0 - c, b0, b1, b1 - c, o0, o0 - c, o1 - c, o1, [0.7, 0, 0.7]);
    m.quad([a0, y0, -back], [a0, y0, o0 - c], [a1, y1, o1 - c], [a1, y1, -back], [-1, 0, 0], [0, y0], [0.05, y0], [0.05, y1], [0, y1]);
    m.quad([b0, y0, o0 - c], [b0, y0, -back], [b1, y1, -back], [b1, y1, o1 - c], [1, 0, 0], [0, y0], [0.05, y0], [0.05, y1], [0, y1]);
  }
  for (const [y, s] of [[0, -1], [l, 1]]) { const [, a, d, o] = s < 0 ? edge[0] : edge[n]; m.quad([a, y, s > 0 ? o - c : -back], [d, y, s > 0 ? o - c : -back], [d, y, s > 0 ? -back : o - c], [a, y, s > 0 ? -back : o - c], [0, s, 0], [a, 0], [d, 0], [d, 0.05], [a, 0.05]); }
  b.add('wood_varnished', m.build(), { x: p[0], y: p[1], z, rz: -Math.atan2(q[0] - p[0], q[1] - p[1]), tint, grime });
}

/** A step of stone w x d x h with a rounded nose, worn hollow where everybody treads. Its back is at z = 0, its top at y = h. */
export const wornStep = (w, d, h, hollow = 0.018, seed = 'step') => once(`worn ${n3(w)} ${n3(d)} ${n3(h)} ${n3(hollow)} ${seed}`, () => {
  const m = new Sculpt(), r = random(seed), nx = 18, along = [0, 0.35, 0.7, 0.9, 0.97, 1], wear = Array.from({ length: nx + 1 }, () => r.range(-0.0018, 0.0018));
  const drop = (i, t) => { const s = (i / nx) * 2 - 1; return hollow * Math.exp(-((s / 0.42) ** 2)) * (0.35 + 0.65 * t) + wear[i] * t; };
  const point = (i, k) => { const t = along[k], x = -w / 2 + (w * i) / nx, round = [0, 0, 0, 0.0025, 0.009, 0.026][k]; return [x, h - drop(i, t) - round, d * t]; };
  const ids = [];
  for (let k = 0; k < along.length; k++) for (let i = 0; i <= nx; i++) {
    const p = point(i, k), a = point(Math.min(nx, i + 1), k), c = point(Math.max(0, i - 1), k), slope = (a[1] - c[1]) / (a[0] - c[0] || 1), lean = [0, 0.02, 0.05, 0.2, 0.55, 0.92][k], n = [-slope * 3, 1 - lean, lean], q = Math.hypot(...n);
    m.shade(1, 1, 1, 0.3 - 0.24 * Math.exp(-((((i / nx) * 2 - 1) / 0.5) ** 2)));
    ids.push(m.vertex(p, n.map((v) => v / q), [p[0], p[2]]));
  }
  for (let k = 0; k < along.length - 1; k++) for (let i = 0; i < nx; i++) { const a = k * (nx + 1) + i, c = a + nx + 1; m.index.push(ids[a], ids[c], ids[c + 1], ids[a], ids[c + 1], ids[a + 1]); }
  // The riser goes down from the nose; the foot is dirty.
  for (let i = 0; i < nx; i++) { const p = point(i, along.length - 1), q = point(i + 1, along.length - 1); m.shade(1, 1, 1, 0.4); m.quad([p[0], 0, d], [q[0], 0, d], [q[0], q[1], d], [p[0], p[1], d], [0, 0, 1], [p[0], 0], [q[0], 0], [q[0], h], [p[0], h]); }
  m.shade(1, 1, 1, 0.35);
  for (const s of [-1, 1]) m.block(s < 0 ? -w / 2 : w / 2, s < 0 ? -w / 2 : w / 2, 0, h - 0.004, 0, d - 0.006, s < 0 ? 'l' : 'r');
  return m.build();
});

/** Any outline in the plane of the front as a flat wall, seen from the square. */
export function gable(b, material, points, { z = 0, tint, grime = 0.12 }) {
  b.add(material, new Sculpt().sheet(points, [0, 0, z], [1, 0, 0], [0, 1, 0]).build(), { tint, grime });
}

/** Board from p to q along the slope of a gable, `w` high, standing `out` from z: a verge that catches the light. */
export function verge(b, p, q, { w = 0.24, z = 0, out = 0.05, tint, grime = 0.2, material = 'wood_painted' }) {
  const l = Math.hypot(q[0] - p[0], q[1] - p[1]);
  b.add(material, new Sculpt().slab(-w, 0, -0.02, l + 0.02, z - 0.02, z + out, 0.012, 'lrtub').build(), { x: p[0], y: p[1], rz: -Math.atan2(q[0] - p[0], q[1] - p[1]), tint, grime });
}

/** Ridge or hip of half round tiles from p to q in the house's own frame. */
export function ridge(b, p, q, { r = 0.11, tint, material = 'stucco', grime = 0.3, rng }) {
  const d = [q[0] - p[0], q[1] - p[1], q[2] - p[2]], l = Math.hypot(...d), n = Math.max(1, Math.round(l / 0.4)), m = new Sculpt(), dir = d.map((v) => v / l);
  const side = [dir[2], 0, -dir[0]], s = Math.hypot(...side) || 1, u = side.map((v) => v / s), v = [dir[1] * u[2] - dir[2] * u[1], dir[2] * u[0] - dir[0] * u[2], dir[0] * u[1] - dir[1] * u[0]], up = v[1] < 0 ? v.map((c) => -c) : v;
  for (let i = 0; i < n; i++) {
    const t0 = (l * i) / n - 0.02, t1 = (l * (i + 1)) / n, k = rng.range(0.86, 1.14), seg = 6;
    m.shade(k, k, k, 0.1);
    for (let j = 0; j < seg; j++) {
      const at = (t, a, q) => [0, 1, 2].map((c) => p[c] + dir[c] * t + (u[c] * Math.cos(a) + up[c] * (Math.sin(a) - 0.25)) * r * q), a0 = (Math.PI * j) / seg, a1 = (Math.PI * (j + 1)) / seg, am = (a0 + a1) / 2;
      const normal = [0, 1, 2].map((c) => u[c] * Math.cos(am) + up[c] * Math.sin(am)), quad = [at(t0, a0, 1.06), at(t0, a1, 1.06), at(t1, a1, 0.96), at(t1, a0, 0.96)];
      const e = [0, 1, 2].map((c) => quad[1][c] - quad[0][c]), f = [0, 1, 2].map((c) => quad[3][c] - quad[0][c]), faces = (e[1] * f[2] - e[2] * f[1]) * normal[0] + (e[2] * f[0] - e[0] * f[2]) * normal[1] + (e[0] * f[1] - e[1] * f[0]) * normal[2];
      if (faces > 0) m.quad(...quad, normal, [0, 0], [0.1, 0], [0.1, 0.4], [0, 0.4]); else m.quad(quad[0], quad[3], quad[2], quad[1], normal, [0, 0], [0, 0.4], [0.1, 0.4], [0.1, 0]);
    }
  }
  b.add(material, m.build(), { tint, grime });
}

/** Turns every vertex of a finished geometry a little darker or lighter with its height, so a wall is never one flat colour. */
export function weather(g, fn) {
  const { position: p } = g.attributes, c = new Float32Array(p.count * 4);
  for (let i = 0; i < p.count; i++) c.set(fn(p.getX(i), p.getY(i), p.getZ(i)), i * 4);
  g.setAttribute('color', new BufferAttribute(c, 4));
  return g;
}

export const DARK = linear('#141210');
