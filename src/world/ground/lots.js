// Ground nobody has built on yet, and what lies between and behind the houses.
import { linear } from '../../geometry/colour.js';
import { PAVING, bareHeight, isBare, laidTo } from './layout.js';

const EARTH = linear('#6b5a45');

/** Earth under the houses of a street and on its empty lots, a hand's breadth lower than the paving. */
export function layYards(paver, armId) {
  const length = laidTo(armId), columns = [10.02, 10.5, 11.5, 12.5, 13.5, 15, 16.5, 18, 19.5, 21.5, 24];
  for (const side of [1, -1]) {
    const bare = (s) => isBare(armId, side, s);
    const ahead = (s) => [0, 1, 2, 3, 4, 5].find((k) => bare(s + k)) ?? 6, stations = [0]; // long steps between the lots, short ones on them
    for (let s = 1; s < length; s += Math.max(1, ahead(s))) stations.push(s);
    stations.push(length);
    paver.sheet(stations.map((s) => (side > 0 ? columns : [...columns].reverse()).map((t) => [side * t, bare(s) && t > 10.1 ? bareHeight(side * t, s) : PAVING - 0.025, s])), { tint: EARTH, grime: 0.15 });
  }
}

/** Far ground, so no gap between two houses looks into nothing. */
export function layOutskirts(paver) {
  const R = 420, y = -0.35;
  paver.sheet([[[-R, y, -R], [R, y, -R]], [[-R, y, R], [R, y, R]]], { tint: linear('#55534c') });
}
