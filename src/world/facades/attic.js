// Mansard roofs: a steep slope over the cornice with dormers in it, and a flat roof behind.
import { linear } from '../../geometry/colour.js';
import { fitWindows } from './dress.js';
import { bays } from './house.js';
import { chimney, closeRoof, roofClutter } from './roofs.js';
import { closeSides } from './sides.js';
import { Sculpt } from './sculpt.js';
import { dormer, slateSlope } from './slates.js';
import { sash } from './windows.js';

const SLATES = ['#4d5157', '#565a58', '#5b5056', '#474a50'];

/** floor: the storey inside the roof; top: height of the cornice below it; metal: tint of the ridge; trimHex: paint of the dormers. */
export function mansard(house, { floor, top, metal, sash: frames, trimHex, slates = null, crowns = ['gable', 'gable', 'bow', 'flat'], ads = 0.08 }) {
  const { up, rng, w, h, spec, paint, party } = house, y1 = h + 0.35, back = 0.95, side = h + 0.45;
  up.add('metal_painted', slateSlope(w - 0.5, top + 0.02, -0.12, y1, -back, { shape: rng.pick(['square', 'mixed', 'mixed']), seed: spec.seed }), { tint: linear(slates || rng.pick(SLATES)), grime: 0.1 });
  up.add('metal_painted', new Sculpt().slab(-w / 2 + 0.2, w / 2 - 0.2, y1 - 0.02, y1 + 0.14, -back - 0.2, -back + 0.12, 0.03, 'lrtub').build(), { tint: metal, grime: 0.25 });
  // Party walls stand up on both sides of the slope like book ends.
  up.add(party.material, new Sculpt().block(-w / 2, -w / 2 + 0.25, floor.y, side, -back - 0.3, -0.02, 'flrtb').block(w / 2 - 0.25, w / 2, floor.y, side, -back - 0.3, -0.02, 'flrtb').build(), { tint: party.tint, grime: 0.25 });
  const n = w > 6.3 ? 3 : 2, dw = n === 3 ? 0.84 : 0.98, dh = Math.min(1.5, y1 - top - 0.62), crown = rng.pick(crowns), trim = paint('wood_painted', trimHex);
  const list = bays(w - 0.7, n, 0.05).map((x) => ({ x, y: top + 0.24, w: dw, h: dh, floor: floor.y, storey: 9 })), d = dormer(dw, dh, 1.15, crown);
  for (const { x, y } of list) {
    up.add('wood_painted', d.trim, { x, y, tint: trim, grime: 0.12 }).add('metal_painted', d.cheeks, { x, y, tint: linear('#4a4c4f'), grime: 0.2 }).add('metal_painted', d.roof, { x, y, tint: linear('#56595a'), grime: 0.25 });
    up.add('wood_painted', d.head, { x, y: y + d.headY, tint: trim, grime: 0.15 });
  }
  fitWindows(up, list, { seed: `${spec.seed}-attic`, life: 'home', lit: 0.3, tint: frames, set: 0.07, unit: (o, i) => sash({ w: o.w, h: o.h, upper: [2, 1], lower: [1, 1], variant: i % 3 }) });
  closeSides(house, { side, ads });
  closeRoof(house, { top, side, deck: h + 0.1, thick: back + 0.1, wall: { material: party.material, tint: party.tint } });
  for (const s of [-1, 1]) if (rng.chance(0.75)) chimney(house, s * (w / 2 - 0.5), -rng.range(1.7, 2.6), { deck: h + 0.1, tint: party.tint, high: rng.range(1.5, 2.3), pots: rng.int(2, 4) });
  roofClutter(house, h + 0.1);
}
