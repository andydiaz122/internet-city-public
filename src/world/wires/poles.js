// What the wires hang on: a timber pole on the roof with its arms, irons and porcelain. And the birds that sit on wires everywhere.
import { BufferAttribute, IcosahedronGeometry, Matrix4, Vector3 } from 'three/webgpu';
import { Batch } from '../../geometry/batch.js';
import { linear, scaleTint } from '../../geometry/colour.js';
import { random } from '../../geometry/random.js';
import { box, tube, turned } from '../../geometry/shapes.js';
import { armOf, heightOf } from './net.js';

const TIMBER = ['#6a5a49', '#5d5146', '#75675a', '#54483c'].map(linear), IRON = linear('#34322f'), PORCELAIN = linear('#f1efe6'), GLASS = linear('#7fb3a4');
const FOOT = -2.6; // metres below the crest of the house, where nobody sees that it goes on

// All of them are built once and placed often.
const bell = turned([[0.012, -0.05], [0.014, 0.03], [0.05, 0.045], [0.036, 0.085], [0.024, 0.13], [0.03, 0.17], [0, 0.192]], 6); // over a hundred of them, and nobody comes nearer than the street
const armLong = (long) => box(long, 0.105, 0.085, { bevel: 0.01 }), ARMS = { false: armLong(2), true: armLong(3.2) };
const brace = box(0.62, 0.035, 0.012), cap = turned([[0.09, 0], [0.095, 0.02], [0.03, 0.075], [0, 0.08]], 8), ball = turned([[0, 0], [0.09, 0.05], [0.11, 0.12], [0.07, 0.2], [0, 0.22]], 8);
const shaft = (high) => tube([[0, FOOT, 0], [0, high, 0]], [0.1, 0.075], { sides: 9 });
const stay = tube([[0, 0, 0], [0, -1.9, -1.15]], 0.02, { sides: 5 });

/** Four legs that lean towards each other, and iron laced between them. */
function mast(batch, high) {
  const leg = (y) => 0.46 - 0.2 * ((y - FOOT) / (high - FOOT)), step = 0.62, bar = (a, b, r, sides = 5) => batch.add('metal_painted', tube([a, b], r, { sides, caps: false }), { tint: IRON, grime: 0.35 });
  const corner = (i, y) => [leg(y) * (i % 3 ? 1 : -1), y, leg(y) * (i < 2 ? 1 : -1)];
  for (let i = 0; i < 4; i++) {
    bar(corner(i, FOOT), corner(i, high), 0.035);
    for (let y = -0.9, n = 0; y + step < high; y += step, n++) { const a = (i + n) % 2 ? i : (i + 1) % 4, b = (i + n) % 2 ? (i + 1) % 4 : i; bar(corner(a, y), corner(b, y + step), 0.016, 4); if (n % 2) bar(corner(i, y), corner((i + 1) % 4, y), 0.016, 4); }
  }
  bar([0, high - 0.1, 0], [0, high + 0.9, 0], 0.03);
  batch.add('metal_painted', ball, { y: high + 0.86, tint: PORCELAIN, grime: 0.1 });
}

