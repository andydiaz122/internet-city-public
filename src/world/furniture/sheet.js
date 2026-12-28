// Curved surfaces described by a function instead of a list of corners. The normals come from the function,
// so a car door shades like pressed steel even when it is made of a dozen triangles.
import { BufferAttribute, BufferGeometry, Matrix3, ShapeUtils, Vector2, Vector3 } from 'three/webgpu';
import { Mesher } from '../../geometry/shapes.js';
import { placement } from '../../geometry/batch.js';

export const lerp = (a, b, t) => a + (b - a) * t;
export const clamp = (x, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, x));
export const smooth = (lo, hi, x) => { const t = clamp((x - lo) / (hi - lo)); return t * t * (3 - 2 * t); };
export const spread = (a, b, n) => Array.from({ length: n + 1 }, (_, i) => a + ((b - a) * i) / n);
/** Sorted list without near duplicates, for grid lines gathered from several places. */
export const lines = (...values) => values.flat().sort((a, b) => a - b).filter((v, i, all) => !i || v - all[i - 1] > 1e-4);
/** Smooth curve through [x, y] keys (x ascending), flat beyond the ends. */
export function curve(keys) {
  const slope = keys.map((k, i) => {
    const a = keys[Math.max(0, i - 1)], b = keys[Math.min(keys.length - 1, i + 1)]; return (b[1] - a[1]) / (b[0] - a[0]);
  });
  return (x) => {
    if (x <= keys[0][0]) return keys[0][1];
    if (x >= keys.at(-1)[0]) return keys.at(-1)[1];
    const i = keys.findIndex((k) => k[0] > x) - 1, h = keys[i + 1][0] - keys[i][0], t = (x - keys[i][0]) / h;
    const t2 = t * t, t3 = t2 * t;
    return keys[i][1] * (2 * t3 - 3 * t2 + 1) + slope[i] * h * (t3 - 2 * t2 + t) + keys[i + 1][1] * (3 * t2 - 2 * t3) + slope[i + 1] * h * (t3 - t2);
  };
}

