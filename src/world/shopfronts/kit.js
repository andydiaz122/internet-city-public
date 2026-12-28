// Joiner's workshop for ground floors: mouldings that turn corners, sunk panels, sawn shapes. Metres, front faces +z.
import { BufferAttribute, ShapeUtils, Vector2 } from 'three/webgpu';
import { box, Mesher, moulding, tube, turned } from '../../geometry/shapes.js';

const made = new Map();

const mm = (v) => (typeof v === 'number' ? Math.round(v * 1000) : Array.isArray(v) ? v.map(mm).join(',') : v);

/** Lathes and fans end in points, where every second triangle has no area. */
function withoutSlivers(g) {
  const { array: p } = g.attributes.position, old = g.index.array, kept = [];
  const same = (a, b) => Math.abs(p[a * 3] - p[b * 3]) + Math.abs(p[a * 3 + 1] - p[b * 3 + 1]) + Math.abs(p[a * 3 + 2] - p[b * 3 + 2]) < 1e-6;
  for (let i = 0; i < old.length; i += 3) {
    const [a, b, c] = [old[i], old[i + 1], old[i + 2]];
    if (!same(a, b) && !same(b, c) && !same(c, a)) kept.push(a, b, c);
  }
  if (kept.length < old.length) g.setIndex(kept);
}

/** Build a shape once and use it for the whole city. The key is everything the shape depends on. */
export function once(name, args, make) {
  const id = `${name}:${args.map(mm).join('|')}`;
  if (!made.has(id)) {
    const shape = make();
    if (shape?.isBufferGeometry) {
      shape.name = name;
      if (shape.index) withoutSlivers(shape);
    }
    made.set(id, shape);
  }
  return made.get(id);
}

/** Cached box; most parts of a shopfront are one. */
export const slab = (w, h, d, bevel = 0) => once('slab', [w, h, d, bevel], () => box(w, h, d, { bevel }));

export const post = (w, h, d, bevel = 0) => once('post', [w, h, d, bevel], () => box(w, h, d, { bevel, base: true }));

/** A post that has stood in the street for a century: dirt lies thickest where rain splashes up from the paving, and again under the ledge
 *  above it. No ends, they are always covered. `foot` and `head` are grime. */
export const weathered = (w, h, d, { foot = 0.46, head = 0.2 } = {}) =>
  once('weathered', [w, h, d, foot, head], () => {
    const m = new Shape(), x = w / 2, z = d / 2;
    const rows =
      h > 1.4 ? [[0, foot], [0.16, foot * 0.72], [0.6, foot * 0.22], [h - 0.5, head * 0.15], [h, head]] : [[0, foot], [h * 0.45, foot * 0.4], [h, head]];
    for (let i = 0; i < rows.length - 1; i++) {
      const [y0, a] = rows[i], [y1, b] = rows[i + 1];
      for (const [p, q, n] of [[[-x, z], [x, z], [0, 0, 1]], [[x, z], [x, -z], [1, 0, 0]], [[-x, -z], [-x, z], [-1, 0, 0]]]) {
        const u = (v) => (n[2] ? v[0] : v[1]), first = m.position.length / 3;
        for (const [v, y, dirt] of [[p, y0, a], [q, y0, a], [q, y1, b], [p, y1, b]]) {
          m.paint(1, 1, 1, dirt);
          m.vertex([v[0], y, v[1]], n, [u(v), y]);
        }
        m.index.push(first, first + 1, first + 2, first, first + 2, first + 3);
      }
    }
    return m.build();
  });

/** Any other upright shape h high, dirty in the same way. */
export const soiled = (shape, h, { foot = 0.4, head = 0.16 } = {}) =>
  once('soiled', [shape.id, h, foot, head], () => {
    const g = shape.clone(), { position } = g.attributes, tones = new Float32Array(position.count * 4).fill(1);
    for (let i = 0; i < position.count; i++) {
      const y = position.getY(i);
      tones[i * 4 + 3] = foot * Math.exp(-Math.max(0, y) / 0.4) + head * Math.exp(-Math.max(0, h - y) / 0.25);
    }
    g.setAttribute('color', new BufferAttribute(tones, 4));
    return g;
  });

export const lathe = (name, points, sides = 12) => once('lathe', [name, sides, points], () => turned(points, sides));

