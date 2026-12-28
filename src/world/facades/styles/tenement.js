// Walk-up flats of about 1890: brick, a different window head on every storey, a loud sheet-metal cornice, a fire escape.
import { linear } from '../../../geometry/colour.js';
import { fitText } from '../../../materials/signs.js';
import { cornice, course, PROFILES } from '../crowns.js';
import { hood, keystone, lintel, sill } from '../heads.js';
import { bays, shift, storeys } from '../house.js';
import { fireEscape } from '../iron.js';
import { airConditioner, cable, downpipe, vent } from '../clutter.js';
import { fitWindows, raiseWall } from '../dress.js';
import { sash } from '../windows.js';
import { brickArch, panel, piercedWall } from '../walls.js';
import { closeSides } from '../sides.js';
import { chimney, closeRoof, roofClutter, stairHouse, waterTank } from '../roofs.js';
import { Sculpt, archSteps } from '../sculpt.js';

const METALS = ['#5f7f6c', '#6f3a2e', '#d8cdb4', '#2f3532', '#7b6a4c', '#8d8f86', '#4a5a52', '#a08a62'];
const SASHES = ['#e6e0d1', '#e6e0d1', '#2b2927', '#2f3d36', '#5a2f26', '#d5cdb9', '#454a4b'];
// Head of each storey, from the first floor to the top; the last one repeats downwards when there are more storeys.
const ORDERS = [
  ['gable', 'capped', 'capped', 'arch'],
  ['bow', 'eared', 'eared', 'round'],
  ['cut', 'cut', 'arch', 'arch'],
  ['mixed', 'capped', 'arch', 'round'],
  ['flat', 'flat', 'eared', 'arch'],
  ['arch', 'arch', 'arch', 'round'],
  ['plain', 'plain', 'plain', 'plain'],
];
const DATES = ['1969', '1983', '1989', '1991', '1993', '1994', '1995', '1996', '1998', '2001'];

export function tenement(house) {
  const { spec, rng, up, h, paint } = house, c = spec.colours;
  const quiet = !spec.site && !spec.sign;
  const look = {
    order: rng.pick(ORDERS), wall: house.wall.tint, trimHex: c.trim, sash: linear(quiet ? rng.pick(SASHES) : c.sash),
    metal: rng.chance(0.3) ? c.trim : rng.pick(METALS), wide: rng.range(0.98, 1.12), paired: rng.chance(0.35), belts: rng.pick(['sills', 'floors', 'none']),
    panes: rng.pick([[[1, 1], [1, 1]], [[2, 1], [2, 1]], [[2, 1], [1, 1]], [[1, 1], [1, 1]]]), piers: rng.chance(0.5), second: house.wallAs(shift(c.wall, rng.pick([-0.35, -0.2, 0.18]))).tint,
  };
  const top = h + 0.42, floors = storeys(h, spec.floors - 1, 0.03);
  const crown = { high: rng.range(0.98, 1.32), out: rng.range(0.55, 0.72) };
  for (const front of house.fronts) dressFront(house, front, look, floors, top, crown);
  const metal = paint('metal_painted', look.metal);
  cornice(house, { y: top - crown.high * 1.03, ...crown, tint: metal, brackets: { every: rng.range(0.85, 1.25) }, small: rng.chance(0.6) ? { count: rng.int(1, 2) } : null, dentil: rng.chance(0.7), panels: true });
  if (rng.chance(0.5)) datePlate(house, top + crown.high * 0.06, metal);
  escape(house, floors, look, top, crown);
  closeSides(house, { side: h + 0.25, ads: 0.3 });
  const deck = h - 0.06;
  closeRoof(house, { top, side: h + 0.25, deck, wall: { material: 'brick', tint: look.wall } });
  const s = house.sx || rng.pick([-1, 1]);
  chimney(house, -s * (house.w / 2 - 0.62), -rng.range(1.6, 5), { deck, tint: house.party.tint, high: rng.range(1.2, 2), pots: rng.int(2, 4) });
  if (rng.chance(0.4)) waterTank(house, s * (house.w / 2 - 2.1), -rng.range(3.6, 5.5), deck); else stairHouse(house, s * (house.w / 2 - 1.8), -rng.range(4, 8), deck, { tint: house.party.tint });
  roofClutter(house, deck);
}

