// Lofts of the 1870s: a front bolted together from cast iron. Slender columns, tall panes with rounded heads, a cornice on every floor.
import { linear } from '../../../geometry/colour.js';
import { random } from '../../../geometry/random.js';
import { fitText } from '../../../materials/signs.js';
import { addPlants } from '../../plants.js';
import { halfColumn, pilaster } from '../columns.js';
import { cornice, course, march, modillion, PROFILES } from '../crowns.js';
import { fitWindows, raiseWall } from '../dress.js';
import { finish } from '../finish.js';
import { keystone } from '../heads.js';
import { bays, shift, storeys } from '../house.js';
import { Sculpt } from '../sculpt.js';
import { panel } from '../walls.js';
import { casement, sash } from '../windows.js';

export function castiron(house) {
  const { spec, rng, h, paint } = house, c = spec.colours;
  const look = {
    iron: paint('metal_painted', c.wall), shade: paint('metal_painted', shift(c.wall, -0.1)), sash: linear(c.sash), rise: rng.pick(['round', 'low', 'low', 'flat']), order: rng.pick(['leaf', 'leaf', 'plain']),
    r: rng.range(0.105, 0.13), ends: rng.pick(['blocks', 'pilaster']), panes: rng.pick([[2, 1], [1, 1], [2, 1]]), pitch: rng.pick([1.62, 1.85, 2.1]),
  };
  const tall = spec.floors > 5; // the many storeys are paid for with plainer pieces higher up
  Object.assign(look, tall ? { plain: 1, block: 0.62, crisp: 2 } : { plain: 2, block: 0.42, crisp: 9 });
  const floors = storeys(h, spec.floors - 1, 0.06), top = h + 0.5, crown = { high: rng.range(1.15, 1.45), out: rng.range(0.7, 0.86) };
  for (const front of house.fronts) dressFront(house, front, look, floors, top, crown);
  for (const f of floors) if (f.i) {
    course(house, 'metal_painted', PROFILES.shelf(0.34, 0.3), f.y - 0.36, { tint: look.iron, grime: 0.16, back: 0.4 });
    march(house.line(f.y), look.pitch / (tall ? 4 : 6), 0.12, ({ step, along, ...at }) => house.up.add('metal_painted', modillion(0.13, 0.19, 0.075), { ...at, y: f.y - 0.225, tint: look.iron, grime: 0.12 }));
  }
  course(house, 'metal_painted', PROFILES.shelf(0.24, 0.2), 0, { tint: look.iron, grime: 0.2 });
  const y = top - crown.high;
  cornice(house, { y, ...crown, tint: look.iron, brackets: { every: look.pitch / 2, high: crown.high * 0.6, wide: 0.14 }, small: { count: 2 }, dentil: !tall, panels: false });
  crownPiece(house, y + crown.high * 1.05, look, crown);
  finish(house, { top, wall: { material: 'brick', tint: linear('#7d5a48') }, chimneys: 0, tank: 0.6, ads: 0.5 });
}