export const rod = (length, radius, sides = 6) => once('rod', [length, radius, sides], () => tube([[0, 0, 0], [0, length, 0]], radius, { sides }));

export const run = (name, profile, length, o = {}) => once('run', [name, length, o.smooth ? 1 : 0, profile], () => moulding(profile, length, o));

/** Mesher that can also paint its vertices: `tone` is [r, g, b, a] as in Batch.add (rgb multiplies tint, a adds grime or light). */
export class Shape extends Mesher {
  constructor() {
    super();
    this.tone = [1, 1, 1, 0];
    this.tones = [];
    this.painted = false;
  }

  paint(r, g = r, b = r, a = 0) {
    this.tone = [r, g, b, a];
    this.painted = true;
    return this;
  }

  vertex(p, n, uv) {
    this.tones.push(...this.tone);
    return super.vertex(p, n, uv);
  }

  /** Quad in any winding: it is turned so that its front agrees with `n`. */
  face(a, b, c, d, n, uvs) {
    const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [d[0] - a[0], d[1] - a[1], d[2] - a[2]];
    const w = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
    const e = u[0] || u[1] || u[2] ? u : w; // a may equal b in fans
    const facing = (e[1] * v[2] - e[2] * v[1]) * n[0] + (e[2] * v[0] - e[0] * v[2]) * n[1] + (e[0] * v[1] - e[1] * v[0]) * n[2];
    if (facing >= 0) this.quad(a, b, c, d, n, ...uvs);
    else this.quad(d, c, b, a, n, uvs[3], uvs[2], uvs[1], uvs[0]);
  }

  build() {
    const g = super.build();
    if (this.painted) g.setAttribute('color', new BufferAttribute(new Float32Array(this.tones), 4));
    return g;
  }
}

/** Run a profile along a line with mitred corners.
 *  on 'plan' (cornices): path is [x, z] from left to right as seen from the street, profile [out, up] listed bottom to top.
 *  on 'wall' (frames): path is [x, y] going up the left side and down the right one, profile [away from the opening, toward
 *  the viewer] listed from its outer edge in to the opening.
 *  `round` shades the path as one curve, for arches; `closed` joins the ends. */
export function sweep(profile, path, { on = 'plan', closed = false, caps = true, round = false } = {}) {
  const m = new Shape(), n = path.length, plan = on === 'plan';
  const place = (p, q, b) => (plan ? [p, b, q] : [p, q, b]);
  const lines = [];
  for (let i = 0; i < (closed ? n : n - 1); i++) {
    const [p, q] = path[i], [r, s] = path[(i + 1) % n], l = Math.hypot(r - p, s - q) || 1;
    lines.push({ n: [-(s - q) / l, (r - p) / l], l });
  }
  const corner = path.map((_, i) => {
    const a = lines[closed ? (i - 1 + n) % n : Math.max(0, i - 1)].n, b = lines[Math.min(i, lines.length - 1)].n;
    const k = 1 / Math.max(0.2, 1 + a[0] * b[0] + a[1] * b[1]);
    return [(a[0] + b[0]) * k, (a[1] + b[1]) * k];
  });
  const at = (i, [a, b]) => place(path[i][0] + corner[i][0] * a, path[i][1] + corner[i][1] * a, b);
  let u = 0;
  lines.forEach((line, i) => {
    const j = (i + 1) % n;
    const lean = (k) => {
      if (!round) return line.n;
      const c = corner[k], l = Math.hypot(...c) || 1;
      return [c[0] / l, c[1] / l];
    };
    const n0 = lean(i), n1 = lean(j);
    let v = 0;
    for (let k = 0; k < profile.length - 1; k++) {
      const p0 = profile[k], p1 = profile[k + 1], da = p1[0] - p0[0], db = p1[1] - p0[1], l = Math.hypot(da, db);
      if (l < 1e-6) continue;
      const na = db / l, nb = -da / l;
      const quad = [at(i, p0), at(j, p0), at(j, p1), at(i, p1)];
      const uvs = [[u, v], [u + line.l, v], [u + line.l, v + l], [u, v + l]];
      const normal = place(n0[0] * na, n0[1] * na, nb), other = place(n1[0] * na, n1[1] * na, nb);
      const first = m.position.length / 3;
      m.face(...quad, normal, uvs);
      if (round) {
        // which two of the four vertices belong to the far end depends on the winding `face` chose
        for (let t = 0; t < 4; t++) if (Math.abs(m.uv[(first + t) * 2] - (u + line.l)) < 1e-6) m.normal.splice((first + t) * 3, 3, ...other);
      }
      v += l;
    }
    u += line.l;
  });
  if (caps && !closed) {
    const ring = profile.map((p) => new Vector2(...p));
    if (plan) {
      const back = Math.min(...profile.map((p) => p[0]));
      ring.push(new Vector2(back, profile.at(-1)[1]), new Vector2(back, profile[0][1]));
    }
    const clean = ring.filter((p, i) => i === 0 || p.distanceTo(ring[i - 1]) > 1e-6);
    if (clean.length > 2)
      for (const [i, line, sign] of [[0, lines[0], -1], [n - 1, lines.at(-1), 1]]) {
        const along = [line.n[1] * sign, -line.n[0] * sign], normal = place(along[0], along[1], 0);
        for (const tri of ShapeUtils.triangulateShape(clean, [])) {
          const [a, b, c] = tri.map((t) => at(i, [clean[t].x, clean[t].y])), uv = tri.map((t) => [clean[t].x, clean[t].y]);
          triangle(m, a, b, c, normal, uv);
        }
      }
  }
  return m.build();
}

