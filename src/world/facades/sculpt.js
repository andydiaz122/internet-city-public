// Shapes that only facades need: mouldings that turn corners, frames around openings, brackets, thin bars.
// Faces nobody can see are left out on purpose; a street of a hundred buildings is paid for in triangles.
import { BufferAttribute, ShapeUtils, Vector2 } from 'three/webgpu';
import { Mesher } from '../../geometry/shapes.js';

/** Mesher whose corners can be tinted or dirtied: set `ink` to [r, g, b, grime] before adding a face. */
export class Sculpt extends Mesher {
  constructor() { super(); this.colour = []; this.ink = [1, 1, 1, 0]; this.inked = false; }

  vertex(p, n, uv) {
    this.colour.push(...this.ink);
    return super.vertex(p, n, uv);
  }

  quad(...corners) { super.quad(...corners); return this; }

  dirty(grime) { this.ink = [1, 1, 1, grime]; this.inked = true; return this; }
  shade(r, g = r, b = r, grime = 0) { this.ink = [r, g, b, grime]; this.inked = true; return this; }

  /** Upright box from corner to corner, with only the faces named: f front, b back, l left, r right, t top, u underside. */
  block(x0, x1, y0, y1, z0, z1, faces = 'flrtu') {
    for (const f of faces) {
      if (f === 'f') this.quad([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], [0, 0, 1], [x0, y0], [x1, y0], [x1, y1], [x0, y1]);
      else if (f === 'b') this.quad([x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], [0, 0, -1], [-x1, y0], [-x0, y0], [-x0, y1], [-x1, y1]);
      else if (f === 'l') this.quad([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], [-1, 0, 0], [z0, y0], [z1, y0], [z1, y1], [z0, y1]);
      else if (f === 'r') this.quad([x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], [1, 0, 0], [-z1, y0], [-z0, y0], [-z0, y1], [-z1, y1]);
      else if (f === 't') this.quad([x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], [0, 1, 0], [x0, -z1], [x1, -z1], [x1, -z0], [x0, -z0]);
      else this.quad([x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], [0, -1, 0], [x0, z0], [x1, z0], [x1, z1], [x0, z1]);
    }
    return this;
  }

  /** Block with a softened front edge all round, so light catches it. */
  slab(x0, x1, y0, y1, z0, z1, bevel = 0.015, faces = 'lrtu') {
    const b = bevel, s = Math.SQRT1_2, a = z1 - b;
    this.block(x0, x1, y0, y1, z0, a, faces);
    this.quad([x0 + b, y0 + b, z1], [x1 - b, y0 + b, z1], [x1 - b, y1 - b, z1], [x0 + b, y1 - b, z1], [0, 0, 1], [x0 + b, y0 + b], [x1 - b, y0 + b], [x1 - b, y1 - b], [x0 + b, y1 - b]);
    this.quad([x0, y1, a], [x0 + b, y1 - b, z1], [x1 - b, y1 - b, z1], [x1, y1, a], [0, s, s], [x0, y1], [x0 + b, y1 - b], [x1 - b, y1 - b], [x1, y1]);
    this.quad([x0, y0, a], [x1, y0, a], [x1 - b, y0 + b, z1], [x0 + b, y0 + b, z1], [0, -s, s], [x0, y0], [x1, y0], [x1 - b, y0 + b], [x0 + b, y0 + b]);
    this.quad([x0, y0, a], [x0 + b, y0 + b, z1], [x0 + b, y1 - b, z1], [x0, y1, a], [-s, 0, s], [x0, y0], [x0 + b, y0 + b], [x0 + b, y1 - b], [x0, y1]);
    this.quad([x1, y0, a], [x1, y1, a], [x1 - b, y1 - b, z1], [x1 - b, y0 + b, z1], [s, 0, s], [x1, y0], [x1, y1], [x1 - b, y1 - b], [x1 - b, y0 + b]);
    return this;
  }

