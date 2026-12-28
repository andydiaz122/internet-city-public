// What somebody walks on, for the sound of their steps.
import { PAVING, ROAD, groundHeight, whereabouts } from './layout.js';
import { drift } from './leaves/scatter.js';
import { floorAt } from '../quarters/plan.js';

const STRIP = 0.8; // metres beside the kerb in which the wind heaps the leaves
const THICK = 0.4; // below this one steps between them
const lines = new Map(); // how thick they lie along each side of a street, worked out when somebody first walks there

/** @returns {'stone'|'asphalt'|'leaves'|'wood'|'gravel'} */
export function underfoot(x, z) {
  const floor = floorAt(x, z);
  if (floor) return floor;
  if (groundHeight(x, z) > PAVING / 2) return 'stone';
  const { arm, s, t } = whereabouts(x, z);
  if (arm === 'square' || ROAD - Math.abs(t) > STRIP) return 'asphalt';
  const side = t < 0 ? -1 : 1, key = arm + side;
  if (!lines.has(key)) lines.set(key, drift(arm, side));
  return lines.get(key)(s) > THICK ? 'leaves' : 'asphalt';
}
