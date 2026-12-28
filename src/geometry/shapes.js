// Building blocks for everything modelled in code. Sizes are metres, and uv is in metres too, so a brick is
// the same size on every wall. Front faces +z, up is +y, and a viewer in front sees +x to the right.
import { BufferAttribute, BufferGeometry, LatheGeometry, Vector2, Vector3 } from 'three/webgpu';

/** Collects triangles; quad corners go counter-clockwise as seen from outside. */
export class Mesher {
  constructor() { this.position = []; this.normal = []; this.uv = []; this.index = []; }

  vertex(p, n, uv) {
    this.position.push(p[0], p[1], p[2]);
    this.normal.push(n[0], n[1], n[2]);
    this.uv.push(uv[0], uv[1]);
    return this.position.length / 3 - 1;
  }

  quad(a, b, c, d, n, uva, uvb, uvc, uvd) {
    const i = this.vertex(a, n, uva);
    this.vertex(b, n, uvb); this.vertex(c, n, uvc); this.vertex(d, n, uvd);
    this.index.push(i, i + 1, i + 2, i, i + 2, i + 3);
  }

  /** Flat polygon given as [x,y] points counter-clockwise, at depth z, facing +z. Convex, or fan-able from its first point. */
  fan(points, z = 0) {
    const first = points.map(([x, y]) => this.vertex([x, y, z], [0, 0, 1], [x, y]));
    for (let i = 1; i < first.length - 1; i++) this.index.push(first[0], first[i], first[i + 1]);
  }

  build() {
    const g = new BufferGeometry();
    g.setAttribute('position', new BufferAttribute(new Float32Array(this.position), 3));
    g.setAttribute('normal', new BufferAttribute(new Float32Array(this.normal), 3));
    g.setAttribute('uv', new BufferAttribute(new Float32Array(this.uv), 2));
    g.setIndex(this.index);
    return g;
  }
}

/** Box with metre uvs. `bevel` softens the four long front/back edges and the ends so light catches them. `base` puts y=0 at the bottom. */
export function box(w, h, d, { bevel = 0, base = false } = {}) {
  const m = new Mesher();
  const x = w / 2, y = h / 2, z = d / 2, oy = base ? h / 2 : 0;
  const b = Math.min(bevel, x * 0.98, y * 0.98, z * 0.98);
  const face = (o, u, v, n, uw, vh) => {
    const p = (s, t) => [o[0] + u[0] * s + v[0] * t, o[1] + u[1] * s + v[1] * t + oy, o[2] + u[2] * s + v[2] * t];
    m.quad(p(-1, -1), p(1, -1), p(1, 1), p(-1, 1), n, [-uw, -vh], [uw, -vh], [uw, vh], [-uw, vh]);
  };
  const X = x - b, Y = y - b, Z = z - b;
  face([0, 0, z], [X, 0, 0], [0, Y, 0], [0, 0, 1], X, Y);
  face([0, 0, -z], [-X, 0, 0], [0, Y, 0], [0, 0, -1], X, Y);
  face([x, 0, 0], [0, 0, -Z], [0, Y, 0], [1, 0, 0], Z, Y);
  face([-x, 0, 0], [0, 0, Z], [0, Y, 0], [-1, 0, 0], Z, Y);
  face([0, y, 0], [X, 0, 0], [0, 0, -Z], [0, 1, 0], X, Z);
  face([0, -y, 0], [X, 0, 0], [0, 0, Z], [0, -1, 0], X, Z);
  if (b > 0) {
    const s = Math.SQRT1_2;
    const edge = (p, q, r, t, n) => m.quad(p, q, r, t, n, [0, 0], [Math.hypot(q[0] - p[0], q[1] - p[1], q[2] - p[2]), 0], [Math.hypot(q[0] - p[0], q[1] - p[1], q[2] - p[2]), b * 1.4], [0, b * 1.4]);
    const at = (a, c, e) => [a, c + oy, e];
    for (const sx of [1, -1]) for (const sz of [1, -1]) {
      const p = at(sx * X, -Y, sz * z), q = at(sx * x, -Y, sz * Z), r = at(sx * x, Y, sz * Z), t = at(sx * X, Y, sz * z);
      if (sx * sz > 0) edge(p, q, r, t, [sx * s, 0, sz * s]); else edge(q, p, t, r, [sx * s, 0, sz * s]);
    }
    for (const sy of [1, -1]) for (const sz of [1, -1]) {
      const p = at(-X, sy * Y, sz * z), q = at(X, sy * Y, sz * z), r = at(X, sy * y, sz * Z), t = at(-X, sy * y, sz * Z);
      if (sy * sz > 0) edge(p, q, r, t, [0, sy * s, sz * s]); else edge(q, p, t, r, [0, sy * s, sz * s]);
    }
    for (const sx of [1, -1]) for (const sy of [1, -1]) {
      const p = at(sx * x, sy * Y, Z), q = at(sx * x, sy * Y, -Z), r = at(sx * X, sy * y, -Z), t = at(sx * X, sy * y, Z);
      if (sx * sy > 0) edge(p, q, r, t, [sx * s, sy * s, 0]); else edge(q, p, t, r, [sx * s, sy * s, 0]);
    }
    const k = 1 / Math.sqrt(3);
    for (const sx of [1, -1]) for (const sy of [1, -1]) for (const sz of [1, -1]) {
      const n = [sx * k, sy * k, sz * k];
      const a = m.vertex(at(sx * x, sy * Y, sz * Z), n, [0, 0]), c = m.vertex(at(sx * X, sy * y, sz * Z), n, [b, 0]), e = m.vertex(at(sx * X, sy * Y, sz * z), n, [0, b]);
      if (sx * sy * sz > 0) m.index.push(a, c, e); else m.index.push(a, e, c);
    }
  }
  return m.build();
}

