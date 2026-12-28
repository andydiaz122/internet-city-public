// Motor scooter of the friendly kind: leg shield, step-through floor, a round body over the rear wheel. It stands on its stand.
import { box, tube, turned } from '../../geometry/shapes.js';
import { linear } from '../../geometry/colour.js';
import { AMBER, BLACK, LAMP_RED, TRIM } from './carBody.js';
import { INK, CREAM, line, roundPath } from './lettering.js';
import { numberPlate } from './plates.js';
import { Prefab, pair, remember, stamp } from './prefab.js';
import { bead, curve, lay, pillow, ribbon, sheet, shutLine, slab, spread, swell, unit } from './sheet.js';
import { buildWheel } from './wheels.js';

const WHEEL = 0.215, FRONT = 0.64, REAR = -0.6;
const BODY = { slot: 'body', grime: 0 }, BRIGHT = { tint: [0.84, 0.83, 0.8], grime: 0.2 };
const PAINTS = ['#8fa08c', '#d5caae', '#5c1d18', '#6a7d8a', '#22302c', '#8a6c38', '#2a2a2c'];

// Round body over the rear wheel, as a loft along z: half width, upper and lower edge, how square the section is.
const Z = [-0.1, -0.115, -0.16, -0.26, -0.4, -0.56, -0.7, -0.82, -0.9, -0.94];
const WIDE = curve([[-0.94, 0.05], [-0.9, 0.1], [-0.82, 0.155], [-0.7, 0.208], [-0.56, 0.232], [-0.4, 0.212], [-0.26, 0.15], [-0.16, 0.112],
  [-0.115, 0.1], [-0.1, 0.084]]);
const TOP = curve([[-0.94, 0.58], [-0.9, 0.63], [-0.82, 0.68], [-0.6, 0.735], [-0.3, 0.74], [-0.16, 0.725], [-0.1, 0.69]]);
const LOW = curve([[-0.94, 0.5], [-0.9, 0.44], [-0.82, 0.385], [-0.7, 0.345], [-0.4, 0.3], [-0.16, 0.285], [-0.1, 0.3]]);
const hull = (z, a) => {
  const w = WIDE(z), hi = TOP(z), lo = LOW(z), s = Math.sin(a);
  return [w * swell(Math.cos(a), 0.62), (hi + lo) / 2 + ((hi - lo) / 2) * swell(s, 0.7), z];
};

// Leg shield: leans back toward the rider, its edges wrap round the knees.
const SHIELD = { half: curve([[0, 0.165], [0.12, 0.215], [0.38, 0.282], [0.6, 0.297], [0.76, 0.281], [0.87, 0.238], [0.94, 0.186], [0.98, 0.128],
  [1, 0.07]]), y: (v) => 0.262 + v * 0.655, z: (v) => 0.475 - 0.17 * v };
const shield = (u, v, back = 0) => [u * SHIELD.half(v), SHIELD.y(v), SHIELD.z(v) - 0.085 * Math.abs(u) ** 2.4 - back];

