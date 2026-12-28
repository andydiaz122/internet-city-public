// The map of the city. Metres; x east, y up, z south. The square is the origin, four streets leave it.
//
//                 The Timeline (north)
//   .org Street ----- X Square ----- .com Street
//                 Localhost Lane (south)
//
// Behind the last houses of Localhost Lane and .org Street begin two quarters with a plan of their own: quarters/plan.js.
// A street is described by how far you have walked from the square (`s`) and how far you stand to the
// right of its middle (`t`). Buildings stand shoulder to shoulder with their fronts on t = +-10.
import { Matrix4, Vector3 } from 'three/webgpu';
import { FILLERS, SITES } from '../web/sites.js';
import { NAMED, QUARTERS, openQuarter, quarterAt } from './quarters/plan.js';
import { random } from '../geometry/random.js';

export const SQUARE = { half: 23, paving: 0.15 };
export const STREET = {
  half: 10, // building line, from the middle
  road: 5.4, // half width of the roadway
  kerb: 0.3, // width of the kerb stone, 5.4 to 5.7
  height: 0.15, // the sidewalk and the square stand this much above the roadway (roadway is y = 0)
  trees: 6.75, // line of tree pits
  lamps: 6.3,
};
export const GROUND_FLOOR = 4.2; // height of the shop floor; the facade kit starts here

/** `quarter`: what begins at the end of the street. The other streets end at a hoarding. */
const arm = (id, name, dir, length, line) => ({ id, name, dir: new Vector3(...dir), right: new Vector3(-dir[2], 0, dir[0]), length, line, quarter: Object.values(QUARTERS).find((q) => q.arm === id) || null });
export const ARMS = {
  timeline: arm('timeline', 'The Timeline', [0, 0, -1], 128, 'Posts, newest first, back to 2006'),
  com: arm('com', '.com Street', [1, 0, 0], 112, 'Shops and offices'),
  localhost: arm('localhost', 'Localhost Lane', [0, 0, 1], 96, 'Homes, and the programs on your own computer'),
  org: arm('org', '.org Street', [-1, 0, 0], 112, 'Libraries, maps and science'),
};

/** Where you are when you have walked `s` metres up a street and stand `t` metres right of its middle. */
export function along(armId, s, t = 0, y = 0) {
  const a = ARMS[armId];
  return new Vector3(a.dir.x * (SQUARE.half + s) + a.right.x * t, y, a.dir.z * (SQUARE.half + s) + a.right.z * t);
}

/** The Timeline is measured in years. Beside the square hangs what is being said today; from PAST on a year is four metres long, back to
 *  the first post in 2006. Four, because trees and poster cases repeat every eight: no year then lies under a tree. */
const PAST = 35, YEAR = 4;
/** Metres from the square where a year begins for somebody walking out: its December. */
export const placeOfYear = (year) => (year > 2025 ? 7 : PAST + (2025 - year) * YEAR);
/** The date you are walking through, as a number: 2014.5 is July 2014. */
export const yearAt = (s) => (s < PAST ? new Date().getFullYear() : Math.max(2006, 2026 - (s - PAST) / YEAR));

/** Matrix of something at `position` whose front looks toward `facing`: local +z = facing, +x = right for somebody looking at it. */
export function facing(position, f) {
  const x = new Vector3(f.z, 0, -f.x);
  return new Matrix4().makeBasis(x, new Vector3(0, 1, 0), f.clone()).setPosition(position);
}

/** Street furniture and building fronts: at (s, side) with their face toward the middle of the street. */
export function streetSide(armId, s, side, t = STREET.half, y = STREET.height) {
  const a = ARMS[armId];
  return facing(along(armId, s, side * t, y), a.right.clone().multiplyScalar(-side));
}

const DEFAULT_FLOORS = { brownstone: 4, tenement: 5, castiron: 5, limestone: 5, warehouse: 4, modern: 5, painted: 4 };
const FLOOR_HEIGHT = { brownstone: 3.3, tenement: 3.1, castiron: 3.7, limestone: 3.5, warehouse: 3.6, modern: 3.3, painted: 3.2 };
const FALLBACK = { wall: '#9a6a52', trim: '#d9cfbd', sash: '#2e2b28', door: '#3a2c22', awning: null, metal: '#1d1e20' };

export function makeSpec(id, { width, depth = 13, floors, ground, corner = null, of }) {
  const r = random(id);
  const site = SITES[of] || null, filler = FILLERS[of] || null;
  const look = { ...FALLBACK, ...(site || filler || {}).look };
  const style = look.style || 'tenement';
  return {
    id, seed: id, width, depth, style, corner,
    floors: floors ?? (site?.garage ? 1 : DEFAULT_FLOORS[style] ?? 4), // storeys including the ground floor
    floorHeight: +((FLOOR_HEIGHT[style] || 3.3) * r.range(0.97, 1.05)).toFixed(2),
    colours: look,
    ground: ground || (site?.garage ? 'garage' : style === 'brownstone' ? 'stoop' : 'shop'),
    site: site ? site.id : null,
    name: (site || filler || {}).name || '',
    sign: look.sign || '',
    enter: Boolean(site), // only these may carry link blue
    left: 0, right: 0, // heights of the neighbours, filled in below; 0 means that side wall is open to view
  };
}
export const totalHeight = (spec) => GROUND_FLOOR + (spec.floors - 1) * spec.floorHeight;

