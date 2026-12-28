// The library on the square: five tall arched windows between half columns, the year in the frieze, a balustrade against the sky and a
// hipped copper roof with a lantern.
import { linear } from '../../../geometry/colour.js';
import { turned } from '../../../geometry/shapes.js';
import { fitText } from '../../../materials/signs.js';
import { halfColumn, pilaster } from '../columns.js';
import { balustrade, cornice, course, PROFILES } from '../crowns.js';
import { fitWindows, raiseWall } from '../dress.js';
import { architrave, keystone, sill } from '../heads.js';
import { bays, shift } from '../house.js';
import { hipped } from '../metalroof.js';
import { n3, once } from '../once.js';
import { closeRoof } from '../roofs.js';
import { Sculpt } from '../sculpt.js';
import { closeSides } from '../sides.js';
import { panel } from '../walls.js';
import { steel } from '../windows.js';

const FOOT = 0.96, SHAFT = 4.5, R = 0.235, FORWARD = 0.3; // pedestals, columns, how far the entablature stands out over them
const END = 1.0, BAYS = 5;

export function library(house) {
  const { spec, up, w, d, h, paint, ctx } = house, c = spec.colours;
  house.party = house.wall;
  const look = { wall: house.wall.tint, stone: paint('stone_trim', shift(c.wall, 0.08)), dark: paint('stone_trim', shift(c.trim, -0.1)), bronze: linear('#3a4a42'), iron: linear('#23282a') };
  for (const front of house.fronts) dressFront(house, front, look);
  course(house, 'stone_trim', PROFILES.shelf(0.2, 0.2), 0, { tint: look.stone, grime: 0.2 });
  course(house, 'stone_trim', PROFILES.band(0.14, 0.07), FOOT, { tint: look.stone, grime: 0.14 });
  const y = FOOT + SHAFT, high = 1.42, top = y + high;
  cornice(house, { y, high, out: 0.58, kind: 'classical', material: 'stone_trim', tint: look.stone, grime: 0.12, forward: FORWARD, dentil: { size: 0.1, gap: 0.08, high: 0.12, out: 0.1 }, brackets: { every: 0.6, high: 0.17, out: 0.42, wide: 0.16 } });
  inscribe(ctx, up, { text: 'ANNO MMI', y: y + high * 0.41, z: FORWARD + 0.031 });
  balustrade(house, { y: top + 0.1, path: house.line(top, { back: 0.9, forward: 0.16 }), tint: look.stone, high: 0.86, every: 2.2 });
  closeSides(house, { side: h + 0.2, ads: 0 });
  closeRoof(house, { top, side: h + 0.2, deck: h - 0.06, wall: { material: 'limestone', tint: look.wall } });
  const copper = { tint: [1.02, 1, 0.98], grime: 0.1 }, eaves = top - 0.05, ridge = top + 3.5, half = 2.5;
  up.add('copper_patina', hipped([-w / 2 + 0.75, w / 2 - 0.75, -d + 0.75, -0.75], eaves, [-half, half, -d / 2 - half, -d / 2 + half], ridge), copper);
  lantern(house, up.at({ y: ridge, z: -d / 2 }), look, copper);
}

export function inscribe(ctx, b, { text, y, z, x = 0, high = 0.36, wide = 4.4, ink = '#5d5545' }) {
  ctx.signs?.add(b, { width: wide, height: high, sharpness: 110, x, y, z }, (g, W, H) => {
    g.fillStyle = ink;
    fitText(g, text, '600 {}px "Trajan Pro", "Optima"', W * 0.96, H * 1.1, 0.28);
    g.fillText(text, W / 2, H / 2);
  });
}

function dressFront(house, front, look) {
  const { rng, spec } = house, b = front.batch, L = front.length, pitch = (L - 2 * END) / BAYS, xs = bays(L, BAYS, END), wide = Math.min(1.34, pitch - 0.9), y = FOOT + 0.2, high = SHAFT - 0.42;
  const openings = xs.map((x) => ({ x, y, w: wide, h: high, rise: wide / 2, floor: 0 }));
  raiseWall(b, openings, { material: 'limestone', tint: look.wall, x0: -L / 2, x1: L / 2, y1: FOOT + SHAFT + 0.05, rng, reveal: 0.42, top: FOOT + SHAFT, soot: 0.42, strength: 0.5, foot: 0.15, lay: house.lay, sill: 0.14 });
  fitWindows(b, openings, { seed: `${spec.seed}${front.main}`, life: 'hall', lit: 0.75, span: 2, material: 'metal_painted', tint: look.bronze, set: 0.34, unit: (o, i) => steel({ w: o.w, h: o.h, rise: o.rise, grid: [4, 11], bar: 0.032, vent: i % 2 ? [1, 2, 2, 2] : null, tilt: i === 3 ? 0.3 : 0, variant: i % 3 }) });
  const stone = { tint: look.stone, grime: 0.1 };
  for (const o of openings) {
    const at = { ...stone, x: o.x };
    b.add('stone_trim', architrave(o.w, o.h, { rise: o.rise, wide: 0.16, out: 0.06, foot: 0 }), { ...at, y: o.y });
    b.add('stone_trim', keystone(0.5, 0.3, 0.19, 0.17), { ...at, y: o.y + o.h - 0.04 });
    b.add('stone_trim', sill(o.w, { high: 0.14, out: 0.12, ear: 0.18, deep: 0.36 }), { ...at, y: o.y, grime: 0.25 });
    b.add('stone_trim', panel(o.w, 0.52, { rim: 0.05, depth: 0.035, sunk: false }).build(), { ...at, y: 0.6 });
    // Cast panel at the height of the gallery floor: it gives the tall window its scale.
    b.add('metal_painted', spandrel(o.w - 0.06), { x: o.x, y: 2.95, z: -0.3, tint: look.bronze, grime: 0.18 });
  }
  const pedestal = pilaster(FOOT, 0.72, 0.36, true), column = halfColumn(SHAFT, R, 'leaf');
  for (let i = 0; i <= BAYS; i++) {
    const x = -L / 2 + END + pitch * i;
    b.add('stone_trim', pedestal, { ...stone, x, grime: 0.18 });
    b.add('stone_trim', column, { ...stone, x, y: FOOT });
  }
  for (const s of [-1, 1]) endPier(b, L, s, front.turn === s, look);
}

