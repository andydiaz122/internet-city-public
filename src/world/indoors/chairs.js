// Chairs. Each stands on the floor at the middle of its seat with its front to +z, and all seats are 0.46 m high, for that is where
// people sit (features/stage/actor.js). None has arms: elbows are where the arms would be.
import { box, tube, turned } from '../../geometry/shapes.js';
import { linear, scaleTint } from '../../geometry/colour.js';
import { bent, circle, curve, cushion, slab, soft } from './shapes.js';

export const SEAT = 0.46;
// Varnished wood is dark by itself, so these brighten it and take its red away; 2 is the most a tint can do.
const DARK = [0.62, 0.74, 0.9], RED = [1.05, 0.95, 0.85], PALE = [1.35, 1.9, 2], PLY = [1, 0.92, 0.8], OLIVE = linear('#5c6a4a'), STEEL = linear('#8f9498'), WINE = linear('#6e2430'), STRAW = linear('#b99a5e'), BRASS = linear('#d0a860');
const W = 'wood_varnished';
const leg = (at, a, b, r0, r1, o, sides = 8) => at.add(W, tube([a, a.map((v, i) => (v + b[i]) / 2), b], [r0, (r0 + r1) / 2 + 0.002, r1], { sides }), o);

export const CHAIRS = {
  /** Bent over steam: a round seat, two hoops in the back. */
  bentwood(at, { tint = DARK, grime = 0.12 } = {}) {
    const o = { tint, grime };
    at.add(W, slab(circle(0.205, 40), 0.034, { bevel: 0.012, dish: 0.012 }), { y: SEAT - 0.034, ...o });
    at.add('fabric', slab(circle(0.168, 32), 0.004, { bevel: 0.0015, dish: 0.006 }), { y: SEAT - 0.012, tint: STRAW, grime: 0.25 });
    const back = curve([[-0.19, 0, -0.27], [-0.185, 0.24, -0.215], [-0.18, 0.46, -0.185], [-0.178, 0.68, -0.225], [-0.13, 0.86, -0.262], [0, 0.915, -0.272], [0.13, 0.86, -0.262], [0.178, 0.68, -0.225], [0.18, 0.46, -0.185], [0.185, 0.24, -0.215], [0.19, 0, -0.27]], 5);
    at.add(W, tube(back, 0.0145, { sides: 8 }), o);
    at.add(W, tube(curve([[-0.1, 0.45, -0.185], [-0.102, 0.62, -0.212], [-0.07, 0.755, -0.24], [0, 0.79, -0.246], [0.07, 0.755, -0.24], [0.102, 0.62, -0.212], [0.1, 0.45, -0.185]], 5), 0.01, { sides: 7 }), o);
    for (const x of [-1, 1]) leg(at, [x * 0.145, SEAT - 0.03, 0.12], [x * 0.185, 0, 0.19], 0.018, 0.013, o);
    at.add(W, tube(circle(0.158, 28).map(([x, z]) => [x, 0.215, z - 0.012]), 0.0085, { sides: 6, closed: true }), o);
  },
  /** Turned legs that spread, sticks in the back. */
  stick(at, { tint = RED, grime = 0.14 } = {}) {
    const o = { tint, grime };
    at.add(W, slab(soft(0.43, 0.42, 3.4, 40), 0.04, { bevel: 0.012, dish: 0.014 }), { y: SEAT - 0.04, ...o });
    for (const x of [-1, 1]) for (const z of [-1, 1]) {
      const top = [x * 0.13, SEAT - 0.03, z * 0.125], foot = [x * 0.2, 0, z * 0.2], p = (t) => top.map((v, i) => v + (foot[i] - v) * t);
      at.add(W, tube([0, 0.14, 0.2, 0.26, 0.5, 0.66, 0.72, 1].map(p), [0.012, 0.016, 0.011, 0.018, 0.02, 0.013, 0.017, 0.01], { sides: 9 }), o);
    }
    for (const x of [-1, 1]) at.add(W, tube([[x * 0.168, 0.2, -0.165], [x * 0.172, 0.2, 0], [x * 0.168, 0.2, 0.165]], [0.008, 0.013, 0.008], { sides: 7 }), o);
    at.add(W, tube([[-0.17, 0.2, 0], [0, 0.2, 0], [0.17, 0.2, 0]], [0.008, 0.013, 0.008], { sides: 7 }), o);
    const crest = (t) => [t * 0.2, 0.885 - t * t * 0.03, -0.29 + t * t * 0.055];
    for (let i = 0; i < 7; i++) { const t = (i - 3) / 3, head = crest(t); at.add(W, tube([[t * 0.155, SEAT - 0.01, -0.165 + t * t * 0.03], [t * 0.172, 0.66, -0.215 + t * t * 0.035], head], [0.0075, 0.0095, 0.0065], { sides: 6 }), o); }
    at.add(W, tube(Array.from({ length: 13 }, (_, i) => crest(((i - 6) / 6) * 1.12)), [0.012, 0.019, 0.022, 0.023, 0.023, 0.024, 0.024, 0.024, 0.023, 0.023, 0.022, 0.019, 0.012], { sides: 9 }), o);
  },
  /** Three rungs in the back and a seat of straw. */
  ladder(at, { tint = PALE, grime = 0.2 } = {}) {
    const o = { tint, grime };
    for (const x of [-1, 1]) {
      at.add(W, tube([[x * 0.175, 0, -0.2], [x * 0.175, 0.45, -0.185], [x * 0.178, 0.78, -0.225], [x * 0.18, 0.955, -0.262]], [0.0135, 0.0165, 0.0155, 0.011], { sides: 9 }), o);
      at.add(W, turned([[0.0001, 0], [0.011, 0.004], [0.0145, 0.018], [0.009, 0.032], [0.0001, 0.035]], 9), { x: x * 0.18, y: 0.95, z: -0.262, ...o });
      at.add(W, tube([[x * 0.2, 0, 0.185], [x * 0.198, SEAT + 0.012, 0.18]], [0.0135, 0.0175], { sides: 9 }), o);
      for (const y of [0.17, 0.3]) at.add(W, tube([[x * 0.178, y, -0.19], [x * 0.2, y, 0.18]], 0.0095, { sides: 6 }), o);
    }
    for (const [y, z] of [[0.22, 0.182], [0.34, 0.181], [0.24, -0.19]]) at.add(W, tube([[-0.19, y, z], [0.19, y, z]], 0.0095, { sides: 6 }), o);
    [[0.6, -0.199], [0.735, -0.217], [0.87, -0.241]].forEach(([y, z], i) => {
      const high = 0.052 + i * 0.008;
      at.add(W, bent(0.336, high, 0.011, 0.026), { y, z, ...o });
    });
    // The straw is wound from the corners to the middle, so four triangles meet there.
    at.add('fabric', slab(soft(0.4, 0.385, 9, 40), 0.034, { bevel: 0.014, dish: 0.012 }), { y: SEAT - 0.036, tint: STRAW, grime: 0.32 });
    for (const [rx, rz, wide] of [[0, 0.093, 0.36], [0, -0.093, 0.36]]) for (let k = 0; k < 6; k++) at.add('fabric', tube([[-(wide / 2) * (1 - k * 0.15), SEAT - 0.001 - k * 0.0016, rx + rz * (1.9 - k * 0.32)], [(wide / 2) * (1 - k * 0.15), SEAT - 0.001 - k * 0.0016, rx + rz * (1.9 - k * 0.32)]], 0.0055, { sides: 4, caps: false }), { tint: scaleTint(STRAW, 0.82 + (k % 2) * 0.24), grime: 0.2 });
  },
  /** From a school that got new ones: bent tube, two pressed shells. */
  school(at, { tint = PLY, grime = 0.12 } = {}) {
    const steel = { tint: STEEL, grime: 0.22 };
    for (const x of [-1, 1]) {
      at.add('steel', tube(curve([[x * 0.2, 0.01, 0.2], [x * 0.185, 0.24, 0.165], [x * 0.175, 0.425, 0.13], [x * 0.17, 0.432, 0], [x * 0.17, 0.432, -0.15], [x * 0.172, 0.47, -0.205], [x * 0.17, 0.66, -0.235], [x * 0.165, 0.84, -0.275]], 4), 0.0105, { sides: 8 }), steel);
      at.add('steel', tube([[x * 0.172, 0.425, -0.08], [x * 0.205, 0.01, -0.225]], 0.0105, { sides: 8 }), steel);
      for (const z of [0.2, -0.225]) at.add('iron', turned([[0.0001, 0], [0.014, 0], [0.014, 0.024], [0.0001, 0.026]], 8), { x: x * (z > 0 ? 0.2 : 0.205), z });
    }
    at.add('steel', tube([[-0.19, 0.2, -0.155], [0.19, 0.2, -0.155]], 0.008, { sides: 6 }), steel);
    at.add('plywood', slab(soft(0.4, 0.4, 5, 40), 0.014, { bevel: 0.004, dish: 0.012 }), { y: SEAT - 0.014, tint, grime });
    at.add('plywood', bent(0.385, 0.175, 0.011, 0.036, 0.03), { y: 0.755, z: -0.238, rx: -0.12, tint, grime });
  },
  /** Out of somebody's kitchen, painted more than once. */
  kitchen(at, { tint = OLIVE, grime = 0.16 } = {}) {
    const o = { tint, grime }, P = 'wood_painted';
    at.add(P, slab(soft(0.415, 0.405, 9, 40), 0.03, { bevel: 0.008, dish: 0.006 }), { y: SEAT - 0.03, ...o });
    for (const x of [-1, 1]) {
      at.add(P, box(0.036, SEAT - 0.03, 0.036, { base: true, bevel: 0.005 }), { x: x * 0.172, z: 0.165, ...o });
      at.add(P, box(0.034, 0.5, 0.036, { base: true, bevel: 0.005 }), { x: x * 0.172, z: -0.18, y: 0, ...o });
      at.add(P, box(0.034, 0.47, 0.026, { base: true, bevel: 0.005 }), { x: x * 0.172, z: -0.185, y: 0.45, rx: -0.13, ...o });
      at.add(P, box(0.018, 0.05, 0.33), { x: x * 0.172, y: 0.385, ...o }); at.add(P, box(0.016, 0.026, 0.33), { x: x * 0.172, y: 0.17, ...o });
    }
    for (const z of [0.165, -0.175]) at.add(P, box(0.33, 0.05, 0.018), { y: 0.385, z, ...o });
    at.add(P, box(0.375, 0.085, 0.022, { bevel: 0.007 }), { y: 0.885, z: -0.243, rx: -0.13, ...o });
    at.add(P, box(0.32, 0.036, 0.018, { bevel: 0.005 }), { y: 0.565, z: -0.201, rx: -0.13, ...o });
    at.add(P, box(0.115, 0.3, 0.011, { bevel: 0.003 }), { y: 0.715, z: -0.221, rx: -0.13, ...o });
    for (const x of [-0.105, 0.105]) at.add(P, box(0.024, 0.3, 0.011, { bevel: 0.003 }), { x, y: 0.715, z: -0.221, rx: -0.13, ...o });
  },
  /** The good one, upholstered: worn velvet, a row of brass nails. */
  velvet(at, { tint = DARK, cloth = WINE, grime = 0.12 } = {}) {
    const o = { tint, grime }, stuff = { tint: cloth, grime: 0.2 };
    at.add(W, slab(soft(0.45, 0.43, 7, 40), 0.055, { bevel: 0.008 }), { y: SEAT - 0.1, ...o });
    at.add('fabric', cushion(0.44, 0.085, 0.42, { power: 5, sink: 0.012 }), { y: SEAT - 0.068, ...stuff });
    for (const x of [-1, 1]) {
      leg(at, [x * 0.185, SEAT - 0.06, 0.17], [x * 0.19, 0, 0.185], 0.02, 0.0125, o);
      at.add(W, tube([[x * 0.19, 0, -0.235], [x * 0.185, 0.36, -0.185], [x * 0.18, 0.62, -0.215], [x * 0.17, 0.925, -0.29]], [0.0125, 0.019, 0.0175, 0.014], { sides: 8 }), o);
    }
    at.add(W, tube(curve([[-0.17, 0.925, -0.29], [-0.08, 0.955, -0.302], [0.08, 0.955, -0.302], [0.17, 0.925, -0.29]], 4), 0.0165, { sides: 8 }), o);
    at.add(W, tube([[-0.18, 0.6, -0.212], [0.18, 0.6, -0.212]], 0.012, { sides: 7 }), o);
    at.add('fabric', cushion(0.33, 0.052, 0.3, { power: 6 }), { y: 0.765, z: -0.274, rx: Math.PI / 2 - 0.235, ...stuff });
    for (let i = 0; i < 15; i++) at.add('brass', turned([[0.0065, 0], [0.005, 0.0035], [0.0001, 0.005]], 6), { x: -0.203 + i * 0.029, y: SEAT - 0.052, z: 0.2135 - Math.abs(i - 7) ** 6 * 2.6e-7, rx: Math.PI / 2, tint: BRASS });
  },
};

