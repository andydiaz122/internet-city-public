// Pale limestone, 1900 to 1925. Three families: the Paris house (banded base, long iron balcony, slate roof), the palazzo (corner stones,
// pediments, balustrade against the sky) and the small office block (tall pilasters around bronze window strips).
import { linear } from '../../../geometry/colour.js';
import { fitText } from '../../../materials/signs.js';
import { mansard } from '../attic.js';
import { cable, wallLamp } from '../clutter.js';
import { pilaster } from '../columns.js';
import { balustrade, coping, cornice, course, PROFILES } from '../crowns.js';
import { fitWindows, raiseWall } from '../dress.js';
import { finish } from '../finish.js';
import { architrave, console_, hood, keystone, sill } from '../heads.js';
import { bays, shift, storeys } from '../house.js';
import { balconette } from '../iron.js';
import { Sculpt } from '../sculpt.js';
import { panel, quoins } from '../walls.js';
import { casement, sash } from '../windows.js';

const FRAMES = ['#2b2f2c', '#3a3a36', '#25313a', '#e4ddcc', '#4b4236', '#e4ddcc'];
const IRONS = ['#1a1b1c', '#1a1b1c', '#1f2d27', '#2b2a2e'];
const KINDS = ['paris', 'palazzo', 'office', 'palazzo', 'paris'];

export function limestone(house) {
  const { spec, rng, h, paint } = house, c = spec.colours, quiet = !spec.site && !spec.sign;
  const kind = house.sx ? 'palazzo' : rng.pick(KINDS);
  const look = {
    kind, wall: house.wall.tint, stoneHex: shift(c.wall, 0.08), sash: linear(quiet ? rng.pick(FRAMES) : c.sash), iron: linear(rng.pick(IRONS)),
    panes: rng.pick([[1, 3], [1, 2], [2, 4]]), arched: rng.chance(0.55),
  };
  look.stone = paint('stone_trim', look.stoneHex);
  look.dark = paint('stone_trim', shift(c.trim, -0.12));
  const all = storeys(h, spec.floors - 1, 0.08), attic = kind === 'paris' && all.length > 1 ? all.at(-1) : null, floors = attic ? all.slice(0, -1) : all;
  const top = attic ? attic.y + 0.5 : h + 0.22, crown = { high: kind === 'office' ? 0.78 : rng.range(0.82, 0.98), out: kind === 'office' ? 0.42 : rng.range(0.5, 0.64) };
  const build = kind === 'office' ? officeFront : houseFront;
  for (const front of house.fronts) build(house, front, look, floors, top, crown);
  cornice(house, { y: top - crown.high, ...crown, kind: 'classical', material: 'stone_trim', tint: look.stone, grime: 0.18, dentil: { size: 0.1, gap: 0.08, high: 0.11, out: 0.1 }, brackets: kind === 'office' ? null : { every: 0.62, high: 0.17, out: crown.out - 0.16, wide: 0.15 } });
  if (attic) { house.eaves = attic.y; mansard(house, { floor: attic, top: top + 0.06, metal: linear('#6d7a72'), sash: look.sash, trimHex: shift(c.wall, 0.12), slates: rng.pick(['#5d666c', '#4f585e', '#6a7476']), crowns: ['bow', 'bow', 'flat'] }); return; }
  if (kind === 'palazzo') balustrade(house, { y: top + 0.1, tint: look.stone, high: 0.82, every: 2.4 });
  else parapet(house, top, look);
  finish(house, { top, wall: { material: 'limestone', tint: look.wall }, chimneys: 1, tank: 0.3, ads: 0.2 });
}

