// Where the two streets are closed to walkers, a few steps from the square, by what somebody left there: a rope with a lantern across Main Street,
// and in South Lane the cart of whoever sweeps the leaves. Both leave the view open.
import { Matrix4 } from 'three/webgpu';
import { linear } from '../../geometry/colour.js';
import { box, tube, turned } from '../../geometry/shapes.js';
import { once } from '../../world/facades/once.js';
import { Sculpt } from '../../world/facades/sculpt.js';
import { PAVING, relief, STREETS } from '../plan.js';
import { hangingLantern } from '../houses/things.js';

const ROPE = { tint: [0.62, 0.52, 0.38], grime: 0.12 }, OAK = [0.62, 0.6, 0.54], GREEN = linear('#5c7462').map((v) => v * 0.9);

/** A rope that hangs through by `sag` between two points. */
function rope(b, [x0, y0, z0], [x1, y1, z1], sag, thick = 0.013) {
  const points = Array.from({ length: 13 }, (_, i) => { const t = i / 12; return [x0 + (x1 - x0) * t, y0 + (y1 - y0) * t - sag * 4 * t * (1 - t), z0 + (z1 - z0) * t]; });
  b.add('fabric', tube(points, thick, { sides: 6 }), ROPE);
}

function mainStreet({ batch: b, fine }) {
  const [x0, north, , south] = STREETS.main, x = x0 + 0.1, posts = [-1.45, 1.45], iron = { tint: linear('#27332f'), grime: 0.2 }, y = (z) => PAVING + relief(x, z) - 0.015;
  for (const z of posts) {
    b.add('metal_painted', turned([[0.1, 0], [0.1, 0.04], [0.075, 0.07], [0.06, 0.12], [0.05, 0.94], [0.066, 0.96], [0.066, 1.0], [0.05, 1.02], [0.062, 1.07], [0.05, 1.125], [0.02, 1.155], [0, 1.16]], 16), { x, y: y(z), z, ...iron });
    b.add('fabric', turned([[0.052, 0.905], [0.069, 0.917], [0.069, 0.945], [0.052, 0.957]], 12), { x, y: y(z), z, ...ROPE });
  }
  rope(b, [x, y(north) + 1.05, north + 0.02], [x, y(-1.45) + 0.93, -1.45], 0.3);
  rope(b, [x, y(1.45) + 0.93, 1.45], [x, y(south) + 1.05, south - 0.02], 0.2);
  rope(b, [x, y(-1.45) + 0.93, -1.45], [x, y(1.45) + 0.93, 1.45], 0.14);
  for (const z of [north + 0.015, south - 0.015]) b.add('iron', tube(Array.from({ length: 10 }, (_, i) => [Math.sin((i / 10) * 6.283) * 0.035, Math.cos((i / 10) * 6.283) * 0.035, 0]), 0.006, { sides: 5, closed: true }), { x, y: y(z) + 1.05, z, tint: [2, 2, 2] });
  hangingLantern(b, fine, { x, y: y(0) + 0.79, z: 0, drop: 0.09, s: 1.0, tint: [0.9, 0.8, 0.66] });
}

const wheel = () => once('town cart wheel', () => {
  const m = new Sculpt(), n = 12, R = 0.4;
  for (let i = 0; i < n; i++) { const a = (i / n) * 2 * Math.PI, b = ((i + 1) / n) * 2 * Math.PI, at = (q, t) => [0, Math.cos(t) * q, Math.sin(t) * q]; m.bar(at(0.05, a), at(R - 0.02, a), 0.028, 0.034); m.bar(at(R, a), at(R, b), 0.05, 0.05); }
  return m.build();
});

