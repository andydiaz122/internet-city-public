// The stones people walk on, remembered as they were laid: for whatever is painted across them. Paint lies on a stone and ends
// where the stone ends, so every joint and every crack runs through it.
import { ShapeUtils, Vector2 } from 'three/webgpu';
import { ARMS, SQUARE } from '../plan.js';
import { centre } from './plan2d.js';

const CELL = 2, stones = new Map(); // squares of two metres → the stones that reach into them
/** The squares an outline reaches into. */
function cellsOf(points) {
  const cell = (end, k) => Math.floor(end(...points.map((p) => p[k])) / CELL), keys = [];
  for (let i = cell(Math.min, 0); i <= cell(Math.max, 0); i++) for (let j = cell(Math.min, 1); j <= cell(Math.max, 1); j++) keys.push(`${i},${j}`);
  return keys;
}

/** From the plan of a street (or of the square, without a name) to the world: (a, b) → [x, z]. */
const worldOf = (armId) => {
  if (!armId) return (a, b) => [a, -b];
  const { dir, right } = ARMS[armId];
  return (a, b) => [dir.x * (SQUARE.half + b) + right.x * a, dir.z * (SQUARE.half + b) + right.z * a];
};

/** Hands every stone that is laid from here on to the paint.  @param {import('./paver.js').Paver} paver */
export function remember(paver, armId) {
  const world = worldOf(armId);
  paver.laid = (outline, height) => {
    const [a, b] = centre(outline), [x, z] = world(a, b), reach = 0.3, slope = [(height(a + reach, b) - height(a - reach, b)) / (2 * reach), (height(a, b + reach) - height(a, b - reach)) / (2 * reach)];
    const [ax, az] = world(a + 1, b).map((v, i) => v - [x, z][i]), [bx, bz] = world(a, b + 1).map((v, i) => v - [x, z][i]), middle = height(a, b);
    const stone = { outline: outline.map((p) => world(...p)), height: (px, pz) => { const dx = px - x, dz = pz - z; return middle + (dx * ax + dz * az) * slope[0] + (dx * bx + dz * bz) * slope[1]; } };
    for (const key of cellsOf(stone.outline)) { if (!stones.has(key)) stones.set(key, []); stones.get(key).push(stone); }
  };
}

const cross = (a, b, p) => (b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]);
const area = (points) => points.reduce((sum, p, i) => { const q = points[(i + 1) % points.length]; return sum + p[0] * q[1] - q[0] * p[1]; }, 0) / 2;

/** What of an outline lies inside a triangle. */
function within(outline, triangle) {
  const hand = Math.sign(area(triangle));
  let rest = outline;
  for (let i = 0; i < 3 && rest.length; i++) {
    const a = triangle[i], b = triangle[(i + 1) % 3], side = rest.map((p) => cross(a, b, p) * hand), next = [];
    rest.forEach((p, k) => {
      const m = (k + 1) % rest.length, q = rest[m];
      if (side[k] >= 0) next.push(p);
      if (side[k] >= 0 !== side[m] >= 0) { const u = side[k] / (side[k] - side[m]); next.push([p[0] + (q[0] - p[0]) * u, p[1] + (q[1] - p[1]) * u]); }
    });
    rest = next;
  }
  return rest;
}

/** Cuts a triangle of paint into what lies on each stone. Corners are [x, z, ...anything that runs evenly across it].
 *  @returns {{pieces:{corners:number[][], height:Function}[], share:number}} triangles, and how much of the paint lies on them */
export function onStones(triangle) {
  const near = new Set(cellsOf(triangle).flatMap((key) => stones.get(key) || [])), whole = area(triangle), pieces = [];
  if (!near.size || Math.abs(whole) < 1e-7) return { pieces, share: 0 };
  let covered = 0;
  for (const { outline, height } of near) {
    const rest = within(outline, triangle);
    if (rest.length < 3 || Math.abs(area(rest)) < 1e-6) continue;
    covered += Math.abs(area(rest));
    const [a, b, c] = triangle, spread = (p) => { const u = cross(b, c, p) / (2 * whole), v = cross(c, a, p) / (2 * whole), w = 1 - u - v; return a.map((_, i) => a[i] * u + b[i] * v + c[i] * w); };
    for (const cut of ShapeUtils.triangulateShape(rest.map((p) => new Vector2(p[0], p[1])), [])) {
      const corners = cut.map((i) => rest[i]);
      if (Math.sign(area(corners)) !== Math.sign(whole)) corners.reverse();
      pieces.push({ corners: corners.map(spread), height });
    }
  }
  return { pieces, share: covered / Math.abs(whole) };
}
