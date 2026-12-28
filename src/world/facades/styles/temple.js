// The archive on the square: a porch of six Ionic columns under a pediment, a deep wall behind them, a zinc roof.
import { linear } from '../../../geometry/colour.js';
import { turned } from '../../../geometry/shapes.js';
import { wallLamp } from '../clutter.js';
import { pilaster } from '../columns.js';
import { cornice } from '../crowns.js';
import { fitWindows, raiseWall } from '../dress.js';
import { architrave, hood, sill } from '../heads.js';
import { bays, shift } from '../house.js';
import { gabled } from '../metalroof.js';
import { once } from '../once.js';
import { ionic, scroll } from '../orders.js';
import { Sculpt, surround } from '../sculpt.js';
import { closeSides } from '../sides.js';
import { panel } from '../walls.js';
import { steel } from '../windows.js';
import { inscribe } from './library.js';

const HIGH = 5.0, R = 0.4, AXIS = 0.08, FORWARD = 0.46, PORCH = 1.75; // columns, their axis in front of the building line, depth of the porch
const ENTABLATURE = { high: 1.34, out: 0.56 };

export function temple(house) {
  const { spec, up, w, d, paint, ctx, sx } = house, c = spec.colours;
  house.party = house.wall;
  house.eaves = HIGH;
  const look = { wall: house.wall.tint, stone: paint('stone_trim', shift(c.wall, 0.1)), shade: paint('stone_trim', c.trim), bronze: linear('#4a3a2a'), metal: linear('#747d7f') };
  // The entablature rests on the outermost columns, so they move out with it at the street corner and stay inside the lot at the other end.
  const x0 = -w / 2 + (sx < 0 ? -AXIS : R + 0.06), x1 = w / 2 - (sx > 0 ? -AXIS : R + 0.06), step = (x1 - x0) / 5, columns = Array.from({ length: 6 }, (_, i) => x0 + step * i);
  const middle = (columns[0] + columns[5]) / 2;
  porch(house, columns, step, look);
  for (const front of house.fronts) if (!front.main) sideStreet(house, front, look);
  const top = HIGH + ENTABLATURE.high;
  cornice(house, { y: HIGH, ...ENTABLATURE, kind: 'classical', material: 'stone_trim', tint: look.stone, grime: 0.1, forward: FORWARD, dentil: { size: 0.12, gap: 0.09, high: 0.14, out: 0.12 } });
  inscribe(ctx, up, { text: 'ANNO MCMXCVI', x: middle, y: HIGH + ENTABLATURE.high * 0.41, z: FORWARD + 0.031, wide: 6.4, high: 0.38 });
  const reach = (x1 - x0) / 2 + R + 0.02 + ENTABLATURE.out - 0.04, rise = 1.95;
  pediment(up, { middle, reach, y: top + 0.03, rise }, look);
  closeSides(house, { side: top, ads: 0 });
  const roof = { x0: middle - reach - 0.02, x1: middle + reach + 0.02, mid: middle, y0: top + 0.1, y1: top + rise + 0.38, z0: -d, z1: FORWARD + 0.3 };
  up.add('metal_painted', gabled(roof), { tint: look.metal, grime: 0.12 });
  up.add('limestone', new Sculpt().sheet([[-roof.x1, top], [-roof.mid, roof.y1], [-roof.x0, top]], [0, 0, -d], [-1, 0, 0], [0, 1, 0]).build(), { tint: look.wall, grime: 0.2 });
}

