// Collects cards cut from the plant atlas, or single ginkgo leaves, into one geometry for the materials `foliage` and `leaf_litter`.
import { BufferAttribute, BufferGeometry, Vector3 } from 'three/webgpu';
import plants from '../../../assets/foliage/plants.json';
import { CELLS, cellUv } from './leaves.js';

const UP = new Vector3(0, 1, 0);
export const v3 = (x, y, z) => new Vector3(x, y, z);
const cut = Object.fromEntries(Object.entries(plants.cells).map(([name, c]) => [name, { ...c, column: c.index % plants.columns, row: Math.floor(c.index / plants.columns) }]));
const plantUv = (c, x, y) => [(c.column + x) / plants.columns, 1 - (c.row + 1 - y) / plants.rows];

/** Tint that turns soil into the dark green seen between leaves. */
export const SHADE = [0.42, 1.1, 0.42];

/** How far a cell of the atlas reaches below the point where it is attached, for size 1. */
export const below = (name) => cut[name].foot[1] - cut[name].box[1];

export class Cards {
  constructor() { this.position = []; this.normal = []; this.uv = []; this.colour = []; this.index = []; }

  get triangles() { return this.index.length / 3; }

  /** Put a cell of the atlas somewhere. at: where it is attached, up: which way it grows, face: roughly where its front looks,
   *  size: edge of the full cell in metres, tint: for petals and red ivy, free: how loose the attached end and the tip are 0..1,
   *  bend: normal it takes from the bush it belongs to, fold: angle of the two halves (0 = one flat piece with half the triangles) */
  add(name, { at, up = UP, face, size, tint = [1, 1, 1], free = [0, 1], bend = null, fold = 0, mirror = false }) {
    const c = cut[name], [fx, fy] = c.foot, [x0, y0, x1, y1] = c.box;
    const u = up.clone().normalize(), n = face.clone().addScaledVector(u, -face.dot(u));
    if (n.lengthSq() < 1e-5) n.set(u.y, u.z, u.x).addScaledVector(u, -(u.y * u.x + u.z * u.y + u.x * u.z));
    n.normalize();
    const r = u.clone().cross(n), first = this.position.length / 3, columns = fold ? [x0, fx, x1] : [x0, x1], out = bend || n;
    for (const cy of [y0, y1]) for (const cx of columns) {
      const across = (cx - fx) * size * (mirror ? -1 : 1), along = (cy - fy) * size, back = -Math.abs(across) * Math.tan(fold);
      this.position.push(at.x + r.x * across + u.x * along + n.x * back, at.y + r.y * across + u.y * along + n.y * back, at.z + r.z * across + u.z * along + n.z * back);
      this.normal.push(out.x, out.y, out.z);
      this.uv.push(...plantUv(c, cx, cy));
      this.colour.push(...tint, free[0] + (free[1] - free[0]) * cy);
    }
    this.strip(first, columns.length);
    return this;
  }

  /** One ginkgo leaf lying at `at`, its tip toward `heading`. dry, kind, green: see leaf_litter; curl lifts its sides. */
  leaf({ at, heading, size, dry, kind, green = 0, curl = 0.3, slope = 0, pick = 0 }) {
    const cell = CELLS.single[pick % CELLS.single.length], [x0, y0, x1, y1] = cell.box;
    const u = v3(Math.sin(heading) * Math.cos(slope), Math.sin(slope), Math.cos(heading) * Math.cos(slope)), r = v3(u.z, 0, -u.x).normalize(), n = u.clone().cross(r);
    const first = this.position.length / 3, columns = curl ? [x0, 0.5, x1] : [x0, x1];
    for (const cy of [y0, y1]) for (const cx of columns) {
      const across = (cx - 0.5) * size, along = (cy - 0.5) * size, lift = Math.abs(across) * curl;
      this.position.push(at.x + r.x * across + u.x * along, at.y + r.y * across + u.y * along + lift, at.z + r.z * across + u.z * along);
      this.normal.push(n.x, n.y, n.z);
      this.uv.push(...cellUv(cell, cx, cy));
      this.colour.push(dry, kind, green, 0);
    }
    this.strip(first, columns.length);
    return this;
  }

  strip(first, columns) {
    for (let i = 0; i < columns - 1; i++) {
      const a = first + i, b = a + columns;
      this.index.push(a, a + 1, b + 1, a, b + 1, b);
    }
  }

  build() {
    const g = new BufferGeometry();
    g.setAttribute('position', new BufferAttribute(new Float32Array(this.position), 3));
    g.setAttribute('normal', new BufferAttribute(new Float32Array(this.normal), 3));
    g.setAttribute('uv', new BufferAttribute(new Float32Array(this.uv), 2));
    g.setAttribute('color', new BufferAttribute(new Float32Array(this.colour), 4));
    g.setIndex(this.index);
    return g;
  }
}