const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const length = (a) => Math.hypot(a[0], a[1], a[2]);
export const unit = (a) => { const l = length(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
export const along = (p, n, d) => [p[0] + n[0] * d, p[1] + n[1] * d, p[2] + n[2] * d];

/** Outward direction of point(u, v). Differences never leave [u0,u1] x [v0,v1], so a crease at the border of a sheet stays crisp. */
function normalAt(point, u, v, [u0, u1], [v0, v1]) {
  const du = Math.abs(u1 - u0) * 2e-3 || 1e-4, dv = Math.abs(v1 - v0) * 2e-3 || 1e-4;
  const lo = Math.min(u0, u1), hi = Math.max(u0, u1), low = Math.min(v0, v1), high = Math.max(v0, v1);
  const at = (a, b) => cross(
    sub(point(Math.min(hi, a + du), b), point(Math.max(lo, a - du), b)),
    sub(point(a, Math.min(high, b + dv)), point(a, Math.max(low, b - dv))),
  );
  let n = at(u, v);
  if (length(n) < 1e-13) n = at(clamp(u, lo + du * 8, hi - du * 8), clamp(v, low + dv * 8, high - dv * 8)); // a pole
  return unit(n);
}

/** point(u, v) -> [x, y, z]; us and vs are the grid lines, listed left to right and bottom to top as seen from outside.
 *  Optional: colour(u, v, p) -> [r, g, b, dirt] varies the tint inside the sheet, normal(u, v, p) replaces the measured
 *  direction, uv(u, v) replaces the lengths along the sheet. */
export function sheet(point, us, vs, { flip = false, colour = null, normal = null, uv = null } = {}) {
  const m = new Mesher(), tints = [];
  const ur = [us[0], us.at(-1)], vr = [vs[0], vs.at(-1)];
  const s = Math.sign(ur[1] - ur[0]) * Math.sign(vr[1] - vr[0]) * (flip ? -1 : 1); // grid lines may be listed in either direction
  const mu = us[us.length >> 1], mv = vs[vs.length >> 1];
  const run = (values, at) => {
    let sum = 0, last = null; return values.map((x) => { const p = at(x); if (last) sum += length(sub(p, last)); last = p; return sum; });
  };
  const U = run(us, (u) => point(u, mv)), V = run(vs, (v) => point(mu, v));
  for (let j = 0; j < vs.length; j++) for (let i = 0; i < us.length; i++) {
    const p = point(us[i], vs[j]), n = normal ? normal(us[i], vs[j], p) : normalAt(point, us[i], vs[j], ur, vr).map((x) => x * s);
    m.vertex(p, n, uv ? uv(us[i], vs[j]) : [U[i], V[j]]);
    if (colour) tints.push(...colour(us[i], vs[j], p));
  }
  const w = us.length;
  for (let j = 0; j < vs.length - 1; j++) for (let i = 0; i < w - 1; i++) {
    const a = j * w + i, b = a + 1, c = b + w, d = a + w;
    if (flip) m.index.push(a, c, b, a, d, c); else m.index.push(a, b, c, a, c, d);
  }
  const g = m.build();
  if (colour) g.setAttribute('color', new BufferAttribute(new Float32Array(tints), 4));
  return g;
}

/** Flat band lying on a surface: panel gaps, seals, painted lines. */
export function ribbon(path, normals, width, { lift = 0.0012, closed = false } = {}) {
  const m = new Mesher(), n = path.length;
  let run = 0;
  const pairs = path.map((p, i) => {
    const a = path[closed ? (i + n - 1) % n : Math.max(0, i - 1)], b = path[closed ? (i + 1) % n : Math.min(n - 1, i + 1)];
    const up = normals[i], side = unit(cross(up, sub(b, a)));
    if (i) run += length(sub(p, path[i - 1]));
    const o = along(p, up, lift);
    return [m.vertex(along(o, side, width / 2), up, [0, run]), m.vertex(along(o, side, -width / 2), up, [width, run])];
  });
  for (let i = 0; i < (closed ? n : n - 1); i++) {
    const [a, b] = pairs[i], [c, d] = pairs[(i + 1) % n];
    m.index.push(a, b, d, a, d, c);
  }
  return m.build();
}

/** The gap between two panels, for the material `seam`. It is a line without width, the material gives it that while drawing:
 *  normal = the way across, uv.x = half the width, signed. */
export function shutLine(path, normals, width, options) {
  const g = ribbon(path, normals, width, options), { position, normal, uv } = g.attributes;
  const at = (i) => [position.getX(i), position.getY(i), position.getZ(i)];
  for (let i = 0; i < position.count; i += 2) {
    const a = at(i), b = at(i + 1), across = unit(sub(a, b)), middle = along(b, across, width / 2);
    [1, -1].forEach((side, k) => {
      position.setXYZ(i + k, ...middle);
      normal.setXYZ(i + k, ...across.map((c) => c * side));
      uv.setX(i + k, (side * width) / 2);
    });
  }
  return g;
}

/** Raised trim with a rounded back: rubber seals, chrome strips, welds. `ends`: an open strip is rounded off where it stops. */
export function bead(path, normals, width, height, { closed = false, steps = 3, ends = false } = {}) {
  if (ends) {
    const inner = (i, j) => along(path[i], unit(sub(path[j], path[i])), height), last = path.length - 1;
    path = [path[0], inner(0, 1), ...path.slice(1, -1), inner(last, last - 1), path[last]];
    normals = [normals[0], ...normals, normals[last]];
  }
  const m = new Mesher(), n = path.length;
  let run = 0;
  const rings = path.map((p, i) => {
    const a = path[closed ? (i + n - 1) % n : Math.max(0, i - 1)], b = path[closed ? (i + 1) % n : Math.min(n - 1, i + 1)];
    const up = normals[i], side = unit(cross(up, sub(b, a)));
    if (i) run += length(sub(p, path[i - 1]));
    return spread(0, Math.PI, steps).map((t) => {
      const c = Math.cos(t), k = Math.sin(t);
      return m.vertex(along(along(p, side, (c * width) / 2), up, k * height * (ends && (!i || i === n - 1) ? 0.1 : 1)),
        unit(along([side[0] * c * height, side[1] * c * height, side[2] * c * height], up, (k * width) / 2 + 1e-4)), [t * width * 0.5, run]);
    });
  });
  for (let i = 0; i < (closed ? n : n - 1); i++) for (let s = 0; s < steps; s++) {
    const r = rings[i], q = rings[(i + 1) % n];
    m.index.push(r[s], r[s + 1], q[s + 1], r[s], q[s + 1], q[s]);
  }
  return m.build();
}

/** Joins two matching edges, for example the lip of a wheel arch or the side of a window. Seen from outside, `a` runs right below `b`. */
export function strip(a, b, { closed = false, flat = false } = {}) {
  const m = new Mesher(), n = a.length, last = closed ? n : n - 1;
  const face = (i) => { const j = (i + 1) % n; return unit(cross(sub(a[j], a[i]), sub(b[i], a[i]))); };
  const faces = Array.from({ length: last }, (_, i) => face(i));
  let run = 0;
  for (let i = 0; i < last; i++) {
    const j = (i + 1) % n, step = length(sub(a[j], a[i])), depth = length(sub(b[i], a[i]));
    const mix = (f, g) => (flat || !g || f[0] * g[0] + f[1] * g[1] + f[2] * g[2] < 0.6 ? f : unit([f[0] + g[0], f[1] + g[1], f[2] + g[2]]));
    const before = mix(faces[i], faces[closed ? (i + last - 1) % last : i - 1]), after = mix(faces[i], faces[closed ? (i + 1) % last : i + 1]);
    const k = m.vertex(a[i], before, [run, 0]);
    m.vertex(a[j], after, [run + step, 0]); m.vertex(b[j], after, [run + step, depth]); m.vertex(b[i], before, [run, depth]);
    m.index.push(k, k + 1, k + 2, k, k + 2, k + 3);
    run += step;
  }
  return m.build();
}

const area = (o) => o.reduce((s, [x, y], i) => { const [a, b] = o[(i + 1) % o.length]; return s + x * b - a * y; }, 0) / 2;
/** Move a closed outline inward (positive) along its mitred corners. */
function inset(outline, d) {
  const n = outline.length;
  return outline.map((p, i) => {
    const a = outline[(i + n - 1) % n], b = outline[(i + 1) % n];
    const e = unit([p[0] - a[0], p[1] - a[1], 0]), f = unit([b[0] - p[0], b[1] - p[1], 0]);
    const k = [-(e[1] + f[1]), e[0] + f[0]], s = Math.max(0.35, 1 + e[0] * f[0] + e[1] * f[1]);
    return [p[0] + (k[0] * d) / s, p[1] + (k[1] * d) / s];
  });
}

/** A flat shape with thickness and softened edges. outline: counter-clockwise [x, y] points; holes likewise, any direction.
 *  The front face lies at z = depth / 2 and looks to +z. */
export function slab(outline, { holes = [], depth = 0.04, bevel = 0, back = true, front = true } = {}) {
  const m = new Mesher(), z = depth / 2;
  const rings = [area(outline) > 0 ? outline : [...outline].reverse(), ...holes.map((h) => (area(h) < 0 ? h : [...h].reverse()))];
  const faces = rings.map((r) => (bevel ? inset(r, bevel) : r));
  const flatFace = (side) => {
    const v = faces.map((r) => r.map(([x, y]) => new Vector2(x, y)));
    const ids = faces.flat().map(([x, y]) => m.vertex([x, y, side * z], [0, 0, side], [x, y]));
    for (const [a, b, c] of ShapeUtils.triangulateShape(v[0], v.slice(1))) if (side > 0) m.index.push(ids[a], ids[b], ids[c]);
    else m.index.push(ids[a], ids[c], ids[b]);
  };
  if (front) flatFace(1);
  if (back) flatFace(-1);
  rings.forEach((r, k) => {
    const n = r.length;
    const edge = r.map((p, i) => { const q = r[(i + 1) % n]; return unit([q[1] - p[1], p[0] - q[0], 0]); });
    let run = 0;
    const band = (a, za, b, zb, tilt) => r.forEach((_, i) => {
      const j = (i + 1) % n, e = edge[i];
      const join = (g) => {
        const d = e[0] * g[0] + e[1] * g[1]; const w = d > 0.75 ? unit([e[0] + g[0], e[1] + g[1], 0]) : e; return unit([w[0], w[1], tilt]);
      };
      const lo = join(edge[(i + n - 1) % n]), hi = join(edge[j]);
      const step = Math.hypot(a[j][0] - a[i][0], a[j][1] - a[i][1]);
      const q = m.vertex([a[i][0], a[i][1], za], lo, [run, za]);
      m.vertex([a[j][0], a[j][1], za], hi, [run + step, za]);
      m.vertex([b[j][0], b[j][1], zb], hi, [run + step, zb]);
      m.vertex([b[i][0], b[i][1], zb], lo, [run, zb]);
      m.index.push(q, q + 1, q + 2, q, q + 2, q + 3);
      run += step;
    });
    band(r, -z + bevel, r, z - bevel, 0);
    if (bevel && front) band(r, z - bevel, faces[k], z, 1);
    if (bevel && back) band(faces[k], -z, r, -z + bevel, -1);
  });
  return m.build();
}

/** Turns shared edges until no triangle is needlessly thin (Delaunay). Border edges have one owner and stay. */
function relax(faces, P) {
  const angle = (o, a, b) => {
    const p = sub(P[a], P[o]), q = sub(P[b], P[o]);
    return Math.acos(clamp((p[0] * q[0] + p[1] * q[1] + p[2] * q[2]) / (length(p) * length(q) || 1), -1, 1));
  };
  for (let pass = 0, busy = true; busy && pass < 24; pass++) {
    const owners = new Map(), touched = new Set();
    faces.forEach((f, i) => f.forEach((a, k) => {
      const b = f[(k + 1) % 3], key = a < b ? a * 65536 + b : b * 65536 + a;
      if (owners.has(key)) owners.get(key).push(i, k);
      else owners.set(key, [i, k]);
    }));
    busy = false;
    for (const [i, k, j, l] of owners.values()) {
      if (j === undefined || touched.has(i) || touched.has(j)) continue;
      const a = faces[i][k], b = faces[i][(k + 1) % 3], c = faces[i][(k + 2) % 3], d = faces[j][(l + 2) % 3];
      if (angle(c, a, b) + angle(d, a, b) < Math.PI + 1e-3) continue;
      faces[i] = [a, d, c]; faces[j] = [d, b, c];
      touched.add(i); touched.add(j); busy = true;
    }
  }
  return faces;
}

/** Any flat outline, with holes, laid on a curved skin: point(u, v) -> [x, y, z]. The flat shape is cut into triangles,
 *  then every inner edge longer than `fine` is halved and pushed back onto the skin; border edges stay whole, so neighbours
 *  that share them fit. `flip`: u runs left as seen from outside. `inward`: the back of the skin, for linings. */
export function patch(point, outline, { holes = [], fine = 0.2, flip = false, lift = 0, inward = false } = {}) {
  const rings = [area(outline) > 0 ? outline : [...outline].reverse(), ...holes.map((h) => (area(h) < 0 ? h : [...h].reverse()))];
  const at = rings.flat().map((p) => [...p]), P = at.map(([u, v]) => point(u, v)), flat = (r) => r.map(([x, y]) => new Vector2(x, y));
  const border = new Set(), pair = (a, b) => (a < b ? a * 65536 + b : b * 65536 + a);
  let first = 0;
  for (const r of rings) { r.forEach((_, i) => border.add(pair(first + i, first + ((i + 1) % r.length)))); first += r.length; }
  let faces = relax(ShapeUtils.triangulateShape(flat(rings[0]), rings.slice(1).map(flat)), P);
  for (let round = 0, busy = true; busy && round < 5; round++) {
    const middle = new Map(), next = [];
    const split = (a, b) => {
      const key = pair(a, b);
      if (!middle.has(key)) {
        if (border.has(key) || length(sub(P[a], P[b])) <= fine) middle.set(key, -1);
        else { const q = [(at[a][0] + at[b][0]) / 2, (at[a][1] + at[b][1]) / 2]; middle.set(key, at.length); at.push(q); P.push(point(...q)); }
      }
      return middle.get(key);
    };
    busy = false;
    for (const [a, b, c] of faces) {
      const x = split(a, b), y = split(b, c), z = split(c, a), cut = (x >= 0) + (y >= 0) + (z >= 0);
      if (cut) busy = true;
      if (!cut) next.push([a, b, c]);
      else if (cut === 3) next.push([a, x, z], [x, b, y], [z, y, c], [x, y, z]);
      else if (cut === 1) next.push(...(x >= 0 ? [[a, x, c], [x, b, c]] : y >= 0 ? [[a, b, y], [a, y, c]] : [[a, b, z], [z, b, c]]));
      else next.push(...(x < 0 ? [[a, b, y], [a, y, z], [z, y, c]] : y < 0 ? [[b, c, z], [b, z, x], [x, z, a]] : [[c, a, x], [c, x, y], [y, x, b]]));
    }
    faces = busy ? relax(next, P) : next;
  }
  const m = new Mesher(), e = 1.5e-3, side = (flip ? -1 : 1);
  at.forEach(([u, v], i) => {
    const n = unit(cross(sub(point(u + e, v), point(u - e, v)), sub(point(u, v + e), point(u, v - e)))).map((x) => x * side);
    m.vertex(along(P[i], n, lift), inward ? n.map((x) => -x) : n, [u, v]);
  });
  for (const [a, b, c] of faces) if (flip !== inward) m.index.push(a, c, b); else m.index.push(a, b, c);
  return m.build();
}

/** Rounds the corners of a closed outline; r is one radius or one per corner. */
export function soften(outline, r, n = 3) {
  const N = outline.length;
  return outline.flatMap((p, i) => {
    const q = Array.isArray(r) ? r[i] : r, a = outline[(i + N - 1) % N], c = outline[(i + 1) % N];
    if (!q) return [p];
    const leg = (o) => {
      const l = Math.hypot(o[0] - p[0], o[1] - p[1]), k = Math.min(q, l * 0.48) / l; return [p[0] + (o[0] - p[0]) * k, p[1] + (o[1] - p[1]) * k];
    };
    const s = leg(a), e = leg(c);
    return spread(0, 1, n).map((t) => [0, 1].map((k) => (1 - t) * (1 - t) * s[k] + 2 * t * (1 - t) * p[k] + t * t * e[k]));
  });
}
/** The same line with extra points, so that no step is longer than `step`. */
export function dense(path, step, closed = true) {
  return path.flatMap((p, i) => {
    const q = path[(i + 1) % path.length];
    if (!closed && i === path.length - 1) return [p];
    const n = Math.max(1, Math.ceil(Math.hypot(q[0] - p[0], q[1] - p[1]) / step));
    return Array.from({ length: n }, (_, k) => [lerp(p[0], q[0], k / n), lerp(p[1], q[1], k / n)]);
  });
}
/** Points and directions along a line drawn on a skin, ready for ribbon and bead. */
export function trace(point, path, side = 1) {
  const e = 1.5e-3;
  return [path.map(([u, v]) => point(u, v)),
    path.map(([u, v]) => unit(cross(sub(point(u + e, v), point(u - e, v)), sub(point(u, v + e), point(u, v - e)))).map((x) => x * side))];
}

/** Lays a traced line on the triangles really built, in one or several pieces: it bends at every edge it crosses, so a panel gap
 *  neither drowns in them nor floats. Bends smaller than `fine` are left out. Returns points and directions again. */
export function lay([path, normals], pieces, { closed = false, reach = 0.04, fine = 4e-4 } = {}) {
  const corners = [pieces].flat().flatMap((g) => {
    const { position } = g.attributes, id = g.index.array, V = (i) => [position.getX(id[i]), position.getY(id[i]), position.getZ(id[i])];
    return Array.from({ length: id.length / 3 }, (_, i) => [V(3 * i), V(3 * i + 1), V(3 * i + 2)]);
  });
  const nearest = (p, n) => {
    let best = null;
    for (const [a, b, c] of corners) {
      const e = sub(b, a), f = sub(c, a), h = cross(n, f), det = dot(e, h);
      if (Math.abs(det) < 1e-12) continue;
      const s = sub(p, a), u = dot(s, h) / det, q = cross(s, e), v = dot(n, q) / det, t = dot(f, q) / det;
      if (u > -1e-3 && v > -1e-3 && u + v < 1.002 && Math.abs(t) < reach && (best === null || Math.abs(t) < Math.abs(best))) best = t;
    }
    return best === null ? p : along(p, n, best);
  };
  const stops = path.map((p, i) => ({ p: nearest(p, normals[i]), n: normals[i] }));
  if (closed) stops.push(stops[0]);
  const line = stops.flatMap((from, i) => {
    const to = stops[i + 1];
    if (!to) return [from];
    const d = sub(to.p, from.p), at = (t) => unit(from.n.map((x, k) => lerp(x, to.n[k], t))), wall = cross(d, at(0.5)), cuts = [];
    for (const t3 of corners) for (let k = 0; k < 3; k++) {
      const a = t3[k], b = t3[(k + 1) % 3], sa = dot(sub(a, from.p), wall), sb = dot(sub(b, from.p), wall);
      if (sa * sb >= 0) continue;
      const p = a.map((x, j) => lerp(x, b[j], sa / (sa - sb))), t = dot(sub(p, from.p), d) / dot(d, d);
      if (t > 0.01 && t < 0.99 && length(sub(p, along(from.p, d, t))) < reach / 2) cuts.push({ p, n: at(t), t });
    }
    cuts.sort((a, b) => a.t - b.t);
    return [from, ...cuts.filter((c, k) => !k || c.t - cuts[k - 1].t > 1e-3)];
  });
  const thin = (part) => {
    const [a] = part, z = part.at(-1), d = sub(z.p, a.p), l = dot(d, d);
    const off = part.map(({ p }) => { const s = sub(p, a.p); return length(sub(s, d.map((x) => x * (l ? clamp(dot(s, d) / l) : 0)))); });
    const far = off.indexOf(Math.max(...off));
    return part.length < 3 || off[far] < fine ? [a, z] : [...thin(part.slice(0, far + 1)), ...thin(part.slice(far)).slice(1)];
  };
  const kept = thin(line);
  if (closed) kept.pop();
  return [kept.map(({ p }) => p), kept.map(({ n }) => n)];
}

/** Wood grain in the pictures runs along v. A plank that lies along x needs it turned. */
export function lengthwise(geometry) {
  const { uv } = geometry.attributes;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getY(i), uv.getX(i));
  return geometry;
}

/** Signed power: turns the sine and cosine of a circle into a rounded box (e below 1) or a lens (above 1). */
export const swell = (x, e) => Math.sign(x) * Math.abs(x) ** e;
/** Upholstered or moulded lump: a ball pressed into a box. e = 1 round, 0.3 nearly square. */
export function pillow(w, h, d, { e = 0.5, around = 12, plain = false } = {}) {
  const rows = plain ? [-1, -0.7, 0.7, 1] : [-1, -0.83, -0.45, 0.45, 0.83, 1]; // close together where the top bends over
  return sheet((a, c) => {
    const k = swell(Math.cos(c), e);
    return [(w / 2) * k * swell(Math.sin(a), e), (h / 2) * swell(Math.sin(c), e), (d / 2) * k * swell(Math.cos(a), e)];
  }, spread(0, Math.PI * 2, around), rows.map((v) => v * (Math.PI / 2)));
}

/** Outline of a line drawn with a broad pen: path = [[x, y], ...], width a number or one per point. */
export function stroke(path, width, { round = 3 } = {}) {
  const w = (i) => (Array.isArray(width) ? width[i] : width) / 2, left = [], right = [];
  path.forEach((p, i) => {
    const a = path[Math.max(0, i - 1)], b = path[Math.min(path.length - 1, i + 1)], d = unit([b[0] - a[0], b[1] - a[1], 0]);
    left.push([p[0] - d[1] * w(i), p[1] + d[0] * w(i)]); right.push([p[0] + d[1] * w(i), p[1] - d[0] * w(i)]);
  });
  const cap = (i, s) => {
    const a = path[i], b = path[i + s], d = unit([a[0] - b[0], a[1] - b[1], 0]), from = Math.atan2(d[1], d[0]) - Math.PI / 2;
    return spread(0, Math.PI, round + 1).slice(1, -1).map((t) => [a[0] + Math.cos(from + t) * w(i), a[1] + Math.sin(from + t) * w(i)]);
  };
  return [...right, ...cap(path.length - 1, -1), ...left.reverse(), ...cap(0, 1)];
}

/** Turned shape with flat faces and crisp edges, for few sides: a stone plinth, the roof of a lantern. */
export function facets(points, sides) {
  const m = new Mesher(), at = ([r, y], k) => { const a = (k / sides) * Math.PI * 2; return [Math.sin(a) * r, y, Math.cos(a) * r]; };
  for (let k = 0; k < sides; k++) for (let i = 0, run = 0; i < points.length - 1; i++) {
    const [p, q] = [points[i], points[i + 1]], a = at(p, k), b = at(p, k + 1), c = at(q, k + 1), d = at(q, k), w = length(sub(b, a)) / 2,
      v = length(sub(c, d)) / 2, h = Math.hypot(q[0] - p[0], q[1] - p[1]);
    m.quad(a, b, c, d, unit(cross(sub(c, a), sub(d, b))), [-w, run], [w, run], [v, run + h], [-v, run + h]);
    run += h;
  }
  return m.build();
}

/** Smooth curve through points of any size, t = 0 at the first, 1 at the second and so on (Catmull-Rom). */
export function spline(keys) {
  const key = (i) => keys[clamp(i, 0, keys.length - 1)];
  return (t) => {
    const i = Math.min(keys.length - 2, Math.max(0, Math.floor(t))), f = t - i, [a, b, c, d] = [key(i - 1), key(i), key(i + 1), key(i + 2)];
    return b.map((_, k) => b[k] + 0.5 * f * (c[k] - a[k] + f * (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k] + f * (3 * (b[k] - c[k]) + d[k] - a[k]))));
  };
}