function dressFront(house, front, look, floors, top, crown) {
  const { rng, paint, spec } = house, b = front.batch, L = front.length;
  const n = Math.max(3, Math.round(L / 1.82)), edge = look.piers ? 0.52 : 0.34;
  const xs = bays(L, n, edge).map((x, i) => (look.paired && n % 2 === 0 ? x + (i % 2 ? -0.16 : 0.16) : x));
  const w = Math.min(look.wide, (L - 2 * edge) / n - 0.5);
  const heads = floors.map((f) => (f.last ? look.order[3] : look.order[Math.min(f.i, 2)]));
  const ear = Math.min(0.14, ((L - 2 * edge) / n - w - (look.paired && n % 2 === 0 ? 0.32 : 0)) / 2 - 0.06);
  const openings = floors.flatMap((f, k) => xs.map((x, i) => {
    const head = heads[k] === 'mixed' ? (i % 2 ? 'gable' : 'bow') : heads[k];
    const rise = head === 'arch' ? 0.17 : head === 'round' ? w / 2 : 0, room = f.last ? top - crown.high * 1.03 - f.y - 0.78 - 0.4 : f.h - 0.78 - 0.5;
    return { x, y: f.y + 0.78, w, h: Math.min(room, 1.98) + (head === 'round' ? 0.1 : 0), rise, floor: f.y, storey: k, column: i, head, ear };
  }));
  front.openings = openings;
  const stone = paint('stone_trim', look.trimHex);
  raiseWall(b, openings, { material: 'brick', tint: look.wall, x0: -L / 2, x1: L / 2, y1: top, rng, reveal: 0.17, lay: house.lay, top: top - crown.high, strength: 0.9 });
  // Machines first: their sashes have to be raised.
  for (const o of openings) if (front.main && rng.chance(0.1)) o.cooler = true;
  const age = rng.chance(0.4) ? rng.int(0, openings.length - 1) : -1;
  fitWindows(b, openings, {
    seed: `${spec.seed}${front.main}`, tint: look.sash, set: 0.135, lit: 0.16,
    unit: (o, i) => {
      const [upper, lower] = i === age ? [[1, 1], [1, 1]] : look.panes;
      if (i === age) o.paint = linear('#efece4');
      return sash({ w: o.w, h: o.h, rise: o.rise, upper, lower, open: o.cooler ? 0.44 : i % 7 === 3 ? 0.13 : i % 11 === 5 ? 0.3 : 0, variant: i % 3 });
    },
  });
  for (const o of openings) {
    b.add('stone_trim', sill(o.w, { feet: look.order[1] === 'eared', deep: 0.14, ear: Math.min(0.1, o.ear) }), { x: o.x, y: o.y, tint: stone, grime: 0.22 });
    crownWindow(b, o, look, stone);
    if (o.cooler) airConditioner(b, { x: o.x, y: o.y, rng, side: o.w - 0.1 });
  }
  belts(house, front, look, floors, stone);
  if (look.piers) for (const s of [-1, 1]) {
    const x = s * (L / 2 - 0.2), g = piercedWall({ x0: x - 0.2, x1: x + 0.2, y0: 0, y1: top, z: 0.07, lay: house.lay }), sides = new Sculpt().block(x - 0.2, x + 0.2, 0, top - 0.4, 0, 0.07, 'lr').build();
    b.add('brick', g, { tint: look.wall }).add('brick', sides, { tint: look.wall });
  }
  if (rng.chance(0.75)) downpipe(b, { x: (front.turn === 1 ? -1 : 1) * (L / 2 - 0.1), y0: -0.2, y1: top - crown.high - 0.32, tint: rng.pick([look.sash, linear('#3a3531'), linear('#6b5a48')]), z: 0.1 + (look.piers ? 0.07 : 0) });
  if (rng.chance(0.6)) { const f = floors[rng.int(0, Math.min(1, floors.length - 1))], x = -L / 2 + 0.3; cable(b, [[x, f.y + 0.1], [x, f.y + 0.52], [xs[1] - w / 2 - 0.12, f.y + 0.52], [xs[1] - w / 2 - 0.12, f.y + 1.6]]); }
  if (rng.chance(0.5)) b.add('metal_painted', vent(0.26, 0.2), { x: (xs[0] + xs[1]) / 2, y: floors[0].y + 2.3, tint: linear('#b5aa98'), grime: 0.5 });
}

