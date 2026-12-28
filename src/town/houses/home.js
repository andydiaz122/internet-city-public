// The home: the smallest house, the visitor's own. Whitewashed brick, a slate roof with one dormer, a lamp that is on, a name plate, the door in the
// blue that means one can follow it, and a garden one metre deep.
import { linear } from '../../geometry/colour.js';
import { box, tube, turned } from '../../geometry/shapes.js';
import { fitWindows, raiseWall } from '../../world/facades/dress.js';
import { sill } from '../../world/facades/heads.js';
import { chimney } from '../../world/facades/roofs.js';
import { Sculpt } from '../../world/facades/sculpt.js';
import { dormer, slateSlope } from '../../world/facades/slates.js';
import { brickArch } from '../../world/facades/walls.js';
import { casement, sash } from '../../world/facades/windows.js';
import { addPlants } from '../../world/plants.js';
import { GARDEN, HOUSES } from '../plan.js';
import { beside, flanks, gable, gutter, ridge, shutters, wornStep } from './parts.js';
import { hangingLantern, IRON } from './things.js';

const EAVES = 5.75, RIDGE = 9.0;

export function home(house) {
  const { b, fine, w, d, rng, paint } = house, half = w / 2, plan = HOUSES.home, side = (x) => plan.front.x - x; // this front looks north: left and right change places
  const lime = paint('brick_painted', '#ece4d2', 0.9), green = linear('#5d7466').map((v) => v * 0.9), cream = linear('#ece5d3').map((v) => v * 0.8), slate = paint('stucco', '#5c6167', 0.95);
  const door = { x: side(plan.door.x), y: 0, w: plan.door.w, h: plan.door.h + 0.34, rise: 0, floor: 0 }, big = { x: side(plan.window.x), y: plan.window.y, w: plan.window.w, h: plan.window.h, rise: 0, floor: 0 };
  const upper = [-2.2, 0.0, 2.25].map((x) => ({ x, y: 3.55, w: 0.98, h: 1.36, rise: 0.09, floor: 1 })), small = { x: -2.2, y: 1.05, w: 0.98, h: 1.25, rise: 0.09, floor: 0 };
  raiseWall(b, [big, small, ...upper], { material: 'brick_painted', tint: lime, x0: -half, x1: half, y1: EAVES, rng, reveal: 0.17, top: EAVES, soot: 0.3, strength: 0.9, foot: 0.3, sill: 0.1, niches: [door] });
  b.add('stucco', new Sculpt().slab(-half, door.x - door.w / 2 - 0.12, 0, 0.42, 0, 0.035, 0.014, 'lrt').slab(door.x + door.w / 2 + 0.12, half, 0, 0.42, 0, 0.035, 0.014, 'lrt').build(), { tint: paint('stucco', '#6b6a64', 0.8), grime: 0.4 });
  for (const o of [...upper, small]) b.add('brick_painted', brickArch({ w: o.w, rise: o.rise, thick: 0.2, proud: 0.014, steps: 7 }), { x: o.x, y: o.y + o.h, tint: lime.map((v) => v * 0.92), grime: 0.14 });
  b.add('brick_painted', brickArch({ w: big.w, rise: 0, thick: 0.22, proud: 0.014, steps: 11 }), { x: big.x, y: big.y + big.h, tint: lime.map((v) => v * 0.92), grime: 0.14 });
  for (const o of [big, small, ...upper]) b.add('limestone', sill(o.w, { high: 0.08, out: 0.09, ear: 0.07, deep: 0.16 }), { x: o.x, y: o.y, tint: paint('limestone', '#c9bfa8', 0.85), grime: 0.3 });
  const glass = { life: 'home', span: 1, dirt: 0.1, tint: cream, set: 0.11, grime: 0.1 };
  fitWindows(b, upper, { ...glass, lit: 0.35, seed: 'home upstairs', unit: (o, i) => sash({ w: o.w, h: o.h, rise: o.rise, upper: [2, 2], lower: [2, 2], variant: i, open: i === 1 ? 0.16 : 0 }) });
  fitWindows(b, [small], { ...glass, lit: 1, seed: 'home small', unit: (o) => sash({ w: o.w, h: o.h, rise: o.rise, upper: [2, 2], lower: [2, 2] }) });
  bigWindow(b, fine, big, cream);
  for (const o of [...upper, small]) shutters(b, o, { tint: green, rng, wide: 0.46, lean: 0.09 });
  shutters(b, big, { tint: green, rng, wide: 0.6, lean: 0.12 });
  for (const o of [upper[0], upper[2]]) addPlants(fine, { kind: 'windowbox', length: 0.94, height: 0.4, seed: `home box ${o.x}`, plant: o.x > 0 ? 'mums' : 'heather', x: o.x, y: o.y + 0.005, z: 0.1, brackets: false });
  addPlants(fine, { kind: 'windowbox', length: 1.44, height: 0.42, seed: 'home box front', plant: 'greens', brackets: true, x: big.x, y: big.y - 0.12, z: 0.18 });
  entrance(house, door, cream);
  flanks(house, { material: 'brick_painted', tint: lime.map((v) => v * 0.95), h: EAVES, from: 0.02, sides: 'rb' });
  towardLane(house, lime, green, cream);
  roof(house, slate, lime, cream);
  garden(house, door);
}