/** Columns, the floor they stand on, the coffered ceiling and the wall in the shade behind them. */
function porch(house, columns, step, look) {
  const { up, w, rng, spec, sx } = house, back = up.at({ z: -PORCH }), stone = { tint: look.stone, grime: 0.08 };
  const floor = new Sculpt().slab(-w / 2 - (sx < 0 ? 0.62 : 0), w / 2 + (sx > 0 ? 0.62 : 0), -0.02, 0.1, -PORCH, AXIS + 0.62, 0.02, 'lrt');
  up.add('stone_trim', floor.build(), { ...stone, grime: 0.3 });
  const column = ionic(HIGH - 0.1, R);
  for (const x of columns) up.add('stone_trim', column, { ...stone, x, y: 0.1, z: AXIS });
  const middles = columns.slice(1).map((x) => x - step / 2), openings = middles.map((x, i) => ({ x, y: i === 2 ? 0.12 : 1.0, w: i === 2 ? 1.5 : 1.24, h: i === 2 ? 3.4 : 2.65, rise: 0, floor: 0, door: i === 2 }));
  raiseWall(back, openings, { material: 'limestone', tint: look.wall, x0: -w / 2, x1: w / 2, y1: HIGH + 0.2, rng, reveal: 0.3, soot: 0.25, strength: 0.4, foot: 0.2, lay: house.lay });
  fitWindows(back, openings, { seed: `${spec.seed}porch`, life: 'hall', lit: 0.9, span: 2, material: 'metal_painted', tint: look.bronze, set: 0.22, unit: (o, i) => steel({ w: o.w, h: o.h, grid: o.door ? [2, 5] : [3, 6], bar: o.door ? 0.07 : 0.034, variant: i % 3 }) });
  for (const o of openings) {
    const at = { ...stone, x: o.x };
    back.add('stone_trim', architrave(o.w, o.h, { wide: o.door ? 0.24 : 0.18, out: 0.07 }), { ...at, y: o.y });
    back.add('stone_trim', hood(o.w, { crown: o.door ? 'gable' : 'flat', out: o.door ? 0.34 : 0.24, frieze: 0.14, ear: o.door ? 0.32 : 0.24, consoles: 0.4, pitch: 0.34 }), { ...at, y: o.y + o.h + (o.door ? 0.22 : 0.16) });
    if (!o.door) { back.add('stone_trim', sill(o.w, { high: 0.14, out: 0.12, ear: 0.2, deep: 0.3 }), { ...at, y: o.y }); back.add('stone_trim', panel(o.w, 0.5, { rim: 0.05, depth: 0.035 }).build(), { ...at, y: 0.5 }); }
  }
  for (const i of [1, 2, 3, 4]) back.add('stone_trim', pilaster(HIGH - 0.1, 0.6, 0.12, false), { ...stone, x: columns[i], y: 0.1 });
  for (const i of [2, 3]) wallLamp(back, { x: columns[i], y: 2.3, z: 0.12, tint: look.bronze, reach: 0.5, s: 1.25 });
  // Ceiling: beams from every column to the wall, and one along the row.
  const m = new Sculpt(), left = -w / 2, right = w / 2 + (sx > 0 ? FORWARD : 0), y = HIGH + 0.16;
  m.shade(0.94).block(left, right, y, y, -PORCH, 0, 'u').shade(1).block(left, right, HIGH, y, -0.34, 0, 'ub');
  for (const x of columns) m.block(x - 0.26, x + 0.26, HIGH, y, -PORCH, -0.34, 'lru');
  up.add('stone_trim', m.build(), { tint: look.shade, grime: 0.1 });
  // The end that meets the neighbour is a wall as thick as a column.
  if (sx) up.add('limestone', new Sculpt().block(sx > 0 ? -w / 2 : w / 2 - 0.5, sx > 0 ? -w / 2 + 0.5 : w / 2, 0, HIGH, -PORCH, -0.42, sx > 0 ? 'fr' : 'fl').build(), { tint: look.wall, grime: 0.1 });
}

