// Lamps for rooms. Each puts its shape into a batch and returns what it does for the light of the room (src/engine/light/rooms.js):
//   lamps.push(pendant(b.at({ x, y, z }), { cord: 1.1 }));       the origin is the open end of the shade
// Needs `lamp_glow`, `drink_glass` and `china` (src/town/rooms/bar/materials.js).
import { Vector3 } from 'three/webgpu';
import { linear } from '../../geometry/colour.js';
import { Mesher, tube, turned } from '../../geometry/shapes.js';
import { curve } from './shapes.js';

export const WARM = [1, 0.68, 0.39], DARK = linear('#23211f'), BRASS = [1.1, 0.98, 0.72];
const world = (at, x = 0, y = 0, z = 0) => { const v = new Vector3(x, y, z); return (at.origin ? v.applyMatrix4(at.origin) : v).toArray(); };
const way = (at, x, y, z) => { const v = new Vector3(x, y, z); return (at.origin ? v.transformDirection(at.origin) : v.normalize()).toArray(); };
export const light = (at, [x, y, z], strength, { size = 0.05, along = null, edge, hue = WARM } = {}) => ({ at: world(at, x, y, z), colour: hue.map((c) => c * strength), size, ...(along && { along: way(at, ...along), edge }) });

/** A shade whose light grows toward the bulb. profile: [radius, height] from the open end up; `hot` is the height of the bulb. */
export function shining(profile, hot, wide, sides = 28, inward = false) {
  const g = turned(inward ? [...profile].reverse() : profile, sides), { position: p } = g.attributes, m = new Mesher();
  for (let i = 0; i < p.count; i++) m.vertex([p.getX(i), p.getY(i), p.getZ(i)], [g.attributes.normal.getX(i), g.attributes.normal.getY(i), g.attributes.normal.getZ(i)], [0, 0]);
  m.index = [...g.index.array];
  const out = m.build(), colour = new Float32Array(p.count * 4);
  for (let i = 0; i < p.count; i++) { const k = 0.34 + 0.66 * Math.exp(-(((p.getY(i) - hot) / wide) ** 2)); colour.set([k, k * (0.88 + 0.12 * k), k * (0.74 + 0.26 * k), 0], i * 4); }
  out.setAttribute('color', new (p.constructor)(colour, 4));
  return out;
}

/** An enamelled shade on a cord, open below. cord: metres up to the ceiling; r: of the open end; strength: see `light` */
export function pendant(at, { cord = 1, r = 0.21, tint = linear('#1d3a30'), strength = 2.6, edge = [0.1, 0.5] } = {}) {
  const k = r / 0.21, out = [[0.21, 0], [0.2135, 0.004], [0.206, 0.012], [0.196, 0.046], [0.155, 0.092], [0.092, 0.122], [0.046, 0.136], [0.04, 0.178], [0.022, 0.196], [0.0001, 0.2]].map(([a, y]) => [a * k, y * k]);
  at.add('china', turned(out, 34), { tint, grime: 0.1 });
  at.add('lamp_glow', shining([[0.207, 0.001], [0.193, 0.046], [0.152, 0.089], [0.09, 0.118], [0.0001, 0.126]].map(([a, y]) => [a * k, y * k]), 0.1 * k, 0.045 * k, 30, true), { tint: [1, 0.72, 0.4], grime: 0.06 });
  at.add('lamp_glow', turned([[0.0001, 0.022], [0.021, 0.03], [0.03, 0.05], [0.027, 0.072], [0.014, 0.1]].map(([a, y]) => [a, y * k]), 14), { tint: [1, 0.78, 0.48], grime: 0.9 });
  at.add('brass', turned([[0.013, 0.195 * k], [0.014, 0.235 * k], [0.005, 0.25 * k]], 10), { tint: BRASS, grime: 0.2 });
  at.add('iron', tube([[0, 0.24 * k, 0], [0, cord, 0]], 0.0032, { sides: 5, caps: false }), { tint: DARK });
  at.add('brass', turned([[0.045, cord], [0.045, cord - 0.008], [0.012, cord - 0.03], [0.0001, cord - 0.032]].reverse(), 16), { tint: BRASS, grime: 0.3 });
  return light(at, [0, 0.055 * k, 0], strength, { size: r * 0.62, along: [0, -1, 0], edge });
}