export function triangle(m, a, b, c, n, uv) {
  const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
  const facing = (u[1] * v[2] - u[2] * v[1]) * n[0] + (u[2] * v[0] - u[0] * v[2]) * n[1] + (u[0] * v[1] - u[1] * v[0]) * n[2];
  const i = m.vertex(a, n, uv[0]);
  if (facing >= 0) {
    m.vertex(b, n, uv[1]);
    m.vertex(c, n, uv[2]);
  } else {
    m.vertex(c, n, uv[2]);
    m.vertex(b, n, uv[1]);
  }
  m.index.push(i, i + 1, i + 2);
}

/** Picture-frame moulding around an opening w x h whose middle is the origin. */
export const frame = (name, profile, w, h) =>
  once('frame', [name, w, h, profile], () => sweep(profile, [[-w / 2, -h / 2], [-w / 2, h / 2], [w / 2, h / 2], [w / 2, -h / 2]], { on: 'wall', closed: true }),
  );

/** The same around a door: three sides, standing on y = 0. */
export const casing = (name, profile, w, h) =>
  once('casing', [name, w, h, profile], () => sweep(profile, [[-w / 2, 0], [-w / 2, h], [w / 2, h], [w / 2, 0]], { on: 'wall' }));

/** A moulding around the three open sides of something w wide that stands d proud of a wall at z = 0: plinths, capitals, sills. */
export const collar = (name, profile, w, d, o = {}) =>
  once('collar', [name, w, d, o.back || 0, profile], () => sweep(profile, [[-w / 2, -(o.back || 0)], [-w / 2, d], [w / 2, d], [w / 2, -(o.back || 0)]]));

/** Points of an arched opening, springing at y0, `rise` high: up the left side, over, down the right side. */
export function archPath(w, y0, rise, { feet = null, steps = 12 } = {}) {
  const R = ((w * w) / 4 + rise * rise) / (2 * rise), cy = y0 + rise - R, half = rise >= w / 2 - 1e-4 ? Math.PI / 2 : Math.asin(w / 2 / R);
  const arc = Array.from({ length: steps + 1 }, (_, i) => {
    const a = -half + (2 * half * i) / steps;
    return [Math.sin(a) * R, cy + Math.cos(a) * R];
  });
  return feet === null ? arc : [[-w / 2, feet], ...arc, [w / 2, feet]];
}

/** Flat board w x h (origin at the middle of its bottom edge) with sunk panels, each with a sloping edge and a raised field.
 *  panels: [{x: middle, y: bottom, w, h}]; `holes` are cut right through. Only the front is made, and its edges if `edge` (their depth) is given. */