/** The long side: deep pilasters in the rhythm of the columns, tall windows between them. The wall begins behind the porch. */
function sideStreet(house, front, look) {
  const { rng, spec } = house, b = front.batch, L = front.length, t = front.turn, from = t < 0 ? -L / 2 + PORCH : -L / 2, to = t < 0 ? L / 2 : L / 2 - PORCH, long = to - from, n = 4;
  const xs = bays(long, n, 0.4, from), pitch = (long - 0.8) / n, stone = { tint: look.stone, grime: 0.1 };
  const openings = xs.map((x) => ({ x, y: 1.0, w: 1.3, h: 3.05, rise: 0, floor: 0 }));
  raiseWall(b, openings, { material: 'limestone', tint: look.wall, x0: from, x1: to, y1: HIGH + 0.05, rng, reveal: 0.32, soot: 0.45, strength: 0.6, foot: 0.2, lay: house.lay, sill: 0.14 });
  fitWindows(b, openings, { seed: `${spec.seed}side`, life: 'hall', lit: 0.7, span: 2, material: 'metal_painted', tint: look.bronze, set: 0.24, unit: (o, i) => steel({ w: o.w, h: o.h, grid: [3, 7], bar: 0.034, vent: i === 1 ? [0, 4, 3, 2] : null, tilt: 0.24, variant: i % 3 }) });
  for (const o of openings) {
    b.add('stone_trim', architrave(o.w, o.h, { wide: 0.17, out: 0.07 }), { ...stone, x: o.x, y: o.y });
    b.add('stone_trim', hood(o.w, { crown: 'flat', out: 0.26, frieze: 0.14, ear: 0.22, consoles: 0.42 }), { ...stone, x: o.x, y: o.y + o.h + 0.15 });
    b.add('stone_trim', sill(o.w, { high: 0.14, out: 0.13, ear: 0.2, deep: 0.3 }), { ...stone, x: o.x, y: o.y, grime: 0.25 });
    b.add('stone_trim', panel(o.w, 0.52, { rim: 0.05, depth: 0.035 }).build(), { ...stone, x: o.x, y: 0.52 });
  }
  const p = pilaster(HIGH, 0.72, 0.36, true);
  for (let i = 0; i <= n; i++) b.add('stone_trim', p, { ...stone, x: Math.max(from + 0.37, Math.min(to - 0.37, from + 0.4 + pitch * i)), grime: 0.14 });
}

/** Gable over the porch: a sunk field, sloping cornices with blocks under them, and an hourglass in a wreath. */
function pediment(up, { middle, reach, y, rise }, look) {
  const stone = { tint: look.stone, grime: 0.12 }, out = ENTABLATURE.out, m = new Sculpt(), b = reach, foot = y + 0.1, e = b - 0.05;
  // The field reaches up behind the sloping cornices, or the sky shows under them.
  const field = new Sculpt().sheet([[middle - e, y], [middle + e, y], [middle + e, foot + 0.15], [middle, foot + rise + 0.2], [middle - e, foot + 0.15]], [0, 0, FORWARD - 0.06], [1, 0, 0], [0, 1, 0]);
  up.add('stone_trim', field.build(), { tint: look.shade.map((v) => v * 0.9), grime: 0.24 });
  const rake = [[0, 0], [0, out * 0.3], [0.05, out * 0.34], [0.09, out * 0.78], [0.2, out * 0.78], [0.23, out * 0.84], [0.3, out * 0.98], [0.34, out], [0.38, out], [0.4, -0.3]];
  surround(rake, [[middle - b, foot], [middle, foot + rise], [middle + b, foot]], { into: m, z: FORWARD - 0.06, soft: 0.8 });
  up.add('stone_trim', m.build(), stone);
  const tilt = Math.atan2(rise, b), block = once('rake block', () => new Sculpt().block(-0.08, 0.08, -0.15, 0.03, 0, 0.36, 'flru').build()), n = 15;
  for (const s of [-1, 1]) for (let i = 1; i < n; i++) { const t = i / n; up.add('stone_trim', block, { ...stone, x: middle + s * b * (1 - t), y: foot + rise * t, z: FORWARD - 0.06, rz: -s * tilt }); }
  emblem(up.at({ x: middle, y: y + 0.82, z: FORWARD - 0.06 }), stone);
  const urn = turned([[0.2, 0], [0.2, 0.08], [0.09, 0.14], [0.07, 0.24], [0.2, 0.36], [0.29, 0.56], [0.26, 0.72], [0.16, 0.8], [0.18, 0.84], [0.05, 0.98], [0, 1.06]], 18);
  const crown = (x, base, z) => up.add('stone_trim', urn, { ...stone, x, y: base, z });
  up.add('stone_trim', new Sculpt().slab(-0.3, 0.3, 0, 0.5, -0.3, 0.3, 0.02, 'lrt').build(), { ...stone, x: middle, y: foot + rise + 0.3, z: FORWARD + 0.1 });
  crown(middle, foot + rise + 0.8, FORWARD + 0.1);
  // Both sloping cornices run dead into a solid block on the corner.
  const near = FORWARD - 0.03 + out, far = FORWARD - 0.44, corner = new Sculpt().slab(-0.36, 0.36, 0, 0.78, far, near, 0.02, 'flrb').slab(-0.42, 0.42, 0.78, 0.88, far - 0.05, near + 0.05, 0.03, 'flrtub').build();
  for (const s of [-1, 1]) { const x = middle + s * (b - 0.34); up.add('stone_trim', corner, { ...stone, x, y: y - 0.01 }); crown(x, y + 0.87, (near + far) / 2); }
}

