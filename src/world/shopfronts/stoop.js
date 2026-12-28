// Row houses that nobody trades in: a flight of worn steps up to the parlour door, tall windows, a barred basement and an iron railing.
import { linear, scaleTint } from '../../geometry/colour.js';
import { random } from '../../geometry/random.js';
import { wallWithOpenings } from '../../geometry/shapes.js';
import { once, Shape, soiled, weathered } from './kit.js';
import { cornerSign, stoopLayout, TOP } from './layout.js';
import { band, sideView } from './parts.js';
import { faceStreet, room } from './room.js';
import { entrance } from './stoop/entrance.js';
import { area, autumn, creeper } from './stoop/garden.js';
import { trimStone } from './stoop/stonework.js';
import { basementWindow, curtains, F, pageBay, parlourWindow, PROUD, SASH_SET } from './stoop/windows.js';

/** One wall of the house: `openings` in the parlour storey, `cellar` in the base. */
function houseWall(s, b, length, openings, cellar) {
  const { wall, stone, L } = s, base = L.floor - 0.1, args = (list) => list.flatMap((o) => [o.x, o.y, o.w, o.h, o.rise || 0]);
  const above = openings.map((o) => ({ ...o, y: o.y - base }));
  b.add(
    wall.material,
    once('parlour-wall', [length, base, ...args(above)], () => wallWithOpenings(length, TOP - base, above, { reveal: 0.22 })),
    { y: base, tint: wall.tint, grime: 0.05 },
  );
  const foot = once('base-wall', [length, base, ...args(cellar)], () => wallWithOpenings(length, base, cellar, { reveal: 0.2 }));
  b.add(stone.material, soiled(foot, base, { foot: 0.5, head: 0.2 }), { z: PROUD, tint: scaleTint(stone.tint, 0.92), grime: 0.14 });
  // The base stands a little proud, so its ends show where the next house does not.
  const ends = once('base-ends', [length, base], () => {
    const top = base - 0.02;
    const m = new Shape();
    for (const q of [-1, 1])
      m.face(
        [(q * length) / 2, 0, 0],
        [(q * length) / 2, 0, PROUD],
        [(q * length) / 2, top, PROUD],
        [(q * length) / 2, top, 0],
        [q, 0, 0],
        [[0, 0], [PROUD, 0], [PROUD, top], [0, top]],
      );
    return m.build();
  });
  b.add(stone.material, ends, { tint: scaleTint(stone.tint, 0.92), grime: 0.4 });
}

