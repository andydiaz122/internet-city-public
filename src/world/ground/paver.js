// Lays stones: each has a flat, slightly dished top with dirt toward its edges, and worn sides that go down into the joint.
// Material attributes are the ones Batch uses (color = tint and grime) plus `stone` = kind, seed, polish, soiled (how near a wall
// that drips or a wheel that rubs is: 1 there, below 0 out of its reach).
import { BufferAttribute, BufferGeometry, Matrix3, Matrix4, Mesh, ShapeUtils, Vector2, Vector3 } from 'three/webgpu';
import { area, centre, inset } from './plan2d.js';

export const KIND = { concrete: 0, bluestone: 1, granite: 2, limestone: 3, tactile: 4 };

const buffers = () => ({ position: [], normal: [], uv: [], colour: [], stone: [], index: [] });

export class Paver {
  /** @param chunk metres of street (along b) that go into one mesh. Chunked stones are kept twice, in full and plain,
   *  so that the far end of a street costs almost nothing. */
  constructor({ chunk = 0 } = {}) { this.chunk = chunk; this.parts = new Map(); this.laid = null; this.select(0); } // laid: who wants to know of every flat stone (laid.js)

  /** Everything laid from here on belongs to the chunk around `b`; `plain` = its version for the distance. */
  select(b, plain = false) {
    const key = this.chunk ? Math.floor(b / this.chunk) : 0;
    if (!this.parts.has(key)) this.parts.set(key, { near: buffers(), far: buffers() });
    this.out = this.parts.get(key)[plain ? 'far' : 'near'];
  }
  get index() { return this.out.index; }

  /** p = [a, height, b], n = [a, up, b] in plan, colour = [r, g, b, grime] */
  vertex(p, n, uv, colour, stone) {
    const { out } = this;
    out.position.push(p[0], p[1], -p[2]);
    out.normal.push(n[0], n[1], -n[2]);
    out.uv.push(uv[0], uv[1]);
    out.colour.push(tone(colour[0]), tone(colour[1]), tone(colour[2]), byte(colour[3] || 0));
    out.stone.push(stone[0], stone[1], stone[2], stone[3] || 0);
    return out.position.length / 3 - 1;
  }

  /** @param {number[][]} outline convex, counter-clockwise from above
   *  @param o y: height of the top; tilt: [per metre along a, per metre along b]; kind, seed, polish; tint [r,g,b];
   *           grime, rim: how dirty the middle and the edge are; margin: how far the dirty edge reaches in; gap: joint, half width;
   *           turn: angle of the grain; heightAt: replaces y + tilt (settling ground); soiled: (a, b) => see above */
  slab(outline, { y = 0, tilt = [0, 0], kind = KIND.concrete, seed = 0, polish = 0, tint = [1, 1, 1], grime = 0, rim = 0.35, margin = 0.05, gap = 0.004, edge = 0.004, depth = 0.016, turn = 0, heightAt = null, soiled = null } = {}) {
    const top = inset(outline, gap);
    if (top.length < 3) return;
    const c = centre(top), stone = [kind, seed, polish, 0], cos = Math.cos(turn), sin = Math.sin(turn);
    const height = heightAt || ((a, b) => y + (a - c[0]) * tilt[0] + (b - c[1]) * tilt[1]);
    const l = Math.hypot(tilt[0], tilt[1], 1), up = [-tilt[0] / l, 1 / l, -tilt[1] / l];
    const uv = ([a, b]) => [a * cos + b * sin, b * cos - a * sin];
    this.laid?.(top, height);
    const ring = (points, g) => points.map((p) => this.vertex([p[0], height(p[0], p[1]), p[1]], up, uv(p), [...tint, g], soiled ? [kind, seed, polish, soiled(p[0], p[1])] : stone));
    const fan = (ids) => { for (let i = 1; i < ids.length - 1; i++) this.index.push(ids[0], ids[i], ids[i + 1]); };
    const plate = (edge, inside, dirt) => {
      const outer = ring(edge, inside ? dirt : grime), face = inside ? ring(inside, grime) : outer;
      fan(face);
      if (inside) for (let i = 0; i < outer.length; i++) { const j = (i + 1) % outer.length; this.index.push(outer[i], outer[j], face[j], outer[i], face[j], face[i]); }
    };
    // From far away a joint is thinner than a pixel and would break into dashes: there the stones touch, and only their dirty edges are left.
    if (this.chunk) { this.select(c[1], true); plate(outline, margin > 0 ? shrink(outline, c, margin * 1.8) : null, Math.min(1, rim + 0.12)); this.select(c[1]); }
    plate(top, margin > 0 ? shrink(top, c, margin) : null, rim);
    if (depth > 0) this.sides(top, height, { edge, depth, tint, rim: Math.min(1, rim + 0.3), stone, uv });
  }

  /** The worn edge of an outline, sloping outward and down. */
  sides(outline, height, { edge, depth, tint, rim, stone, uv }) {
    for (let i = 0; i < outline.length; i++) {
      const p = outline[i], q = outline[(i + 1) % outline.length], l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1;
      const n = [(q[1] - p[1]) / l, -(q[0] - p[0]) / l], slope = [n[0] * 0.8, 0.6, n[1] * 0.8], c = [...tint, rim];
      const at = (r, out, drop) => this.vertex([r[0] + n[0] * out, height(r[0], r[1]) - drop, r[1] + n[1] * out], slope, uv([r[0] + n[0] * (out + drop), r[1] + n[1] * (out + drop)]), c, stone);
      const a = at(p, 0, 0), b = at(q, 0, 0), d = at(q, edge, depth), e = at(p, edge, depth);
      this.index.push(a, e, d, a, d, b);
    }
  }

