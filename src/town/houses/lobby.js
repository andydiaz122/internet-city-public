// What one sees through the door and the tall windows of the reading room: a small lobby with a way out at its back, and on both sides of it a hall with
// books up to the ceiling, long tables and lamps. Nobody walks here, so all of it is seen from the square only.
import { linear, LINK } from '../../geometry/colour.js';
import { box, turned } from '../../geometry/shapes.js';
import { once } from '../../world/facades/once.js';
import { Sculpt } from '../../world/facades/sculpt.js';
import { faceStreet, lit } from '../../world/shopfronts/room.js';
import { HOUSES } from '../plan.js';

const PAPER = ['#7d3328', '#2f4a3c', '#8a6a34', '#4b3b52', '#a08a62', '#23404a', '#5d2a22', '#b7a582', '#39434a', '#94502f', '#c9b88e'].map(linear);

/** Shelves full of books against a wall: `long` metres wide, `rows` high, front at z = 0 and everything behind it. The wood and the books come as two
 *  geometries; `grime` of a corner is how much lamplight falls there. */
function shelves(rng, long, rows, step = 0.4) {
  const wood = new Sculpt(), books = new Sculpt(), h = rows * step + 0.12, bays = Math.max(1, Math.round(long / 1.05)), bay = long / bays;
  for (let i = 0; i <= bays; i++) wood.block(-long / 2 + i * bay - 0.02, -long / 2 + i * bay + 0.02, 0, h, -0.26, 0.012, 'flr');
  wood.block(-long / 2, long / 2, h, h + 0.09, -0.26, 0.05, 'ftu');
  for (let k = 0; k <= rows; k++) wood.block(-long / 2, long / 2, k * step + 0.06, k * step + 0.09, -0.26, 0, 'ftu');
  wood.shade(0.35).block(-long / 2, long / 2, 0, h, -0.26, -0.26, 'f').shade(1);
  for (let k = 0; k < rows; k++) for (let i = 0; i < bays; i++) {
    const y = k * step + 0.09, glow = 0.1 * Math.sin((Math.PI * (k + 0.5)) / rows), x1 = -long / 2 + (i + 1) * bay - 0.03;
    let x = -long / 2 + i * bay + 0.03, set = rng.pick(PAPER), left = 0;
    const end = rng.chance(0.2) ? x1 - rng.range(0.1, 0.4) : x1;
    while (x < end) {
      if (left-- <= 0) { set = rng.pick(PAPER); left = rng.chance(0.25) ? rng.int(4, 9) : rng.int(0, 2); } // volumes of one work stand together
      const t = Math.min(end - x, rng.range(0.024, 0.055)), tall = left > 2 ? 0.27 : rng.range(0.19, 0.31), c = rng.range(0.7, 1.25);
      if (t < 0.012) break;
      books.shade(set[0] * c, set[1] * c, set[2] * c, glow + rng.range(-0.05, 0.05)).block(x, x + t - 0.002, y, y + tall, -0.2, -0.03 - rng.range(0, 0.03), 'ft');
      x += t;
    }
  }
  return { wood: wood.build(), books: books.build(), h };
}

const SHADE = () => turned([[0.02, 0.1], [0.05, 0.1], [0.13, 0.02], [0.135, 0], [0.125, 0], [0.045, 0.085], [0, 0.085]], 12), FOOT = () => turned([[0, 0], [0.075, 0], [0.075, 0.012], [0.014, 0.03], [0.01, 0.32], [0, 0.33]], 8);