/** The flank on South Lane: three windows, a pipe, and ivy that has reached the eaves at the corner. */
function towardLane(house, lime, green, cream) {
  const { d, rng, paint } = house, c = beside(house, 'l'), a = d / 2, list = [{ x: 2.5, y: 3.55, w: 0.9, h: 1.3 }, { x: -1.6, y: 3.55, w: 0.9, h: 1.3 }, { x: -1.6, y: 1.05, w: 0.9, h: 1.25 }].map((o, floor) => ({ ...o, rise: 0.08, floor }));
  raiseWall(c, list, { material: 'brick_painted', tint: lime.map((v) => v * 0.95), x0: -a, x1: a, y1: EAVES, rng, reveal: 0.16, top: EAVES, soot: 0.4, strength: 0.9, foot: 0.35 });
  fitWindows(c, list, { life: 'home', lit: 0.5, span: 1, dirt: 0.15, tint: cream, set: 0.11, seed: 'home lane', unit: (o, i) => sash({ w: o.w, h: o.h, rise: o.rise, upper: [2, 2], lower: [2, 2], variant: i }) });
  for (const o of list) {
    c.add('brick_painted', brickArch({ w: o.w, rise: o.rise, thick: 0.2, proud: 0.014, steps: 7 }), { x: o.x, y: o.y + o.h, tint: lime.map((v) => v * 0.9), grime: 0.16 });
    c.add('limestone', sill(o.w, { high: 0.08, out: 0.08, ear: 0.07, deep: 0.15 }), { x: o.x, y: o.y, tint: paint('limestone', '#c9bfa8', 0.85), grime: 0.35 });
    shutters(c, o, { tint: green, rng, wide: 0.44, lean: 0.08 });
  }
  addPlants(beside(house, 'l', house.fine), { kind: 'ivy', width: 1.9, height: 5.4, seed: 'home lane ivy', x: 0.7, y: 0.02, z: 0.03 });
  addPlants(beside(house, 'l', house.fine), { kind: 'pot', size: 0.55, plant: 'conifer', seed: 'home lane pot', x: 3.2, y: 0, z: 0.34 });
}

/** The window of the room one can sit in: real glass with the room of rooms/home.js behind it. */
function bigWindow(b, fine, o, cream) {
  const u = casement({ w: o.w, h: o.h, lights: [2, 3], variant: 2 }), at = { x: o.x, y: o.y, z: -0.11 };
  b.add('wood_painted', u.wood, { ...at, tint: cream, grime: 0.1 });
  b.add('wood_painted', u.wood, { ...at, z: at.z - 0.06, ry: Math.PI, tint: cream, grime: 0.1 }); // the side that whoever sits at the desk behind it sees
  fine.add('shop_glass', u.glass, { ...at, grime: 0 });
  b.add('wood_painted', new Sculpt().block(o.x - o.w / 2, o.x - o.w / 2, o.y, o.y + o.h, -0.3, -0.12, 'r').block(o.x + o.w / 2, o.x + o.w / 2, o.y, o.y + o.h, -0.3, -0.12, 'l').block(o.x - o.w / 2, o.x + o.w / 2, o.y + o.h, o.y + o.h, -0.3, -0.12, 'u').block(o.x - o.w / 2, o.x + o.w / 2, o.y, o.y, -0.3, -0.12, 't').build(), { tint: cream, grime: 0.1 });
}

