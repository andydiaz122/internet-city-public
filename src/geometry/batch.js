// Gathers thousands of small parts and merges them into one mesh per material.
//   const batch = new Batch();
//   const house = batch.at(matrix);                      // everything added to `house` is placed by `matrix`
//   house.add('limestone', box(1, .2, .3), { x: 0, y: 3, z: .1, tint: [1, .98, .94], grime: .2 });
//   scene.add(batch.build(materials));
import { BufferAttribute, BufferGeometry, Euler, Group, Matrix3, Matrix4, Mesh, Quaternion, Vector3 } from 'three/webgpu';

const position = new Vector3(), rotation = new Quaternion(), scale = new Vector3(), euler = new Euler();
const NEUTRAL = [1, 1, 1];

export function placement({ x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1, s = 1 } = {}) {
  return new Matrix4().compose(position.set(x, y, z), rotation.setFromEuler(euler.set(rx, ry, rz, 'YXZ')), scale.set(sx * s, sy * s, sz * s));
}

export class Batch {
  constructor() { this.parts = new Map(); this.origin = null; }

  /** The same batch seen from another place: parts added through it are moved by `matrix` (or {x,y,z,ry,...}). */
  at(matrix) {
    const view = Object.create(Batch.prototype);
    const m = matrix.isMatrix4 ? matrix : placement(matrix);
    view.parts = this.parts;
    view.origin = this.origin ? this.origin.clone().multiply(m) : m.clone();
    return view;
  }

  /** @param {string} material name in the material library
   *  @param {BufferGeometry} geometry position, normal, uv in metres; an optional float 'color' attribute varies tint
   *                    inside the part: rgb multiplies `tint` (1 = unchanged), a 4th value adds grime
   *  @param {object} o x,y,z,rx,ry,rz,sx,sy,sz,s or matrix; tint = linear [r,g,b] that multiplies the surface colour
   *                    (1 = unchanged, at most 2; use linear('#hex') for paint); grime 0..1 adds dirt;
   *                    extra {name: number[4]} constant vec4 attribute for special materials */
  add(material, geometry, o = {}) {
    let matrix = o.matrix || placement(o);
    if (this.origin) matrix = this.origin.clone().multiply(matrix);
    if (!this.parts.has(material)) this.parts.set(material, []);
    this.parts.get(material).push({ geometry, matrix, tint: o.tint || NEUTRAL, grime: o.grime || 0, extra: o.extra || null });
    return this;
  }

  get triangles() {
    let n = 0;
    for (const list of this.parts.values()) for (const { geometry: g } of list) n += (g.index ? g.index.count : g.attributes.position.count) / 3;
    return n;
  }

  build(materials, { castShadow = true, receiveShadow = true, name = 'batch' } = {}) {
    const group = new Group();
    group.name = name;
    for (const [material, list] of this.parts) {
      const mesh = new Mesh(mergeParts(list), materials.get(material));
      mesh.name = `${name}:${material}`;
      mesh.castShadow = castShadow && mesh.material.userData.castShadow !== false;
      mesh.receiveShadow = receiveShadow;
      mesh.matrixAutoUpdate = false;
      group.add(mesh);
    }
    return group;
  }
}

/** Merge placed parts into one geometry: position, normal, uv, color (rgb = sqrt(tint / 2), a = grime) and any extra vec4s.
 *  The square root keeps dark paints precise in 8 bits; library.js undoes it. Millions of points pass through here before the
 *  first picture, hence the plain loops. */