/** One half of the hall behind two tall windows. */
export function bookHall({ fine, rng }, floor) {
  faceStreet(fine.at({}));
  const WALL = linear('#c9b78c'), OAK = linear('#7a5230'), GREEN = linear('#1f5a3c'), high = 4.42, deep = 3.6, from = 1.42, to = 6.36, long = to - from;
  for (const s of [-1, 1]) {
    const c = fine.at({ x: (s * (from + to)) / 2, y: floor, z: -0.31 }), put = (g, o) => lit(c, g, { rough: 0.75, day: 0.12, light: 0.5, ...o });
    put(new Sculpt().block(-long / 2, long / 2, 0, 0, -deep, 0, 't').build(), { tint: linear('#6b4526'), light: 0.45, day: 0.4, rough: 0.35 });
    put(new Sculpt().block(-long / 2, long / 2, high, high, -deep, 0, 'u').build(), { tint: WALL, light: 0.62 });
    put(new Sculpt().block(-long / 2, long / 2, 0, high, -deep, -deep, 'f').block(-long / 2, -long / 2, 0, high, -deep, 0, 'r').block(long / 2, long / 2, 0, high, -deep, 0, 'l').build(), { tint: WALL, light: 0.6 });
    const back = shelves(rng, long - 0.1, 8);
    put(back.wood, { z: -deep + 0.28, tint: OAK, light: 0.55 }); put(back.books, { z: -deep + 0.28, light: 0.72 });
    // The far flank, which one sees along through the other window.
    const side = shelves(rng, deep - 0.9, 6);
    for (const t of [-1, 1]) { put(side.wood, { x: t * (long / 2 - 0.27), z: -deep / 2 - 0.2, ry: (-t * Math.PI) / 2, tint: OAK, light: 0.42 }); put(side.books, { x: t * (long / 2 - 0.27), z: -deep / 2 - 0.2, ry: (-t * Math.PI) / 2, light: 0.55 }); }
    // The ladder that runs on a rail.
    const ladder = new Sculpt();
    for (const t of [-1, 1]) ladder.bar([t * 0.2, 0.02, 0.62], [t * 0.2, 3.05, 0], 0.035, 0.05);
    for (let i = 1; i < 10; i++) ladder.block(-0.2, 0.2, i * 0.3, i * 0.3 + 0.025, 0.62 - 0.062 * i * 0.99 - 0.04, 0.62 - 0.062 * i * 0.99 + 0.04, 'ft');
    put(ladder.build(), { x: s * 0.55, z: -deep + 0.32, tint: linear('#a87842'), light: 0.7 });
    // Tables along the windows with green lamps, books left open, chairs pushed in.
    for (const x of [-1.2, 1.2]) {
      put(box(1.9, 0.045, 0.85, { bevel: 0.008 }), { x, y: 0.735, z: -1.35, tint: OAK, light: 0.85, rough: 0.35 });
      for (const [px, pz] of [[-0.85, -0.34], [0.85, -0.34], [-0.85, 0.34], [0.85, 0.34]]) put(box(0.07, 0.72, 0.07, { base: true }), { x: x + px, z: -1.35 + pz, tint: OAK, light: 0.3 });
      for (const t of [-0.5, 0.5]) {
        put(once('desk lamp foot', FOOT), { x: x + t, y: 0.76, z: -1.35, tint: linear('#a57c36'), light: 0.9, metal: 0.8, rough: 0.3 });
        put(once('desk lamp shade', SHADE), { x: x + t, y: 1.05, z: -1.35, sx: 1.25, tint: GREEN, light: 1, glow: 0.7, rough: 0.25 });
        put(box(0.18, 0.012, 0.03), { x: x + t, y: 1.045, z: -1.35, tint: [1, 0.86, 0.6], glow: 3.2 });
        for (const z of [-1.86, -0.8]) { put(box(0.42, 0.04, 0.4, { base: true }), { x: x + t, y: 0.43, z, tint: OAK, light: 0.4 }); put(box(0.42, 0.46, 0.03, { base: true }), { x: x + t, y: 0.46, z: z + (z < -1.35 ? -0.19 : 0.19), tint: OAK, light: 0.42 }); }
      }
      put(box(0.3, 0.02, 0.21, { base: true }), { x: x + rng.range(-0.2, 0.2), y: 0.758, z: -1.2, ry: rng.range(-0.4, 0.4), tint: linear('#efe6cf'), light: 1 });
      for (let i = 0; i < 3; i++) put(box(0.2, 0.035, 0.27, { base: true }), { x: x + 0.78, y: 0.758 + i * 0.036, z: -1.45, ry: rng.range(-0.3, 0.3), tint: rng.pick(PAPER), light: 0.9 });
    }
    // Globes of milk glass under the ceiling.
    for (const x of [-1.5, 0, 1.5]) {
      put(box(0.014, 0.9, 0.014, { base: true }), { x, y: high - 0.9, z: -2.0, tint: linear('#6b5a35'), light: 0.7 });
      put(once('hall globe', () => turned([[0, -0.15], [0.09, -0.12], [0.145, -0.04], [0.15, 0.02], [0.12, 0.09], [0.05, 0.135], [0, 0.14]], 14)), { x, y: high - 1.0, z: -2.0, tint: [1, 0.86, 0.62], glow: 1.9 });
    }
  }
}