  /** Straight bar of w x d between two points, open at the ends. `lie` is the direction of its thickness d. */
  bar(p, q, w, d = w, lie = [0, 0, 1]) {
    const dir = unit(sub(q, p));
    let v = unit(sub(lie, scale(dir, dot(lie, dir))));
    if (!Number.isFinite(v[0])) v = [0, 1, 0];
    const u = cross(v, dir), l = Math.hypot(...sub(q, p));
    const at = (o, a, c) => [0, 1, 2].map((i) => o[i] + (u[i] * a * w) / 2 + (v[i] * c * d) / 2);
    for (const [n, a0, c0, a1, c1, size] of [[v, 1, 1, -1, 1, w], [scale(v, -1), -1, -1, 1, -1, w], [u, 1, -1, 1, 1, d], [scale(u, -1), -1, 1, -1, -1, d]]) {
      this.quad(at(p, a0, c0), at(p, a1, c1), at(q, a1, c1), at(q, a0, c0), n, [0, 0], [size, 0], [size, l], [0, l]);
    }
    return this;
  }

  /** Thin round rod. Three sides with rounded shading do for pickets and rungs, of which a street has thousands. */
  rod(p, q, w) {
    const dir = unit(sub(q, p)), u = unit(cross(Math.abs(dir[1]) > 0.9 ? [0, 0, 1] : [0, 1, 0], dir)), v = cross(dir, u), l = Math.hypot(...sub(q, p));
    const feet = [0, 1, 2, 3].map((i) => {
      const t = (i * 2 * Math.PI) / 3, n = [0, 1, 2].map((k) => u[k] * Math.cos(t) + v[k] * Math.sin(t)), at = (o) => o.map((c, k) => c + n[k] * w * 0.6);
      const id = this.vertex(at(p), n, [i * w, 0]);
      this.vertex(at(q), n, [i * w, l]);
      return id;
    });
    for (let i = 0; i < 3; i++) this.index.push(feet[i], feet[i + 1], feet[i + 1] + 1, feet[i], feet[i + 1] + 1, feet[i] + 1);
    return this;
  }

  /** Flat polygon with holes nowhere, any outline, in the plane spanned by `u` and `v` through `o`, facing u x v. */
  sheet(points, o, u, v, uvScale = 1) {
    const n = cross(u, v);
    const area = points.reduce((s, p, i) => { const q = points[(i + 1) % points.length]; return s + p[0] * q[1] - q[0] * p[1]; }, 0);
    const ring = area < 0 ? [...points].reverse() : points;
    const ids = ring.map(([a, b]) => this.vertex([0, 1, 2].map((i) => o[i] + u[i] * a + v[i] * b), n, [a * uvScale, b * uvScale]));
    for (const [a, b, c] of ShapeUtils.triangulateShape(ring.map(([x, y]) => new Vector2(x, y)), [])) {
      const [p, q, r] = [ring[a], ring[b], ring[c]];
      const turn = (q[0] - p[0]) * (r[1] - p[1]) - (r[0] - p[0]) * (q[1] - p[1]);
      if (turn > 0) this.index.push(ids[a], ids[b], ids[c]); else this.index.push(ids[a], ids[c], ids[b]);
    }
    return this;
  }

  build() {
    const g = super.build();
    if (this.inked) g.setAttribute('color', new BufferAttribute(new Float32Array(this.colour), 4));
    return g;
  }
}

export const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const scale = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
export const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const unit = (a) => { const l = Math.hypot(...a); return [a[0] / l, a[1] / l, a[2] / l]; };

/** Mitred offsets of a polyline: for every point the direction (and stretch) in which "outside by 1" lies.
 *  Outside is a quarter turn from +x toward +y (or +z), so a front walked from left to right has the street outside. */
function mitres(path, closed) {
  const n = path.length, legs = [];
  for (let i = 0; i < (closed ? n : n - 1); i++) {
    const a = path[i], b = path[(i + 1) % n], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    legs.push({ out: [-(b[1] - a[1]) / l, (b[0] - a[0]) / l], length: l });
  }
  const joints = path.map((_, i) => {
    const before = legs[closed ? (i - 1 + n) % n : Math.max(0, i - 1)], after = legs[Math.min(i, legs.length - 1)];
    const k = 1 / Math.max(0.2, 1 + before.out[0] * after.out[0] + before.out[1] * after.out[1]);
    return [(before.out[0] + after.out[0]) * k, (before.out[1] + after.out[1]) * k];
  });
  return { legs, joints };
}