/** A cloth shade on a brass arm. The arm comes out of the wall behind (-z). */
export function wallLamp(at, { strength = 0.7, tint = [1, 0.62, 0.3] } = {}) {
  at.add('brass', turned([[0.0001, 0.014], [0.03, 0.012], [0.045, 0.004], [0.047, 0]].reverse(), 18), { z: -0.17, rx: Math.PI / 2, tint: BRASS, grime: 0.25 });
  at.add('brass', tube(curve([[0, 0, -0.165], [0, -0.035, -0.1], [0, -0.045, -0.04], [0, -0.005, 0], [0, 0.03, 0]], 5), 0.006, { sides: 7 }), { tint: BRASS, grime: 0.2 });
  at.add('lamp_glow', shining([[0.086, 0.015], [0.074, 0.09], [0.056, 0.165]], 0.085, 0.055, 26), { tint, grime: 0.13 });
  at.add('lamp_glow', shining([[0.084, 0.0155], [0.072, 0.09], [0.054, 0.1645]], 0.085, 0.05, 26, true), { tint: [1, 0.8, 0.52], grime: 0.2 });
  for (const [r, y] of [[0.087, 0.0145], [0.057, 0.1655]]) at.add('fabric', tube(Array.from({ length: 24 }, (_, i) => { const a = (i / 24) * 6.2832; return [Math.cos(a) * r, y, Math.sin(a) * r]; }), 0.0022, { sides: 5, closed: true }), { tint: linear('#7a5a34'), grime: 0.2 });
  return light(at, [0, 0.09, 0], strength, { size: 0.085 });
}

/** A small lamp with a foot, as on a piano. `reach` is where its shade hangs, before the foot. */
export function deskLamp(at, { strength = 0.75, tint = [0.018, 0.115, 0.036] } = {}) {
  at.add('brass', turned([[0.0001, 0.024], [0.018, 0.022], [0.03, 0.012], [0.068, 0.008], [0.072, 0]].reverse(), 24), { tint: BRASS, grime: 0.15 });
  at.add('brass', tube(curve([[0, 0.02, 0], [0, 0.17, -0.004], [0, 0.265, 0.03], [0, 0.29, 0.09]], 5), 0.0058, { sides: 8 }), { tint: BRASS, grime: 0.12 });
  // a trough of green glass, wider than deep, white inside
  const shade = at.at({ y: 0.235, z: 0.095 }), roof = curve([[0.054, 0, 0], [0.056, 0.012, 0], [0.052, 0.034, 0], [0.038, 0.057, 0], [0.018, 0.069, 0], [0.0001, 0.072, 0]], 3).map(([r, y]) => [Math.max(0.0001, r), y]);
  shade.add('lamp_glow', shining(roof, 0.006, 0.026, 40), { sx: 2.35, tint, grime: 0.06 });
  shade.add('lamp_glow', shining(roof.map(([r, y]) => [r * 0.95, y * 0.95]), 0.02, 0.05, 32, true), { sx: 2.35, tint: [1, 0.84, 0.56], grime: 0.1 });
  shade.add('lamp_glow', tube([[-0.06, 0.022, 0], [0.06, 0.022, 0]], 0.0125, { sides: 8 }), { tint: [1, 0.8, 0.5], grime: 0.8 });
  return light(shade, [0, 0.01, 0], strength, { size: 0.085, along: [0, -1, 0], edge: [-0.05, 0.45] });
}

/** A light in a thick little glass. The flame is not in it: it moves. @returns the light, and where the flame stands */
export function candle(at, { strength = 0.11, tint = linear('#c2502a') } = {}) {
  at.add('drink_glass', turned([[0.0001, 0], [0.031, 0], [0.034, 0.006], [0.037, 0.034], [0.034, 0.066], [0.036, 0.074], [0.033, 0.0745], [0.031, 0.066], [0.0335, 0.036], [0.029, 0.01]], 22), { tint, grime: 0.24 });
  at.add('lamp_glow', turned([[0.0001, 0.007], [0.0275, 0.008], [0.0305, 0.03], [0.014, 0.0295], [0.0001, 0.027]], 18), { tint: [1, 0.52, 0.2], grime: 0.075 });
  return { ...light(at, [0, 0.055, 0], strength, { size: 0.03, hue: [1, 0.5, 0.18] }), flame: world(at, 0, 0.031, 0) };
}
/** What is left of a candle, without a glass, on an arm or in a bottle. @returns as `candle` */
export function bareCandle(at, { strength = 0.16, high = 0.05 } = {}) {
  at.add('lamp_glow', turned([[0.0095, 0], [0.0098, high * 0.6], [0.0088, high * 0.94], [0.006, high], [0.0001, high - 0.003]], 12), { tint: [1, 0.7, 0.4], grime: 0.05 });
  return { ...light(at, [0, high + 0.02, 0], strength, { size: 0.1, hue: [1, 0.55, 0.22] }), flame: world(at, 0, high + 0.001, 0) };
}
/** One flame, its foot at the origin. */
export const FLAME = [[0.0001, 0], [0.0032, 0.004], [0.0045, 0.0095], [0.0034, 0.018], [0.0014, 0.026], [0.0001, 0.031]];