function frame(b) {
  const both = pair(b);
  const skin = sheet(hull, Z, spread(-Math.PI, Math.PI, 16));
  b.add('car_paint', skin, BODY);
  const wall = Z[0], middle = (TOP(wall) + LOW(wall)) / 2;
  b.add('car_paint', sheet((k, a) => { const p = hull(wall, a); return [p[0] * k, middle + (p[1] - middle) * k, wall + 0.012 * (1 - k * k)]; },
    [0.02, 1], spread(-Math.PI, Math.PI, 16)), BODY);
  // Bolted-on cowl: its gap, a bright line and the slots for the engine to breathe.
  const loop = spread(0, Math.PI * 2, 22).slice(0, -1).map((t) => [-0.56 + 0.27 * swell(Math.cos(t), 0.75), 0.06 + 0.92 * swell(Math.sin(t), 0.8)]);
  const on = (path, closed) => {
    const points = path.map(([z, a]) => hull(z, a));
    return lay([points, points.map(([x, y, z]) => unit([x, (y - 0.52) * 0.7, (z + 0.55) * 0.3]))], skin, { closed, fine: 1e-3 });
  };
  both('seam', shutLine(...on(loop, true), 0.007, { closed: true, lift: 0.002 }));
  for (const z of [-0.6, -0.635, -0.67, -0.705]) {
    const slot = [[z, -0.25], [z - 0.012, 0.05], [z - 0.02, 0.35]];
    both('seam', shutLine(...on(slot), 0.011, { lift: 0.0025 }));
  }
  const sweep = spread(-0.33, -0.84, 8).map((z) => [z, 0.62]);
  both('chrome', bead(...on(sweep), 0.012, 0.005, { steps: 2 }), BRIGHT);

  // Floor with rubber ribs, sill rail.
  b.add('car_paint', slab([[-0.17, 0.44], [-0.19, 0.3], [-0.19, 0.02], [-0.14, -0.16], [0.14, -0.16], [0.19, 0.02], [0.19, 0.3],
    [0.17, 0.44]].reverse(), { depth: 0.035, bevel: 0.008 }), { y: 0.262, rx: -Math.PI / 2, sy: -1, ...BODY });
  for (const x of [-0.13, -0.08, 0.08, 0.13]) b.add('rubber', box(0.022, 0.008, 0.42), { x, y: 0.283, z: 0.17, tint: TRIM, grime: 0.3 });
  b.add('car_paint', sheet((a, z) => [0.052 * swell(Math.cos(a), 0.7), 0.27 + 0.055 * swell(Math.sin(a), 0.7), z], spread(0, Math.PI, 6),
    [0.46, 0.2, -0.13]), BODY);

  // Leg shield, painted on both sides, with a bright edge and the steering column in the middle.
  const us = [-1, -0.8, -0.45, 0, 0.45, 0.8, 1], vs = [0, 0.05, 0.12, 0.24, 0.38, 0.52, 0.65, 0.76, 0.85, 0.915, 0.96, 0.988, 1];
  b.add('car_paint', sheet((u, v) => shield(u, v), us, vs), BODY);
  b.add('car_paint', sheet((u, v) => shield(u, v, 0.007), [-1, -0.6, 0, 0.6, 1], vs, { flip: true }), BODY);
  const edge = [...vs.map((v) => shield(1, v, 0.003)), ...[...vs].reverse().map((v) => shield(-1, v, 0.003))];
  b.add('chrome', tube(edge, 0.0078, { sides: 4 }), BRIGHT);
  const nose = curve([[0, 0.012], [0.12, 0.05], [0.5, 0.066], [0.85, 0.058], [1, 0.045]]);
  const column = (a, v) => {
    const y = 0.44 + v * 0.49;
    return [Math.sin(a) * nose(v) * 0.95, y, SHIELD.z((y - 0.262) / 0.655) + Math.cos(a) * nose(v) * 1.25];
  };
  b.add('car_paint', sheet(column, spread(-Math.PI / 2, Math.PI / 2, 8), [0, 0.12, 0.3, 0.55, 0.85, 1]), BODY);
  for (const y of [0.66, 0.68, 0.7, 0.72]) b.add('rubber', box(0.052, 0.006, 0.01),
    { y, z: SHIELD.z((y - 0.262) / 0.655) + 0.079, rx: -0.25, tint: BLACK });
  both('car_paint', pillow(0.034, 0.055, 0.026, { e: 0.7, around: 8, plain: true }), { x: 0.2, y: 0.76, z: 0.33, tint: AMBER });
  b.add('rubber', box(0.22, 0.17, 0.09), { y: 0.62, z: 0.31, rx: -0.254, tint: TRIM }); // glove box, leaning with the shield

  // Saddle in two parts, with a strap.
  const cushion = (rows, wide, top) => sheet((z, a) => { const w = wide(z), hi = top(z),
    s = Math.sin(a); return [w * swell(Math.cos(a), 0.55), 0.728 + (hi - 0.728) * (0.5 + 0.5 * swell(s, 0.6)), z]; }, rows,
    spread(-Math.PI, Math.PI, 12)), leather = { tint: linear('#2b221d'), grime: 0.04 };
  b.add('rubber', cushion([-0.082, -0.088, -0.115, -0.19, -0.33, -0.46, -0.497],
    curve([[-0.505, 0.06], [-0.497, 0.11], [-0.46, 0.138], [-0.33, 0.134], [-0.19, 0.092], [-0.115, 0.066], [-0.088, 0.045], [-0.082, 0.002]]),
    curve([[-0.505, 0.775], [-0.46, 0.822], [-0.33, 0.815], [-0.19, 0.806], [-0.115, 0.795], [-0.088, 0.775], [-0.082, 0.733]])), leather);
  b.add('rubber', cushion([-0.512, -0.52, -0.56, -0.68, -0.78, -0.812, -0.82],
    curve([[-0.82, 0.004], [-0.812, 0.09], [-0.78, 0.118], [-0.68, 0.134], [-0.56, 0.134], [-0.52, 0.11], [-0.512, 0.06]]),
    curve([[-0.82, 0.735], [-0.812, 0.79], [-0.78, 0.828], [-0.68, 0.842], [-0.56, 0.838], [-0.52, 0.81], [-0.512, 0.775]])), leather);
  // Engine, silencer, stand.
  b.add('chrome', pillow(0.13, 0.17, 0.36, { e: 0.55, around: 10 }), { x: 0.12, y: 0.235, z: -0.55, tint: [0.42, 0.41, 0.4], grime: 0.75 });
  b.add('chrome', tube([[-0.12, 0.2, -0.38], [-0.135, 0.19, -0.5], [-0.135, 0.2, -0.56], [-0.13, 0.23, -0.86], [-0.128, 0.235, -0.92]],
    [0.014, 0.016, 0.044, 0.046, 0.012], { sides: 9 }), { tint: [0.55, 0.52, 0.48], grime: 0.6 });
  both('chrome', tube([[0.05, 0.25, -0.12], [0.13, 0.012, -0.2], [0.17, 0.008, -0.21]], 0.011, { sides: 5 }),
    { tint: [0.5, 0.49, 0.47], grime: 0.6 });
  // Tail: lamp, blinkers, carrier, flap.
  b.add('chrome', pillow(0.115, 0.075, 0.05, { e: 0.5, around: 10, plain: true }), { y: 0.565, z: -0.935, ...BRIGHT });
  b.add('car_paint', pillow(0.1, 0.06, 0.05, { e: 0.5, around: 10, plain: true }), { y: 0.565, z: -0.95, tint: LAMP_RED });
  both('car_paint', pillow(0.05, 0.034, 0.034, { e: 0.7, around: 8, plain: true }), { x: 0.125, y: 0.6, z: -0.875, tint: AMBER });
  b.add('rubber', box(0.14, 0.24, 0.012), { y: 0.34, z: -0.885, rx: 0.18, tint: TRIM, grime: 0.4 });
  b.add('rubber', box(0.09, 0.11, 0.006), { y: 0.468, z: -0.9315, tint: BLACK }); // holds the number plate
  both('chrome', tube([[0.1, 0.69, -0.72], [0.12, 0.79, -0.8], [0.12, 0.8, -0.84], [0.12, 0.8, -1.0], [0, 0.8, -1.03]], 0.0085,
    { sides: 4 }), BRIGHT);
  both('chrome', tube([[0.075, 0.6, -0.9], [0.1, 0.7, -0.955], [0.115, 0.795, -0.975]], 0.0085, { sides: 4 }), BRIGHT);
  for (const z of [-0.86, -0.93, -0.99]) b.add('chrome', box(0.24, 0.008, 0.014), { y: 0.8, z, ...BRIGHT });
}