export function panelled(w, h, panels, { sink = 0.016, slope = 0.014, flat = 0.03, raise = 0.012, fieldSlope = 0.022, holes = [], edge = 0 } = {}) {
  const m = new Shape(), all = [...panels, ...holes], up = [0, 0, 1];
  const cut = (list) => [...new Set(list.map((v) => +v.toFixed(4)))].sort((a, b) => a - b);
  const xs = cut([-w / 2, w / 2, ...all.flatMap((o) => [o.x - o.w / 2, o.x + o.w / 2])]), ys = cut([0, h, ...all.flatMap((o) => [o.y, o.y + o.h])]);
  const rect = (x0, y0, x1, y1, z) => m.quad([x0, y0, z], [x1, y0, z], [x1, y1, z], [x0, y1, z], up, [x0, y0], [x1, y0], [x1, y1], [x0, y1]);
  for (let i = 0; i < xs.length - 1; i++)
    for (let j = 0; j < ys.length - 1; j++) {
      const cx = (xs[i] + xs[i + 1]) / 2, cy = (ys[j] + ys[j + 1]) / 2;
      if (!all.some((o) => Math.abs(cx - o.x) < o.w / 2 && cy > o.y && cy < o.y + o.h)) rect(xs[i], ys[j], xs[i + 1], ys[j + 1], 0);
    }
  if (edge) {
    const x = w / 2;
    m.quad([-x, 0, -edge], [-x, 0, 0], [-x, h, 0], [-x, h, -edge], [-1, 0, 0], [0, 0], [edge, 0], [edge, h], [0, h]);
    m.quad([x, 0, 0], [x, 0, -edge], [x, h, -edge], [x, h, 0], [1, 0, 0], [0, 0], [edge, 0], [edge, h], [0, h]);
    m.quad([-x, h, 0], [x, h, 0], [x, h, -edge], [-x, h, -edge], [0, 1, 0], [0, 0], [w, 0], [w, edge], [0, edge]);
    m.quad([-x, 0, -edge], [x, 0, -edge], [x, 0, 0], [-x, 0, 0], [0, -1, 0], [0, 0], [w, 0], [w, edge], [0, edge]);
  }
  const ring = (o, r0, z0, r1, z1) => {
    const [x0, x1, y0, y1] = [o.x - o.w / 2, o.x + o.w / 2, o.y, o.y + o.h], d = Math.hypot(r1 - r0, z1 - z0) || 1, s = (z0 - z1) / d, c = (r1 - r0) / d;
    const out = [[x0 + r0, y0 + r0, z0], [x1 - r0, y0 + r0, z0], [x1 - r0, y1 - r0, z0], [x0 + r0, y1 - r0, z0]];
    const inn = [[x0 + r1, y0 + r1, z1], [x1 - r1, y0 + r1, z1], [x1 - r1, y1 - r1, z1], [x0 + r1, y1 - r1, z1]];
    [[0, s], [-s, 0], [0, -s], [s, 0]].forEach(([nx, ny], k) => {
      const q = (k + 1) % 4;
      m.quad(out[k], out[q], inn[q], inn[k], [nx, ny, c], ...[out[k], out[q], inn[q], inn[k]].map((p) => [p[0], p[1]]));
    });
  };
  for (const o of panels) {
    ring(o, 0, 0, slope, -sink);
    const lip = slope + flat, field = lip + fieldSlope;
    if (raise > 0 && field * 2 < Math.min(o.w, o.h) - 0.02) {
      ring(o, slope, -sink, lip, -sink);
      ring(o, lip, -sink, field, raise - sink);
      rect(o.x - o.w / 2 + field, o.y + field, o.x + o.w / 2 - field, o.y + o.h - field, raise - sink);
    } else rect(o.x - o.w / 2 + slope, o.y + slope, o.x + o.w / 2 - slope, o.y + o.h - slope, -sink);
  }
  return m.build();
}

/** Saw a flat outline (list of [x, y], any winding) out of a board `depth` thick, its middle on z = 0. Gentle corners are shaded round.
 *  `chamfer` takes the front edges off, which is what catches the light on letters and keys. */
