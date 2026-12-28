// Cargo tricycle for the last mile: a planked box between two front wheels, the rider behind it.
import { box, tube } from '../../geometry/shapes.js';
import { linear } from '../../geometry/colour.js';
import { BRIGHT, cranks, mudguard, saddle } from './bicycle.js';
import { AMBER, LAMP_RED } from './carBody.js';
import { CREAM, fitted } from './lettering.js';
import { numberPlate } from './plates.js';
import { Prefab, pair, remember, stamp } from './prefab.js';
import { arc, lengthwise, lerp, slab } from './sheet.js';
import { buildSpokedWheel } from './wheels.js';

const SMALL = 0.29, BIG = 0.34, FRONT = 0.44, REAR = -0.86, CRANK = [0, 0.29, -0.4];
// The box: floor and rim, half width and z of both ends.
const FLOOR = { y: 0.31, half: 0.315, rear: 0.0, front: 0.82 }, RIM = { y: 0.85, half: 0.355, rear: -0.06, front: 0.98 };
const at = (h) => ({ y: lerp(FLOOR.y, RIM.y, h), half: lerp(FLOOR.half, RIM.half, h), rear: lerp(FLOOR.rear, RIM.rear, h),
  front: lerp(FLOOR.front, RIM.front, h) });
const lean = Math.atan2(RIM.half - FLOOR.half, RIM.y - FLOOR.y),
  rake = { front: Math.atan2(RIM.front - FLOOR.front, RIM.y - FLOOR.y), rear: Math.atan2(FLOOR.rear - RIM.rear, RIM.y - FLOOR.y) };

function assemble(b) {
  const both = pair(b), wood = (tone, grime = 0.08) => ({ tint: [1.12 * tone, 1.06 * tone, 0.98 * tone], grime });
  const rows = 4, tones = [[0.94, 1.06, 0.98, 1.08], [1.04, 0.92, 1.05, 0.97]];
  for (let i = 0; i < rows; i++) {
    const lo = at(i / rows + 0.006), hi = at((i + 1) / rows - 0.006), h = hi.y - lo.y, mid = at((i + 0.5) / rows), grime = 0.22 - i * 0.05;
    both('wood_varnished', lengthwise(slab([[lo.rear, -h / 2], [lo.front, -h / 2], [hi.front, h / 2], [hi.rear, h / 2]],
      { depth: 0.018, bevel: 0.004 })), { x: mid.half, y: mid.y, ry: -Math.PI / 2, rx: -lean, ...wood(tones[0][i], grime) });
    for (const [z, rx, t] of [[mid.front, rake.front, tones[1][i]], [mid.rear, -rake.rear, tones[1][3 - i]]]) b.add('wood_varnished',
      lengthwise(slab([[-lo.half, -h / 2], [lo.half, -h / 2], [hi.half, h / 2], [-hi.half, h / 2]], { depth: 0.018, bevel: 0.004 })),
      { y: mid.y, z, rx, ...wood(t, grime) });
  }
  b.add('wood_varnished', box(0.6, 0.016, 0.8), { y: 0.318, z: 0.42, ...wood(0.7, 0.4) });
  // Iron corners, a rim rail, the frame below.
  const iron = { slot: 'body' };
  for (const s of [1, -1]) for (const end of ['front', 'rear']) b.add('car_paint',
    tube([[s * (FLOOR.half + 0.008), FLOOR.y - 0.02, FLOOR[end]], [s * (RIM.half + 0.008), RIM.y + 0.012, RIM[end]]], 0.014, { sides: 6 }), iron);
  const r = RIM, corner = (x, z, a) => arc(x, z, 0.05, a, a + Math.PI / 2, 3).map(([p, q]) => [p, r.y + 0.012, q]);
  b.add('car_paint', tube([...corner(r.half - 0.04, r.front - 0.04, 0), ...corner(-r.half + 0.04, r.front - 0.04, Math.PI / 2),
    ...corner(-r.half + 0.04, r.rear + 0.04, Math.PI), ...corner(r.half - 0.04, r.rear + 0.04, Math.PI * 1.5)], 0.0125,
    { sides: 6, closed: true }), iron);
  both('car_paint', tube([[0.25, 0.29, -0.04], [0.25, 0.29, 0.8]], 0.016, { sides: 6 }), iron);
  b.add('car_paint', tube([[-0.36, SMALL, FRONT], [0.36, SMALL, FRONT]], 0.016, { sides: 6 }), iron);

  // Rear half of a bicycle: a low bent tube, seat tube, stays.
  const pipe = (points, radius, sides = 7) => b.add('car_paint', tube(points, radius, { sides, caps: false }), iron);
  pipe([[0, 0.52, -0.045], [0, 0.42, -0.1], [0, 0.32, -0.24], CRANK], 0.021); pipe([[0, 0.29, 0.1], [0, 0.29, -0.1], CRANK], 0.018);
  pipe([CRANK, [0, 0.76, -0.565]], 0.0155);
  both('car_paint', tube([[0.014, 0.72, -0.553], [0.056, BIG, REAR]], 0.008, { sides: 5, caps: false }), iron);
  both('car_paint', tube([[0.03, 0.29, -0.43], [0.056, BIG, REAR]], 0.01, { sides: 5, caps: false }), iron);
  b.add('car_paint', slab([...arc(CRANK[2], CRANK[1], 0.107, -1.7, 1.45, 8), ...arc(REAR, BIG, 0.05, 1.5, 4.6, 5)], { depth: 0.022, bevel: 0.006 }),
    { x: -0.052, ry: -Math.PI / 2, ...iron });
  b.add('chrome', tube([[0, 0.75, -0.56], [0, 0.9, -0.612]], 0.0125, { sides: 6 }), BRIGHT);
  saddle(b, { y: 0.94, z: -0.63 }, linear('#5b3520'));
  cranks(b, CRANK, 0.35);
  buildSpokedWheel(b.at({ y: BIG, z: REAR }), { radius: BIG, spokes: 28 });
  mudguard(b, [0, BIG, REAR], 0.368, 0.5, 3.5);
  b.add('car_paint', box(0.05, 0.062, 0.028, { bevel: 0.01 }), { y: 0.585, z: REAR - 0.296, rx: 0.55, tint: LAMP_RED });
  for (const s of [1, -1]) {
    buildSpokedWheel(b.at({ x: s * 0.405, y: SMALL, z: FRONT, rz: s * 0.02 }), { radius: SMALL, spokes: 20 });
    mudguard(b, [s * 0.405, SMALL, FRONT], 0.315, 0.35, 2.75, { half: 0.032 });
  }
  both('chrome', tube([[0.436, SMALL, FRONT], [0.436, SMALL + 0.2, FRONT + 0.235]], 0.003, { sides: 3 }), BRIGHT);

  // Push bar with grips, brake lever and bell; two lamps on the nose of the box.
  b.add('chrome', tube([[-0.33, 0.78, -0.05], [-0.325, 0.95, -0.12], [-0.3, 1.02, -0.2], [-0.24, 1.035, -0.23], [0.24, 1.035, -0.23],
    [0.3, 1.02, -0.2], [0.325, 0.95, -0.12], [0.33, 0.78, -0.05]], 0.0135, { sides: 7 }), BRIGHT);
  both('rubber', tube([[0.13, 1.035, -0.23], [0.245, 1.035, -0.23]], 0.0185, { sides: 7 }), { tint: linear('#2c221c') });
  b.add('chrome', tube([[-0.1, 1.03, -0.235], [-0.12, 1.01, -0.28], [-0.23, 1.0, -0.29]], 0.005, { sides: 4 }), BRIGHT);
  both('car_paint', box(0.06, 0.036, 0.016, { bevel: 0.006 }), { x: 0.27, y: 0.37, z: 0.852, tint: [0.75, 0.73, 0.66] });
  both('car_paint', box(0.03, 0.03, 0.016, { bevel: 0.006 }), { x: 0.2, y: 0.37, z: 0.852, tint: AMBER });
}

