// A city bicycle: upright, heavy, a little worn. Forward is +z, the wheels stand on y = 0 and the middle lies between them.
// Frame and steering are two things, so that a parked bicycle can let its front wheel fall to one side.
import { Matrix4, Vector3 } from 'three/webgpu';
import { box, tube, turned } from '../../geometry/shapes.js';
import { linear } from '../../geometry/colour.js';
import { LAMP_RED } from './carBody.js';
import { pair } from './prefab.js';
import { arc, curve, lengthwise, sheet, slab, spread } from './sheet.js';
import { buildSpokedWheel } from './wheels.js';

export const RADIUS = 0.34, AXLE = { rear: -0.51, front: 0.55 }, CRANK = [0, 0.285, -0.07];
const R = RADIUS, SEAT = [0, 0.76, -0.235], HEAD = { low: [0, 0.655, 0.372], top: [0, 0.865, 0.309] };
export const BRIGHT = { tint: [0.8, 0.79, 0.76], grime: 0.3 }, BLACK_PART = linear('#1a1918');

/** Turns whatever is added about the head tube, as a rider would. */
export function steered(angle) {
  const p = new Vector3(...HEAD.low), axis = new Vector3(...HEAD.top).sub(p).normalize();
  return new Matrix4().makeTranslation(p).multiply(new Matrix4().makeRotationAxis(axis, angle)).multiply(new Matrix4().makeTranslation(p.negate()));
}

/** Curved plate over a wheel; from and to are angles, 0 = forward, PI / 2 = up. */
export function mudguard(b, [x, y, z], radius, from, to, { half = 0.028, plain = false, ...place } = {}) {
  const shape = (u, t) => {
    const q = radius - 0.016 * u * u - 0.02 * Math.max(0, Math.abs(u) - 1);
    return [x + Math.sign(u) * Math.min(1, Math.abs(u)) * half, y + Math.sin(t) * q, z + Math.cos(t) * q];
  };
  const turns = spread(to, from, plain ? 9 : 15);
  b.add('car_paint', sheet(shape, plain ? [1.7, 0.9, -0.9, -1.7] : [1.7, 1, 0.45, -0.45, -1, -1.7], turns), { slot: 'body', ...place });
  if (!plain) b.add('rubber', sheet((u, t) => { const p = shape(u, t); return [p[0], p[1] - Math.sin(t) * 0.003, p[2] - Math.cos(t) * 0.003]; }, [1.7, 0, -1.7],
    turns, { flip: true }), { tint: BLACK_PART });
}

export function saddle(b, place, tint = linear('#2a2320')) {
  const half = curve([[0, 0.055], [0.08, 0.086], [0.3, 0.083], [0.55, 0.042], [0.9, 0.021], [1, 0.01]]),
    top = curve([[0, 0.012], [0.12, 0.02], [0.5, 0.008], [0.85, 0.012], [1, 0.002]]);
  const c = b.at(place);
  const skin = (v, u) => {
    const e = Math.min(1, Math.abs(u)), skirt = 0.034 * Math.max(0, Math.abs(u) - 1);
    return [Math.sign(u) * e * half(v), top(v) - 0.012 * e ** 3 - skirt, -0.12 + v * 0.27];
  };
  c.add('rubber', sheet(skin, spread(1, 0, 7), [-2, -1, -0.8, 0, 0.8, 1, 2], { flip: true }), { tint, grime: 0.05 });
  for (const x of [-0.05, 0.05]) c.add('chrome', turned([[0.015, -0.062], [0.015, -0.016]], 7), { x, z: -0.075, ...BRIGHT });
  c.add('chrome', tube([[0, -0.05, -0.08], [0, -0.05, 0.02], [0, -0.02, 0.11]], 0.008, { sides: 4 }), BRIGHT);
}

/** The saddle and its post. @param hidden metres of the post inside the tube, for a saddle that is set higher and lower */
export function buildSeat(b, raised = 0, hidden = 0) {
  b.add('chrome', tube([[0, SEAT[1] - hidden, SEAT[2] + hidden * 0.34], [0, 0.905 + raised, -0.285 - raised * 0.34]], 0.0125, { sides: 6 }), BRIGHT);
  saddle(b, { y: 0.945 + raised, z: -0.3 - raised * 0.34 });
}

/** Cranks and pedals on both sides of the bottom bracket. */
export function cranks(b, [, y, z], turn) {
  b.add('chrome', tube([[-0.075, y, z], [0.075, y, z]], 0.017, { sides: 7 }), BRIGHT);
  for (const [x, a] of [[0.078, turn], [-0.078, turn + Math.PI]]) {
    const end = [x * 1.08, y + Math.sin(a) * 0.168, z + Math.cos(a) * 0.168];
    b.add('chrome', tube([[x, y, z], end], [0.012, 0.009], { sides: 5 }), BRIGHT);
    b.add('rubber', box(0.088, 0.02, 0.058), { x: end[0] + Math.sign(x) * 0.055, y: end[1], z: end[2], rx: 0.2, tint: BLACK_PART, grime: 0.15 });
  }
}

