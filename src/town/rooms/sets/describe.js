// A room as the contract of the town describes one, in the world's coordinates, from its data and from where it stands.
// Plain numbers; the room may stand at any quarter turn.
import { feetOf, wallFeet } from './feet.js';

const EYES = 1.6; // above the floor, of whoever stands
/** What of the things in the way also stands in the way of a look, see src/player/sight.js. */
export const tallOf = (obstacles, floor) => obstacles.filter((o) => o.top > floor + EYES);

const corners = ([w, d]) => [[-w / 2, -d / 2], [w / 2, -d / 2], [w / 2, d / 2], [-w / 2, d / 2]];

/** The space between the walls. `beyond`: how much further it is lit at each side, for a corridor behind glass, in the room's own directions {n, e, s, w} */
export function boundsOf(matrix, [w, d, h], beyond = {}) {
  const e = matrix.elements, x0 = -w / 2 - (beyond.w ?? 0), x1 = w / 2 + (beyond.e ?? 0), z0 = -d / 2 - (beyond.n ?? 0), z1 = d / 2 + (beyond.s ?? 0);
  const at = [[x0, z0], [x1, z1]].map(([x, z]) => [e[0] * x + e[8] * z + e[12], e[2] * x + e[10] * z + e[14]]);
  return { lo: [Math.min(at[0][0], at[1][0]), e[13], Math.min(at[0][1], at[1][1])], hi: [Math.max(at[0][0], at[1][0]), e[13] + h, Math.max(at[0][1], at[1][1])] };
}

/** The mean colours of what surrounds whoever is in the room, for things that mirror it: world +x -x +y -y +z -z. */
export function sidesOf(matrix, { walls, ceiling, floor }) {
  const mean = (hex) => [1, 3, 5].map((i) => (parseInt(hex.slice(i, i + 2), 16) / 255) ** 2.2), e = matrix.elements;
  const of = (side) => { const own = { ...walls, ...walls[side] }, upper = mean(own.tint); return own.lower ? mean(own.lower.tint).map((v, i) => (v + 1.5 * upper[i]) / 2.5) : upper; };
  // Which wall lies toward +x and which toward +z: the room's own +x goes to (e0, e2) of the world, its +z to (e8, e10).
  const toward = (x, z) => { const u = x * e[0] + z * e[2], v = x * e[8] + z * e[10]; return Math.abs(u) > Math.abs(v) ? (u > 0 ? 'e' : 'w') : v > 0 ? 's' : 'n'; };
  return [of(toward(1, 0)), of(toward(-1, 0)), mean(ceiling?.tint ?? '#e8e4da'), mean(floor.tint), of(toward(0, 1)), of(toward(0, -1))];
}

/** @param {number} turn  how far the room is turned  @param {(o:object)=>object} place  placement() of the city's kit
 *  @returns {{id, matrix, noise, box, seats, tables, obstacles, tall}} seats look along ry: 0 is +z, a quarter turn is +x; y is the floor they stand on;
 *  an obstacle that is a chair says so: a coarse grid of ways may leave chairs out, the feet of the visitor may not */
export function describe(data, matrix, turn, place) {
  const e = matrix.elements, at = (x, z) => ({ x: e[0] * x + e[8] * z + e[12], z: e[2] * x + e[10] * z + e[14] }), { lo, hi } = boundsOf(matrix, data.size), y = e[13], swaps = Math.abs(Math.sin(turn)) > 0.7;
  const foot = (f) => ({ matrix: matrix.clone().multiply(place({ x: f.x, z: f.z, ry: f.ry })), w: f.w, d: f.d, top: y + f.h, chair: f.chair });
  const obstacles = [...wallFeet(data), ...feetOf(data)].map(foot);
  return {
    id: data.id, matrix, noise: data.noise, box: { x0: lo[0], z0: lo[2], x1: hi[0], z1: hi[2], y0: lo[1], y1: hi[1] },
    seats: data.seats.map((s) => ({ id: s.id, table: s.table, kind: s.kind, ...at(s.x, s.z), y, ry: s.ry + turn })),
    tables: data.tables.map((t) => ({ id: t.id, ...at(t.x, t.z), ...(t.r ? { r: t.r } : swaps ? { w: t.d, d: t.w } : { w: t.w, d: t.d }), h: t.h })),
    obstacles, tall: tallOf(obstacles, y),
  };
}
