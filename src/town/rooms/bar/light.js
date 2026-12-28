// What shines in the bar: the lamps that hang there, the window, the sun on the floor, and what wood and walls throw back.
import { FLOOR, ROOM, ROUND, TWO, WALL, WINDOW } from './plan.js';

/** The room ends in the middle of the walls of the house, so that nothing on the square gets its light. */
export const BOX = { x0: ROOM.x0 - 0.1, y0: ROOM.y0 - 0.1, z0: ROOM.z0 - 0.1, x1: ROOM.x1 + 0.1, y1: ROOM.y1 + 0.1, z1: ROOM.z1 + WALL / 2 };

const middle = WINDOW.sill + WINDOW.h / 2;
const DAY = [
  { at: [WINDOW.x, FLOOR + middle, ROOM.z1 + 0.12], colour: [2.3, 2.5, 2.62], size: 1, along: [0, -0.1, -0.995], edge: [0, 0.9] }, // the window itself
  { at: [-5, FLOOR + 0.03, -8.5], colour: [0.95, 0.62, 0.34], size: 0.6, along: [0, 1, 0], edge: [-0.05, 0.8] }, // the sun on the floor lights the ceiling and whoever sits beside it
];
const BACK = { at: [ROUND.x, FLOOR + ROUND.h - 0.1, ROUND.z], colour: [0.4, 0.245, 0.135], size: 0.55, along: [0, 1, 0], edge: [-0.15, 0.5] }; // the wood of the table lights chins from below

const SHADES = [{ at: [ROUND.x, FLOOR + ROUND.h, ROUND.z], r: ROUND.r }, { at: [TWO.x, FLOOR + TWO.h, TWO.z], r: TWO.w * 0.54 }];

/** @param {object} engine  @param {{lamps:object[], candles:object[]}} what  hangs and stands there */
export function lightRoom(rooms, { lamps, candles }) {
  const all = [...lamps, ...DAY, BACK, ...candles], first = all.length - candles.length;
  const room = rooms.add({ box: BOX, above: [0.105, 0.078, 0.05], below: [0.085, 0.052, 0.028], lamps: all, shades: SHADES });
  return {
    /** Flames are never still. level: one number per candle, about 1 */
    flicker(levels) { room.set({ lamps: all.map((lamp, i) => (i < first ? lamp : { ...lamp, colour: lamp.colour.map((c) => c * levels[i - first]) })) }); },
  };
}