/** Cast-iron bar with a rounded section, swept along a smooth path that lies in the z-y plane.
 *  keys: [z, y, width]; thick = its size along x; rows: places on the curve that get a ring of points. */
export function cast(keys, thick, rows, { around = 8, square = 0.55 } = {}) {
  const at = spline(keys), end = keys.length - 1;
  return sheet((a, t) => {
    const [z, y, w] = at(t), p = at(Math.max(0, t - 0.02)), q = at(Math.min(end, t + 0.02)), d = unit([q[0] - p[0], q[1] - p[1], 0]),
      out = (w / 2) * swell(Math.cos(a), square);
    return [(thick / 2) * swell(Math.sin(a), square), y + d[0] * out, z - d[1] * out];
  }, spread(Math.PI / around, Math.PI * (2 + 1 / around), around), rows, { flip: true });
}

/** Bar with a rounded section that follows a level path: bumpers, rails. outs[i] points away from the body, size[i] scales
 *  the section, so it can taper at its ends. */
export function sweep(path, outs, thick, high, size, { around = 10, square = 0.5 } = {}) {
  const at = spline(path.map((p, i) => [...p, outs[i][0], outs[i][2], size[i]]));
  return sheet((a, t) => {
    const [x, y, z, ox, oz, k] = at(t), c = (thick / 2) * swell(Math.cos(a), square) * k, s = (high / 2) * swell(Math.sin(a), square) * k;
    return [x + ox * c, y + s, z + oz * c];
  }, spread(Math.PI / around, Math.PI * (2 + 1 / around), around), path.map((_, i) => i));
}

