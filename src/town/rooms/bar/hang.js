// Where the lamps hang.
import { pendant, wallLamp } from '../../../world/indoors/lamps.js';
import { linear } from '../../../geometry/colour.js';
import { COUNTER, FLOOR, HIGH, ROOM, ROUND, TWO } from './plan.js';

export function hangLamps(b) {
  const over = (x, z, y, o) => pendant(b.at({ x, y: FLOOR + y, z }), { cord: HIGH - y, ...o });
  return [
    over(ROUND.x, ROUND.z, 1.95, { r: 0.24, strength: 3.4, edge: [0.13, 0.5] }), // above what somebody on a chair sees without looking up
    ...[-8.4, -6.9, -5.4].map((x) => over(x, COUNTER.z + 0.12, 1.98, { r: 0.13, strength: 0.95, tint: linear('#6b2a22'), edge: [0.2, 0.6] })),
    wallLamp(b.at({ x: ROOM.x0 + 0.19, y: FLOOR + 1.62, z: TWO.z - 0.1, ry: Math.PI / 2 }), { strength: 0.62 }),
    wallLamp(b.at({ x: ROOM.x1 - 0.19, y: FLOOR + 1.86, z: -10.42, ry: -Math.PI / 2 }), { strength: 0.4 }), // between the darts and the coats
  ];
}