  /** A flat stone of any simple outline (a broken flag, a stone cut to a curve). */
  shard(outline, o) {
    const { y = 0, tilt = [0, 0], kind = 0, seed = 0, polish = 0, tint = [1, 1, 1], grime = 0.1, rim = 0.6, edge = 0.002, depth = 0.016, heightAt = null, soiled = null } = o;
    if (Math.abs(area(outline)) < 1e-4) return;
    const c = centre(outline), stone = [kind, seed, polish, 0], uv = (p) => p;
    const height = heightAt || ((a, b) => y + (a - c[0]) * tilt[0] + (b - c[1]) * tilt[1]);
    const cuts = ShapeUtils.triangulateShape(outline.map((p) => new Vector2(p[0], p[1])), []);
    this.laid?.(outline, height);
    const face = () => {
      const ids = outline.map((p) => this.vertex([p[0], height(p[0], p[1]), p[1]], [0, 1, 0], uv(p), [...tint, grime], soiled ? [kind, seed, polish, soiled(p[0], p[1])] : stone));
      for (const [i, j, k] of cuts) { const ccw = area([outline[i], outline[j], outline[k]]) > 0; this.index.push(ids[i], ids[ccw ? j : k], ids[ccw ? k : j]); }
    };
    if (this.chunk) { this.select(c[1], true); face(); this.select(c[1]); }
    face();
    this.sides(outline, height, { edge, depth, tint, rim, stone, uv });
  }

  /** A surface through a grid of plan points rows[i][j] = [a, height, b]; columns run counter-clockwise from the rows.
   *  `twice`: needed in the plain version as well. */
  sheet(rows, o = {}) {
    if (this.chunk) { this.select(rows[0][0][2], true); if (o.twice) this.grid(rows, o); this.select(rows[0][0][2]); }
    this.grid(rows, o);
  }

  grid(rows, { tint = [1, 1, 1], grime = 0, stone = [0, 0, 0, 0], uv = ([a, , b]) => [a, b], grimeAt = null }) {
    const ids = rows.map((row, i) => row.map((p, j) => {
      const left = row[Math.max(0, j - 1)], right = row[Math.min(row.length - 1, j + 1)], near = rows[Math.max(0, i - 1)][j], far = rows[Math.min(rows.length - 1, i + 1)][j];
      const u = [right[0] - left[0], right[1] - left[1], right[2] - left[2]], v = [far[0] - near[0], far[1] - near[1], far[2] - near[2]];
      // plan axes (a, up, b) are left-handed, hence the order of this cross product
      const n = [v[2] * u[1] - v[1] * u[2], v[0] * u[2] - v[2] * u[0], v[1] * u[0] - v[0] * u[1]], s = Math.sign(n[1]) || 1, l = Math.hypot(...n) * s || 1;
      return this.vertex(p, [n[0] / l, n[1] / l, n[2] / l], uv(p), [...tint, grimeAt ? grimeAt(p) : grime], stone);
    }));
    for (let i = 0; i < rows.length - 1; i++) for (let j = 0; j < rows[i].length - 1; j++) this.index.push(ids[i][j], ids[i][j + 1], ids[i + 1][j + 1], ids[i][j], ids[i + 1][j + 1], ids[i + 1][j]);
  }

  /** @returns {{near:Mesh, far:Mesh|null}[]} everything laid so far, standing in the world at `matrix` */
  meshes(materials, material, matrix = new Matrix4(), { castShadow = false } = {}) {
    const make = (out, shadow) => {
      if (!out.index.length) return null;
      const mesh = new Mesh(geometryOf(out, matrix), materials.get(material));
      mesh.name = `ground:${material}`;
      mesh.castShadow = shadow;
      mesh.receiveShadow = true;
      mesh.matrixAutoUpdate = false;
      return mesh;
    };
    return [...this.parts.values()].map(({ near, far }) => ({ near: make(near, castShadow), far: make(far, false) })).filter((p) => p.near);
  }
}

function geometryOf(out, matrix) {
  const g = new BufferGeometry(), P = new Float32Array(out.position), N = new Float32Array(out.normal);
  const v = new Vector3(), n3 = new Matrix3().getNormalMatrix(matrix);
  for (let i = 0; i < P.length; i += 3) { v.fromArray(P, i).applyMatrix4(matrix).toArray(P, i); v.fromArray(N, i).applyMatrix3(n3).normalize().toArray(N, i); }
  g.setAttribute('position', new BufferAttribute(P, 3));
  g.setAttribute('normal', new BufferAttribute(N, 3));
  g.setAttribute('uv', new BufferAttribute(new Float32Array(out.uv), 2));
  g.setAttribute('color', new BufferAttribute(new Uint8Array(out.colour), 4, true));
  g.setAttribute('stone', new BufferAttribute(new Float32Array(out.stone), 4));
  g.setIndex(out.index);
  g.computeBoundingSphere();
  return g;
}

/** The same outline drawn toward its centre, about `margin` metres narrower on every side. */
function shrink(outline, c, margin) {
  const reach = Math.max(1e-3, Math.min(...outline.map((p, i) => { const q = outline[(i + 1) % outline.length]; return Math.abs((q[0] - p[0]) * (c[1] - p[1]) - (q[1] - p[1]) * (c[0] - p[0])) / (Math.hypot(q[0] - p[0], q[1] - p[1]) || 1); })));
  const k = Math.max(0.3, 1 - margin / reach);
  return outline.map((p) => [c[0] + (p[0] - c[0]) * k, c[1] + (p[1] - c[1]) * k]);
}

const byte = (x) => Math.max(0, Math.min(255, Math.round(x * 255)));
const tone = (x) => byte(Math.sqrt(Math.max(0, x) / 2));
