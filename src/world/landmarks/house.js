// A house in the next street, seen over a hoarding from thirty to two hundred and fifty metres away. The facade kit of our own streets spends
// ten thousand triangles on a front. Here five hundred have to do, so they go where the light shows them from afar: into the depth of the
// windows, the sills and lintels, and the cornice against the sky. What the hoarding hides is a plain wall.
// Frame as everywhere: x to the right for somebody who looks at it, y = 0 the road, the front in z = 0, the house behind it.
import { random } from '../../geometry/random.js';
import { furnish } from '../facades/rooms.js';
import { Sculpt, sweep } from '../facades/sculpt.js';
import { piercedWall } from '../facades/walls.js';

export const DEEP = 11;
const FOOT = 4.6; // up to here nobody sees the front

/** What the windows of a kind of house are like: metres apart, their size, how high the arch over them rises, how high a storey is, and the panes of
 *  their sashes (bars up and down, bars across, not counting the rail in the middle). */
const KINDS = {
  flats: { apart: 1.72, w: 0.94, h: 1.82, rise: 0, storey: 3.2, bars: [1, 0], life: 'flats' },
  loft: { apart: 2.45, w: 1.78, h: 2.3, rise: 0.3, storey: 3.75, bars: [3, 1], life: 'loft' },
  stone: { apart: 2.05, w: 1.08, h: 2.12, rise: 0, storey: 3.55, bars: [1, 0], life: 'home' },
  terrace: { apart: 1.95, w: 0.98, h: 1.78, rise: 0, storey: 3.25, bars: [1, 1], life: 'home' },
};

const CROWN = (high, out) => [[0, 0], [0.05, 0.01], [0.07, 0.1], [0.04, 0.12], [0.04, high * 0.62], [out * 0.62, high * 0.68], [out * 0.72, high * 0.74], [out * 0.72, high * 0.88], [out, high * 0.98], [out, high * 1.06], [0, high * 1.16]];

/** Around the front and a little way back on both sides, as mouldings run. */
const round = (w, back = 0.7) => [[-w / 2, -back], [-w / 2, 0], [w / 2, 0], [w / 2, -back]];

/** @param batch the end of the street, already placed at the middle of this front
 *  @param {{wide, floors, kind, wall:{material, tint}, trim, sash, crown, roof:{material, tint}, seed, bays?, foot?}} o paints are tints; foot: height of the shop
 *  @returns {number} height of its cornice */
