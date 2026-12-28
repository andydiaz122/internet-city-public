// Warehouses and small factories, 1880 to 1925: brick piers with the walls set back between them, wide openings, iron and steel.
// Three families: arches (segmental arches in every bay), grid (steel sashes from pier to pier over concrete beams) and loft (a stack
// of loading doors under a hoist, iron fire shutters, tie-rod stars).
import { linear } from '../../../geometry/colour.js';
import { fitText } from '../../../materials/signs.js';
import { weather } from '../ads.js';
import { cable, downpipe, vent, wallLamp } from '../clutter.js';
import { coping, course, PROFILES, studs } from '../crowns.js';
import { fitWindows, raiseWall } from '../dress.js';
import { finish } from '../finish.js';
import { lintel, sill } from '../heads.js';
import { bays, shift, storeys } from '../house.js';
import { star } from '../iron.js';
import { once } from '../once.js';
import { Sculpt, archSteps, sweep } from '../sculpt.js';
import { brickArch, pier } from '../walls.js';
import { sash, steel } from '../windows.js';

const STEELS = ['#2a2f2e', '#39463f', '#4a3a30', '#23282c', '#5b6660'];
// What such houses once sold, painted straight on the brick. Nobody bothered to paint over it.
const TRADES = ['COLD STORAGE', 'CACHE & STORAGE', 'PACKETS · PARCELS · FREIGHT', 'COOKIES WHOLESALE', 'CABLES & CORDAGE', 'BULK MAIL', 'MIRRORS & BACKUPS', 'STRINGS & ARRAYS'];
const PROUD = 0.11;

export function warehouse(house) {
  const { spec, rng, h, paint } = house, c = spec.colours, quiet = !spec.site && !spec.sign;
  const kind = rng.pick(['arches', 'arches', 'grid', 'loft']);
  const look = {
    kind, wall: house.wall.tint, second: house.wallAs(shift(c.wall, rng.pick([-0.3, -0.18, 0.14]))).tint, trim: paint('stone_trim', shift(c.trim, -0.18)),
    steel: linear(quiet ? rng.pick(STEELS) : c.sash), pierWide: rng.range(0.5, 0.64), iron: linear(rng.pick(['#2a2624', '#4a2e24', '#33302c'])),
  };
  const floors = storeys(h, spec.floors - 1, 0.05), top = h + 0.62, crown = { high: 0.98 };
  for (const front of house.fronts) dressFront(house, front, look, floors, top, crown);
  brickCrown(house, top, crown.high, look);
  finish(house, { top, wall: { material: 'brick', tint: look.wall }, chimneys: 1, pots: 0, tank: 0.7, ads: 0.95, lamp: true });
}

