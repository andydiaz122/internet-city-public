// New houses between the old ones. Two families: a bolted steel frame filled with glass and planted loggias, and a skin of pale panels
// with deep window boxes that never sit quite above each other.
import { linear } from '../../../geometry/colour.js';
import { addPlants } from '../../plants.js';
import { PROFILES, coping, course } from '../crowns.js';
import { fitWindows } from '../dress.js';
import { finish } from '../finish.js';
import { BASE, bays, legs, shift, storeys } from '../house.js';
import { n3, once } from '../once.js';
import { hangScreen, SCREEN } from '../screen.js';
import { Sculpt, sweep } from '../sculpt.js';
import { piercedWall } from '../walls.js';
import { fixed } from '../windows.js';

const SLAB = 0.34, OUT = 0.17;

export function modern(house) {
  const { spec, rng, h, paint } = house, c = spec.colours, light = parseInt(c.wall.slice(1, 3), 16) > 110;
  const look = {
    wallHex: c.wall, wall: paint('metal_painted', c.wall), trim: paint('metal_painted', c.trim), sash: linear(c.sash), steel: linear(light ? c.trim : shift(c.wall, 0.05)), warm: rng.chance(0.6),
  };
  const floors = storeys(h, spec.floors - 1), top = h + 0.36, screen = spec.site === 'x';
  for (const front of house.fronts) (light ? panelFront : steelFront)(house, front, look, floors, top, screen && front.main);
  if (screen) hangScreen(house.batch);
  roofEdge(house, top, look);
  finish(house, { top, side: h + 0.3, wall: { material: 'metal_painted', tint: look.wall }, chimneys: 0, tank: 0, ads: 0.1 });
}

/** H-section column, `h` tall, its face `out` in front of the glass line. */
const column = (h, wide = 0.24, out = OUT) => once(`h column ${n3(h)} ${n3(wide)} ${n3(out)}`, () => {
  const a = wide / 2;
  return new Sculpt().block(-a, a, 0, h, out - 0.03, out, 'flr').block(-a, a, 0, h, out - 0.03, out - 0.03, 'b').block(-0.018, 0.018, 0, h, 0.02, out - 0.03, 'lr').block(-a, a, 0, h, -0.12, 0.02, 'flr').build();
});

function steelFront(house, front, look, floors, top, screen) {
  const { rng, spec } = house, b = front.batch, L = front.length;
  const n = screen ? 0 : Math.max(2, Math.round(L / 2.75)), edge = 0.14, xs = screen ? [] : bays(L, n, edge), pitch = screen ? 0 : (L - 2 * edge) / n;
  const open = new Set(); // loggias: never two above each other
  if (!screen) for (const f of floors) if (rng.chance(0.72)) { let i = rng.int(0, n - 1); if (open.has(`${f.i - 1} ${i}`)) i = (i + 1) % n; open.add(`${f.i} ${i}`); }
  const cells = [];
  for (const f of floors) {
    const y0 = f.y + (f.i ? SLAB * 0.45 : 0.1), y1 = f.last ? top - 0.4 : f.y + f.h - SLAB * 0.45; // a little into the slabs, so that no light shows between them
    if (screen) cells.push(...screenCells(f, y0, y1, L));
    else xs.forEach((x, i) => cells.push({ x, w: pitch - 0.1, y: y0, h: y1 - y0, floor: f.y, storey: f.i, deep: open.has(`${f.i} ${i}`) }));
  }
  const glazed = cells.filter((o) => !o.solid);
  fitWindows(b, glazed.map((o) => Object.assign(o, { z: o.deep ? -1.15 : 0 })), {
    seed: `${spec.seed}${front.main}`, life: spec.site === 'x' ? 'office' : rng.pick(['loft', 'office', 'loft']), lit: 0.42, span: 2, dirt: 0.08, material: 'metal_painted', tint: look.sash, set: 0.03,
    unit: (o, i) => fixed({ w: o.w, h: o.h, bars: o.w > 2 ? [o.w * (i % 2 ? 0.32 : 0.68)] : o.w > 1.3 ? [o.w / 2] : [], rails: o.deep ? [] : [0.86], frame: 0.055, bar: 0.05, variant: i % 11 }),
  });
  for (const o of cells) if (o.solid) b.add('metal_painted', ribbed(o.w, o.h), { x: o.x, y: o.y, tint: look.steel, grime: 0.2 });
  for (const o of glazed) if (o.deep) loggia(house, b, o, look);
  const posts = screen ? [-L / 2 + 0.12, -SCREEN.width / 2 - 0.62, SCREEN.width / 2 + 0.62, L / 2 - 0.12] : Array.from({ length: n + 1 }, (_, i) => -L / 2 + edge + pitch * i);
  for (const x of posts) b.add('metal_painted', column(top - 0.1), { x, y: 0.02, tint: look.steel, grime: 0.16 });
  // Bolted plates where columns and slabs meet.
  const plate = once('gusset', () => { const m = new Sculpt().block(-0.17, 0.17, -0.2, 0.2, OUT, OUT + 0.014, 'flrtu'); for (const x of [-0.11, 0.11]) for (const y of [-0.13, 0, 0.13]) m.block(x - 0.017, x + 0.017, y - 0.017, y + 0.017, OUT + 0.014, OUT + 0.032, 'flrtu'); return m.build(); });
  for (const f of floors) if (f.i) for (const x of posts) if (Math.abs(x) < L / 2 - 0.2 || !front.turn) b.add('metal_painted', plate, { x: Math.max(-L / 2 + 0.17, Math.min(L / 2 - 0.17, x)), y: f.y, tint: look.steel, grime: 0.22 });
  if (front.main) for (const f of floors) slabEdge(house, f.i ? f.y - SLAB / 2 : 0.12 - SLAB, look); // the lowest one closes the joint to the shop floor
}

