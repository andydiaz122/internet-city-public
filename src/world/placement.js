// Where everything that stands on the ground goes. Every item: { kind, matrix, seed, ... }.
// Matrices follow the building rule: local +z is the front, +x is right for somebody looking at it, y = 0 is the paving.
import { Color, Vector3 } from 'three/webgpu';
import { ARMS, LOTS, SQUARE, STREET, along, facing, streetSide, yearAt } from './plan.js';
import { doorOf } from './shopfronts/layout.js';
import { lookOf } from './shopfronts/trades.js';
import { random } from '../geometry/random.js';
import { GARDENS, REHEARSAL } from './quarters/plan.js';

const items = [];
const put = (kind, matrix, extra = {}) => items.push({ kind, matrix, seed: `${kind}-${items.length}`, ...extra });
const H = STREET.height;
/** Metres up Localhost Lane where the poster cases stand that show where the visitor has been, the latest nearest to the square. */
const HISTORY = { right: [21, 29, 45], left: [13, 21, 37] };

const FRESH = new Color(1, 1, 1), OLD = new Color('#ead8a6');
/** The tone of a sheet that has hung since that year: white when it was put up today, yellow after twenty years. */
const paperOf = (year) => new Color().lerpColors(FRESH, OLD, Math.min(1, Math.max(0, (yearAt(0) - year) / 20)) ** 0.8);

// ---- the kerb ----
const HALF = { tree: 0.75, bench: 0.9, bikes: 1.65, planter: 1.23, lamp: 0.25, panel: 0.21, hydrant: 0.25, bin: 0.35, newsbox: 0.95 }; // how far things reach along it, from their middle
const BESIDE = 0.45, ASIDE = 3; // so much room a line wants beside them, and so far it may leave its door aside; doors are twice as far apart
const LONG = { van: 5.6, car: 4.5, trike: 2.6, scooter: 2 };
const CLEAR = 0.6; // between a bumper and a line

/** Where the line to a door at `s` crosses the kerb: straight before it, or as near to it as trees, benches and lamps allow. */
export function crossingNear(arm, side, s) {
  const taken = items.filter((p) => p.arm === arm && p.side === side && HALF[p.kind]).map((p) => [p.s - HALF[p.kind] - BESIDE, p.s + HALF[p.kind] + BESIDE]);
  for (let d = 0; d <= ASIDE; d += 0.25) for (const there of [s + d, s - d]) if (!taken.some(([a, b]) => there > a && there < b)) return there;
  return s;
}

/** Metres up a street where the lines to the doors on this side cross the kerb. */
export const crossings = (arm, side) => LOTS.filter((l) => l.arm === arm && l.side === side && l.spec?.enter).map((l) => crossingNear(arm, side, l.s - side * doorOf(l.spec, lookOf(l.spec))));

/** Stretches where nobody parks: before every door that has a line, and along the empty lots, where a house may rise. */
const kept = (arm, side) => [
  ...LOTS.filter((l) => l.arm === arm && l.side === side && l.empty).map((l) => [l.s - l.width / 2, l.s + l.width / 2]),
  ...crossings(arm, side).map((s) => [s - CLEAR, s + CLEAR]),
];

/** Parks something of this length as near to `s` as the kept stretches and the last bumper allow, or not at all. */
function parkNear(s, long, taken) {
  for (let d = 0; d <= 5; d += 0.5) for (const there of [s + d, s - d]) if (taken.every(([a, b]) => there + long / 2 < a || there - long / 2 > b)) return there;
  return null;
}