/** A bar stool, the top of its cushion at `high`. */
export function stool(at, high, { tint = DARK, cloth = WINE, grime = 0.14 } = {}) {
  const o = { tint, grime };
  at.add('fabric', cushion(0.345, 0.07, 0.345, { power: 2.05, sink: 0.012, sides: 26 }), { y: high - 0.066, tint: cloth, grime: 0.24 });
  at.add('brass', tube(circle(0.17, 30).map(([x, z]) => [x, high - 0.036, z]), 0.0075, { sides: 6, closed: true }), { tint: BRASS, grime: 0.2 });
  at.add(W, slab(circle(0.165, 30), 0.03, { bevel: 0.006 }), { y: high - 0.078, ...o });
  for (let i = 0; i < 4; i++) { const a = Math.PI / 4 + (i * Math.PI) / 2, c = Math.cos(a), s = Math.sin(a), p = (t) => [c * (0.105 + 0.11 * t), (high - 0.07) * (1 - t), s * (0.105 + 0.11 * t)];
    at.add(W, tube([0, 0.12, 0.17, 0.24, 0.55, 0.62, 1].map(p), [0.016, 0.019, 0.0135, 0.0205, 0.019, 0.0145, 0.0125], { sides: 9 }), o); }
  at.add('brass', tube(circle(0.183, 30).map(([x, z]) => [x, high * 0.33, z]), 0.0085, { sides: 6, closed: true }), { tint: BRASS, grime: 0.3 });
}