const spandrel = (w) => once(`library spandrel ${n3(w)}`, () => {
  const m = new Sculpt(), n = 3, step = w / n;
  m.block(-w / 2, w / 2, 0, 0.62, 0, 0.05, 'ftu');
  for (let i = 0; i < n; i++) panel(step - 0.05, 0.46, { rim: 0.05, depth: 0.03, into: m, x: -w / 2 + step * (i + 0.5), y: 0.31, z: 0.05 });
  return m.build();
});

/** Solid pier at the end of a front; on a street corner it goes round and stands out on both sides. */
function endPier(b, L, s, turn, look) {
  const out = 0.2, inner = L / 2 - END + 0.4, outer = L / 2 + (turn ? out : 0), top = FOOT + SHAFT, faces = 'flr', m = new Sculpt();
  const strip = (y0, y1, grow, f = faces) => { const a = inner - grow, c = outer + (turn ? grow : 0); m.block(s < 0 ? -c : a, s < 0 ? -a : c, y0, y1, 0, out + grow, f); };
  strip(0, 0.22, 0.05, 'flrt'); strip(0.22, FOOT - 0.12, 0.02); strip(FOOT - 0.12, FOOT, 0.07, 'flrtu');
  strip(FOOT, FOOT + 0.2, 0.04, 'flrt'); strip(FOOT + 0.2, top - 0.42, 0); strip(top - 0.42, top - 0.36, 0.03, 'flrtu'); strip(top - 0.36, top - 0.14, 0.005); strip(top - 0.14, top, 0.06, 'flrtu');
  panel(outer - inner - 0.26, SHAFT - 1.2, { rim: 0.05, depth: 0.03, into: m, x: (s * (inner + outer)) / 2, y: FOOT + SHAFT / 2 - 0.08, z: out });
  b.add('stone_trim', m.build(), { tint: look.stone, grime: 0.12 });
}

/** Eight arched windows under a copper dome. */
function lantern(house, b, look, copper) {
  const r = 1.72, side = 2 * r * Math.tan(Math.PI / 8), high = 2.15, cream = { tint: look.stone, grime: 0.16 };
  b.add('copper_patina', turned([[2.5, 0], [2.42, 0.12], [2.05, 0.18], [1.98, 0.3], [1.9, 0.34]], 8), { ...copper, ry: Math.PI / 8 });
  for (let i = 0; i < 8; i++) {
    const t = (i * Math.PI) / 4, face = b.at({ x: Math.sin(t) * r, z: Math.cos(t) * r, y: 0.3, ry: t }), openings = [{ x: 0, y: 0.35, w: 0.72, h: 1.5, rise: 0.36, floor: 0 }];
    raiseWall(face, openings, { material: 'stone_trim', tint: look.stone, x0: -side / 2, x1: side / 2, y1: high, rng: house.rng, reveal: 0.12, strength: 0.4, soot: 0.3 });
    fitWindows(face, openings, { seed: `lantern${i}`, life: 'empty', lit: 1, dirt: 0.3, tint: linear('#e8e2d2'), set: 0.08, unit: (o) => steel({ w: o.w, h: o.h, rise: o.rise, grid: [3, 5], bar: 0.035 }) });
    face.add('stone_trim', once('lantern post', () => new Sculpt().slab(-0.13, 0.13, 0, 2.15, -0.02, 0.12, 0.02, 'lr').build()), { ...cream, x: side / 2 });
  }
  b.add('stone_trim', turned([[1.86, 0], [1.9, 0.04], [1.95, 0.1], [2.14, 0.16], [2.18, 0.26], [1.9, 0.3]], 32), { ...cream, y: 0.3 + high });
  b.add('copper_patina', turned([[2.02, 0], [1.98, 0.14], [1.88, 0.2], [1.82, 0.56], [1.6, 1.02], [1.24, 1.4], [0.8, 1.66], [0.42, 1.78], [0.4, 1.84], [0.3, 1.9], [0.3, 2.24], [0.38, 2.28], [0.4, 2.34], [0.2, 2.56], [0.07, 2.9], [0.05, 3.5], [0, 3.55]], 32), { ...copper, y: 0.56 + high });
  const ribs = new Sculpt();
  for (let i = 0; i < 8; i++) { const t = ((i + 0.5) * Math.PI) / 4, at = (q, y) => [Math.sin(t) * q, y, Math.cos(t) * q], line = [[1.9, 0.2], [1.84, 0.56], [1.62, 1.03], [1.26, 1.41], [0.82, 1.68], [0.44, 1.8]]; line.slice(1).forEach((p, k) => ribs.bar(at(...line[k]), at(...p), 0.09, 0.07, [Math.sin(t), 0.6, Math.cos(t)])); }
  b.add('copper_patina', ribs.build(), { ...copper, y: 0.56 + high });
  b.add('brass', turned([[0, 0], [0.12, 0.05], [0.17, 0.17], [0.12, 0.29], [0, 0.34]], 14), { y: 0.56 + high + 3.3, tint: [1.2, 1.1, 0.8] });
}