export function bookLobby({ fine, rng }, floor) {
  faceStreet(fine.at({}));
  const c = fine.at({ y: floor, z: -0.32 }), w = 2.6, d = 2.3, h = 3.3, put = (g, o) => lit(c, g, { rough: 0.7, day: 0.18, ...o });
  put(box(w, 0.02, d, { base: true }), { z: -d / 2, y: -0.02, tint: linear('#7a4f2c'), light: 0.42, rough: 0.35, day: 0.35 });
  put(box(w, 0.03, d), { z: -d / 2, y: h, tint: linear('#d8c9a4'), light: 0.55 });
  put(box(w, h, 0.04, { base: true }), { z: -d - 0.02, tint: linear('#6f5a3a'), light: 0.75 });
  // The inner side of the front, round the door and the fan of glass over it, for whoever turns round once more.
  const a = HOUSES.reading.door.w / 2 - 0.01, spring = HOUSES.reading.door.h + 0.06, n = 10, front = new Sculpt(), piece = (...points) => front.sheet(points, [0, 0, 0], [-1, 0, 0], [0, 1, 0]);
  const arch = Array.from({ length: n + 1 }, (_, i) => [Math.cos((Math.PI * i) / n) * a, spring + Math.sin((Math.PI * i) / n) * a]);
  for (const s of [-1, 1]) piece([s * a, 0], [(s * w) / 2, 0], [(s * w) / 2, h], [s * a, h]);
  for (let i = 0; i < n; i++) piece(arch[i], arch[i + 1], [arch[i + 1][0], h], [arch[i][0], h]);
  // The edge of that wall, back to the frame of the door: without it the street shows through a slit beside the hinges. It stands a centimetre before the
  // stone of the opening, because two faces in one plane flicker.
  front.block(-a, -a, 0, spring, 0, 0.1, 'r').block(a, a, 0, spring, 0, 0.1, 'l');
  for (let i = 0; i < n; i++) {
    const p = arch[i], q = arch[i + 1], t = (Math.PI * (i + 0.5)) / n;
    front.quad([...q, 0], [...p, 0], [...p, 0.1], [...q, 0.1], [-Math.cos(t), -Math.sin(t), 0], [i + 1, 0], [i, 0], [i, 0.1], [i + 1, 0.1]);
  }
  put(front.build(), { tint: linear('#c9b78c'), light: 0.6 });
  for (const s of [-1, 1]) {
    const side = shelves(rng, d - 0.1, 7);
    put(side.wood, { x: s * (w / 2 - 0.27), z: -d / 2, ry: (-s * Math.PI) / 2, tint: linear('#7a5230'), light: 0.5 });
    put(side.books, { x: s * (w / 2 - 0.27), z: -d / 2, ry: (-s * Math.PI) / 2, light: 0.7 });
  }
  // The door at the back, in the same blue, with light under it.
  put(box(1.02, 2.2, 0.05, { base: true }), { z: -d + 0.02, tint: linear('#d9cba6').map((v) => v * 0.7), light: 0.8 });
  put(box(0.86, 2.08, 0.05, { base: true }), { z: -d + 0.045, tint: linear(LINK), light: 1, glow: 0.16 });
  put(box(0.86, 0.016, 0.06, { base: true }), { z: -d + 0.05, tint: [1, 0.9, 0.7], glow: 3 });
  put(box(0.03, 0.03, 0.05), { x: 0.34, y: 1.02, z: -d + 0.09, tint: [1, 0.8, 0.4], light: 1 });
  put(box(0.24, 0.05, 0.24), { y: h - 0.14, z: -d * 0.45, tint: [1, 0.86, 0.6], glow: 2.6 });
}