function emblem(b, stone) {
  const ring = (r, wide, out) => { const n = 28, path = Array.from({ length: n }, (_, i) => { const a = Math.PI / 2 - (i / n) * 2 * Math.PI; return [Math.cos(a) * r, Math.sin(a) * r]; }); return surround([[0, 0], [wide * 0.12, out * 0.7], [wide * 0.5, out], [wide * 0.88, out * 0.7], [wide, 0]], path, { closed: true, round: true, soft: 0.3 }).build(); };
  b.add('stone_trim', ring(0.56, 0.13, 0.14), stone);
  b.add('stone_trim', ring(0.47, 0.05, 0.07), stone);
  const glass = turned([[0.27, -0.4], [0.27, -0.33], [0.2, -0.32], [0.21, -0.2], [0.13, -0.08], [0.03, 0], [0.13, 0.08], [0.21, 0.2], [0.2, 0.32], [0.27, 0.33], [0.27, 0.4], [0, 0.4]], 16);
  b.add('stone_trim', glass, { ...stone, sz: 0.6 });
  // Scrollwork that gets smaller toward the narrow ends of the field.
  const m = new Sculpt();
  const leaf = (x, y, long, turn) => { const c = Math.cos(turn), s = Math.sin(turn), at = (u, v, w) => [x + u * c - v * s, y + u * s + v * c, w], h = long * 0.2, up = long * 0.3; for (const q of [-1, 1]) { const p = [at(0, 0, 0.01), at(long * 0.45, q * h, 0.01), at(long, 0, 0.01), at(long * 0.4, 0, up)], k = q > 0 ? [0, 3, 2, 1] : [0, 1, 2, 3]; m.quad(...k.map((i) => p[i]), [-s * q * 0.75, c * q * 0.75, 0.66], [0, 0], [long, 0], [long, h], [0, h]); } };
  for (const s of [-1, 1]) for (const [x, y, r] of [[1.22, -0.24, 0.4], [2.0, -0.38, 0.29], [2.58, -0.47, 0.2], [2.98, -0.53, 0.14]]) {
    scroll(m, s * x, y, 0, r, -s, 0.26);
    const out = s > 0 ? 0 : Math.PI;
    leaf(s * (x + r * 0.55), y + r * 0.75, r * 1.15, out + s * 0.5); leaf(s * (x + r * 0.7), y - r * 0.62, r * 0.95, out - s * 0.35); leaf(s * (x - r * 0.5), y + r * 0.92, r * 0.8, Math.PI / 2 + s * 0.5);
  }
  b.add('stone_trim', m.build(), stone);
}