/** @returns the same as a shop, plus door.y: the parlour floor */
export function buildStoop(batch, spec, ctx, { wall, number, address }) {
  const r = random(spec.seed + '-house'), L = stoopLayout(spec), c = cornerSign(spec), b = batch.at({}), d = L.door;
  const s = {
    b,
    ctx,
    r,
    L,
    spec,
    wall,
    number,
    address,
    stone: trimStone(spec, wall, r),
    sash: linear(spec.colours.sash),
    door: linear(spec.colours.door || '#3a2c22'),
    iron: linear(r.pick(['#1a1b1c', '#1a1b1c', '#1c2420', '#241d1b'])),
    panes: r.pick([1, 1, 2]),
    cat: r.chance(0.3) ? linear(r.pick(['#1c1a19', '#a8642a', '#8a8580'])) : null,
    crown: spec.style === 'brownstone' ? r.pick(['hood', 'hood', 'arch']) : r.pick(['classical', 'classical', 'hood', 'arch']),
  };
  if (spec.site === 'home') s.crown = 'hood';
  faceStreet(b);
  const top = d.h + d.transom,
    openings = [
      { x: d.x, y: d.y, w: d.w, h: top - (s.crown === 'arch' ? 0.02 : 0), rise: s.crown === 'arch' ? d.transom - 0.02 : 0 },
      ...L.windows.map((o) => ({ x: o.x, w: o.w, y: L.parlour.y, h: L.parlour.h })),
    ];
  if (L.page) openings.push({ x: L.page.x, y: L.page.y - L.page.h / 2 - F, w: L.page.w + 2 * F, h: L.page.h + 2 * F });
  houseWall(s, b, L.length, openings, L.basement);
  entrance(s);
  const boxes = spec.site === 'home' ? 1 : random(spec.seed + '-boxes').pick([0, 0, 0, 0.5, 1]);
  L.windows.forEach((o, i) => parlourWindow(s, b, o, { flowers: i < Math.ceil(L.windows.length * boxes) }));
  for (const o of L.basement) basementWindow(s, b, o);
  if (L.page) pageBay(s);
  parlour(s, b, L.windows, d.x - (L.side * (d.w + 0.7)) / 2, -L.side * (L.length / 2 - 0.2));

  const stoopW = d.w + 2 * d.surround + 0.06, obstacles = [{ x: d.x, z: L.reach / 2, w: stoopW, d: L.reach }], open = r.chance(0.35) && !L.wide;
  const clear = d.x - L.side * (stoopW / 2 + 0.55), edge = -L.side * (L.length / 2 - 0.05);
  obstacles.push(...area(s, b, Math.min(clear, edge), Math.max(clear, edge), { open }));
  autumn(s, stoopW, Math.min(clear, edge), Math.max(clear, edge));
  if (!c) creeper(s);
  if (c) {
    b.add(s.stone.material, weathered(0.3, L.floor - 0.1, 0.3, { foot: 0.5, head: 0.2 }), {
      x: c * (spec.width / 2 - 0.15 + PROUD + 0.012),
      z: -0.15 + PROUD + 0.012,
      tint: scaleTint(s.stone.tint, 0.98),
      grime: 0.14,
    }); // corner stone
    const v = sideView(b, spec),
      n = 4,
      D = spec.depth,
      step = (D - 1.2) / n,
      list = Array.from({ length: n }, (_, i) => ({ x: -D / 2 + 0.6 + step * (i + 0.5), w: 1.16 })),
      cellar = list.map((o) => ({ x: o.x, w: 0.95, y: 0.26, h: L.floor - 0.62 }));
    faceStreet(v);
    houseWall(s, v, D, list.map((o) => ({ ...o, y: L.parlour.y, h: L.parlour.h })), cellar);
    list.forEach((o) => parlourWindow(s, v, o));
    cellar.forEach((o) => basementWindow(s, v, o));
    const from = c > 0 ? -D / 2 + 0.2 : D / 2 - 0.2;
    parlour({ ...s, cat: null }, v, list, from, -from);
    const side = { ...s, b: v, r: random(spec.seed + '-side') };
    obstacles.push(...area(side, v, -D / 2 + 0.7, D / 2 - 0.7).map((o) => ({ x: (c * spec.width) / 2 + c * o.z, z: -D / 2 - c * o.x, w: o.d, d: o.w })));
  }
  band(
    b,
    s.stone.material,
    'water-table',
    [[0.03, 0], [0.075, 0.015], [0.085, 0.03], [0.085, 0.07], [0.05, 0.11], [0, 0.125]],
    spec,
    { y: L.floor - 0.12, tint: s.stone.tint, grime: 0.2 },
  );
  band(
    b,
    s.stone.material,
    'belt',
    [[0, 0], [0.03, 0.01], [0.045, 0.05], [0.09, 0.075], [0.09, 0.12], [0.06, 0.135], [0, 0.15]],
    spec,
    { y: TOP - 0.15, tint: s.stone.tint, grime: 0.14 },
  );

  const p = L.page;
  return { page: p, obstacles, door: { x: d.x, y: d.y, width: d.w, step: { x: 0, y: L.floor + 0.032, z: -d.set + 0.25, width: d.w - 0.14, depth: 0.38 } } };
}

/** The room behind a row of parlour windows, and their curtains. */
function parlour(s, b, windows, from, to) {
  if (!windows.length) return;
  const { L } = s, x0 = Math.min(from, to), x1 = Math.max(from, to), y = L.floor;
  room(b.at({ y }), {
    x0,
    x1,
    z: -0.24,
    depth: 2.8,
    ceiling: 2.78,
    picture: s.r.pick(['parlour', 'parlour', 'books', 'gallery']),
    light: s.r.pick([0.7, 0.55, 0.85]),
    lamps: Math.max(1, Math.round((x1 - x0) / 3)),
    shade: 'globe',
    lampY: 2.1,
  });
  for (const o of windows) curtains({ ...s, b }, { x: o.x, w: o.w - 0.04, y: L.parlour.y + 0.02, h: L.parlour.h - 0.04, z: -SASH_SET - 0.09 });
}