export function sawn(outline, depth, { holes = [], back = true, soft = 0.8, chamfer = 0 } = {}) {
  const m = new Shape(), z = depth / 2;
  const ccw = (ring, positive) => (ShapeUtils.isClockWise(ring.map((p) => new Vector2(...p))) === positive ? [...ring].reverse() : ring);
  const outer = ccw(outline, true), inner = holes.map((h) => ccw(h, false));
  const edgeNormals = (ring) =>
    ring.map((p, i) => {
      const q = ring[(i + 1) % ring.length], l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1;
      return [(q[1] - p[1]) / l, -(q[0] - p[0]) / l];
    });
  const inset = (ring) => {
    const ns = edgeNormals(ring);
    return ring.map((p, i) => {
      const a = ns[(i - 1 + ring.length) % ring.length], b = ns[i], k = chamfer / Math.max(0.45, 1 + a[0] * b[0] + a[1] * b[1]);
      return [p[0] - (a[0] + b[0]) * k, p[1] - (a[1] + b[1]) * k];
    });
  };
  const flat = [outer, ...inner].flat(), front = chamfer ? [outer, ...inner].map(inset).flat() : flat;
  const faces = ShapeUtils.triangulateShape(outer.map((p) => new Vector2(...p)), inner.map((h) => h.map((p) => new Vector2(...p))));
  for (const side of back ? [1, -1] : [1])
    for (const f of faces)
      triangle(
        m,
        ...f.map((i) => {
          const p = (side > 0 ? front : flat)[i];
          return [p[0], p[1], side * z];
        }),
        [0, 0, side],
        f.map((i) => flat[i]),
      );
  for (const ring of [outer, ...inner]) {
    const normals = edgeNormals(ring), top = z - chamfer, inner = chamfer ? inset(ring) : ring;
    const blend = (a, b) => {
      if (a[0] * b[0] + a[1] * b[1] < soft) return a;
      const s = [a[0] + b[0], a[1] + b[1]], l = Math.hypot(...s);
      return [s[0] / l, s[1] / l];
    };
    let u = 0;
    ring.forEach((p, i) => {
      const q = ring[(i + 1) % ring.length], nn = normals[i], l = Math.hypot(q[0] - p[0], q[1] - p[1]);
      const a = blend(nn, normals[(i - 1 + ring.length) % ring.length]), b = blend(nn, normals[(i + 1) % ring.length]);
      const k = m.vertex([p[0], p[1], top], [...a, 0], [u, depth]);
      m.vertex([p[0], p[1], -z], [...a, 0], [u, 0]);
      m.vertex([q[0], q[1], -z], [...b, 0], [u + l, 0]);
      m.vertex([q[0], q[1], top], [...b, 0], [u + l, depth]);
      m.index.push(k, k + 1, k + 2, k, k + 2, k + 3);
      if (chamfer) {
        const p1 = inner[i], q1 = inner[(i + 1) % ring.length], s = Math.SQRT1_2, c = m.vertex([p1[0], p1[1], z], [a[0] * s, a[1] * s, s], [u, depth]);
        m.vertex([p[0], p[1], top], [a[0] * s, a[1] * s, s], [u, depth - chamfer]);
        m.vertex([q[0], q[1], top], [b[0] * s, b[1] * s, s], [u + l, depth - chamfer]);
        m.vertex([q1[0], q1[1], z], [b[0] * s, b[1] * s, s], [u + l, depth]);
        m.index.push(c, c + 1, c + 2, c, c + 2, c + 3);
      }
      u += l;
    });
  }
  return m.build();
}

/** Many equal little blocks under a cornice, as one shape: front, sides and underside only. Middle at x = 0, top at y = 0, back at z = 0. */
export const teeth = (length, count, w, h, d) =>
  once('teeth', [length, count, w, h, d], () => {
    const m = new Shape(), step = length / count;
    for (let i = 0; i < count; i++) {
      const x = -length / 2 + step * (i + 0.5), a = x - w / 2, b = x + w / 2;
      m.quad([a, -h, d], [b, -h, d], [b, 0, d], [a, 0, d], [0, 0, 1], [a, 0], [b, 0], [b, h], [a, h]);
      m.quad([b, -h, d], [b, -h, 0], [b, 0, 0], [b, 0, d], [1, 0, 0], [0, 0], [d, 0], [d, h], [0, h]);
      m.quad([a, -h, 0], [a, -h, d], [a, 0, d], [a, 0, 0], [-1, 0, 0], [0, 0], [d, 0], [d, h], [0, h]);
      m.quad([a, -h, 0], [b, -h, 0], [b, -h, d], [a, -h, d], [0, -1, 0], [a, 0], [b, 0], [b, d], [a, d]);
    }
    return m.build();
  });