for (const [id, a] of Object.entries(ARMS)) {
  const r = random('dressing-' + id);
  const back = a.dir.clone().negate(); // looking back at the square: what an approaching walker sees
  for (const side of [1, -1]) {
    // Trees every 8 m, lamps and panels in the gaps between them.
    for (let s = 9; s < a.length - 4; s += 8) put('tree', streetSide(id, s, side, STREET.trees), { size: r.range(0.88, 1.14), arm: id, s, side });
    const gaps = [];
    for (let s = 13; s < a.length - 5; s += 8) gaps.push(s);
    gaps.forEach((s, i) => {
      const lamp = side > 0 ? i % 3 === 0 : i % 3 === 2;
      if (lamp) return put('lamp', streetSide(id, s, side, STREET.lamps), { arm: id, s, side });
      const history = id === 'localhost' ? HISTORY[side > 0 ? 'right' : 'left'].indexOf(s) : -1;
      if (id === 'timeline' || history >= 0) return put('panel', facing(along(id, s, side * STREET.trees, H), back), { arm: id, s, side, post: null, paper: id === 'timeline' ? paperOf(yearAt(s)) : FRESH, ...(history >= 0 && { history: 2 * history + (side > 0 ? 1 : 0) }) });
      const what = r.pick(id === 'localhost' ? ['planter', 'bench', 'bikes', 'planter'] : ['bench', 'bikes', 'bin', 'planter', 'newsbox']);
      const there = s + r.range(-0.8, 0.8);
      put(what, streetSide(id, there, side, STREET.trees + 0.05), { arm: id, s: there, side });
    });
    put('hydrant', streetSide(id, 30 + (side > 0 ? 0 : 41), side, 6.2), { arm: id, s: 30 + (side > 0 ? 0 : 41), side });
    // Parked by the kerb, leaving the middle of the road open, and never on a link.
    const taken = kept(id, side);
    for (let wish = r.range(12, 20); wish < a.length - 8; wish += r.range(8, 21)) {
      const model = r.pick(['van', 'car', 'scooter', 'car', 'trike', 'car']), s = parkNear(wish, LONG[model], taken);
      if (s === null || s < 6 || s > a.length - 5) continue;
      taken.push([s - LONG[model] / 2 - 0.7, s + LONG[model] / 2 + 0.7]);
      put('vehicle', facing(along(id, s, side * 4.4, 0), side > 0 ? back : a.dir.clone()), { arm: id, s, side, model });
    }
    // Beyond the hoarding the street goes on out of reach: a few trees that nobody has put into a pit.
    if (!a.quarter) for (const [beyond, t] of [[5.6, 6.3], [8.4, 11.4]]) put('tree', streetSide(id, a.length + beyond, side, t, 0), { size: r.range(1.05, 1.25), arm: id, s: a.length + beyond, side, wild: true });
  }
  put('streetsign', facing(along(id, 0.9, 6.15, H), back), { arm: id, text: a.name });
  if (!a.quarter) put('barrier', facing(along(id, a.length - 1.2, 0, 0), back), { arm: id, width: 20 });
}

const at = (x, z, f = new Vector3(0, 0, 1)) => facing(new Vector3(x, SQUARE.paving, z), f);
const north = new Vector3(0, 0, -1), south = new Vector3(0, 0, 1), east = new Vector3(1, 0, 0), west = new Vector3(-1, 0, 0);
for (const [x, z] of [[17, -4.5], [-17, -4.5], [17, 7], [-17, 7]]) put('tree', at(x, z), { size: 1.12, arm: 'square', bed: true });
for (const [x, z] of [[9.3, -21.6], [-9.3, -21.6], [12, 14], [-12, 14]]) put('lamp', at(x, z, x > 0 ? west : east), { arm: 'square' });
for (const [x, z, f] of [[13.6, -4.5, west], [-13.6, -4.5, east], [13.6, 7, west], [-13.6, 7, east]]) put('bench', at(x, z, f), { arm: 'square' });
put('fingerpost', at(4.6, 2.5, south), { arm: 'square' });
put('mailbox', at(-9.6, 19.6, north), { arm: 'square' });
put('bin', at(21.6, -8.6, west), { arm: 'square' });
put('newsbox', at(19.8, 9.2, west), { arm: 'square' });
put('bikes', at(21.4, -21.2, south), { arm: 'square' });

// ---- the quarters ----
const quarters = random('dressing-quarters');
const wild = (arm, x, z) => put('tree', at(x, z), { size: quarters.range(0.95, 1.2), arm, wild: true }); // in the grass, without a pit
GARDENS.plots.forEach(({ box: [x0, , x1], side }, i) => wild('gardens', i % 4 < 2 ? x0 + 2.9 : x1 - 2.9, side * 18.6));
for (let x = -141; x > -188; x -= 9) for (const side of [-1, 1]) wild('gardens', x + quarters.range(-1.5, 1.5), side * quarters.range(26.5, 29));
for (const z of [-16, -6, 5, 15]) wild('gardens', quarters.range(-218, -215), z);
for (let z = 126; z < 186; z += 11) for (const side of [-1, 1]) wild('rehearsal', side * quarters.range(26, 28.5), z + quarters.range(-2, 2));
for (const side of [-1, 1]) { put('lamp', at(-187.2, side * 10.2, west), { arm: 'gardens' }); put('bench', at(-186.95, side * 6.4, west), { arm: 'gardens' }); }
for (const [x, z] of [[-153.6, -3.45], [-169.6, 3.45]]) put('lamp', at(x, z, z < 0 ? south : north), { arm: 'gardens' });
for (const z of [136, 158]) put('lamp', at(REHEARSAL.way.x - REHEARSAL.way.half - 1.4, z, east), { arm: 'rehearsal' });

export const PLACES = items;
export const placesOf = (...kinds) => items.filter((i) => kinds.includes(i.kind));