export function mergeParts(list) {
  let vertices = 0, indices = 0;
  const extras = new Set();
  for (const { geometry: g, extra } of list) {
    vertices += g.attributes.position.count;
    indices += g.index ? g.index.count : g.attributes.position.count;
    if (extra) Object.keys(extra).forEach((k) => extras.add(k));
  }
  const P = new Float32Array(vertices * 3), N = new Float32Array(vertices * 3), U = new Float32Array(vertices * 2), C = new Uint8Array(vertices * 4);
  const I = new Uint32Array(indices);
  const E = Object.fromEntries([...extras].map((k) => [k, new Float32Array(vertices * 4)]));
  const n3 = new Matrix3();
  let at = 0, ia = 0;
  for (const { geometry: g, matrix, tint, grime, extra } of list) {
    const { position: p, normal: n, uv, color } = g.attributes, { count } = p;
    placePoints(numbers(p), matrix.elements, P, at * 3);
    if (n) turnNormals(numbers(n), n3.getNormalMatrix(matrix).elements, N, at * 3);
    if (uv) U.set(numbers(uv), at * 2);
    if (color) paint(numbers(color), color.itemSize, tint, grime, C, at * 4);
    else fill(C, at, count, [tone(tint[0]), tone(tint[1]), tone(tint[2]), byte(1 - (1 - grime))]);
    if (extra) for (const k in extra) fill(E[k], at, count, extra[k]);
    ia = copyFaces(g.index?.array, count, at, matrix.determinant() < 0, I, ia);
    at += count;
  }
  const out = new BufferGeometry();
  out.setAttribute('position', new BufferAttribute(P, 3));
  out.setAttribute('normal', new BufferAttribute(N, 3));
  out.setAttribute('uv', new BufferAttribute(U, 2));
  out.setAttribute('color', new BufferAttribute(C, 4, true));
  for (const k in E) out.setAttribute(k, new BufferAttribute(E[k], 4));
  out.setIndex(new BufferAttribute(I, 1));
  out.computeBoundingSphere();
  out.computeBoundingBox();
  return out;
}

/** The plain numbers of an attribute, also when a model file has packed them with others or as whole numbers. */
function numbers(attribute) {
  const { count, itemSize, array } = attribute;
  if (!attribute.isInterleavedBufferAttribute && !attribute.normalized) return array.length === count * itemSize ? array : array.subarray(0, count * itemSize);
  const out = new Float64Array(count * itemSize);
  for (let i = 0, o = 0; i < count; i++) for (let k = 0; k < itemSize; k++) out[o++] = attribute.getComponent(i, k);
  return out;
}

function placePoints(from, e, to, o) {
  const [a, b, c, , d, f, g, , h, i, j, , k, l, m] = e;
  for (let n = 0; n < from.length; n += 3, o += 3) {
    const x = from[n], y = from[n + 1], z = from[n + 2];
    to[o] = a * x + d * y + h * z + k;
    to[o + 1] = b * x + f * y + i * z + l;
    to[o + 2] = c * x + g * y + j * z + m;
  }
}

function turnNormals(from, e, to, o) {
  const [a, b, c, d, f, g, h, i, j] = e;
  for (let n = 0; n < from.length; n += 3, o += 3) {
    const x = from[n], y = from[n + 1], z = from[n + 2];
    const u = a * x + d * y + h * z, v = b * x + f * y + i * z, w = c * x + g * y + j * z;
    const shorter = 1 / (Math.sqrt(u * u + v * v + w * w) || 1);
    to[o] = u * shorter; to[o + 1] = v * shorter; to[o + 2] = w * shorter;
  }
}

function paint(from, size, tint, grime, to, o) {
  for (let n = 0; n < from.length; n += size, o += 4) {
    to[o] = tone(tint[0] * from[n]); to[o + 1] = tone(tint[1] * from[n + 1]); to[o + 2] = tone(tint[2] * from[n + 2]);
    to[o + 3] = byte(1 - (1 - grime) * (1 - (size > 3 ? from[n + 3] : 0)));
  }
}

/** The same four numbers for `count` points: written once, then doubled by copying. */
function fill(to, at, count, four) {
  const start = at * 4, all = count * 4;
  to.set(four, start);
  for (let done = 4; done < all; done *= 2) to.copyWithin(start + done, start, start + Math.min(done, all - done));
}

/** A mirrored part is turned inside out again. */
function copyFaces(index, count, at, flip, to, o) {
  const second = flip ? 2 : 1, third = flip ? 1 : 2, all = index ? index.length : count;
  for (let i = 0; i < all; i += 3, o += 3) {
    to[o] = at + (index ? index[i] : i); to[o + 1] = at + (index ? index[i + second] : i + second); to[o + 2] = at + (index ? index[i + third] : i + third);
  }
  return o;
}

const tone = (x) => byte(Math.sqrt(Math.max(0, x) / 2));
const byte = (x) => Math.max(0, Math.min(255, Math.round(x * 255)));