function dressFront(house, front, look, floors, top, crown) {
  const { rng, spec, lay } = house, b = front.batch, L = front.length, grid = look.kind === 'grid', loft = look.kind === 'loft';
  const n = Math.max(2, Math.round((L - look.pierWide) / (loft ? 2.35 : 2.55))), edge = look.pierWide / 2 + 0.02, pitch = (L - 2 * edge) / n, xs = bays(L, n, edge), room = pitch - look.pierWide;
  const w = grid ? room - 0.04 : Math.min(room - 0.18, loft ? 1.62 : 2.1), doors = loft && front.main ? xs[Math.floor(n / 2)] : null;
  const openings = floors.flatMap((f) => xs.map((x, i) => {
    const door = x === doors, y = door ? f.y + 0.12 : f.y + (grid ? 0.72 : 0.84), head = (f.last ? top - crown.high : f.y + f.h) - (grid ? 0.34 : 0.62), rise = grid ? 0 : loft ? 0.14 : 0.3;
    return { x, y, w: door ? 1.9 : w, h: Math.min(head - y, 2.75), rise, floor: f.y, storey: f.i, column: i, door };
  }));
  raiseWall(b, openings, { material: 'brick', tint: look.wall, x0: -L / 2, x1: L / 2, y1: top, rng, reveal: 0.24, top: top - crown.high, strength: 1, soot: 0.6, foot: 0.3, lay });
  const panes = openings.filter((o) => !o.door), low = loft ? [2, 1] : null;
  fitWindows(b, panes, {
    seed: `${spec.seed}${front.main}`, life: rng.chance(0.75) ? 'loft' : 'empty', lit: 0.3, span: 2, dirt: 0.38, material: loft ? 'wood_painted' : 'metal_painted', tint: look.steel, set: 0.17,
    unit: (o, i) => (loft ? sash({ w: o.w, h: o.h, rise: o.rise, upper: low, lower: low, open: i % 6 === 1 ? 0.22 : 0, variant: i % 11 }) : steel({ w: o.w, h: o.h, rise: o.rise, grid: [w > 1.75 ? 5 : 4, 5], vent: w > 1.75 ? [1, 2, 3, 2] : [1, 2, 2, 2], tilt: [0, 0, 0.34, 0, 0, 0.2, 0][i % 7], variant: i % 11 })),
  });
  for (const o of openings) dressOpening(b, o, look);
  for (const o of openings) if (o.door) loadingDoor(b, o, look, rng);
  // Piers from the shop to the cornice, joined there by the corbels.
  for (let i = 0; i <= n; i++) {
    const end = i === 0 || i === n, x = -L / 2 + edge + pitch * i, half = look.pierWide / 2, a = Math.max(-L / 2, x - half), z = Math.min(L / 2, x + half);
    b.add('brick', pier({ x: (a + z) / 2, w: z - a, y0: 0.12, y1: top - crown.high + 0.1, out: PROUD, lay }), { tint: look.wall, grime: end ? 0.14 : 0.08 });
    b.add('stone_trim', new Sculpt().slab(a - 0.03, z + 0.03, 0.1, 0.36, 0, PROUD + 0.05, 0.03).build(), { tint: look.trim, grime: 0.3 });
  }
  if (loft || rng.chance(0.6)) for (const f of floors) if (f.i) for (let i = 0; i <= n; i++) b.add('metal_painted', star(0.17), { x: -L / 2 + edge + pitch * i, y: f.y + 0.06, z: PROUD, tint: look.iron, grime: 0.3 });
  if (loft) for (const o of panes) if (rng.chance(0.42)) fireShutters(b, o, look, rng);
  if (!front.main) return;
  course(house, 'stone_trim', PROFILES.band(0.14, 0.15), 0, { tint: look.trim, grime: 0.25 });
  if (grid) for (const f of floors) if (f.i) course(house, 'concrete', PROFILES.band(0.34, PROUD + 0.02), f.y - 0.02, { tint: [1.35, 1.32, 1.25], grime: 0.28 });
  if (!spec.site && floors.length > 2) oldLettering(house, b, floors[1], L, look, openings);
  if (rng.chance(0.8)) downpipe(b, { x: -L / 2 + edge + pitch + look.pierWide / 2 + 0.1, y0: -0.2, y1: top - crown.high - 0.3, tint: look.iron, z: 0.08 });
  if (rng.chance(0.6)) cable(b, [[xs[0] - w / 2 - 0.1, 0.3], [xs[0] - w / 2 - 0.1, floors[0].h + 0.4], [xs[0] + w / 2 + 0.08, floors[0].h + 0.4]], { r: 0.014, z: 0.03 });
  if (rng.chance(0.6)) b.add('metal_painted', vent(0.42, 0.3), { x: xs[n - 1], y: 0.52, tint: linear('#77716a'), grime: 0.55 });
  if (rng.chance(0.7)) for (const x of [xs[0], xs[n - 1]]) wallLamp(b, { x, y: 0.34, tint: look.steel, reach: 0.62, s: 1.1 });
}

function dressOpening(b, o, look) {
  const at = { x: o.x, y: o.y + o.h, tint: look.trim, grime: 0.2 };
  if (look.kind === 'grid') { b.add('concrete', sill(o.w, { high: 0.1, out: 0.07, ear: 0.0, deep: 0.2 }), { ...at, y: o.y, tint: [1.3, 1.28, 1.2], grime: 0.4 }); return; }
  if (o.door) { b.add('metal_painted', lintel(o.w, { kind: 'plain', high: 0.24, out: 0.05, ear: 0.12 }), { ...at, tint: look.iron }); return; }
  b.add('stone_trim', sill(o.w, { high: 0.13, out: 0.07, ear: 0.08, deep: 0.2 }), { ...at, y: o.y, grime: 0.4 });
  b.add('brick', brickArch({ w: o.w, rise: o.rise, thick: 0.34, proud: 0.03, steps: archSteps(o.w, o.rise) }), { x: o.x, y: at.y - o.rise, tint: look.second, grime: 0.1 });
}

