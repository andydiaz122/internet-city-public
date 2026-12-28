// Party walls that can be seen past a lower neighbour or an empty lot, and the plain back of the building.
import { linear } from '../../geometry/colour.js';
import { box } from '../../geometry/shapes.js';
import { Sculpt } from './sculpt.js';
import { BASE } from './house.js';
import { planAd } from './ads.js';
import { planMural } from './mural.js';
import { parging, planScar, scar } from './scars.js';
import { fitWindows, raiseWall } from './dress.js';
import { sash } from './windows.js';
import { vent, wallLamp } from './clutter.js';
import { random } from '../../geometry/random.js';
import { addPlants } from '../plants.js';

const COMMON = ['#8a5a46', '#7a5244', '#96705a', '#7d6153', '#8f6650', '#a07a63'];

const GREEN = ['brownstone', 'painted', 'limestone'], LAVISH = ['castiron', 'limestone', 'tenement']; // where creepers grow; whose fronts need the triangles

/** Cheap brick of the sides and the back, chosen once per building. */
export const partyWall = (house) => (house.rng.chance(0.14)
  ? { material: 'brick_painted', tint: house.paint('brick_painted', house.rng.pick(['#c9c2b2', '#b3aca0', '#9a8f80'])) }
  : { material: 'brick', tint: linear(house.rng.pick(COMMON)) });

/** Wall inside the house that nobody sees. When the sun stands behind the house, a pane is the last thing in its way, and it is so close to the
 *  jambs, pipes and brackets around it that the shadow's tolerance lets light through to them. This plane throws the shadow from further back. */
export function blackout({ batch, length, turn }, { depth, top, wall, y0 = 0 }) {
  const cut = depth + 0.1, x0 = -length / 2 + (turn < 0 ? cut : 0.06), x1 = length / 2 - (turn > 0 ? cut : 0.06);
  if (x1 > x0 && top > y0) batch.add(wall.material, new Sculpt().block(x0, x1, y0, top, -depth, -depth, 'f').build(), { tint: wall.tint });
}

/** side: height of the party walls. ads: chance of a painted advertisement. */
export function closeSides(house, { side, ads = 0.3, lamp = false }) {
  const { up, w, d, sx, beside, party, rng, spec, ctx } = house;
  for (const s of [-1, 1]) {
    const neighbour = s < 0 ? beside.left : beside.right;
    if (s === sx || neighbour === null) continue;
    const bare = neighbour < -1, open = side - Math.max(neighbour, -BASE);
    const y0 = bare ? -BASE : Math.max(-BASE, neighbour - 3.6); // down behind the slope of a mansard next door
    // Fronts never stand quite in one plane; this return closes the crack that one sees between two of them.
    if (!bare) up.add(party.material, new Sculpt().block((s * w) / 2, (s * w) / 2, -BASE, open > 0 ? y0 : side, -0.4, 0, s < 0 ? 'l' : 'r').build(), { tint: party.tint, grime: 0.4 });
    if (open <= 0) continue;
    const b = up.at({ x: (s * w) / 2, z: -d / 2, ry: (s * Math.PI) / 2 }), street = -s; // which end of this wall is near the street
    const { ad, print, ivy } = memories(house, { s, bare, open, side, street, ads }), low = print ? print.top + 0.4 : Math.max(neighbour, -BASE + 3.2);
    const openings = open > 4.5 && rng.chance(0.62) ? lotWindows(house, { y0: low, side, street }).filter((o) => !ad || clears(o, ad)) : [];
    raiseWall(b, openings, { material: party.material, tint: party.tint, x0: -d / 2, x1: d / 2, y0, y1: side, reveal: 0.14, rng, top: side, soot: 0.5, strength: 0.7, foot: bare ? 0.65 : 0, ground: y0, niches: print && !print.parged ? print.hearths.filter((h) => !h.shut) : [] });
    if (openings.length) oldWindows(house, b, openings, { y0: Math.max(y0, 0), side });
    if (print) (print.parged ? parging(b, ctx.signs, print) : scar(b, party, print));
    if (ad) ad.paint(b, ctx.signs, ad, party.tint);
    if (ivy) addPlants(b, { kind: 'ivy', seed: `${spec.seed}${s}`, x: street * (d / 2 - ivy.width / 2 - 0.4), y: -BASE, z: 0.02, ...ivy });
    if (!ad && rng.chance(0.6)) b.add('metal_painted', vent(), { x: rng.range(-3, 3), y: Math.max(low + 1, side - rng.range(1.4, 3)), tint: linear('#8c8880'), grime: 0.4 });
    if (lamp && bare) wallLamp(b, { x: street * (d / 2 - 1.2), y: 0.4, tint: linear('#2b2d2c') });
  }
  up.add(party.material, new Sculpt().block(-w / 2, w / 2, -BASE, side, -d, -d, 'b').build(), { tint: party.tint, grime: 0.15 });
}