function steering(b) {
  const both = pair(b);
  // Mudguard: a deep shell over the front wheel.
  const guard = (u, t) => {
    const e = Math.min(1, Math.abs(u)), r = 0.262 - 0.022 * e ** 3 - 0.07 * Math.max(0, Math.abs(u) - 1);
    return [Math.sign(u) * (e * 0.074 + 0.006 * Math.max(0, Math.abs(u) - 1)), WHEEL + Math.sin(t) * r, FRONT + Math.cos(t) * r];
  };
  const turns = spread(3.0, 0.16, 12);
  b.add('car_paint', sheet(guard, [2, 1, 0.7, 0, -0.7, -1, -2], turns), BODY);
  b.add('rubber', sheet((u, t) => { const p = guard(u, t); return [p[0] * 0.95, p[1] - Math.sin(t) * 0.006, p[2] - Math.cos(t) * 0.006]; },
    [2, 1, 0, -1, -2], turns.filter((_, i) => i % 2 === 0), { flip: true }), { tint: BLACK });
  const crest = spread(2.0, 0.5, 8).map((t) => guard(0, t));
  b.add('chrome', bead(crest, spread(2.0, 0.5, 8).map((t) => [0, Math.sin(t), Math.cos(t)]), 0.012, 0.006, { steps: 2 }), BRIGHT);
  b.add('chrome', tube([[-0.078, WHEEL, FRONT], [-0.08, 0.34, 0.6], [-0.03, 0.47, 0.5], [0, 0.6, 0.45]], [0.024, 0.02, 0.02, 0.022], { sides: 7 }),
    { tint: [0.5, 0.49, 0.47], grime: 0.5 });
  // Head: lamp, bars, levers, mirrors, dial.
  b.add('car_paint', pillow(0.2, 0.14, 0.23, { e: 0.6, around: 14 }), { y: 0.985, z: 0.3, rx: 0.06, ...BODY });
  const lamp = b.at({ y: 0.985, z: 0.398, rx: 0.02 });
  lamp.add('chrome', turned([[0.05, -0.012], [0.072, 0], [0.07, 0.016], [0.06, 0.012]], 16), { rx: Math.PI / 2, ...BRIGHT, grime: 0.1 });
  lamp.add('chrome', turned([[0.062, 0.012], [0.05, -0.012], [0, -0.034]], 14), { rx: Math.PI / 2, tint: [1, 0.98, 0.94] });
  lamp.add('car_glass', turned([[0.062, 0.012], [0.04, 0.024], [0, 0.03]], 12), { rx: Math.PI / 2, tint: [0.5, 0.5, 0.47], grime: 0.12 });
  both('car_paint', tube([[0.06, 0.995, 0.285], [0.17, 1.0, 0.262], [0.215, 1.0, 0.25]], [0.036, 0.024, 0.0125], { sides: 8 }), BODY);
  both('rubber', tube([[0.205, 1.0, 0.252], [0.33, 0.998, 0.212]], 0.0175, { sides: 7 }), { tint: linear('#26221e') });
  both('chrome', tube([[0.19, 0.995, 0.285], [0.24, 0.99, 0.292], [0.335, 0.985, 0.262]], [0.008, 0.006, 0.0045], { sides: 5 }), BRIGHT);
  both('chrome', tube([[0.17, 1.015, 0.268], [0.2, 1.1, 0.262], [0.255, 1.19, 0.262]], 0.005, { sides: 5 }), BRIGHT);
  both('chrome', turned([[0, -0.03], [0.044, -0.014], [0.055, 0]], 12), { x: 0.262, y: 1.205, z: 0.258, rx: -Math.PI / 2, ...BRIGHT });
  both('chrome', turned([[0.053, 0.001], [0, 0.0015]], 12), { x: 0.262, y: 1.205, z: 0.2575, rx: -Math.PI / 2, tint: [0.84, 0.87, 0.89] });
  b.add('chrome', turned([[0.034, 0], [0.034, 0.008], [0.029, 0.01]], 10), { y: 1.05, z: 0.275, rx: -0.45, ...BRIGHT });
  b.add('rubber', turned([[0.03, 0.009], [0, 0.0095]], 10), { y: 1.05, z: 0.275, rx: -0.45, tint: linear('#e8e2d0') });
  both('rubber', tube([[0.18, 0.985, 0.28], [0.12, 0.93, 0.36], [0.05, 0.9, 0.375]], 0.004, { sides: 3 }), { tint: BLACK });
}

