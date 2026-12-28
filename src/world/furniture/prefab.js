// Things that are built once and then stand in many places.
import { BufferAttribute, BufferGeometry, Matrix3, Vector3 } from 'three/webgpu';
import { placement } from '../../geometry/batch.js';
import { Mesher } from '../../geometry/shapes.js';
import { sheet, spread } from './sheet.js';

const WHITE = [1, 1, 1];

/** Records parts like Batch does (same add and at), then keeps one geometry per material. A part added with
 *  `slot: 'body'` gets its colour when the thing is placed, so one car body serves every paint. */
export class Prefab {
  constructor(build) { this.parts = new Map(); this.origin = null; if (build) { build(this); this.bake(); } }

  at(place) {
    const view = Object.create(Prefab.prototype), m = place.isMatrix4 ? place : placement(place);
    view.parts = this.parts;
    view.origin = this.origin ? this.origin.clone().multiply(m) : m.clone();
    return view;
  }

  add(material, geometry, o = {}) {
    let matrix = o.matrix || placement(o);
    if (this.origin) matrix = this.origin.clone().multiply(matrix);
    const key = o.slot ? `${material}|${o.slot}` : material;
    if (!this.parts.has(key)) this.parts.set(key, []);
    this.parts.get(key).push({ geometry, matrix, tint: o.tint || WHITE, grime: o.grime || 0 });
    return this;
  }

  bake() {
    this.baked = [...this.parts].map(([key, list]) => { const [material, slot] = key.split('|'); return { material, slot, geometry: fuse(list) }; });
    this.triangles = this.baked.reduce((n, p) => n + p.geometry.index.count / 3, 0);
    this.parts = null;
  }

  /** @param paint colours for the slots, for example { body: linear('#3c4a52') } */
  place(batch, o = {}, paint = {}) {
    for (const { material, slot, geometry } of this.baked) batch.add(material, geometry, { ...o, tint: slot ? paint[slot] || WHITE : WHITE });
  }
}

/** Adds a part and its mirror image on the other side of the x = 0 plane. */
export const pair = (b) => (material, geometry, o = {}) => {
  b.add(material, geometry, o);
  b.add(material, geometry, { ...o, x: -(o.x || 0), ry: -(o.ry || 0), rz: -(o.rz || 0), sx: -1 });
};

function fuse(list) {
  const count = list.reduce((n, p) => n + p.geometry.attributes.position.count, 0);
  const P = new Float32Array(count * 3), N = new Float32Array(count * 3), U = new Float32Array(count * 2), C = new Float32Array(count * 4), I = [];
  const v = new Vector3(), n3 = new Matrix3();
  let at = 0;
  for (const { geometry: g, matrix, tint, grime } of list) {
    const { position, normal, uv, color } = g.attributes, flip = matrix.determinant() < 0;
    n3.getNormalMatrix(matrix);
    for (let i = 0; i < position.count; i++) {
      const k = at + i;
      v.fromBufferAttribute(position, i).applyMatrix4(matrix).toArray(P, k * 3);
      v.fromBufferAttribute(normal, i).applyMatrix3(n3).normalize().toArray(N, k * 3);
      if (uv) { U[k * 2] = uv.getX(i); U[k * 2 + 1] = uv.getY(i); }
      const c = color ? [color.getX(i), color.getY(i), color.getZ(i), color.itemSize > 3 ? color.getW(i) : 0] : [1, 1, 1, 0];
      C.set([tint[0] * c[0], tint[1] * c[1], tint[2] * c[2], 1 - (1 - grime) * (1 - c[3])], k * 4);
    }
    const n = g.index ? g.index.count : position.count, id = (i) => at + (g.index ? g.index.getX(i) : i);
    for (let i = 0; i < n; i += 3) I.push(id(i), id(flip ? i + 2 : i + 1), id(flip ? i + 1 : i + 2));
    at += position.count;
  }
  const out = new BufferGeometry();
  out.setAttribute('position', new BufferAttribute(P, 3));
  out.setAttribute('normal', new BufferAttribute(N, 3));
  out.setAttribute('uv', new BufferAttribute(U, 2));
  out.setAttribute('color', new BufferAttribute(C, 4));
  out.setIndex(I);
  return out;
}

// Sign sheets belong to one city, so everything that carries lettering is remembered per city.
const memory = new WeakMap();
export function remember(ctx, key, make) {
  if (!memory.has(ctx.signs)) memory.set(ctx.signs, new Map());
  const known = memory.get(ctx.signs);
  if (!known.has(key)) known.set(key, make());
  return known.get(key);
}

/** A drawing that is painted on the sign sheet once and used many times. size: { width, height, sharpness }.
 *  Returns { add(batch, place), wrap(batch, radius, place), laid(at, columns) }. wrap bends it round a post; laid gives a
 *  geometry that follows a curved wall: at(x, y) -> [x, y, z] for a place on the sheet, in metres from its middle. */
export function stamp(ctx, key, size, draw) {
  return remember(ctx, `stamp:${key}`, () => {
    let material, geometry;
    ctx.signs.add({ add(name, g) { material = name; geometry = g; } }, size, draw);
    const uv = geometry.attributes.uv, [u0, v0, u1, v1] = [uv.getX(0), uv.getY(0), uv.getX(2), uv.getY(2)];
    const bent = new Map();
    return {
      material, geometry, width: size.width, height: size.height, corners: [u0, v0, u1, v1],
      add(batch, place) { batch.add(material, geometry, place); },
      wrap(batch, radius, place) {
        const r = Math.ceil(radius * 2000) / 2000; // half millimetres, so that a few shapes serve every post
        if (!bent.has(r)) bent.set(r, bend(size.width, size.height, r, [u0, v0, u1, v1]));
        batch.add(material, bent.get(r), place);
      },
      laid: (at, columns = 8, rows = 1) => sheet((x, y) => at(x, y), spread(-size.width / 2, size.width / 2, columns),
        spread(-size.height / 2, size.height / 2, rows),
        { uv: (x, y) => [u0 + (u1 - u0) * (x / size.width + 0.5), v0 + (v1 - v0) * (y / size.height + 0.5)] }),
    };
  });
}

function bend(w, h, r, [u0, v0, u1, v1]) {
  const m = new Mesher(), steps = Math.max(2, Math.ceil(w / r / 0.35)), span = w / r;
  const R = r / Math.cos(span / steps / 2); // the middle of each facet lies on r, so no facet dips into the post
  for (let i = 0; i <= steps; i++) {
    const t = i / steps, a = (t - 0.5) * span, x = Math.sin(a), z = Math.cos(a);
    m.vertex([x * R, -h / 2, z * R], [x, 0, z], [u0 + (u1 - u0) * t, v0]);
    m.vertex([x * R, h / 2, z * R], [x, 0, z], [u0 + (u1 - u0) * t, v1]);
    if (i) { const k = i * 2; m.index.push(k - 2, k, k + 1, k - 2, k + 1, k - 1); }
  }
  return m.build();
}