/** @param {Batch} batch  @param pole of net.js */
export function buildPole(batch, pole) {
  const r = random(`timber-${pole.lot.id}`), wood = scaleTint(r.pick(TIMBER), r.range(0.85, 1.15)), { x, y, z } = pole.at, b = batch.at({ x, y, z });
  const tops = Object.entries(pole.used).flatMap(([kind, lanes]) => [...new Set([...lanes].map((l) => armOf(pole, l)))].map((n) => ({ kind, y: heightOf(pole, kind, n), lanes: [...lanes].filter((l) => armOf(pole, l) === n).length })));
  const top = Math.max(...tops.map((a) => a.y)) + 0.42, turnOf = (axis) => Math.atan2(-axis.z, axis.x);
  if (pole.mast) mast(b, top); else {
    b.add('wood_painted', shaft(top), { ry: r.range(0, 6), tint: wood, grime: 0.35 });
    b.add('metal_painted', cap, { y: top, tint: IRON, grime: 0.3 });
    const front = Math.atan2(pole.lot.matrix.elements[8], pole.lot.matrix.elements[10]);
    for (const s of [-1, 1]) b.add('metal_painted', stay, { y: 0.75, ry: front + s * 0.55, tint: IRON, grime: 0.35 }); // two irons hold it from behind
  }
  for (const { kind, y: at, lanes } of tops) {
    const place = b.at({ y: at, ry: turnOf(pole.axes[kind]) }), glass = r.chance(0.25), z = pole.mast ? 0.36 : 0.11;
    for (const side of pole.mast ? [-1, 1] : [1]) place.add('wood_painted', ARMS[pole.mast], { z: side * z, tint: scaleTint(wood, r.range(0.9, 1.2)), grime: 0.3 });
    if (!pole.mast) for (const s of [-1, 1]) place.add('metal_painted', brace, { x: s * 0.27, y: -0.2, z: 0.16, rz: s * 0.78, tint: IRON, grime: 0.35 });
    for (const pin of pole.places) if (Math.abs(pin) < 0.5 || lanes > 2 || r.chance(0.6)) place.add('metal_painted', bell, { x: pin, y: 0.03, z: pole.mast ? 0 : z, tint: glass ? GLASS : PORCELAIN, grime: r.range(0.02, 0.2) });
  }
}

// ---- birds ----
const starling = (() => {
  const body = new IcosahedronGeometry(1, 1), p = body.attributes.position;
  // A drop: round in front, drawn out to the tail, with a head on top of the front.
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), back = Math.max(0, -z);
    p.setXYZ(i, x * (0.042 - back * 0.03), y * (0.05 - back * 0.036) + back * 0.004, z < 0 ? z * 0.13 : z * 0.055);
  }
  body.computeVertexNormals();
  const head = new IcosahedronGeometry(0.03, 1).translate(0, 0.055, 0.042), beak = turned([[0.008, 0], [0, 0.03]], 4).rotateX(Math.PI / 2).translate(0, 0.053, 0.068);
  return [body, head, beak].map((g) => { if (!g.attributes.uv) g.setAttribute('uv', new BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2)); return g; });
})();
const FEATHERS = ['#17161a', '#1d1b1c', '#221f20'].map(linear);

/** Some birds side by side on a span that hangs through `points`. They keep a wing's width between them and all face more or less one way. */
export function perch(batch, points, seed) {
  const r = random(seed), lengths = [0], up = new Vector3(0, 1, 0);
  for (let i = 1; i < points.length; i++) lengths.push(lengths[i - 1] + points[i].distanceTo(points[i - 1]));
  const total = lengths.at(-1), side = r.pick([-1, 1]), at = new Vector3(), way = new Vector3();
  let s = total * r.range(0.2, 0.55);
  for (let n = r.int(3, 9); n > 0 && s < total * 0.85; n--, s += r.chance(0.2) ? r.range(0.5, 1.6) : r.range(0.15, 0.27)) {
    const i = Math.max(1, lengths.findIndex((l) => l >= s)), t = (s - lengths[i - 1]) / (lengths[i] - lengths[i - 1]);
    at.copy(points[i - 1]).lerp(points[i], t);
    way.copy(points[i]).sub(points[i - 1]).setY(0).normalize();
    const facing = new Matrix4().makeBasis(way.clone().multiplyScalar(-side), up, new Vector3(way.z * side, 0, -way.x * side).negate()).setPosition(at.x, at.y + 0.052, at.z);
    const bird = batch.at(facing).at({ ry: r.range(-0.5, 0.5), rx: -r.range(0.45, 0.8), s: r.range(0.95, 1.2) }), tint = r.pick(FEATHERS);
    for (const g of starling) bird.add('metal_painted', g, { tint, grime: 0 });
  }
}