export function raiseHouse(batch, o) {
  const { wide, floors, wall, trim, sash, crown = trim, roof, seed, foot = FOOT } = o, k = KINDS[o.kind], r = random(seed), h = foot + floors * k.storey + 0.55;
  const bays = o.bays || Math.max(2, Math.floor((wide - 0.7) / k.apart)), apart = Math.min(k.apart * 1.12, (wide - 0.9) / bays);
  const openings = [];
  for (let f = 0; f < floors; f++) for (let i = 0; i < bays; i++) {
    const high = o.kind === 'terrace' && f === floors - 1 ? k.h * 0.8 : k.h; // the top storey was the servants'
    openings.push({ x: (i - (bays - 1) / 2) * apart, y: foot + f * k.storey + 0.75, w: k.w, h: high, rise: k.rise, floor: foot + f * k.storey });
  }
  // Rain takes the soot from the cornice down the first metre of the wall.
  const stains = { x: [], y: [h - 1.5], at: (_, y) => 0.42 * Math.max(0, 1 - (h - y) / 1.5) };
  batch.add(wall.material, piercedWall({ x0: -wide / 2, x1: wide / 2, y0: 0, y1: h, openings, reveal: 0.26, stains, lay: [r(), r() * 0.3] }), { tint: wall.tint, grime: 0.1 });

  const frames = new Sculpt(), stones = new Sculpt(), pane = new Sculpt();
  furnish(openings, r, { life: k.life, lit: 0.12, span: 2, dirt: 0.12 });
  for (const { x, y, w, h: high, rise, glass } of openings) {
    const a = x - w / 2, b = x + w / 2, top = y + high, mid = y + high * 0.5, t = 0.075, z = -0.17, front = (x0, x1, y0, y1, out = 0) => frames.block(x0, x1, y0, y1, z, z + out, 'f');
    front(a, a + t, y, top); front(b - t, b, y, top); front(a, b, y, y + t * 1.3); front(a, b, top - t - rise * 0.55, top); front(a, b, mid - 0.035, mid + 0.035, 0.02);
    for (let i = 1; i <= k.bars[0]; i++) { const at = a + (w * i) / (k.bars[0] + 1); front(at - 0.032, at + 0.032, y, top); }
    for (let i = 1; i <= k.bars[1]; i++) for (const [from, to] of [[y, mid], [mid, top]]) { const at = from + ((to - from) * i) / (k.bars[1] + 1); front(a, b, at - 0.032, at + 0.032); }
    batch.add('window_glass', pane_(w, high), { x, y, z: z - 0.03, ...glass });
    stones.block(a - 0.12, b + 0.12, y - 0.15, y, -0.1, 0.1, 'ftu');
    if (o.kind === 'stone' && y < foot + k.storey * 2) { // a little roof over the windows of the drawing rooms
      stones.block(a - 0.16, b + 0.16, top, top + 0.3, 0, 0.05, 'f').block(a - 0.26, b + 0.26, top + 0.3, top + 0.45, 0, 0.24, 'flrtu');
    } else if (!rise) stones.block(a - 0.14, b + 0.14, top, top + 0.27, 0, 0.06, 'fu');
    else stones.block(x - 0.14, x + 0.14, top - 0.06, top + 0.34, 0, 0.08, 'fu');
  }
  batch.add('limestone', frames.build(), { tint: sash, grime: 0.08 });

  if (o.kind === 'loft') { // piers between the windows, and the wall steps out under its coping
    const piers = new Sculpt();
    for (let i = 0; i <= bays; i++) { const x = (i - bays / 2) * apart, half = i % bays ? 0.24 : 0.3; piers.block(Math.max(-wide / 2, x - half), Math.min(wide / 2, x + half), 0, h - 1.05, 0, 0.13, 'flrt'); }
    for (const [i, out] of [0.09, 0.18, 0.27].entries()) piers.block(-wide / 2, wide / 2, h - 1.05 + i * 0.16, h - 0.89 + i * 0.16 + (i === 2 ? 0.6 : 0), 0, out, 'flru');
    batch.add(wall.material, piers.build(), { tint: wall.tint, grime: 0.14 });
    sweep([[0.27, 0], [0.38, 0.03], [0.38, 0.16], [0, 0.2]], round(wide), { into: stones, y: h - 0.06 });
  } else {
    const high = o.kind === 'terrace' ? 0.62 : 0.98, out = o.kind === 'stone' ? 0.62 : 0.55;
    batch.add('limestone', sweep(CROWN(high, out), round(wide), { y: h - high * 0.9 }).build(), { tint: crown, grime: 0.18 });
    const n = Math.max(3, Math.round(wide / (o.kind === 'stone' ? 0.62 : 0.95))), brackets = new Sculpt(), half = o.kind === 'stone' ? 0.1 : 0.08, hang = h - high * 0.9 + high * 0.66;
    for (let i = 0; i <= n; i++) { const x = (i / n - 0.5) * (wide - 0.4); brackets.block(x - half, x + half, hang - high * 0.42, hang, 0, out * 0.6, 'flru'); }
    batch.add('limestone', brackets.build(), { tint: crown, grime: 0.2 });
    if (o.kind === 'stone') for (const y of [foot + 0.1, foot + k.storey * 2 + 0.1]) stones.block(-wide / 2, wide / 2, y, y + 0.22, 0, 0.09, 'flrtu');
  }
  batch.add('limestone', stones.build(), { tint: trim, grime: 0.16 });

  // The shop downstairs shows only to somebody who looks past the end of the hoarding.
  const shop = { x: r.range(-0.4, 0.4), y: 0.7, w: wide - 2.6, h: 2.5, floor: 0.2 };
  furnish([shop], r, { life: 'loft', lit: 0.6, dirt: 0.1 });
  batch.add('window_glass', pane_(shop.w, shop.h), { x: shop.x, y: shop.y, z: 0.06, ...shop.glass });
  batch.add('limestone', new Sculpt().block(-wide / 2 + 0.3, wide / 2 - 0.3, 3.3, 4, 0, 0.16, 'fu').block(-wide / 2 + 0.3, wide / 2 - 0.3, 0, 0.7, 0, 0.1, 'ft').build(), { tint: crown, grime: 0.2 });

  // Side walls, the back, and what stands on the roof.
  const shell = new Sculpt().block(-wide / 2, wide / 2, 0, h, -DEEP, 0, 'lrb'), deck = new Sculpt().block(-wide / 2, wide / 2, h - 0.5, h - 0.5, -DEEP, 0, 't');
  const x = r.pick([-1, 1]) * (wide / 2 - 0.55), stack = r.range(1.7, 2.5), z = -r.range(2.2, 4);
  shell.block(x - 0.45, x + 0.45, h - 0.5, h + stack, z - 0.8, z + 0.8, 'flr');
  batch.add('brick', shell.build(), { tint: wall.material === 'brick' ? wall.tint : o.party, grime: 0.22 });
  const pots = new Sculpt().block(x - 0.55, x + 0.55, h + stack, h + stack + 0.14, z - 0.9, z + 0.9, 'flrtu');
  for (const dz of [-0.42, 0.42]) pots.block(x - 0.13, x + 0.13, h + stack + 0.14, h + stack + 0.55, z + dz - 0.13, z + dz + 0.13, 'flrt');
  batch.add('limestone', pots.build(), { tint: o.pots || trim, grime: 0.4 });
  if (o.kind === 'terrace') mansard(batch, o, h, bays, apart, sash);
  else batch.add(roof.material, deck.build(), { tint: roof.tint, grime: 0.3 });
  return h;
}