/** Paris house and palazzo: single windows in calm ashlar, each storey with its own dress. */
function houseFront(house, front, look, floors, top, crown) {
  const { rng, spec } = house, b = front.batch, L = front.length, paris = look.kind === 'paris';
  const n = Math.max(2, Math.round(L / 2.55)), margin = L > 10 ? 0.55 : 0.35, xs = bays(L, n, margin), w = Math.min(1.24, (L - 2 * margin) / n - 0.95);
  const openings = floors.flatMap((f) => {
    const long = f.i < floors.length - 1, y = f.y + (long ? 0.26 : 0.74), head = f === floors.at(-1) ? top - crown.high - 0.34 : f.y + f.h - (f.i === 0 ? 0.72 : 0.66);
    const rise = f.i === 0 && paris ? (look.arched ? w / 2 : 0.16) : 0;
    return xs.map((x, k) => ({ x, y, w, h: Math.min(head - y, f.i === 0 ? 2.7 : 2.5), rise, floor: f.y, storey: f.i, column: k, long, last: f === floors.at(-1) }));
  });
  raiseWall(b, openings, { material: 'limestone', tint: look.wall, x0: -L / 2, x1: L / 2, y1: top, rng, reveal: 0.26, top: top - crown.high, strength: 0.62, soot: 0.5, foot: 0.1, lay: house.lay, sill: 0.14 });
  fitWindows(b, openings, { seed: `${spec.seed}${front.main}`, life: 'home', lit: 0.24, tint: look.sash, set: 0.2, unit: (o, i) => (o.long ? casement({ w: o.w, h: o.h, rise: o.rise, transom: Math.max(0.5, o.rise + 0.12), lights: look.panes, variant: i % 3 }) : sash({ w: o.w, h: o.h, upper: [2, 1], lower: [2, 1], open: i % 5 === 2 ? 0.14 : 0, variant: i % 3 })) });
  for (const o of openings) dressWindow(b, o, look);
  if (paris) bandedStorey(b, floors[0], xs, w, L, look, openings[0]);
  else for (const s of [-1, 1]) b.add('stone_trim', quoins({ x: (s * L) / 2, y0: 0.32, y1: top - crown.high, side: s, course: 0.42, long: 0.52, short: 0.34, proud: 0.035, turn: front.turn === s }).build(), { tint: look.stone, grime: 0.12 });
  if (!front.main) return;
  course(house, 'stone_trim', PROFILES.shelf(0.24, 0.16), 0, { tint: look.stone, grime: 0.18 });
  for (const f of floors) if (f.i && (f.i === 1 || !paris || f === floors.at(-1))) course(house, 'stone_trim', f.i === 1 ? PROFILES.shelf(0.22, 0.17) : PROFILES.band(0.16, 0.05), f.y - 0.12, { tint: look.stone, grime: 0.16 });
  if (paris && floors.length > 1) longBalcony(house, b, floors[1], L, look);
  if (rng.chance(0.4)) { const x = L / 2 - 0.16; cable(b, [[x, 0.3], [x, floors[0].h + 0.4]], { tint: linear('#8b8375') }); }
}

function dressWindow(b, o, look) {
  const at = { x: o.x, tint: look.stone, grime: 0.12 }, head = o.y + o.h, paris = look.kind === 'paris';
  if (o.storey === 0 && paris) { b.add('stone_trim', keystone(0.42, 0.26, 0.17, 0.13), { ...at, y: head - 0.05 }); if (o.long) rail(b, o, look, 0.16); return; }
  b.add('stone_trim', architrave(o.w, o.h, { rise: o.rise, wide: 0.17, out: 0.055, foot: o.long ? 0.2 : 0 }), { ...at, y: o.y });
  b.add('stone_trim', sill(o.w, { high: 0.13, out: o.long ? 0.1 : 0.12, ear: 0.19, deep: 0.22 }), { ...at, y: o.y, grime: 0.25 });
  if (!paris && o.storey === 0) b.add('stone_trim', hood(o.w, { crown: o.column % 2 ? 'bow' : 'gable', out: 0.27, frieze: 0.14, ear: 0.22, consoles: 0.42, pitch: 0.25 }), { ...at, y: head + 0.12 });
  else if (!paris && o.storey === 1) b.add('stone_trim', hood(o.w, { out: 0.22, frieze: 0.12, ear: 0.2, consoles: 0.3 }), { ...at, y: head + 0.12 });
  else if (!o.last) b.add('stone_trim', keystone(0.34, 0.24, 0.16, 0.1), { ...at, y: head - 0.03 });
  if (o.long && !(paris && o.storey === 1)) rail(b, o, look, paris ? 0.3 : 0.26);
}