/** Door case with a row of small panes over the door, a hood on two brackets, the lamp, and the step. The leaf hangs in town.js. */
function entrance({ b, fine }, o, cream) {
  const a = o.w / 2, wood = { tint: cream, grime: 0.12 }, m = new Sculpt(), head = HOUSES.home.door.h, x = o.x;
  for (const s of [-1, 1]) { const p = s < 0 ? [x - a - 0.13, x - a] : [x + a, x + a + 0.13]; m.slab(...p, 0, o.h + 0.05, -0.01, 0.05, 0.012, 'lrt').slab(p[0] - 0.015, p[1] + 0.015, 0, 0.2, 0, 0.066, 0.01, 'lrt'); m.block(x + s * (a - 0.01), x + s * (a - 0.01), 0, o.h, -0.3, 0, s < 0 ? 'r' : 'l'); } // the lining stands a centimetre before the brick: two faces in one plane flicker
  m.block(x - a, x + a, o.h - 0.01, o.h - 0.01, -0.3, 0, 'u').slab(x - a - 0.13, x + a + 0.13, o.h, o.h + 0.14, -0.01, 0.055, 0.012);
  m.slab(x - a, x + a, head, head + 0.06, -0.16, -0.06, 0.008, 'tu').block(x - a, x + a, head - 0.014, head + 0.06, -0.16, -0.16, 'b') // its back ends inside the closed leaf, so that no light comes in over the door
    .block(x - a, x + a, head + 0.06, head + 0.06, -0.31, -0.16, 'u'); // and from there the lintel goes on to the wall of the room
  for (const k of [-1, 0, 1]) m.block(x + (k * o.w) / 4 - 0.011, x + (k * o.w) / 4 + 0.011, head + 0.06, o.h, -0.13, -0.09, 'flr');
  // A small hood of boards covered with lead.
  m.slab(x - a - 0.36, x + a + 0.36, o.h + 0.24, o.h + 0.31, 0, 0.62, 0.014);
  for (const s of [-1, 1]) m.bar([x + s * (a + 0.2), o.h - 0.12, 0.04], [x + s * (a + 0.2), o.h + 0.24, 0.46], 0.055, 0.05).bar([x + s * (a + 0.2), o.h - 0.2, 0.03], [x + s * (a + 0.2), o.h + 0.26, 0.03], 0.055, 0.05);
  b.add('wood_painted', m.build(), wood);
  b.add('metal_painted', new Sculpt().quad([x - a - 0.38, o.h + 0.31, 0.65], [x + a + 0.38, o.h + 0.31, 0.65], [x + a + 0.38, o.h + 0.42, 0], [x - a - 0.38, o.h + 0.42, 0], [0, 0.985, 0.17], [0, 0], [1.7, 0], [1.7, 0.7], [0, 0.7]).build(), { tint: linear('#6d7274'), grime: 0.3 });
  fine.add('shop_glass', new Sculpt().block(x - a, x + a, head + 0.06, o.h, -0.11, -0.11, 'f').build(), { grime: 0 });
  // The lamp that is always on, on the side of the handle.
  b.add('iron', new Sculpt().slab(-0.045, 0.045, -0.12, 0.12, 0, 0.018, 0.006).bar([0, 0.02, 0], [0, 0.05, 0.2], 0.02).build(), { x: x - a - 0.36, y: 1.98, tint: IRON });
  hangingLantern(b, fine, { x: x - a - 0.36, y: 2.03, z: 0.2, drop: 0.05, s: 0.95 });
  b.add('limestone', wornStep(1.35, 0.46, 0.05, 0.03, 'home'), { x, z: -0.02, tint: [1.35, 1.27, 1.12], grime: 0.06 }); // always in the shade of the house: stone needs its full colour here
  b.add('limestone', box(o.w, 0.044, 0.34, { base: true }), { x, y: -0.002, z: -0.15, tint: [1.25, 1.17, 1.03], grime: 0.08 }); // from the step to the floor of the room
}