function profileNormals(profile, smooth) {
  const flat = profile.slice(1).map((p, i) => { const a = p[0] - profile[i][0], b = p[1] - profile[i][1], l = Math.hypot(a, b) || 1; return [b / l, -a / l]; });
  return flat.map((n, i) => {
    const blend = (m) => {
      if (!m || n[0] * m[0] + n[1] * m[1] < smooth) return n;
      const s = [n[0] + m[0], n[1] + m[1]], l = Math.hypot(...s) || 1;
      return [s[0] / l, s[1] / l];
    };
    return [blend(flat[i - 1]), blend(flat[i + 1])];
  });
}

/** A moulding that follows a building in plan. `profile` is [out, up] from bottom to top; `path` is [x, z] walked so that a
 *  front runs from its left end to its right end as the street sees it. Corners are mitred; open ends are closed when `caps`. `soft` rounds the shading of edges flatter than about 45 degrees. */
export function sweep(profile, path, { soft = 0.75, caps = true, closed = false, round = false, into = new Sculpt(), y = 0, tone = null } = {}) {
  const { legs, joints } = mitres(path, closed);
  const normals = profileNormals(profile, soft);
  const lengths = [0];
  for (let j = 1; j < profile.length; j++) lengths.push(lengths[j - 1] + Math.hypot(profile[j][0] - profile[j - 1][0], profile[j][1] - profile[j - 1][1]));
  const put = (i, o) => { const q = i % path.length; return [path[q][0] + joints[q][0] * o, path[q][1] + joints[q][1] * o]; };
  let u = 0;
  legs.forEach((leg, i) => {
    const facing = (e) => {
      if (!round) return leg.out;
      const other = legs[closed ? (i + e + legs.length) % legs.length : Math.max(0, Math.min(legs.length - 1, i + e))];
      const s = [leg.out[0] + other.out[0], leg.out[1] + other.out[1]], l = Math.hypot(...s) || 1;
      return [s[0] / l, s[1] / l];
    };
    const ends = [facing(-1), facing(1)];
    for (let j = 0; j < profile.length - 1; j++) {
      if (lengths[j + 1] - lengths[j] < 1e-6) continue;
      const corner = (e, k) => {
        const [out, up] = profile[j + k], [x, z] = put(i + e, out), n = normals[j][k], f = ends[e];
        if (tone) into.ink = tone(out, up);
        return into.vertex([x, y + up, z], [f[0] * n[0], n[1], f[1] * n[0]], [u + e * leg.length, lengths[j + k]]);
      };
      const a = corner(0, 0), b = corner(1, 0), c = corner(1, 1), d = corner(0, 1);
      into.index.push(a, b, c, a, c, d);
    }
    u += leg.length;
  });
  if (tone) into.inked = true;
  if (caps && !closed) {
    const back = Math.min(0, ...profile.map((p) => p[0]));
    const ring = [...profile, [back, profile.at(-1)[1]], [back, profile[0][1]]].filter((p, i, all) => i === 0 || Math.hypot(p[0] - all[i - 1][0], p[1] - all[i - 1][1]) > 1e-5);
    if (Math.hypot(ring[0][0] - ring.at(-1)[0], ring[0][1] - ring.at(-1)[1]) < 1e-5) ring.pop();
    const first = legs[0], last = legs.at(-1), a = path[0], b = path.at(-1);
    if (tone) into.ink = tone(0, profile[0][1]);
    into.sheet(ring, [a[0], y, a[1]], [first.out[0], 0, first.out[1]], [0, 1, 0]);
    into.sheet(ring.map(([o, h]) => [-o, h]), [b[0], y, b[1]], [-last.out[0], 0, -last.out[1]], [0, 1, 0]);
  }
  return into;
}

/** A frame moulding in the plane of the wall: `profile` is [across, out] from the opening outwards, `path` is [x, y] with the
 *  opening on the right hand: up the left jamb, over, and down the right jamb. */