/** Double doors to nowhere: goods came in here on a rope. One leaf stands ajar on the lowest floors of some houses. */
function loadingDoor(b, o, look, rng) {
  const g = once(`loading door ${o.w.toFixed(2)} ${o.h.toFixed(2)}`, () => {
    const m = new Sculpt(), a = o.w / 2, h = o.h - o.rise * 0.4;
    m.shade(0.7).block(-a, a, 0, o.h, -0.2, -0.2, 'f');
    for (const s of [-1, 1]) {
      const x0 = s < 0 ? -a + 0.02 : 0.01, x1 = s < 0 ? -0.01 : a - 0.02, n = 6;
      for (let i = 0; i < n; i++) { m.shade(0.86 + ((i * 7) % 5) * 0.05); m.slab(x0 + ((x1 - x0) * i) / n + 0.004, x0 + ((x1 - x0) * (i + 1)) / n - 0.004, 0.03, h - 0.02, -0.2, -0.155, 0.006, 'lr'); }
      m.shade(1);
      for (const y of [0.3, h * 0.5, h - 0.35]) m.slab(x0 + 0.02, x1 - 0.02, y, y + 0.16, -0.155, -0.12, 0.01, 'lrtu');
    }
    return m.build();
  });
  b.add('wood_painted', g, { x: o.x, y: o.y, tint: linear(['#3f5146', '#5a3a2c', '#4a4f55'][Math.floor(look.steel[0] * 997) % 3]), grime: rng.range(0.25, 0.5) });
  b.add('stone_trim', new Sculpt().slab(-o.w / 2 - 0.1, o.w / 2 + 0.1, -0.16, 0, -0.24, 0.16, 0.02).build(), { x: o.x, y: o.y, tint: look.trim, grime: 0.45 });
  const bar = new Sculpt().bar([-o.w / 2, 0.95, 0.03], [o.w / 2, 0.95, 0.03], 0.035).bar([-o.w / 2, 0.5, 0.03], [o.w / 2, 0.5, 0.03], 0.025);
  b.add('metal_painted', bar.build(), { x: o.x, y: o.y, tint: look.iron, grime: 0.3 });
}

/** Plate-iron shutters folded back against the brick, brown with rust. */
function fireShutters(b, o, look, rng) {
  const w = Math.min(0.62, o.w * 0.42), h = o.h - o.rise;
  const g = once(`fire shutter ${w.toFixed(2)} ${h.toFixed(2)}`, () => {
    const m = new Sculpt(), a = w / 2;
    m.block(-a, a, 0, h, 0.02, 0.032, 'flrtu').block(-a, -a + 0.04, 0, h, 0.032, 0.05, 'flr').block(a - 0.04, a, 0, h, 0.032, 0.05, 'flr');
    for (const y of [0.18, h * 0.5, h - 0.24]) m.block(-a, a, y, y + 0.07, 0.032, 0.052, 'ftu');
    return m.build();
  });
  const rust = linear(rng.pick(['#5b3a2a', '#4a4038', '#6a4a38', '#3f4a42']));
  for (const s of [-1, 1]) if (rng.chance(0.85)) b.add('metal_painted', g, { x: o.x + s * (o.w / 2 + w / 2 + 0.02), y: o.y, ry: -s * rng.range(0.02, 0.12), tint: rust, grime: rng.range(0.3, 0.6) });
}