function roof(house, slate, lime, cream) {
  const { b, w, d, rng } = house, a = w / 2, m = -d / 2, k = (RIDGE - EAVES) / (d / 2), front = 0.26, y0 = EAVES + 0.06 - front * k, o = { x: -0.02, w: 0.92, h: 1.02, y: 6.42 };
  const z = -(o.y - EAVES) / k + 0.18; // the face of the dormer stands a little behind the wall
  b.add('stucco', slateSlope(w + 0.24, y0, front, RIDGE, m, { row: 0.22, slate: 0.26, shape: 'square', seed: 'home front' }), { tint: slate, grime: 0.12 });
  b.add('stucco', new Sculpt().quad([a + 0.12, EAVES, -d - 0.1], [-a - 0.12, EAVES, -d - 0.1], [-a - 0.12, RIDGE, m], [a + 0.12, RIDGE, m], [0, 0.84, -0.54], [0, 0], [w, 0], [w, 6], [0, 6]).build(), { tint: slate, grime: 0.2 });
  for (const s of [-1, 1]) b.add('brick_painted', new Sculpt().sheet([[0, EAVES - 0.02], [d * s, EAVES - 0.02], [(d / 2) * s, RIDGE - 0.04]], [s * a, 0, 0], [0, 0, -s], [0, 1, 0]).build(), { tint: lime, grime: 0.22 });
  ridge(b, [-a - 0.12, RIDGE + 0.02, m], [a + 0.12, RIDGE + 0.02, m], { tint: [0.5, 0.24, 0.15], rng });
  b.add('wood_painted', new Sculpt().slab(-a - 0.1, a + 0.1, y0 - 0.17, y0 + 0.0, front - 0.14, front - 0.02, 0.012, 'lru').block(-a, a, y0 - 0.12, y0 - 0.12, 0, front - 0.1, 'u').build(), { tint: cream, grime: 0.2 });
  gutter(b, { x0: -a - 0.1, x1: a + 0.1, y: y0 + 0.0, z: front - 0.02, tint: linear('#59605f'), pipes: [-a + 0.2], wall: 0.07 });
  const deep = 1.9, parts = dormer(o.w, o.h, deep, 'gable'), at = { x: o.x, y: o.y, z };
  b.add('wood_painted', parts.trim, { ...at, tint: cream, grime: 0.14 }); b.add('stucco', parts.cheeks, { ...at, tint: slate, grime: 0.15 });
  b.add('stucco', parts.roof, { ...at, tint: slate, grime: 0.1 }); b.add('wood_painted', parts.head, { ...at, y: o.y + parts.headY, tint: cream, grime: 0.14 });
  fitWindows(b, [{ x: o.x, y: o.y, w: o.w, h: o.h, z, rise: 0, floor: 2 }], { seed: 'home dormer', life: 'home', lit: 1, span: 1, dirt: 0.1, tint: cream, set: 0.05, grime: 0.12, unit: (q) => casement({ w: q.w, h: q.h, lights: [2, 2] }) });
  gable(b, 'wood_painted', [[o.x - o.w / 2 - 0.12, o.y + o.h + 0.1], [o.x + o.w / 2 + 0.12, o.y + o.h + 0.1], [o.x, o.y + o.h + 0.62]], { z: z - 0.05, tint: cream, grime: 0.18 });
  chimney({ up: b, rng }, 2.5, m + 0.55, { high: 1.5, wide: 1.0, deep: 0.55, pots: 2, deck: RIDGE - 0.75, tint: lime.map((v) => v * 0.9) });
}