/** The flat middle part of the case; a pillow reaches its full size nowhere. */
const CASE = { half: 0.1732, deep: 0.1452 };
function topCase(b) {
  const at = { y: 0.96, z: -0.9 };
  b.add('car_paint', pillow(0.37, 0.31, 0.31, { e: 0.24, around: 16 }), { ...at, ...BODY });
  // The strap has the corners of the case itself: the same columns, round its flat middle part.
  const round = spread(0, Math.PI * 2, 16).slice(0, -1);
  const strap = round.map((a) => [CASE.half * swell(Math.sin(a), 0.24), 1.0, at.z + CASE.deep * swell(Math.cos(a), 0.24)]);
  b.add('rubber', ribbon(strap, round.map((a) => [Math.sin(a), 0, Math.cos(a)]), 0.012, { closed: true, lift: 0.002 }), { tint: BLACK });
  b.add('chrome', box(0.05, 0.045, 0.012), { y: 1.0, z: at.z - CASE.deep - 0.005, ...BRIGHT });
}

function milkCrate(b) {
  const grey = { tint: linear('#3e5750'), grime: 0.2 }, W = 0.34, D = 0.3, y = 0.81;
  b.add('rubber', box(W, 0.012, D), { y: y + 0.006, z: -0.9, ...grey });
  for (const [h, t] of [[0.03, 0.05], [0.13, 0.028], [0.235, 0.06]]) for (const s of [1, -1]) {
    b.add('rubber', box(W, t, 0.012), { y: y + h, z: -0.9 + s * (D / 2 - 0.006), ...grey });
    b.add('rubber', box(0.012, t, D), { x: s * (W / 2 - 0.006), y: y + h, z: -0.9, ...grey });
  }
  for (const s of [1, -1]) {
    for (const x of [-1, 1]) b.add('rubber', box(0.022, 0.25, 0.022),
      { x: x * (W / 2 - 0.0105), y: y + 0.13, z: -0.9 + s * (D / 2 - 0.0105), ...grey });
    b.add('rubber', box(0.022, 0.25, 0.012), { y: y + 0.13, z: -0.9 + s * (D / 2 - 0.007), ...grey });
    b.add('rubber', box(0.012, 0.25, 0.022), { x: s * (W / 2 - 0.007), y: y + 0.13, z: -0.9, ...grey });
  }
}