function southLane({ batch: b }) {
  const at = { x: 0.35, z: STREETS.lane[3] + 0.35, ry: -0.16 }, y = PAVING + relief(at.x, at.z) - 0.01, c = b.at({ x: at.x, y, z: at.z, ry: at.ry }), body = new Sculpt(), wood = { tint: OAK, grime: 0.24 };
  // The box of the cart stands level: the wheels in its middle, a leg at the front.
  for (let i = 0; i < 6; i++) body.slab(-0.75 + i * 0.25 + 0.003, -0.5 + i * 0.25 - 0.003, 0.5, 0.525, -0.42, 0.42, 0.004, 'lrbtu');
  for (const s of [-1, 1]) for (let k = 0; k < 3; k++) body.slab(-0.76, 0.76, 0.535 + k * 0.115, 0.64 + k * 0.115, s * 0.42 - 0.011, s * 0.42 + 0.011, 0.004, 'lrbtu');
  for (const s of [-1, 1]) for (let k = 0; k < 3; k++) body.slab(s * 0.75 - 0.011, s * 0.75 + 0.011, 0.535 + k * 0.115, 0.64 + k * 0.115, -0.41, 0.41, 0.004, 'lrbtu');
  for (const x of [-0.72, 0, 0.72]) for (const s of [-1, 1]) body.slab(x - 0.025, x + 0.025, 0.46, 0.9, s * 0.445 - 0.014, s * 0.445 + 0.014, 0.004, 'lrbtu');
  for (const s of [-1, 1]) body.bar([-0.72, 0.475, s * 0.36], [1.72, 0.56, s * 0.3], 0.045, 0.055);
  body.bar([1.66, 0.557, -0.34], [1.66, 0.557, 0.34], 0.036, 0.036); body.bar([0.68, 0, 0.3], [0.68, 0.49, 0.3], 0.036, 0.036); body.bar([0.68, 0, -0.3], [0.68, 0.49, -0.3], 0.036, 0.036);
  c.add('wood_painted', body.build(), { tint: GREEN, grime: 0.3 });
  c.add('iron', tube([[0, 0.42, -0.6], [0, 0.42, 0.6]], 0.016, { sides: 7 }), { tint: [1.6, 1.5, 1.4] });
  for (const s of [-1, 1]) {
    c.add('wood_varnished', wheel(), { y: 0.42, z: s * 0.54, ry: Math.PI / 2, ...wood });
    c.add('iron', turned([[0.426, -0.024], [0.432, -0.024], [0.432, 0.024], [0.426, 0.024]], 28), { y: 0.42, z: s * 0.54, rx: Math.PI / 2, tint: [1.5, 1.35, 1.2], grime: 0.5 });
    c.add('wood_varnished', turned([[0, -0.07], [0.036, -0.07], [0.058, -0.03], [0.058, 0.03], [0.036, 0.07], [0, 0.07]], 12), { y: 0.42, z: s * 0.54, rx: Math.PI / 2, ...wood });
  }
  c.add('soil', new Sculpt().slab(-0.73, 0.73, 0.52, 0.78, -0.4, 0.4, 0.05, 'lrbt').build(), { tint: linear('#8a5a22').map((v) => v * 1.4), grime: 0.1 });
  // Below the swept leaves lie more leaves.
  const pile = turned([[0, 0.27], [0.2, 0.25], [0.42, 0.18], [0.6, 0.08], [0.72, -0.02]].reverse(), 18), under = { tint: linear('#8a5a22').map((v) => v * 1.4), grime: 0.1 }, swept = { x: -1.85, z: at.z + 0.4 }, foot = PAVING + relief(swept.x, swept.z) - 0.01;
  b.add('soil', pile, { ...swept, y: foot - 0.02, sz: 0.74, ...under });
  // The besom leans on the cart, the shovel stands in the leaves.
  const broom = c.at({ x: -0.9, y: 0.03, z: 0.62, rx: -0.3, rz: 0.16 }), twigs = new Sculpt();
  broom.add('wood_varnished', tube([[0, 0.34, 0], [0.006, 0.9, 0], [0, 1.62, 0]], 0.0135, { sides: 7 }), { tint: [0.72, 0.68, 0.6], grime: 0.15 });
  for (let i = 0; i < 34; i++) { const a = i * 2.4, q = 0.012 + 0.03 * Math.sqrt(i / 34), w = 0.055 + 0.075 * Math.sqrt(i / 34); twigs.bar([Math.sin(a) * q, 0.5, Math.cos(a) * q], [Math.sin(a) * w, (i % 5) * 0.012, Math.cos(a) * w], 0.006, 0.006); }
  broom.add('wood_varnished', twigs.build(), { tint: [0.4, 0.32, 0.24], grime: 0.1 });
  for (const h of [0.36, 0.42]) broom.add('fabric', turned([[0.038, -0.008], [0.046, 0], [0.038, 0.008]], 10), { y: h, tint: [0.5, 0.42, 0.3] });
  // A rope from the handle to the wall of the lane, and one on the other side.
  const e = Math.cos(at.ry), f = Math.sin(at.ry), world = (u, h, v) => [at.x + u * e + v * f, y + h, at.z - u * f + v * e];
  rope(b, world(1.66, 0.56, 0), [2.98, y + 0.9, at.z + 0.5], 0.16, 0.011);
  rope(b, world(-0.74, 0.8, 0), [-2.98, y + 0.95, at.z - 0.35], 0.22, 0.011);
  b.add('iron', box(0.03, 0.09, 0.09, { bevel: 0.006 }), { x: 2.985, y: y + 0.86, z: at.z + 0.5, tint: [2, 2, 2] }); b.add('iron', box(0.03, 0.09, 0.09, { bevel: 0.006 }), { x: -2.985, y: y + 0.91, z: at.z - 0.35, tint: [2, 2, 2] });
  return [{ x: world(0, 0, 0)[0], y: y + 0.77, z: world(0, 0, 0)[2], rx: 0.68, rz: 0.36, h: 0.22, leaves: 420 }, { ...swept, y: foot, rx: 0.8, rz: 0.6, h: 0.27, leaves: 460 }];
}

/** @returns {{obstacles: object[], heaps: object[]}} heaps are for whoever lays the leaves. */
export function closeStreets(ctx) {
  const { main, lane } = STREETS, print = (x, z, w, d, top) => ({ matrix: new Matrix4().makeTranslation(x, PAVING, z), w, d, top });
  mainStreet(ctx);
  return { heaps: southLane(ctx), obstacles: [print(main[0] + 0.1, 0, 0.24, main[3] - main[1], 1.0), print(0, lane[3] + 0.35, 6, 1.1, 0.95)] };
}