/** @param step low frame to step through instead of a crossbar
 *  @param wheel @param crank false: left out, for a bicycle on which they turn @param stand @param seat the same @param raised metres the saddle is pulled out further
 *  @param plain half as fine, for one that only stands there */
export function buildFrame(b, { step = false, wheel = true, crank = true, stand = true, seat = true, raised = 0, plain = false } = {}) {
  const both = pair(b), paint = { slot: 'body' }, pipe = (points, r, sides = 7) => b.add('car_paint', tube(points, r, { sides: plain ? 5 : sides, caps: false }), paint), few = plain ? 3 : 5;
  pipe([HEAD.low, HEAD.top], 0.019, 8); pipe([[0, 0.69, 0.358], CRANK], 0.0165); pipe([CRANK, SEAT], 0.0145);
  if (step) pipe([[0, 0.8, 0.327], [0, 0.63, 0.215], [0, 0.49, 0.06], [0, 0.45, -0.127]], 0.0145);
  else pipe([[0, 0.835, 0.317], [0, 0.752, -0.232]], 0.0135);
  both('car_paint', tube([[0.014, 0.74, -0.235], [0.056, R, AXLE.rear]], 0.0075, { sides: few, caps: false }), paint);
  both('car_paint', tube([[0.03, 0.285, -0.1], [0.05, 0.31, -0.3], [0.056, R, AXLE.rear]], 0.009, { sides: few, caps: false }), paint);
  if (seat) buildSeat(b, raised);
  if (wheel) buildSpokedWheel(b.at({ y: R, z: AXLE.rear }), { radius: R, plain });
  mudguard(b, [0, R, AXLE.rear], 0.366, 0.35, 3.5, { plain });
  both('chrome', tube([[0.05, R, AXLE.rear], [0.03, R - 0.1, AXLE.rear - 0.33]], 0.0028, { sides: 3 }), BRIGHT);
  b.add('car_paint', slab([...arc(CRANK[2], CRANK[1], 0.107, -1.7, 1.45, 8), ...arc(AXLE.rear, R, 0.05, 1.5, 4.6, 5)],
    { depth: 0.022, bevel: plain ? 0 : 0.006 }), { x: -0.052, ry: -Math.PI / 2, ...paint });
  if (crank) cranks(b, CRANK, 0.6);
  // Carrier, lamp, reflector, stand.
  both('chrome', tube([[0.062, 0.742, -0.3], [0.062, 0.742, -0.7], [0.04, 0.742, -0.73], [0, 0.742, -0.735]], 0.0055, { sides: 4 }), BRIGHT);
  both('chrome', tube([[0.062, 0.742, -0.56], [0.06, R, AXLE.rear]], 0.005, { sides: 4 }), BRIGHT);
  for (const z of [-0.36, -0.48, -0.6]) b.add('chrome', box(0.13, 0.006, 0.014), { y: 0.742, z, ...BRIGHT });
  b.add('car_paint', box(0.05, 0.062, 0.028, { bevel: 0.01 }), { y: 0.585, z: -0.806, rx: 0.55, tint: LAMP_RED });
  if (stand) b.add('chrome', tube([[0.03, 0.28, -0.13], [0.075, 0.17, -0.16], [0.15, 0.008, -0.2]], 0.008, { sides: 5 }), BRIGHT);
}

function woodenCrate(b) {
  const plank = (w, h, d, place, tone) => b.add('wood_varnished', w > h ? lengthwise(box(w, h, d)) : box(w, h, d),
    { ...place, tint: [1.15 * tone, 1.1 * tone, 1.0 * tone], grime: 0.12 });
  const W = 0.4, D = 0.29, y0 = 0.755;
  [0, 1, 2].forEach((i) => {
    const y = y0 + 0.04 + i * 0.078;
    for (const s of [1, -1]) {
      plank(W, 0.058, 0.009, { y, z: 0.555 + s * D / 2 }, [0.95, 1.08, 1][i]);
      plank(0.009, 0.058, D, { x: s * W / 2, y, z: 0.555 }, [1.05, 0.92, 1.02][i]);
    }
    plank(W - 0.02, 0.008, 0.08, { y: y0 + 0.012, z: 0.555 + (i - 1) * 0.095 }, 0.9);
  });
  for (const x of [1, -1]) for (const z of [1, -1]) plank(0.022, 0.225, 0.022,
    { x: x * (W / 2 - 0.016), y: y0 + 0.112, z: 0.555 + z * (D / 2 - 0.016) }, 0.85);
}