export function buildScooter(b, item, ctx, rng) {
  const body = { body: linear(item.paint || rng.pick(PAINTS)) }, cargo = item.cargo || rng.pick(['case', 'crate', 'none', 'case']);
  remember(ctx, 'scooter frame', () => new Prefab(frame)).place(b, {}, body);
  // The steering turns about the leaning column.
  const angle = rng.range(0.15, 0.42) * (rng.chance(0.7) ? 1 : -1),
    front = b.at({ y: 0.6, z: 0.45, rx: -0.25 }).at({ ry: angle }).at({ rx: 0.25 }).at({ y: -0.6, z: -0.45 });
  remember(ctx, 'scooter steering', () => new Prefab(steering)).place(front, {}, body);
  const wheel = remember(ctx, 'scooter wheel',
    () => new Prefab((p) => buildWheel(p, { radius: WHEEL, width: 0.1, rim: 0.13, kind: 'small', tint: [0.75, 0.73, 0.68], sides: 22 })));
  wheel.place(front.at({ y: WHEEL, z: FRONT }), { rx: rng.range(0, 6) }); wheel.place(b.at({ y: WHEEL, z: REAR }), { rx: rng.range(0, 6) });

  if (cargo === 'case') {
    remember(ctx, 'scooter case', () => new Prefab(topCase)).place(b, {}, body);
    stamp(ctx, 'scooter case label', { width: 0.24, height: 0.07, sharpness: 460 }, (g, w, h) => {
      g.fillStyle = CREAM; roundPath(g, 0, 0, w, h, 0.8); g.fill();
      line(g, 'ONE PACKET AT A TIME', w / 2, h / 2 + 0.1, 1.75, { weight: '600', colour: INK, spacing: 0.03 });
    }).add(b, { y: 0.915, z: -0.9 - CASE.deep - 0.0015, ry: Math.PI });
  }
  if (cargo === 'crate') remember(ctx, 'scooter crate', () => new Prefab(milkCrate)).place(b);
  numberPlate(ctx, `192.168.1.${rng.int(2, 254)}`).add(b, { y: 0.435, z: -0.935, ry: Math.PI, s: 0.42 });
  return { obstacle: { w: 0.72, d: 1.95, z: -0.08 } };
}