/** Points on an arc from angle a to b (radians, counter-clockwise from +x). */
export const arc = (cx, cy, r, a, b, n = 8, ry = r) => spread(a, b, n).map((t) => [cx + Math.cos(t) * r, cy + Math.sin(t) * ry]);
export function roundedRect(w, h, r, n = 4, cx = 0, cy = 0) {
  const x = w / 2 - r, y = h / 2 - r, q = Math.PI / 2;
  return [[x, -y, -q], [x, y, 0], [-x, y, q], [-x, -y, 2 * q]].flatMap(([a, b, t]) => arc(cx + a, cy + b, r, t, t + q, n));
}

/** Several placed geometries as one: [[geometry, {x, y, z, rx, ry, rz, s, ...}], ...]. */
export function join(parts) {
  const P = [], N = [], U = [], I = [], C = [], v = new Vector3(), n3 = new Matrix3();
  const tinted = parts.some(([g]) => g.attributes.color);
  for (const [g, place = {}] of parts) {
    const matrix = place.isMatrix4 ? place : placement(place), at = P.length / 3, flip = matrix.determinant() < 0;
    const { position, normal, uv, color } = g.attributes;
    n3.getNormalMatrix(matrix);
    for (let i = 0; i < position.count; i++) {
      v.fromBufferAttribute(position, i).applyMatrix4(matrix); P.push(v.x, v.y, v.z);
      v.fromBufferAttribute(normal, i).applyMatrix3(n3).normalize(); N.push(v.x, v.y, v.z);
      U.push(uv ? uv.getX(i) : 0, uv ? uv.getY(i) : 0);
      if (tinted) C.push(...(color ? [color.getX(i), color.getY(i), color.getZ(i), color.itemSize > 3 ? color.getW(i) : 0] : [1, 1, 1, 0]));
    }
    const count = g.index ? g.index.count : position.count, id = (i) => at + (g.index ? g.index.getX(i) : i);
    for (let i = 0; i < count; i += 3) I.push(id(i), id(flip ? i + 2 : i + 1), id(flip ? i + 1 : i + 2));
  }
  const out = new BufferGeometry();
  out.setAttribute('position', new BufferAttribute(new Float32Array(P), 3));
  out.setAttribute('normal', new BufferAttribute(new Float32Array(N), 3));
  out.setAttribute('uv', new BufferAttribute(new Float32Array(U), 2));
  if (tinted) out.setAttribute('color', new BufferAttribute(new Float32Array(C), 4));
  out.setIndex(I);
  return out;
}