const panes = new Map();
/** Glass as wide and high as the opening; uv from the middle of its bottom edge, as the rooms behind it want it. */
function pane_(w, h) {
  const key = `${w} ${h}`;
  if (!panes.has(key)) panes.set(key, new Sculpt().block(-w / 2, w / 2, 0, h, 0, 0, 'f').build());
  return panes.get(key);
}

/** A steep slate roof behind the cornice with a dormer over every second window. */
function mansard(batch, { wide, roof, trim, seed }, h, bays, apart, sash) {
  const slates = new Sculpt(), wood = new Sculpt(), high = 2.7, back = 1.15, w = wide / 2, l = Math.hypot(high, back), y1 = h + high - 0.1;
  slates.quad([-w, h - 0.1, -0.1], [w, h - 0.1, -0.1], [w, y1, -back], [-w, y1, -back], [0, back / l, high / l], [-w, 0], [w, 0], [w, l], [-w, l]);
  slates.block(-w, w, y1, y1, -DEEP, -back, 't');
  for (const s of [-1, 1]) { const x = s * w; slates.quad(...(s < 0 ? [[x, h - 0.1, -DEEP], [x, h - 0.1, -0.1], [x, y1, -back], [x, y1, -DEEP]] : [[x, h - 0.1, -0.1], [x, h - 0.1, -DEEP], [x, y1, -DEEP], [x, y1, -back]]), [s, 0, 0], [0, 0], [DEEP, 0], [DEEP, l], [0, l]); }
  const openings = [];
  for (let i = 0; i < bays; i += 2) openings.push({ x: (i - (bays - 1 - ((bays + 1) % 2)) / 2) * apart, y: h + 0.35, w: 0.86, h: 1.45, floor: h });
  furnish(openings, random(`${seed} attic`), { life: 'home', lit: 0.1, dirt: 0.1 });
  for (const { x, y, w: a, h: b, glass } of openings) {
    slates.block(x - a / 2 - 0.16, x + a / 2 + 0.16, y - 0.2, y + b + 0.2, -1.4, -0.12, 'lrt');
    wood.block(x - a / 2 - 0.16, x - a / 2, y - 0.2, y + b, -0.12, -0.12, 'f').block(x + a / 2, x + a / 2 + 0.16, y - 0.2, y + b, -0.12, -0.12, 'f').block(x - a / 2, x + a / 2, y + b * 0.5 - 0.03, y + b * 0.5 + 0.03, -0.18, -0.18, 'f');
    wood.block(x - a / 2 - 0.28, x + a / 2 + 0.28, y + b, y + b + 0.24, -0.8, 0.06, 'flrtu');
    batch.add('window_glass', pane_(a, b), { x, y, z: -0.2, ...glass });
  }
  batch.add(roof.material, slates.build(), { tint: roof.tint, grime: 0.25 });
  batch.add('limestone', wood.build(), { tint: trim || sash, grime: 0.15 });
}