export function surround(profile, path, { soft = 0.75, closed = false, round = false, into = new Sculpt(), z = 0 } = {}) {
  const { legs, joints } = mitres(path, closed);
  const normals = profileNormals(profile, soft);
  const lengths = [0];
  for (let j = 1; j < profile.length; j++) lengths.push(lengths[j - 1] + Math.hypot(profile[j][0] - profile[j - 1][0], profile[j][1] - profile[j - 1][1]));
  let u = 0;
  legs.forEach((leg, i) => {
    const facing = (e) => {
      if (!round) return leg.out;
      const other = legs[closed ? (i + e + legs.length) % legs.length : Math.max(0, Math.min(legs.length - 1, i + e))];
      if (leg.out[0] * other.out[0] + leg.out[1] * other.out[1] < 0.8) return leg.out;
      const s = [leg.out[0] + other.out[0], leg.out[1] + other.out[1]], l = Math.hypot(...s) || 1;
      return [s[0] / l, s[1] / l];
    };
    const ends = [facing(-1), facing(1)];
    for (let j = 0; j < profile.length - 1; j++) {
      if (lengths[j + 1] - lengths[j] < 1e-6) continue;
      const corner = (e, k) => {
        const q = (i + e) % path.length, [across, out] = profile[j + k], n = normals[j][k], f = ends[e];
        return into.vertex([path[q][0] + joints[q][0] * across, path[q][1] + joints[q][1] * across, z + out], [-f[0] * n[0], -f[1] * n[0], -n[1]], [lengths[j + k], u + e * leg.length]);
      };
      const a = corner(0, 0), b = corner(1, 0), c = corner(1, 1), d = corner(0, 1);
      into.index.push(a, b, c, a, c, d);
    }
    u += leg.length;
  });
  if (!closed) for (const [k, sign] of [[0, -1], [path.length - 1, 1]]) {
    const leg = legs[k ? legs.length - 1 : 0];
    const ring = [...profile.map(([a, o]) => [a, o]), [profile.at(-1)[0], 0], [profile[0][0], 0]].filter((p, i, all) => i === 0 || Math.hypot(p[0] - all[i - 1][0], p[1] - all[i - 1][1]) > 1e-5);
    if (Math.hypot(ring[0][0] - ring.at(-1)[0], ring[0][1] - ring.at(-1)[1]) < 1e-5) ring.pop();
    const side = [leg.out[0], leg.out[1], 0];
    into.sheet(ring.map(([a, o]) => [a * sign, o]), [path[k][0], path[k][1], z], scale(side, sign), [0, 0, 1]);
  }
  return into;
}

/** A side view [out, up] given thickness along x: brackets, consoles, corbels. Listed from the top of the wall side around the front. */
export function profileSolid(outline, width, { soft = 0.6, into = new Sculpt(), x = 0, y = 0, z = 0, backless = true } = {}) {
  const h = width / 2, n = outline.length;
  const edge = (i) => { const a = outline[i], b = outline[(i + 1) % n], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [-(b[1] - a[1]) / l, (b[0] - a[0]) / l]; };
  let v = 0;
  for (let i = 0; i < n; i++) {
    const a = outline[i], b = outline[(i + 1) % n];
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (len < 1e-6 || (backless && a[0] <= 1e-6 && b[0] <= 1e-6)) continue;
    const e = edge(i), blend = (o) => { if (e[0] * o[0] + e[1] * o[1] < soft) return e; const s = [e[0] + o[0], e[1] + o[1]], l = Math.hypot(...s) || 1; return [s[0] / l, s[1] / l]; };
    const na = blend(edge((i - 1 + n) % n)), nb = blend(edge((i + 1) % n));
    const p = (q, m, sx, t) => into.vertex([x + sx * h, y + q[1], z + q[0]], [0, m[1], m[0]], [sx * h, t]);
    const k = p(a, na, -1, v);
    p(a, na, 1, v); p(b, nb, 1, v + len); p(b, nb, -1, v + len);
    into.index.push(k, k + 2, k + 1, k, k + 3, k + 2);
    v += len;
  }
  into.sheet(outline, [x - h, y, z], [0, 0, 1], [0, 1, 0]);
  into.sheet(outline.map(([o, u]) => [-o, u]), [x + h, y, z], [0, 0, -1], [0, 1, 0]);
  return into;
}

/** Pieces an arch over an opening is made of. Wall, frame and mouldings have to agree on it, or light shows between them. */
export const archSteps = (w, rise) => (rise < 1e-3 ? 1 : w > 0.95 ? 12 : 8);

/** Points of an arch from left spring to right spring: half width a, height of the crown above the spring. */
export function arc(a, rise, steps, { x = 0, y = 0 } = {}) {
  const R = (a * a + rise * rise) / (2 * rise), cy = y + rise - R;
  const span = rise > a - 1e-4 ? Math.PI / 2 : Math.asin(Math.min(1, a / R));
  return Array.from({ length: steps + 1 }, (_, i) => { const t = -span + (2 * span * i) / steps; return [x + Math.sin(t) * R, cy + Math.cos(t) * R]; });
}