/** Stepped brick cornice with a row of upright blocks, plain parapet, flat stones on top; a hoist beam where goods went up. */
function brickCrown(house, top, high, look) {
  const { up, rng } = house, y = top - high, path = house.line(top, { back: 0.34 });
  const steps = [[0, 0], [PROUD, 0], [PROUD, 0.075], [PROUD + 0.04, 0.075], [PROUD + 0.04, 0.15], [PROUD + 0.04, 0.3], [PROUD + 0.13, 0.3], [PROUD + 0.13, 0.375], [PROUD + 0.17, 0.375], [PROUD + 0.17, 0.52], [PROUD + 0.05, 0.56], [PROUD + 0.05, high], [0, high]];
  up.add('brick', sweep(steps, path, { y, soft: 2, tone: (o, u) => [1, 1, 1, u < 0.1 ? 0.35 : 0.12] }).build(), { tint: look.wall, grime: 0.1 });
  const tooth = once('brick tooth', () => new Sculpt().block(-0.056, 0.056, 0, 0.15, 0, 0.095, 'flru').build());
  studs(path, { step: 0.226, z: PROUD + 0.035 }, (place) => up.add('brick', tooth, { ...place, y: y + 0.15, tint: look.second, grime: 0.15 }));
  coping(house, { y: top, path: house.line(top, { back: 0.34 }), deep: 0.32, over: PROUD + 0.1, high: 0.12, tint: look.trim });
  if (look.kind === 'loft') {
    const beam = new Sculpt().block(-0.09, 0.09, 0, 0.03, -0.5, 1.15, 'flrtu').block(-0.09, 0.09, 0.2, 0.23, -0.5, 1.15, 'flrtu').block(-0.012, 0.012, 0.03, 0.2, -0.5, 1.15, 'flr').bar([0, 0, 1.0], [0, -0.5, 1.0], 0.02).bar([0, -0.02, 1.0], [0, -0.02, 1.0001], 0.1);
    const n = Math.max(2, Math.round((house.w - look.pierWide) / 2.35)), edge = look.pierWide / 2 + 0.02, x = bays(house.w, n, edge)[Math.floor(n / 2)];
    beam.bar([0, -0.62, 0.99], [0, -0.5, 1.0], 0.1, 0.05).bar([-0.03, -0.86, 1], [0, -0.62, 1], 0.025).bar([-0.03, -0.86, 1], [0.05, -0.9, 1], 0.025);
    up.add('metal_painted', beam.build(), { x, y: y - 0.05, tint: look.iron, grime: 0.25 });
  } else if (rng.chance(0.6)) {
    // Raised middle of the parapet, in three steps.
    const m = new Sculpt(), a = Math.min(1.5, house.w * 0.2);
    for (const [k, h0, h1] of [[1.5, 0, 0.3], [1, 0.3, 0.62]]) m.block(-a * k, a * k, h0, h1, -0.3, PROUD + 0.05, 'flrb');
    up.add('brick', m.build(), { y: top + 0.05, tint: look.wall, grime: 0.18 });
    up.add('stone_trim', new Sculpt().slab(-a * 1.5 - 0.05, -a, 0.3, 0.4, -0.35, PROUD + 0.1, 0.02).slab(a, a * 1.5 + 0.05, 0.3, 0.4, -0.35, PROUD + 0.1, 0.02).slab(-a - 0.05, a + 0.05, 0.62, 0.73, -0.35, PROUD + 0.1, 0.02).build(), { y: top + 0.05, tint: look.trim, grime: 0.35 });
  }
}

/** Letters painted across the brick between two storeys, most of them still there. */
function oldLettering(house, b, f, L, look, openings) {
  const { rng, ctx } = house, below = openings.filter((o) => o.storey === f.i - 1 && !o.door), above = openings.filter((o) => o.storey === f.i && !o.door);
  if (!ctx.signs || look.kind !== 'arches' || !below.length) return;
  const y0 = below[0].y + below[0].h + 0.36, y1 = above[0].y - 0.18, high = Math.min(0.62, y1 - y0), width = L - 0.5;
  if (high < 0.34) return;
  const text = rng.pick(TRADES), y = (y0 + y1) / 2, pale = rng.chance(0.8);
  // The bricks were brought forward to the piers here to give the painter one flat field.
  b.add('brick', pier({ x: 0, w: L - 0.02, y0: y0 - 0.07, y1: y1 + 0.07, out: PROUD + 0.012, lay: house.lay, faces: 'lrtu' }), { tint: look.wall, grime: 0.1 });
  ctx.signs.add(b, { width, height: high, sharpness: 80, x: 0, y, z: PROUD + 0.017 }, (g, W, H) => {
    g.fillStyle = pale ? '#d2c6ab' : '#2c2724';
    fitText(g, text, 'bold {}px "Rockwell"', W * 0.96, H * 0.96, 0.12);
    g.fillText(text, W / 2, H / 2);
    weather(g, W, H, rng, { left: (-width / 2) * 100, top: (y + high / 2) * 100, wear: 0.02, bald: 0.22, edge: 0.14 });
  });
}