// Rows, walking away from the square. [width, what stands there, options]
// 'house' and 'flats' are quiet buildings; 'lot' is an empty lot where a typed address gets built. Whoever belongs to a year stands on
// The Timeline within six metres of it, which tests/web.test.mjs checks: an odd width there is a house shifted to its date.
const ROWS = {
  timeline: {
    right: [[7.4, 'songmaker'], [7, 'flats'], [8, 'threejs'], [6.6, 'cookies'], [7, 'house'], [7.2, 'slowroads'], [9, 'lot'], [7.6, 'forsale'], [6.6, 'messenger'], [8, 'lorem'], [7, 'tumblr12'], [7, 'geocities09'], [7.6, 'guestbook'], [7.4, 'twitter06'], [9, 'lot']],
    left: [[8, 'arena'], [6.8, 'house'], [7.4, 'poolsuite'], [7, 'laundry'], [7.4, 'flats'], [8, 'cafe'], [6.6, 'house'], [9, 'lot'], [7.6, 'password'], [7.2, 'vine13'], [7, 'nyan'], [7.2, 'ringtone'], [7, 'digg08'], [8, 'apple07'], [8.6, 'pixels']],
  },
  com: {
    right: [[8, 'spotify'], [8, 'win98'], [7.4, 'xkcd'], [8.4, 'stackoverflow'], [7, 'captcha'], [9, 'lot'], [7.6, 'reddit'], [7, 'flats'], [7.4, 'cookies'], [7, 'terms'], [7, 'flats'], [9, 'lot'], [6.4, 'house']],
    left: [[8.4, 'github'], [7.2, 'excalidraw'], [7, 'flats'], [8, 'weather'], [7.4, 'bruno'], [7, 'password'], [9, 'lot'], [8.6, 'nytimes'], [7, 'flats'], [7.6, 'forsale'], [7.4, 'laundry'], [7, 'flats'], [7.4, 'spam']],
  },
  org: {
    right: [[8.6, 'openstreetmap'], [7, 'house'], [8, 'gutenberg'], [7, 'flats'], [7.4, 'lichess'], [8, 'w3'], [9, 'lot'], [7, 'house'], [8, 'mdn'], [7, 'flats'], [7.6, 'lorem'], [7, 'house'], [7.4, 'flats']],
    left: [[8, 'nullschool'], [6.8, 'arxiv'], [7.4, 'flats'], [8.4, 'nasa'], [7, 'house'], [7.6, 'guestbook'], [9, 'lot'], [7, 'flats'], [8, 'terms'], [7, 'house'], [7.4, 'cafe'], [7, 'flats'], [8.4, 'construction']],
  },
  localhost: {
    right: [[6.8, 'port3000'], [6.8, 'port5173'], [9, 'lot'], [6.6, 'house'], [7, 'port8000'], [6.6, 'house'], [9, 'lot'], [6.8, 'house'], [6.6, 'house'], [7, 'flats'], [6.4, 'house'], [4.6, 'house']],
    left: [[6.8, 'house'], [6.8, 'port8080'], [7, 'port8888'], [9, 'lot'], [6.6, 'house'], [6.8, 'house'], [7, 'port8501'], [6.6, 'house'], [9, 'lot'], [6.6, 'house'], [6.8, 'house'], [4.2, 'house']],
  },
};
const HOUSE_WALLS = ['#8a5f4b', '#7c5546', '#94695a', '#a07a62', '#6f4c3f', '#9a7358'];
const FLAT_STYLES = ['tenement', 'tenement', 'warehouse', 'limestone', 'castiron', 'painted'];
const FLAT_WALLS = { tenement: ['#9a4f38', '#7d4030', '#a9654a', '#8c6a52', '#6d4a3f'], warehouse: ['#8b4a35', '#6e4a3c', '#93796a'], limestone: ['#cfc5b1', '#c0b7a6'], castiron: ['#d9d3c5', '#b8c0b6', '#cdbfa4'], painted: ['#c9d0c8', '#d9b9a2', '#b7c4cc', '#e4dcc8'] };

function quiet(id, kind, width) {
  const r = random(id + kind);
  if (kind === 'house') {
    const spec = makeSpec(id, { width, floors: r.pick([4, 4, 5]), of: null });
    const wall = r.pick(HOUSE_WALLS);
    return Object.assign(spec, { style: 'brownstone', floorHeight: 3.3, ground: 'stoop', colours: { ...FALLBACK, wall, trim: wall, door: r.pick(['#2b1a12', '#1d2a24', '#5a1c1c', '#1c2436', '#3b2a18']) } });
  }
  const style = r.pick(FLAT_STYLES);
  const spec = makeSpec(id, { width, floors: DEFAULT_FLOORS[style] + r.int(0, 1), of: null });
  return Object.assign(spec, { style, floorHeight: FLOOR_HEIGHT[style], ground: r.chance(0.45) ? 'stoop' : 'shop', colours: { ...FALLBACK, wall: r.pick(FLAT_WALLS[style]), awning: r.pick([null, '#3c4a40', '#5a2a24', '#2d3a4a']) } });
}