function crownWindow(b, o, look, stone) {
  const at = { x: o.x, y: o.y + o.h, tint: stone, grime: 0.12 };
  if (o.head === 'gable' || o.head === 'bow' || o.head === 'flat') b.add('stone_trim', hood(o.w, { crown: o.head, out: Math.min(0.17, o.ear + 0.03), frieze: 0.13, pitch: 0.24, consoles: 0.3, ear: Math.max(0.04, o.ear - 0.03) }), at);
  else if (o.rise) {
    b.add('brick', brickArch({ w: o.w, rise: o.rise, thick: 0.225, proud: 0.02, steps: archSteps(o.w, o.rise) }), { x: o.x, y: at.y - o.rise, tint: look.second });
    b.add('stone_trim', keystone(0.31, 0.19, 0.13, 0.07), { ...at, y: at.y - 0.01 });
  } else b.add('stone_trim', lintel(o.w, { kind: o.head, high: 0.23, ear: o.ear }), at);
}

function belts(house, front, look, floors, stone) {
  if (!front.main) return; // courses run round the corner by themselves
  for (const f of floors) {
    if (look.belts === 'sills') course(house, 'stone_trim', PROFILES.band(0.1, 0.05), f.y + 0.67, { tint: stone, grime: 0.2 });
    if (look.belts === 'floors' && f.i) course(house, 'stone_trim', PROFILES.torus(0.16, 0.07), f.y - 0.06, { tint: stone, grime: 0.2 });
  }
  course(house, 'stone_trim', PROFILES.shelf(0.2, 0.13), 0, { tint: stone, grime: 0.2 });
}

function datePlate(house, y, tint) {
  const { up, rng, ctx } = house, m = new Sculpt();
  m.block(-0.85, 0.85, -0.2, 0.46, -0.22, 0.05, 'flrtb').slab(-0.95, 0.95, 0.46, 0.56, -0.26, 0.12, 0.02, 'lrtub');
  m.sheet([[-0.95, 0], [0.95, 0], [0.5, 0.2], [0, 0.3], [-0.5, 0.2]], [0, 0.56, 0.06], [1, 0, 0], [0, 1, 0]).sheet([[-0.95, 0], [0.95, 0], [0.5, 0.2], [0, 0.3], [-0.5, 0.2]], [0, 0.56, -0.2], [-1, 0, 0], [0, 1, 0]);
  up.add('metal_painted', m.build(), { y, tint, grime: 0.2 });
  const date = rng.pick(DATES), ink = tint[0] + tint[1] + tint[2] > 0.9 ? '#3d352b' : '#d9cda9';
  if (ctx.signs) ctx.signs.add(up, { width: 1.3, height: 0.4, sharpness: 90, y: y + 0.13, z: 0.056 }, (g, w, h) => { g.fillStyle = ink; fitText(g, date, 'bold {}px "Bodoni 72"', w * 0.86, h * 0.95, 0.12); g.fillText(date, w / 2, h / 2); });
}

function escape(house, floors, look, top, crown) {
  const { rng, up, spec } = house;
  if (floors.length < 2 || !rng.chance(0.68)) return;
  const front = house.fronts[0], xs = [...new Set(front.openings.map((o) => o.x))], i = xs.length > 4 && house.sx ? rng.int(1, xs.length - 3) : Math.floor(xs.length / 2) - 1 + (xs.length % 2 ? rng.int(0, 1) : 0);
  const x0 = xs[i] - 0.82, x1 = xs[i + 1] + 0.82;
  up.add('metal_painted', fireEscape({ x0, x1, levels: floors.map((f) => f.y + 0.3), roof: top, out: crown.out + 0.05, flip: rng.chance(0.5) }), { tint: linear(rng.pick(['#1b1c1d', '#1b1c1d', '#2e2622', '#26302b', '#3a2a24'])), grime: 0.12 });
}