const rail = (b, o, look, deep) => b.add('metal_painted', balconette(o.w + 0.24, { deep, high: 0.74, belly: look.kind === 'paris' ? 0.09 : 0, gap: 0.14, rings: o.storey < 2 }), { x: o.x, y: o.y + 0.02, tint: look.iron, grime: 0.12 });

/** Deep horizontal joints between the windows of the lowest storey. */
function bandedStorey(b, f, xs, w, L, look, first) {
  const m = new Sculpt(), high = f.h - 0.2, rows = Math.round(high / 0.42), step = high / rows, arch = first.y + first.h - first.rise;
  const edges = [-L / 2, ...xs.flatMap((x) => [x - w / 2, x + w / 2]), L / 2];
  for (let k = 0; k < rows; k++) {
    const y0 = 0.08 + k * step + 0.018, y1 = 0.08 + (k + 1) * step - 0.018;
    if (y1 < first.y + 0.02 || y0 > first.y + first.h + 0.06) { m.slab(-L / 2 + 0.01, L / 2 - 0.01, y0, y1, 0, 0.05, 0.02); continue; }
    for (let i = 0; i < edges.length; i += 2) {
      // Beside a round arch the stones follow the curve.
      const open = first.rise > 0.3 && y1 > arch ? Math.sqrt(Math.max(0, first.rise ** 2 - Math.max(0, y0 - arch) ** 2)) : w / 2, grow = w / 2 - open;
      m.slab(edges[i] + (i ? -grow : 0.01), edges[i + 1] - (i + 2 < edges.length ? -grow : 0.01), y0, y1, 0, 0.05, 0.02);
    }
  }
  b.add('stone_trim', m.build(), { tint: look.stone, grime: 0.1 });
}

function longBalcony(house, b, f, L, look) {
  const y = f.y + 0.14, wide = L - 0.36, m = new Sculpt();
  m.slab(-wide / 2, wide / 2, -0.17, 0, 0, 0.62, 0.03);
  b.add('stone_trim', m.build(), { y, tint: look.stone, grime: 0.22 });
  const n = Math.round(wide / 1.3), k = console_(0.46, 0.52, 0.17);
  for (let i = 0; i <= n; i++) b.add('stone_trim', k, { x: -wide / 2 + 0.16 + ((wide - 0.32) * i) / n, y: y - 0.17, tint: look.stone, grime: 0.2 });
  b.add('metal_painted', balconette(wide - 0.12, { deep: 0.54, high: 0.88, belly: 0, gap: 0.135 }), { y, tint: look.iron, grime: 0.12 });
}