/** The square front of x: glass left and right of the video wall, blind ribbed steel behind it, full glass above. */
function screenCells(f, y0, y1, L) {
  const half = SCREEN.width / 2 + 0.5, low = SCREEN.bottom - BASE, high = low + SCREEN.height, side = L / 2 - 0.24 - half - 0.24, row = [];
  const common = { y: y0, h: y1 - y0, floor: f.y, storey: f.i };
  for (const s of [-1, 1]) row.push({ ...common, x: s * (half + 0.24 + side / 2), w: side });
  if (y0 < high && y1 > low) row.push({ ...common, x: 0, w: 2 * half, solid: true });
  else for (const k of [-1, 0, 1]) row.push({ ...common, x: (k * 2 * half) / 3, w: (2 * half) / 3 - 0.1 });
  return row;
}

const ribbed = (w, h) => once(`ribbed ${n3(w)} ${n3(h)}`, () => {
  const m = new Sculpt(), n = Math.round(w / 0.3), s = w / n;
  for (let i = 0; i < n; i++) {
    const x = -w / 2 + i * s;
    m.block(x, x + s * 0.6, 0, h, -0.05, -0.01, 'flr').block(x + s * 0.6, x + s, 0, h, -0.05, -0.05, 'f');
  }
  return m.build();
});

function slabEdge(house, y, look) {
  const p = [[0, 0], [OUT - 0.02, 0], [OUT - 0.02, 0.02], [OUT - 0.07, 0.025], [OUT - 0.07, SLAB - 0.025], [OUT - 0.02, SLAB - 0.02], [OUT - 0.02, SLAB], [0, SLAB]];
  house.up.add('metal_painted', sweep(p, house.line(y, { back: 0.3 }), { y, soft: 2 }).build(), { tint: look.steel, grime: 0.14 });
}