/** One metre of garden: a low iron fence, a gate that stands open, a path of three flags, and what grows by itself. */
function garden(house, door) {
  const { b, fine, w, rng } = house, half = w / 2, deep = 1, gate = GARDEN.gate.w / 2, iron = { tint: IRON, grime: 0.15 }, high = 0.72, x = door.x;
  const run = (p, q) => {
    const l = q - p, n = Math.round(l / 0.115), m = new Sculpt();
    for (let i = 0; i <= n; i++) { const at = p + (l * i) / n, post = i === 0 || i === n; if (post) m.block(at - 0.02, at + 0.02, 0, high + 0.12, deep - 0.02, deep + 0.02, 'fblrt'); else m.rod([at, 0.08, deep], [at, high + 0.02 + (i % 2) * 0.05, deep], 0.016); }
    for (const y of [0.12, high - 0.08]) m.block(p, q, y, y + 0.022, deep - 0.012, deep + 0.012, 'fbtu');
    b.add('railing', m.build(), iron);
    b.add('limestone', box(l + 0.08, 0.09, 0.15, { base: true, bevel: 0.015 }), { x: (p + q) / 2, z: deep, tint: [0.5, 0.48, 0.43], grime: 0.45 });
    for (const at of [p, q]) b.add('iron', turned([[0, 0], [0.034, 0.012], [0.04, 0.036], [0.028, 0.062], [0, 0.076]], 8), { x: at, y: high + 0.115, z: deep, ...iron });
  };
  run(-half + 0.02, x - gate); run(x + gate, half - 0.02);
  for (const s of [-1, 1]) { // the short ends, back to the wall
    const m = new Sculpt();
    for (let i = 1; i < 9; i++) m.rod([0, 0.08, (deep * i) / 9], [0, high + 0.02 + (i % 2) * 0.05, (deep * i) / 9], 0.016);
    for (const y of [0.12, high - 0.08]) m.block(-0.012, 0.012, y, y + 0.022, 0, deep, 'lrtu');
    b.add('railing', m.build(), { x: s * (half - 0.02), ...iron });
    b.add('limestone', box(0.15, 0.09, deep + 0.04, { base: true, bevel: 0.015 }), { x: s * (half - 0.02), z: deep / 2, tint: [0.5, 0.48, 0.43], grime: 0.45 });
  }
  // The gate stands open, inward.
  const g = new Sculpt(), wide = GARDEN.gate.w - 0.06;
  for (let i = 0; i <= 8; i++) g.rod([(wide * i) / 8, 0.07, 0], [(wide * i) / 8, 0.6 + Math.sin((Math.PI * i) / 8) * 0.16, 0], i % 8 ? 0.015 : 0.03);
  for (const y of [0.11, 0.5]) g.block(0, wide, y, y + 0.02, -0.01, 0.01, 'fbtu');
  b.add('railing', g.build(), { x: x - gate + 0.03, z: deep - 0.02, ry: 1.38, ...iron });
  addPlants(fine, { kind: 'hedge', length: 1.7, height: 0.5, seed: 'home hedge', x: (x + gate + half) / 2 + 0.72, z: 0.62 });
  addPlants(fine, { kind: 'pot', size: 0.62, plant: 'laurel', seed: 'home pot 1', x: x + 0.86, z: 0.34 });
  addPlants(fine, { kind: 'pot', size: 0.42, plant: 'asters', seed: 'home pot 2', x: x + 1.22, z: 0.52 });
  addPlants(fine, { kind: 'hedge', length: 2.1, height: 0.42, seed: 'home hedge 2', x: -half + 1.25, z: 0.55 });
  addPlants(fine, { kind: 'ivy', width: 1.0, height: 3.6, seed: 'home ivy', x: -half + 0.62, y: 0.05, z: 0.03 });
  b.add('soil', box(w - 0.1, 0.03, deep - 0.1, { base: true }), { z: deep / 2, y: -0.014, tint: [2.1, 1.9, 1.7], grime: 0.1 });
  for (let i = 0; i < 3; i++) {
    const pale = rng.range(1.35, 1.65);
    b.add('limestone', box(0.84 + rng.range(-0.05, 0.05), 0.05, 0.31, { base: true, bevel: 0.012 }), { x: x + rng.range(-0.02, 0.02), z: 0.6 + i * 0.335 - 0.12, y: 0.004, ry: rng.range(-0.02, 0.02), tint: [pale, pale * 0.95, pale * 0.86], grime: 0.06 });
  }
  // A watering can that has been forgotten by the step.
  const can = b.at({ x: x + 0.66, z: 0.86, ry: 2.2, y: 0.03 }), tin = { tint: linear('#7d8a86').map((v) => v * 0.9), grime: 0.3 };
  can.add('metal_painted', turned([[0, 0], [0.095, 0.002], [0.1, 0.012], [0.092, 0.2], [0.096, 0.206], [0.088, 0.206], [0.084, 0.03], [0, 0.03]], 14), tin);
  can.add('metal_painted', tube([[0.08, 0.05, 0], [0.18, 0.13, 0], [0.27, 0.25, 0]], 0.014, { sides: 6 }), tin);
  can.add('metal_painted', tube([[-0.09, 0.05, 0], [-0.17, 0.12, 0], [-0.12, 0.25, 0], [0.0, 0.29, 0], [0.08, 0.2, 0]], 0.008, { sides: 5 }), tin);
}