function dressFront(house, front, look, floors, top, crown) {
  const { spec, rng } = house, b = front.batch, L = front.length, end = 0.42, n = Math.max(3, Math.round((L - 2 * end) / look.pitch)), pitch = (L - 2 * end) / n, xs = bays(L, n, end), w = pitch - 0.36;
  const foot = 0.52, openings = floors.flatMap((f) => {
    const head = f.last ? top - crown.high - 0.18 : f.y + f.h - 0.62;
    return xs.map((x) => ({ x, y: f.y + foot, w, h: head - f.y - foot, rise: look.rise === 'round' ? w / 2 : look.rise === 'low' ? 0.22 : 0, floor: f.y, storey: f.i }));
  });
  raiseWall(b, openings, { material: 'metal_painted', tint: look.iron, x0: -L / 2, x1: L / 2, y1: top, rng, reveal: 0.24, top: top - crown.high, strength: 0.55, soot: 0.3 });
  fitWindows(b, openings, {
    seed: `${spec.seed}${front.main}`, life: rng.chance(0.7) ? 'loft' : 'office', lit: 0.28, span: 3, tint: look.sash, set: 0.2,
    unit: (o, i) => (look.rise === 'round' ? sash({ w: o.w, h: o.h, rise: o.rise, upper: look.panes, lower: [1, 1], split: 0.46, open: i % 10 === 6 ? 0.2 : 0, variant: i % 11 }) : casement({ w: o.w, h: o.h, rise: o.rise, transom: 0.62, lights: [1, 1], variant: i % 11 })),
  });
  const span = floors.map((f) => ({ f, y0: f.y + 0.1, h: (f.last ? top - crown.high : f.y + f.h - 0.4) - f.y - 0.1 }));
  for (const { f, y0, h } of span) {
    for (let i = 1; i < n; i++) b.add('metal_painted', halfColumn(h, look.r, look.order, f.i >= look.plain), { x: -L / 2 + end + pitch * i, y: y0, z: 0.0, tint: look.iron, grime: 0.1 });
    for (const s of [-1, 1]) endPier(b, s * (L / 2 - 0.21), y0, h, look);
    const sill = [-w / 2 - 0.03, w / 2 + 0.03, 0, 0.055, -0.2, 0.07], shelf = f.i > look.crisp ? new Sculpt().block(...sill) : new Sculpt().slab(...sill, 0.012);
    for (const x of xs) {
      b.add('metal_painted', panel(w - 0.12, 0.27, { rim: 0.03, depth: 0.022 }).build(), { x, y: f.y + 0.29, z: 0.002, tint: look.shade, grime: 0.15 });
      b.add('metal_painted', shelf.build(), { x, y: f.y + foot - 0.05, tint: look.iron, grime: 0.25 });
    }
  }
  // Somebody on the first floor gardens: boxes on brackets, low enough to be looked at from the sidewalk.
  const garden = random(`${spec.seed}${front.main}-boxes`);
  if (garden.chance(0.75)) for (const o of openings) if (o.storey === 0 && garden.chance(0.42)) addPlants(b, { kind: 'windowbox', length: w - 0.1, height: 0.34, seed: `${spec.seed}${o.x}`, brackets: true, x: o.x, y: o.y - 0.02, z: 0.16 });
  if (look.rise !== 'flat') for (const o of openings) {
    b.add('metal_painted', keystone(0.24, 0.15, 0.1, 0.06), { x: o.x, y: o.y + o.h - 0.02, tint: look.iron, grime: 0.1 });
  }
}

function endPier(b, x, y, h, look) {
  if (look.ends === 'pilaster') { b.add('metal_painted', pilaster(h, 0.38, 0.12), { x, y, tint: look.iron, grime: 0.12 }); return; }
  const m = new Sculpt(), n = Math.max(3, Math.round(h / look.block)), step = h / n;
  for (let i = 0; i < n; i++) {
    const y0 = i * step + 0.02, y1 = (i + 1) * step - 0.02;
    m.shade(0.22, 0.22, 0.22, 0.6).block(-0.19, 0.19, y0, y1, 0, 0.1, 'tu').shade(1).slab(-0.19, 0.19, y0, y1, 0, 0.13, 0.03, 'lr'); // soot sits in the joints
  }
  b.add('metal_painted', m.build(), { x, y, tint: look.iron, grime: 0.12 });
}

/** The founder's date and a low gable in the middle of the cornice; urns at the ends. */
function crownPiece(house, y, look, crown) {
  const { up, rng, w, ctx } = house;
  if (!rng.chance(0.6)) return;
  const a = Math.min(1.7, w * 0.22), z = crown.out * 0.35, m = new Sculpt();
  m.block(-a, a, -0.1, 0.42, -0.25, z, 'flrb').slab(-a - 0.08, a + 0.08, 0.42, 0.53, -0.3, z + 0.09, 0.025, 'lrtub');
  const gable = [[-a - 0.08, 0], [a + 0.08, 0], [0, 0.46]];
  m.sheet(gable, [0, 0.53, z + 0.02], [1, 0, 0], [0, 1, 0]).sheet(gable, [0, 0.53, -0.25], [-1, 0, 0], [0, 1, 0]);
  const l = Math.hypot(a, 0.46), nx = 0.46 / l, ny = a / l;
  for (const s of [-1, 1]) m.bar([s * (a + 0.1), 0.55, z - 0.12], [0, 1.03, z - 0.12], 0.42, 0.07, [s * nx, ny, 0]);
  up.add('metal_painted', m.build(), { y, tint: look.iron, grime: 0.18 });
  const light = look.iron[0] + look.iron[1] + look.iron[2] > 0.8, text = rng.pick(['1989', '1991', '1993', '1995', '1996', '1999']);
  if (ctx.signs) ctx.signs.add(up, { width: a * 1.7, height: 0.34, sharpness: 100, y: y + 0.17, z: z + 0.008 }, (g, gw, gh) => { g.fillStyle = light ? '#4a4337' : '#d8c997'; fitText(g, text, 'bold {}px "Copperplate"', gw * 0.8, gh, 0.25); g.fillText(text, gw / 2, gh / 2); });
}