function buildRows() {
  const lots = [];
  for (const [armId, sides] of Object.entries(ROWS)) for (const [sideName, row] of Object.entries(sides)) {
    const side = sideName === 'right' ? 1 : -1;
    let s = 13; // the corner building takes the first 13 metres
    const line = [];
    row.forEach(([width, what], i) => {
      const id = `${armId}-${sideName}-${String(i + 1).padStart(2, '0')}`;
      const w = Math.min(width, ARMS[armId].length - s);
      if (w < 4) return;
      const lot = { id, arm: armId, side, s: s + w / 2, width: w, matrix: streetSide(armId, s + w / 2, side), empty: what === 'lot', spec: null };
      if (!lot.empty) lot.spec = what === 'house' || what === 'flats' ? quiet(id, what, w) : makeSpec(id, { width: w, of: what });
      line.push(lot);
      s += w;
    });
    lots.push(...line);
  }
  return lots;
}

// The eight corner buildings look onto the square and onto their street. `corner` names the side wall that is a second front.
// [id, what, middle of the front, which way it faces, side wall on the street]
const N = new Vector3(0, 0, -1), S = new Vector3(0, 0, 1), E = new Vector3(1, 0, 0), W = new Vector3(-1, 0, 0);
const CORNERS = [
  ['corner-n-e', 'bikenyc', [16.5, -23], S, 'left', { floors: 4 }],
  ['corner-n-w', 'x', [-16.5, -23], S, 'right', { floors: 6 }],
  ['corner-e-n', 'youtube', [23, -16.5], W, 'right', { floors: 3, ground: 'landmark' }],
  ['corner-e-s', 'hackernews', [23, 16.5], W, 'left', { floors: 5 }],
  ['corner-w-n', 'wikipedia', [-23, -16.5], E, 'left', { floors: 3, ground: 'landmark' }],
  ['corner-w-s', 'archive', [-23, 16.5], E, 'right', { floors: 3, ground: 'landmark' }],
  ['corner-s-e', 'example', [16.5, 23], N, 'right', { floors: 4 }],
  ['corner-s-w', 'home', [-16.5, 23], N, 'left', { floors: 4, ground: 'stoop' }],
];
const corners = CORNERS.map(([id, of, [x, z], f, corner, o]) => ({
  id, arm: 'square', side: 0, s: 0, width: 13, matrix: facing(new Vector3(x, SQUARE.paving, z), f), empty: false,
  spec: makeSpec(id, { width: 13, corner, of, ...o }),
}));

export const LOTS = [...corners, ...buildRows()];

// Tell every building how tall its neighbours are, so it only finishes the side walls that can be seen.
for (const armId of Object.keys(ARMS)) for (const side of [-1, 1]) {
  const line = LOTS.filter((l) => l.arm === armId && l.side === side).sort((a, b) => a.s - b.s);
  const height = (lot) => (lot && lot.spec ? totalHeight(lot.spec) : 0);
  line.forEach((lot, i) => {
    if (!lot.spec) return;
    const nearer = i ? height(line[i - 1]) : 15, further = height(line[i + 1]);
    // Facing a right-hand building from the street, the square is on your right.
    [lot.spec.left, lot.spec.right] = side > 0 ? [further, nearer] : [nearer, further];
  });
}
for (const c of corners) { const free = c.spec.corner === 'left' ? 'right' : 'left'; c.spec[free] = 0; }

/** The lot that holds a site from the directory. */
export const lotOf = (siteId) => LOTS.find((l) => l.spec && l.spec.site === siteId);

/** Name of the place you are standing in. */
export function placeName(x, z) {
  const quarter = quarterAt(x, z);
  if (quarter) return quarter === QUARTERS.gardens && x < NAMED.registry.arrive.stand[0] + 1.5 ? NAMED.registry.name : quarter.name;
  if (Math.abs(x) <= SQUARE.half && Math.abs(z) <= SQUARE.half) return 'X Square';
  if (z < 0 && Math.abs(x) <= STREET.half) return ARMS.timeline.name;
  if (z > 0 && Math.abs(x) <= STREET.half) return ARMS.localhost.name;
  return x > 0 ? ARMS.com.name : ARMS.org.name;
}

/** Can a person stand here? Streets and square only; furniture is handled by the obstacle list. */
export function open(x, z, margin = 0.35) {
  const q = SQUARE.half - margin, h = STREET.half - margin;
  if (Math.abs(x) <= q && Math.abs(z) <= q) return true;
  const end = (a) => SQUARE.half + a.length - (a.quarter ? margin : 3);
  if (Math.abs(x) <= h && (z < 0 ? z > -end(ARMS.timeline) : z < end(ARMS.localhost))) return true;
  if (Math.abs(z) <= h && (x > 0 ? x < end(ARMS.com) : x > -end(ARMS.org))) return true;
  return openQuarter(x, z, margin);
}