/** What the years have left on a side wall: an advertisement at the top, the print of a lost house below it, or creepers. */
function memories({ spec, d, ctx }, { s, bare, open, side, street, ads }) {
  const rng = random(`${spec.seed}side${s}`), brick = ads > 0;
  if (spec.style === 'modern') return { ad: ctx.signs && bare && open > 12 ? planMural(rng, { d, open, side, street, square: Boolean(spec.corner) }) : null };
  const chance = spec.corner && brick ? 0.95 : ads; // the whole square sees the side of a corner building
  const ad = ctx.signs && open > 5.2 && rng.chance(chance) ? planAd(rng, { d, open, side, street }) : null;
  if (!bare || !brick) return { ad };
  if (rng.chance(GREEN.includes(spec.style) ? 0.25 : 0)) return { ad, ivy: { width: rng.range(3.2, 4.8), height: Math.min(open - (ad ? ad.height + 1.4 : 2), rng.range(5, 7.5)) } };
  const lavish = LAVISH.includes(spec.style), thrift = lavish ? 1.5 : 1, parged = rng.chance(lavish && !spec.corner ? 0.7 : 0.22);
  const print = planScar(rng, { d, y0: -BASE + 0.05, y1: ad ? ad.y - ad.height / 2 - 0.3 : side - rng.range(0.7, 1.6), street, thrift });
  return { ad, print: print && { ...print, parged } };
}

/** Small windows somebody cut into the wall once the view was free, and some that were bricked up again. */
function oldWindows(house, b, openings, { y0, side }) {
  const { party, rng, paint } = house, trim = paint('stone_trim', '#9c9284'), blind = openings.filter(() => rng.chance(0.35)), glazed = openings.filter((o) => !blind.includes(o));
  if (glazed.length) blackout({ batch: b, length: house.d, turn: 0 }, { depth: 0.6, y0, top: side - 0.6, wall: party });
  fitWindows(b, glazed, { unit: (o) => sash({ w: o.w, h: o.h, upper: [1, 1], lower: [1, 1] }), tint: linear('#6b655c'), set: 0.1 });
  for (const o of blind) b.add(party.material, new Sculpt().block(-o.w / 2, o.w / 2, 0, o.h, 0, 0, 'f').build(), { x: o.x, y: o.y, z: -0.075, tint: party.tint.map((v) => v * 1.25), grime: 0.1 });
  for (const o of openings) {
    b.add('stone_trim', box(o.w + 0.24, 0.17, 0.05), { x: o.x, y: o.y + o.h + 0.085, z: 0.01, tint: trim, grime: 0.3 });
    b.add('stone_trim', box(o.w + 0.2, 0.08, 0.2), { x: o.x, y: o.y - 0.035, z: -0.02, tint: trim, grime: 0.4 });
  }
}

const clears = (o, { x, y, width, height }) => Math.abs(o.x - x) > (width + o.w) / 2 + 0.3 || o.y > y + height / 2 + 0.3 || o.y + o.h < y - height / 2 - 0.3;

function lotWindows(house, { y0, side, street }) {
  const { h, spec, rng, d } = house, list = [], n = spec.floors - 1, fh = h / n, columns = rng.chance(0.5) || n > 4 ? [-street * 1.2] : [-street * 0.4, -street * 3.6];
  for (let k = 0; k < n; k++) for (const x of columns) {
    const o = { x, y: k * fh + 0.95, w: 0.82, h: 1.45, floor: k * fh };
    if (o.y > y0 + 0.5 && o.y + o.h < side - 0.5 && Math.abs(x) < d / 2 - 1 && rng.chance(0.75)) list.push(o);
  }
  return list;
}
