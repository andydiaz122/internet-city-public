// What a tree wears, and how much sun the houses leave it. Every street has one main hue with yellow in it, so that somebody who
// comes out of a door knows where he is; and no two neighbours wear the same.
import { SUN_DIRECTION } from '../../engine/sky.js';
import { linear } from '../../geometry/colour.js';
import { placesOf } from '../placement.js';
import { ARMS, LOTS, SQUARE, STREET, totalHeight } from '../plan.js';

/** How a leaf turns: 0 = still green, 1 = dark red. A ginkgo stops at yellow, a maple goes on. The shaders of the leaves
 *  mix the same colours (see `ripened` in materials/recipes/foliage.js). */
export const TURNING = [[0, '#6a9839'], [0.22, '#adbd4c'], [0.42, '#f5e692'], [0.58, '#ffdf88'], [0.74, '#fcb964'], [0.88, '#ee824c'], [1, '#c2432c']];

/** [how far its leaves have turned, how much they differ among themselves], in the order of the trees along the street. */
const WARDROBE = {
  timeline: [[0.5, 0.13], [0.56, 0.1], [0.43, 0.17], [0.52, 0.15], [0.35, 0.2]], // ginkgos: lemon, gold, one that is late
  com: [[0.84, 0.26], [0.66, 0.26], [0.92, 0.22], [0.76, 0.3], [0.58, 0.24]], // maples: scarlet, orange, and yellow inside
  org: [[0.2, 0.24], [0.42, 0.2], [0.1, 0.2], [0.33, 0.24], [0.5, 0.16]], // limes: green turning
  localhost: [[0.72, 0.14], [0.56, 0.14], [0.8, 0.16], [0.64, 0.18], [0.5, 0.16]], // hornbeams: rust and gold
  gardens: [[0.4, 0.24], [0.62, 0.2], [0.24, 0.26], [0.78, 0.24], [0.5, 0.2]],
};
const CORNER = { '1,-1': 'com', '-1,-1': 'timeline', '1,1': 'localhost', '-1,1': 'org' }; // the square: each tree in the colours of the street behind it

/** The street that a spot belongs to, how far up it lies and on which side. */
export function whereabouts(x, z) {
  for (const { id, dir, right } of Object.values(ARMS)) {
    const s = dir.x * x + dir.z * z - SQUARE.half, t = right.x * x + right.z * z;
    if (s > 0 && Math.abs(t) < STREET.half + 4) return { id, s, side: Math.sign(t) || 1 };
  }
  return { id: Math.max(Math.abs(x), Math.abs(z)) < SQUARE.half ? 'square' : 'gardens', s: Math.hypot(x, z), side: 1 };
}

/** The trees of every street, each side for itself: the next one along the row and the one across the road wear something else. */
const rows = {};
for (const { matrix: { elements: e } } of placesOf('tree')) {
  const { id, s, side } = whereabouts(e[12], e[14]);
  if (ARMS[id]) (rows[`${id} ${side}`] ??= []).push({ s, id, side });
}
for (const row of Object.values(rows)) row.sort((a, b) => a.s - b.s).forEach((t, i) => { t.dress = WARDROBE[t.id][(i * 2 + (t.side > 0 ? 0 : 1)) % WARDROBE[t.id].length]; });

/** What the tree wears that stands nearest to a spot of a street. @returns {[number, number]} how far its leaves have turned, and their spread */
export const dressAt = (id, s, side) => rows[`${id} ${side < 0 ? -1 : 1}`].reduce((a, b) => (Math.abs(b.s - s) < Math.abs(a.s - s) ? b : a)).dress;

/** The same for a tree, from the matrix of its place. */
export function dressOf({ elements: { 12: x, 14: z } }) {
  const { id, s, side } = whereabouts(x, z);
  if (ARMS[id]) return dressAt(id, s, side);
  const corner = id === 'square' && CORNER[`${Math.sign(x)},${Math.sign(z)}`];
  return corner ? WARDROBE[corner][0] : WARDROBE.gardens[Math.round(Math.abs(x) + Math.abs(z)) % WARDROBE.gardens.length];
}

/** The colour of one leaf that has turned so far. */
export function turnedTo(ripe) {
  const t = Math.max(0, Math.min(1, ripe)), i = Math.max(1, TURNING.findIndex(([at]) => at >= t)), [a, from] = TURNING[i - 1], [b, to] = TURNING[i];
  const p = linear(from), q = linear(to), k = (t - a) / (b - a);
  return p.map((v, c) => v + (q[c] - v) * k);
}

const LEVEL = Math.hypot(SUN_DIRECTION.x, SUN_DIRECTION.z), CLIMB = SUN_DIRECTION.y / LEVEL, FAR = 48, PARAPET = 0.8;
const houses = LOTS.filter((l) => l.spec).map((l) => ({ from: l.matrix.clone().invert().elements, half: l.width / 2, depth: l.spec.depth, top: totalHeight(l.spec) + PARAPET }));
const roofAt = (x, z) => houses.reduce((top, { from: e, half, depth, top: own }) => {
  const right = e[0] * x + e[8] * z + e[12], out = e[2] * x + e[10] * z + e[14];
  return own > top && Math.abs(right) < half && out < 0 && out > -depth ? own : top;
}, 0);

/** How high above a spot the sun comes over the roofs, in metres; far below the ground where nothing stands in its way. */
export function sunrise(x, z) {
  let high = -40;
  for (let d = 1; d < FAR; d++) {
    const top = roofAt(x + (SUN_DIRECTION.x / LEVEL) * d, z + (SUN_DIRECTION.z / LEVEL) * d);
    if (top) high = Math.max(high, top - d * CLIMB);
  }
  return high;
}