/** Office block: pilasters run through all storeys, windows and bronze spandrels hang between them in strips. */
function officeFront(house, front, look, floors, top, crown) {
  const { rng, spec, up } = house, b = front.batch, L = front.length, end = 1.05, n = Math.max(2, Math.round((L - 2 * end) / 1.95)), xs = bays(L, n, end), pitch = (L - 2 * end) / n, w = pitch - 0.46;
  const base = 0.5, cap = top - crown.high - 0.12, openings = floors.flatMap((f) => xs.map((x) => ({ x, y: f.i ? f.y + 0.52 : base + 0.1, w, h: (f.last || f === floors.at(-1) ? cap - 0.42 : f.y + f.h - 0.32) - (f.i ? f.y + 0.52 : base + 0.1), rise: 0, floor: f.y, storey: f.i })));
  raiseWall(b, openings, { material: 'limestone', tint: look.wall, x0: -L / 2, x1: L / 2, y1: top, rng, reveal: 0.3, top: top - crown.high, strength: 0.5, soot: 0.5, foot: 0.1, lay: house.lay });
  const bronze = linear(rng.pick(['#3d4a42', '#4b3a2a', '#2a2c2e', '#51604f']));
  fitWindows(b, openings, { seed: `${spec.seed}${front.main}`, life: 'office', lit: 0.34, span: 3, material: 'metal_painted', tint: bronze, set: 0.22, unit: (o, i) => sash({ w: o.w, h: o.h, upper: [3, 1], lower: [1, 1], split: 0.62, open: i % 9 === 4 ? 0.16 : 0, frame: 0.05, variant: i % 3 }) });
  for (let i = 0; i <= n; i++) b.add('stone_trim', pilaster(cap - base, 0.4, 0.12), { x: -L / 2 + end + pitch * i, y: base, tint: look.stone, grime: 0.1 });
  for (const f of floors) if (f.i) for (const x of xs) {
    b.add('metal_painted', panel(w - 0.02, 0.8, { rim: 0.05, depth: 0.03, into: panel(w * 0.62, 0.5, { rim: 0.09, depth: 0.05, z: 0.03 }) }).build(), { x, y: f.y + 0.11, z: 0.012, tint: bronze, grime: 0.16 });
  }
  // Slit windows and a long panel in the end piers keep the wide stone alive.
  for (const s of [-1, 1]) b.add('stone_trim', panel(0.5, cap - base - 1.2, { rim: 0.05, depth: 0.03, sunk: false }).build(), { x: s * (L / 2 - 0.45), y: (cap + base) / 2, tint: look.stone, grime: 0.08 });
  if (!front.main) return;
  course(house, 'stone_trim', PROFILES.shelf(0.26, 0.2), 0.02, { tint: look.stone, grime: 0.18 });
  course(house, 'stone_trim', PROFILES.band(0.2, 0.15), base - 0.16, { tint: look.stone, grime: 0.12 });
  course(house, 'stone_trim', PROFILES.torus(0.16, 0.12), cap, { tint: look.stone, grime: 0.14 });
  for (const s of [-1, 1]) if (rng.chance(0.7)) wallLamp(up, { x: s * (L / 2 - 0.45), y: 0.9, tint: bronze, reach: 0.4, s: 0.9 });
}

/** Solid parapet with a raised stone in the middle that carries the year. */
function parapet(house, top, look) {
  const { up, rng, w, ctx } = house, m = new Sculpt(), wide = Math.min(3.2, w * 0.42), y = top + 0.06;
  m.slab(-w / 2 + 0.06, w / 2 - 0.06, 0, 0.62, -0.32, 0.02, 0.02, 'lrtub').slab(-wide / 2, wide / 2, 0, 1.02, -0.36, 0.07, 0.03, 'lrtub').slab(-wide / 2 - 0.1, wide / 2 + 0.1, 1.02, 1.16, -0.42, 0.14, 0.03, 'lrtub');
  up.add('stone_trim', m.build(), { y, tint: look.stone, grime: 0.25 });
  coping(house, { y: y + 0.62, path: [[-w / 2 + 0.02, 0.02], [-wide / 2, 0.02]], deep: 0.34, tint: look.dark });
  coping(house, { y: y + 0.62, path: [[wide / 2, 0.02], [w / 2 - 0.02, 0.02]], deep: 0.34, tint: look.dark });
  const text = rng.pick(['MCMXCI', 'MCMXCIII', 'MCMXCV', 'MCMXCVI', 'MCMLXIX']);
  if (ctx.signs) ctx.signs.add(up, { width: wide * 0.8, height: 0.42, sharpness: 80, y: y + 0.53, z: 0.076 }, (g, W, H) => { g.fillStyle = '#5b5345'; fitText(g, text, '600 {}px "Trajan Pro", "Optima"', W * 0.86, H * 0.9, 0.2); g.fillText(text, W / 2, H / 2); });
}
