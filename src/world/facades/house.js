// A building worked out before anything is built: its street fronts, its free ends, its storeys and its paints.
// Heights inside the kit are counted from the top of the shop floor (BASE).
import { GROUND_FLOOR, totalHeight } from '../plan.js';
import { painter, wallOf } from './paint.js';

export const BASE = GROUND_FLOOR;

/** @typedef {{batch, length:number, turn:number, main:boolean}} Front  a street wall in its own frame: x from -length/2 to length/2,
 *  y = 0 on top of the shop floor, z = 0 the building line. `turn` says at which end (-1, 1) the wall goes round a street corner. */

export function survey(batch, spec, ctx) {
  const { width: w, depth: d } = spec, h = totalHeight(spec) - BASE;
  const sx = spec.corner === 'left' ? -1 : spec.corner === 'right' ? 1 : 0;
  const rng = ctx.rng;
  // Neighbours never stand in one plane, and their courses never meet.
  const up = batch.at({ y: BASE, z: sx ? 0 : -rng.range(0, 0.045) }), lay = [rng.range(0, 0.9), rng.range(0, 0.3)];
  const fronts = [{ batch: up, length: w, turn: sx, main: true }];
  if (sx) fronts.push({ batch: up.at({ x: (sx * w) / 2, z: -d / 2, ry: (sx * Math.PI) / 2 }), length: d, turn: -sx, main: false });
  // Heights of the neighbours above the shop floor; minus infinity where a second street front stands instead of a party wall.
  const beside = { left: sx < 0 ? null : (spec.left || 0) - BASE, right: sx > 0 ? null : (spec.right || 0) - BASE };

  /** Line in plan for a moulding at height y, along all street fronts. Where the neighbour is lower the moulding goes round the end.
   *  `bay` is a list of extra [x, z] points: a projection of the main front that the moulding follows. `forward` moves the whole line
   *  out from the wall, for what rests on columns. */
  function line(y, { back = 0.45, bay = [], forward = 0 } = {}) {
    const clear = (n) => n !== null && n < y - 1.4, left = -w / 2 - (sx < 0 ? forward : 0), right = w / 2 + (sx > 0 ? forward : 0);
    const path = [[left, forward], ...bay, [right, forward]];
    if (sx < 0) path.unshift([left, -d]); else if (clear(beside.left)) path.unshift([left, -back]);
    if (sx > 0) path.push([right, -d]); else if (clear(beside.right)) path.push([right, -back]);
    return path;
  }

  const surfaces = ctx.materials.kit.surfaces;
  return { spec, ctx, rng, batch, up, lay, w, d, h, sx, fronts, beside, line, paint: painter(surfaces), wall: wallOf(spec, surfaces), wallAs: (hex) => wallOf(spec, surfaces, hex) };
}

/** The straight pieces of a line in plan, each with the frame to build on it. */
export function legs(path) {
  return path.slice(1).map(([bx, bz], i) => {
    const [ax, az] = path[i], length = Math.hypot(bx - ax, bz - az), out = [-(bz - az) / length, (bx - ax) / length];
    return { x: (ax + bx) / 2, z: (az + bz) / 2, ry: Math.atan2(out[0], out[1]), length };
  });
}

/** Storeys from the first floor up: `taper` 0.1 makes the lowest one a tenth taller than the middle one. */
export function storeys(h, n, taper = 0) {
  const share = Array.from({ length: n }, (_, i) => 1 + (n > 1 ? taper * (1 - (2 * i) / (n - 1)) : 0)), sum = share.reduce((a, b) => a + b, 0);
  let y = 0;
  return share.map((s, i) => { const floor = { i, y, h: (h * s) / sum, last: i === n - 1 }; y += floor.h; return floor; });
}

/** Middles of n equal bays between two margins. */
export function bays(length, n, margin = 0, from = -length / 2) {
  const step = (length - 2 * margin) / n;
  return Array.from({ length: n }, (_, i) => from + margin + step * (i + 0.5));
}

/** Another shade of the same paint: moves a colour toward black (< 0) or white (> 0). */
export function shift(hex, t) {
  const c = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
  const goal = t < 0 ? 0 : 255, k = Math.abs(t);
  return `#${c.map((v) => Math.round(v + (goal - v) * k).toString(16).padStart(2, '0')).join('')}`;
}