/** Room taken out of the building: floor, soffit and cheeks, a planter along the edge and a glass or bar railing. */
function loggia(house, b, o, look) {
  const { rng, spec } = house, a = o.w / 2 + 0.005, z = 1.17, m = new Sculpt();
  m.shade(0.9).quad([-a, 0, 0], [-a, 0, -z], [-a, o.h, -z], [-a, o.h, 0], [1, 0, 0], [0, 0], [z, 0], [z, o.h], [0, o.h]).quad([a, 0, -z], [a, 0, 0], [a, o.h, 0], [a, o.h, -z], [-1, 0, 0], [0, 0], [z, 0], [z, o.h], [0, o.h]);
  m.quad([-a, 0, 0], [a, 0, 0], [a, 0, -z], [-a, 0, -z], [0, 1, 0], [-a, 0], [a, 0], [a, z], [-a, z]);
  b.add('metal_painted', m.build(), { x: o.x, y: o.y, tint: look.wall, grime: 0.2 });
  const soffit = new Sculpt(), rows = look.warm ? 9 : 1;
  for (let i = 0; i < rows; i++) soffit.block(-a, a, o.h, o.h, -z + (z * i) / rows, -z + (z * (i + 1)) / rows - (look.warm ? 0.012 : 0), 'u');
  b.add(look.warm ? 'wood_varnished' : 'metal_painted', soffit.build(), { x: o.x, y: o.y, tint: look.warm ? [1.25, 1.15, 1.05] : look.wall });
  addPlants(b, { kind: rng.chance(0.5) ? 'hedge' : 'planter', length: o.w - 0.2, height: rng.range(0.5, 0.8), width: 0.36, seed: `${spec.seed}${o.x}${o.y}`, x: o.x, y: o.y, z: -0.3 });
  const rail = new Sculpt().bar([-a, 1.0, -0.04], [a, 1.0, -0.04], 0.05, 0.03, [0, 1, 0]), n = Math.round(o.w / 0.115);
  for (let i = 1; i < n; i++) { const x = -a + (2 * a * i) / n; rail.bar([x, 0.02, -0.04], [x, 0.99, -0.04], 0.012); }
  b.add('metal_painted', rail.build(), { x: o.x, y: o.y, tint: look.sash, grime: 0.1 });
}

/** Pale panels, joints between them, windows in deep metal boxes that shift from storey to storey. */
function panelFront(house, front, look, floors, top) {
  const { rng, spec } = house, b = front.batch, L = front.length, openings = [];
  floors.forEach((f, k) => {
    const y = f.y + 0.34, high = (f.last ? top - 0.7 : f.y + f.h - 0.42) - y, free = L - 0.9, wide = [2.7, 1.15, 1.9];
    const order = [[0, 1], [1, 0], [2, 2], [1, 2], [0, 1]][(k + (front.main ? 0 : 2)) % 5], repeat = Math.max(1, Math.round(L / 7.6));
    for (let r = 0; r < repeat; r++) {
      const span = free / repeat, sizes = order.map((i) => Math.min(wide[i], span * 0.52)), gap = (span - sizes[0] - sizes[1]) / 3, from = -free / 2 + r * span, slip = gap * rng.range(-0.35, 0.35);
      openings.push({ x: from + gap + slip + sizes[0] / 2, y, w: sizes[0], h: high, floor: f.y, storey: k }, { x: from + 2 * gap + slip + sizes[0] + sizes[1] / 2, y, w: sizes[1], h: high, floor: f.y, storey: k });
    }
  });
  // Backing wall is the shadow in the joints; the panels hang in front of it.
  b.add('metal_painted', piercedWall({ x0: -L / 2, x1: L / 2, y1: top, openings, reveal: 0.22 }), { tint: linear('#1c1e20') });
  b.add('metal_painted', panels(openings, floors, L, top, rng), { tint: look.wall, grime: 0.1 });
  fitWindows(b, openings, { seed: `${spec.seed}${front.main}`, life: 'home', lit: 0.32, span: 1, dirt: 0.06, material: 'metal_painted', tint: look.sash, set: 0.16, unit: (o, i) => fixed({ w: o.w, h: o.h, bars: o.w > 1.6 ? [o.w * (i % 2 ? 0.3 : 0.7)] : [], rails: i % 3 === 1 ? [0.6] : [], frame: 0.05, bar: 0.05, variant: i % 3 }) });
  for (const o of openings) {
    b.add('metal_painted', windowBox(o.w, o.h, o.w > 2 ? 0.34 : 0.2), { x: o.x, y: o.y, tint: look.trim, grime: 0.12 });
    if (o.w > 2 && rng.chance(0.7)) addPlants(b, { kind: 'windowbox', length: o.w - 0.3, height: 0.3, seed: `${spec.seed}${o.x}${o.y}`, x: o.x, y: o.y + 0.02, z: 0.1 });
  }
}