const PARCELS = [[-0.16, 0.42, 0.24, 0.3, 0.34, 0.36, 0.05, '#a27c4d'], [0.17, 0.42, 0.2, 0.3, 0.26, 0.3, -0.08, '#b89a6c'],
  [0.12, 0.42, 0.6, 0.38, 0.4, 0.34, 0.12, '#97713f'], [-0.17, 0.42, 0.64, 0.24, 0.5, 0.26, -0.05, '#c4b38f'],
  [-0.13, 0.76, 0.28, 0.26, 0.17, 0.22, 0.3, '#b08b59']];
function load(b) {
  for (const [x, y, z, w, h, d, ry, colour] of PARCELS) {
    b.add('rubber', box(w, h, d, { base: true, bevel: 0.004 }), { x, y: y - 0.09, z, ry, tint: linear(colour) });
    b.add('rubber', box(w + 0.002, h + 0.002, 0.045, { base: true }), { x, y: y - 0.09, z, ry, tint: linear('#cdb98f') });
  }
  b.add('rubber', tube([[0.26, 0.4, 0.1], [0.2, 1.18, -0.0]], 0.032, { sides: 9 }), { tint: linear('#d2c5a3') });
}

const PAINTS = ['#26362f', '#5a1f1b', '#2b3036', '#6c5a34'], SHADE = '#3b2211'; // sign writers put a dark edge round light letters on wood

export function buildTrike(b, item, ctx, rng) {
  remember(ctx, 'trike', () => new Prefab(assemble)).place(b, {}, { body: linear(item.paint || rng.pick(PAINTS)) });
  if (rng.chance(0.75)) remember(ctx, 'trike load', () => new Prefab(load)).place(b);
  const name = stamp(ctx, 'trike side', { width: 0.72, height: 0.2, sharpness: 420 }, (g, w, h) => {
    fitted(g, 'LAST MILE', w / 2, h * 0.38, w - 2, h * 0.68, { font: 'Rockwell, serif', weight: '700', colour: CREAM, spacing: 0.04, rim: SHADE });
    fitted(g, 'it is always the longest one', w / 2, h * 0.87, w * 0.94, 4.4, { font: 'Rockwell, serif', weight: '700', colour: CREAM, rim: SHADE });
  });
  const mid = at(0.72); // above the wheel and its mudguard
  for (const s of [1, -1]) name.add(b, { x: s * (mid.half + 0.011), y: mid.y, z: 0.47, ry: (s * Math.PI) / 2, rx: lean });
  stamp(ctx, 'trike front', { width: 0.44, height: 0.1, sharpness: 420 }, (g, w, h) => {
    fitted(g, 'one stop at a time', w / 2, h / 2, w - 1.6, h, { font: 'Rockwell, serif', weight: '700', colour: CREAM, rim: SHADE });
  }).add(b, { y: at(0.62).y, z: at(0.62).front + 0.011, rx: rake.front });
  numberPlate(ctx, `10.1.1.${rng.int(2, 254)}`).add(b, { y: 0.47, z: REAR - 0.35, rx: -0.36, ry: Math.PI, s: 0.36 });
  return { obstacle: { w: 0.9, d: 2.2, z: -0.1 } };
}