/** Sweep a profile along x. Profile points are [out, up] listed bottom to top along the visible side; +out is toward the viewer.
 *  `smooth` true rounds the shading between points (for curved mouldings), false keeps every edge crisp. Ends are capped. */
export function moulding(profile, length, { smooth = false, caps = true } = {}) {
  const m = new Mesher();
  const half = length / 2;
  const normals = profile.slice(1).map((p, i) => {
    const dz = p[0] - profile[i][0], dy = p[1] - profile[i][1], l = Math.hypot(dz, dy) || 1;
    return [0, -dz / l, dy / l];
  });
  let v = 0;
  for (let i = 0; i < profile.length - 1; i++) {
    const [z0, y0] = profile[i], [z1, y1] = profile[i + 1];
    const len = Math.hypot(z1 - z0, y1 - y0);
    if (len < 1e-6) continue;
    const blend = (j) => {
      if (!smooth || j < 0 || j >= normals.length) return normals[i];
      const n = [0, normals[i][1] + normals[j][1], normals[i][2] + normals[j][2]], l = Math.hypot(n[1], n[2]) || 1;
      return [0, n[1] / l, n[2] / l];
    };
    const lo = blend(i - 1), hi = blend(i + 1);
    const a = m.vertex([-half, y0, z0], lo, [-half, v]);
    m.vertex([half, y0, z0], lo, [half, v]); m.vertex([half, y1, z1], hi, [half, v + len]); m.vertex([-half, y1, z1], hi, [-half, v + len]);
    m.index.push(a, a + 1, a + 2, a, a + 2, a + 3);
    v += len;
  }
  if (caps) {
    const back = Math.min(...profile.map((p) => p[0]));
    const ring = [...profile, [back, profile.at(-1)[1]], [back, profile[0][1]]];
    for (const side of [1, -1]) {
      const c = m.vertex([side * half, (ring[0][1] + ring.at(-3)[1]) / 2, back], [side, 0, 0], [0, 0]);
      const ids = ring.map(([z, y]) => m.vertex([side * half, y, z], [side, 0, 0], [z, y]));
      for (let i = 0; i < ids.length - 1; i++) if (side > 0) m.index.push(c, ids[i + 1], ids[i]); else m.index.push(c, ids[i], ids[i + 1]);
    }
  }
  return m.build();
}

/** A wall in the plane z=0 facing +z, from x=-w/2..w/2 and y=0..h, with real holes in it.
 *  openings: [{x: centre, y: bottom, w, h, rise: 0}] where `rise` is the height of an arched top (0 = square, w/2 = half round).
 *  `reveal` is how deep the sides of each hole go back. Window units are then placed at z = -reveal. */