function wireBasket(b, wires) {
  const at = (t, h) => {
    const k = 0.82 + h * 0.18;
    return [Math.cos(t) * 0.185 * k * (1 + 0.12 * Math.cos(2 * t) ** 2), 0.75 + h * 0.225,
      0.545 + Math.sin(t) * 0.14 * k * (1 + 0.12 * Math.cos(2 * t) ** 2)];
  };
  const round = spread(0, Math.PI * 2, 14).slice(0, -1), wire = { tint: [0.33, 0.32, 0.31], grime: 0.4 };
  for (const [h, r] of [[0, 0.003], [0.33, 0.0024], [0.66, 0.0024], [1, 0.0045]]) b.add('chrome',
    tube(round.map((t) => at(t, h)), r, { sides: 3, closed: true }), wire);
  for (const t of spread(0, Math.PI * 2, wires).slice(0, -1)) b.add('chrome', tube([at(t, 0), at(t, 1)], 0.0021, { sides: 3, caps: false }), wire);
  b.add('chrome', box(0.27, 0.004, 0.2), { y: 0.752, z: 0.545, ...wire });
}

/** Fork, front wheel, bars. @param load 'crate' | 'basket' | null @param wheel false: left out @param plain as in buildFrame */
export function buildSteering(b, { load = null, wheel = true, plain = false } = {}) {
  const both = pair(b), paint = { slot: 'body' }, few = plain ? 4 : 6;
  both('car_paint', tube([[0.03, 0.665, 0.37], [0.047, 0.62, 0.385], [0.05, 0.5, 0.435], [0.05, 0.41, 0.492], [0.05, R, AXLE.front]],
    [0.014, 0.012, 0.011, 0.009, 0.007], { sides: few }), paint);
  if (wheel) buildSpokedWheel(b.at({ y: R, z: AXLE.front }), { radius: R, plain });
  mudguard(b, [0, R, AXLE.front], 0.366, 0.55, 3.55, { plain });
  both('chrome', tube([[0.05, R, AXLE.front], [0.03, R - 0.13, AXLE.front - 0.32]], 0.0028, { sides: 3 }), BRIGHT);
  b.add('chrome', tube([HEAD.top, [0, 0.97, 0.278], [0, 0.99, 0.305], [0, 0.992, 0.338]], 0.0125, { sides: few }), BRIGHT);
  const bar = [[0.3, 1.03, 0.035], [0.292, 1.026, 0.15], [0.235, 1.018, 0.258], [0.12, 1.0, 0.33], [0, 0.992, 0.34]];
  b.add('chrome', tube([...bar, ...bar.slice(0, -1).reverse().map(([x, y, z]) => [-x, y, z])], 0.011, { sides: few, caps: false }), BRIGHT);
  both('rubber', tube([[0.301, 1.031, 0.025], [0.294, 1.027, 0.14]], 0.0165, { sides: 7 }), { tint: linear('#2c221c') });
  both('chrome', tube([[0.262, 1.005, 0.215], [0.29, 0.992, 0.15], [0.302, 0.996, 0.06]], 0.0045, { sides: 4 }), BRIGHT);
  if (!plain) both('rubber', tube([[0.255, 1.01, 0.222], [0.245, 1.03, 0.3], [0.2, 1.03, 0.365], [0.14, 0.995, 0.41], [0.08, 0.935, 0.425], [0.035, 0.87, 0.405],
    [0.012, 0.8, 0.36]], 0.0032, { sides: 3 }), { tint: BLACK_PART });
  if (!plain) b.add('chrome', turned([[0.026, 0], [0.024, 0.012], [0.012, 0.021], [0, 0.023]], 9), { x: 0.13, y: 1.012, z: 0.322, ...BRIGHT, grime: 0.12 });
  if (load) {
    b.add('chrome', tube([[-0.12, 0.748, 0.4], [-0.12, 0.748, 0.7], [0.12, 0.748, 0.7], [0.12, 0.748, 0.4]], 0.006, { sides: 4 }), BRIGHT);
    both('chrome', tube([[0.11, 0.748, 0.6], [0.055, R, AXLE.front]], 0.005, { sides: 4 }), BRIGHT);
  }
  if (load === 'crate') woodenCrate(b);
  if (load === 'basket') wireBasket(b, plain ? 13 : 22);
  const lamp = b.at({ y: load ? 0.715 : 0.8, z: load ? 0.72 : 0.42 });
  lamp.add('chrome', turned([[0.034, 0.03], [0.036, 0.012], [0.026, -0.03], [0, -0.045]].reverse(), plain ? 6 : 10), { rx: Math.PI / 2, ...BRIGHT, grime: 0.15 });
  lamp.add('car_paint', turned([[0.033, 0.026], [0.018, 0.032], [0, 0.034]], plain ? 6 : 10), { rx: Math.PI / 2, tint: [0.72, 0.7, 0.62] });
}