/** Panels of about 1.1 m by a third of a storey, cut around the windows. */
function panels(openings, floors, L, top, rng) {
  const m = new Sculpt(), gap = 0.008, z = 0.035;
  const put = (x0, x1, y0, y1) => { if (x1 - x0 < 0.05 || y1 - y0 < 0.05) return; const t = rng.range(0.965, 1.03); m.shade(t); m.slab(x0 + gap, x1 - gap, y0 + gap, y1 - gap, 0, z, 0.006); };
  floors.forEach((f, k) => {
    const mine = openings.filter((o) => o.storey === k).sort((a, b) => a.x - b.x), y1 = f.last ? top : f.y + f.h, sill = mine[0].y, head = sill + mine[0].h;
    const cols = Math.round(L / 1.35), step = L / cols;
    for (let i = 0; i < cols; i++) { put(-L / 2 + i * step, -L / 2 + (i + 1) * step, f.y, sill); put(-L / 2 + i * step, -L / 2 + (i + 1) * step, head, y1); }
    let x = -L / 2;
    for (const o of [...mine, { x: L / 2, w: 0 }]) {
      const end = o.x - o.w / 2, n = Math.max(1, Math.round((end - x) / 1.35));
      for (let i = 0; i < n; i++) { const a = x + ((end - x) * i) / n, c = x + ((end - x) * (i + 1)) / n, mid = sill + (head - sill) * (i % 2 ? 0.62 : 0.4); put(a, c, sill, mid); put(a, c, mid, head); }
      x = o.x + o.w / 2;
    }
  });
  return m.build();
}

/** Folded sheet around a window, standing out of the wall. */
const windowBox = (w, h, out) => once(`window box ${n3(w)} ${n3(h)} ${n3(out)}`, () => {
  const m = new Sculpt(), a = w / 2, t = 0.045;
  m.block(-a - t, -a, -t, h + t, -0.16, out, 'flr').block(a, a + t, -t, h + t, -0.16, out, 'flr').block(-a - t, a + t, h, h + t, -0.16, out, 'ftu').block(-a - t, a + t, -t, 0, -0.16, out, 'ftu');
  return m.build();
});

/** Thin plate over the parapet, and a rail behind it for the people on the roof. */
function roofEdge(house, top, look) {
  const { up, rng, w, spec } = house;
  coping(house, { y: top, deep: 0.3, over: OUT + 0.02, high: 0.07, material: 'metal_painted', tint: look.steel, grime: 0.15 });
  course(house, 'metal_painted', PROFILES.band(0.4, OUT - 0.02), top - 0.42, { tint: look.steel, grime: 0.12 });
  const rail = new Sculpt();
  for (const leg of legs(house.line(top, { back: 0.2 }))) {
    if (leg.length < 1) continue;
    const c = Math.cos(leg.ry), s = Math.sin(leg.ry), n = Math.round(leg.length / 1.4), at = (x, y) => [leg.x + x * c - 0.6 * s, y, leg.z - x * s - 0.6 * c];
    for (let i = 0; i <= n; i++) { const x = -leg.length / 2 + 0.6 + ((leg.length - 1.2) * i) / n; rail.bar(at(x, top - 0.4), at(x, top + 0.95), 0.03); }
    for (const y of [0.3, 0.62, 0.95]) rail.bar(at(-leg.length / 2 + 0.6, top + y), at(leg.length / 2 - 0.6, top + y), y > 0.9 ? 0.04 : 0.012);
  }
  up.add('metal_painted', rail.build(), { tint: look.sash, grime: 0.1 });
  if (spec.site !== 'x') for (const s of [-1, 1]) if (rng.chance(0.75)) addPlants(up, { kind: 'hedge', length: w * 0.36, height: rng.range(0.7, 1.1), width: 0.5, seed: `${spec.seed}${s}`, x: s * w * 0.24, y: top - 0.3, z: -1.2 });
}