export function wallWithOpenings(w, h, openings = [], { reveal = 0.18 } = {}) {
  const m = new Mesher();
  const eps = 1e-4;
  const cut = (values) => [...new Set(values.map((v) => +v.toFixed(4)))].sort((a, b) => a - b);
  const xs = cut([-w / 2, w / 2, ...openings.flatMap((o) => [o.x - o.w / 2, o.x + o.w / 2])]).filter((x) => x >= -w / 2 - eps && x <= w / 2 + eps);
  const ys = cut([0, h, ...openings.flatMap((o) => [o.y, o.y + o.h])]).filter((y) => y >= -eps && y <= h + eps);
  for (let i = 0; i < xs.length - 1; i++) for (let j = 0; j < ys.length - 1; j++) {
    const cx = (xs[i] + xs[i + 1]) / 2, cy = (ys[j] + ys[j + 1]) / 2;
    if (openings.some((o) => Math.abs(cx - o.x) < o.w / 2 && cy > o.y && cy < o.y + o.h)) continue;
    const [x0, x1, y0, y1] = [xs[i], xs[i + 1], ys[j], ys[j + 1]];
    m.quad([x0, y0, 0], [x1, y0, 0], [x1, y1, 0], [x0, y1, 0], [0, 0, 1], [x0, y0], [x1, y0], [x1, y1], [x0, y1]);
  }
  for (const o of openings) {
    const x0 = o.x - o.w / 2, x1 = o.x + o.w / 2, y0 = o.y, top = o.y + o.h, rise = o.rise || 0, y1 = top - rise, r = reveal;
    m.quad([x0, y0, 0], [x0, y0, -r], [x0, y1, -r], [x0, y1, 0], [1, 0, 0], [0, y0], [r, y0], [r, y1], [0, y1]);
    m.quad([x1, y0, -r], [x1, y0, 0], [x1, y1, 0], [x1, y1, -r], [-1, 0, 0], [r, y0], [0, y0], [0, y1], [r, y1]);
    m.quad([x0, y0, 0], [x1, y0, 0], [x1, y0, -r], [x0, y0, -r], [0, 1, 0], [x0, 0], [x1, 0], [x1, r], [x0, r]);
    if (rise < eps) {
      m.quad([x0, top, -r], [x1, top, -r], [x1, top, 0], [x0, top, 0], [0, -1, 0], [x0, r], [x1, r], [x1, 0], [x0, 0]);
      continue;
    }
    const R = (o.w * o.w / 4 + rise * rise) / (2 * rise), cy = top - R, span = Math.asin(Math.min(1, o.w / 2 / R));
    const from = rise > o.w / 2 - eps ? Math.PI / 2 : span, steps = 14;
    const arc = Array.from({ length: steps + 1 }, (_, i) => { const a = -from + (2 * from * i) / steps; return [o.x + Math.sin(a) * R, cy + Math.cos(a) * R]; });
    for (let i = 0; i < steps; i++) {
      const [ax, ay] = arc[i], [bx, by] = arc[i + 1];
      const na = [(o.x - ax) / R, (cy - ay) / R, 0], nb = [(o.x - bx) / R, (cy - by) / R, 0];
      const k = m.vertex([ax, ay, -r], na, [ax, r]);
      m.vertex([bx, by, -r], nb, [bx, r]); m.vertex([bx, by, 0], nb, [bx, 0]); m.vertex([ax, ay, 0], na, [ax, 0]);
      m.index.push(k, k + 1, k + 2, k, k + 2, k + 3);
      m.quad([ax, ay, 0], [bx, by, 0], [bx, top, 0], [ax, top, 0], [0, 0, 1], [ax, ay], [bx, by], [bx, top], [ax, top]);
    }
  }
  return m.build();
}

/** Round tube through 3D points, with metre uvs. `radius` may be a number or one per point. */
export function tube(points, radius, { sides = 10, closed = false, caps = true } = {}) {
  const m = new Mesher();
  const pts = points.map((p) => (p.isVector3 ? p.clone() : new Vector3(...p)));
  const n = pts.length, rad = (i) => (Array.isArray(radius) ? radius[i] : radius);
  const up = new Vector3(), side = new Vector3(), dir = new Vector3(), previous = new Vector3();
  const rings = [];
  let v = 0;
  for (let i = 0; i < n; i++) {
    const a = pts[closed ? (i - 1 + n) % n : Math.max(0, i - 1)], b = pts[closed ? (i + 1) % n : Math.min(n - 1, i + 1)];
    dir.subVectors(b, a).normalize();
    if (i === 0) { up.set(0, 1, 0); if (Math.abs(dir.y) > 0.95) up.set(1, 0, 0); side.crossVectors(dir, up).normalize(); } else { side.addScaledVector(dir, -side.dot(dir)).normalize(); v += pts[i].distanceTo(previous); }
    up.crossVectors(side, dir).normalize();
    previous.copy(pts[i]);
    rings.push(Array.from({ length: sides + 1 }, (_, s) => {
      const t = (s / sides) * Math.PI * 2, c = Math.cos(t), k = Math.sin(t), q = rad(i);
      const nx = side.x * c + up.x * k, ny = side.y * c + up.y * k, nz = side.z * c + up.z * k;
      return m.vertex([pts[i].x + nx * q, pts[i].y + ny * q, pts[i].z + nz * q], [nx, ny, nz], [(s / sides) * Math.PI * 2 * q, v]);
    }));
  }
  const loops = closed ? n : n - 1;
  for (let i = 0; i < loops; i++) for (let s = 0; s < sides; s++) {
    const a = rings[i], b = rings[(i + 1) % n];
    m.index.push(a[s], b[s + 1], a[s + 1], a[s], b[s], b[s + 1]);
  }
  if (caps && !closed) for (const [end, sign] of [[0, -1], [n - 1, 1]]) {
    dir.subVectors(pts[Math.min(n - 1, end + 1)], pts[Math.max(0, end - 1)]).normalize().multiplyScalar(sign);
    const c = m.vertex(pts[end].toArray(), dir.toArray(), [0, 0]);
    const ids = rings[end].map((id) => m.vertex(m.position.slice(id * 3, id * 3 + 3), dir.toArray(), [0, 0]));
    for (let s = 0; s < sides; s++) if (sign > 0) m.index.push(c, ids[s + 1], ids[s]); else m.index.push(c, ids[s], ids[s + 1]);
  }
  return m.build();
}

/** Turned shape: points are [radius, height] from bottom to top. */
export function turned(points, sides = 24) {
  const g = new LatheGeometry(points.map(([r, y]) => new Vector2(r, y)), sides);
  const uv = g.attributes.uv, radius = Math.max(...points.map((p) => p[0])), height = points.at(-1)[1] - points[0][1];
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * Math.PI * 2 * radius, uv.getY(i) * Math.abs(height));
  return g;
}
