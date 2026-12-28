// The town as it is built, for tests that need no picture: the square and the bar themselves, the home and the set house as their own data say where
// everything stands. Their light is worked out for the eye only, and nobody looks here.
import { MeshBasicMaterial } from 'three/webgpu';
import { placement } from '../src/geometry/batch.js';
import { STANDS } from '../src/town/rooms/home.js';
import { home } from '../src/town/rooms/house/room.js';
import { standsAt } from '../src/town/rooms/sets.js';
import { describe, tallOf } from '../src/town/rooms/sets/describe.js';
import { FLOOR, HALL, buildHall } from '../src/town/rooms/sets/hall.js';
import { ROOMS } from '../src/town/rooms/sets/rooms.js';

export { HOUSES, START, height, open } from '../src/town/plan.js';
export { buildTown } from '../src/town/town.js';
export { buildBar } from '../src/town/rooms/bar.js';

const TURN = -Math.PI / 2;
export const buildHome = async () => ({ still: [], moving: [], cups: () => null, update() {}, ...describe(home, placement(STANDS), STANDS.ry, placement) });

export async function buildSetHouse({ materials }) {
  const plain = new MeshBasicMaterial(), hall = buildHall({ materials, light: { get: () => plain } });
  const house = { still: [], moving: [], obstacles: [...hall.obstacles], tall: tallOf(hall.obstacles, FLOOR), box: { x0: HALL.x0, z0: HALL.z0, x1: HALL.x1, z1: HALL.z1, y0: HALL.y0, y1: HALL.y1 }, list: Object.keys(ROOMS), room: null, times: null, show, clear: () => show(null), update() {} };
  async function show(id, { before } = {}) {
    house.room = id ? { ...describe(ROOMS[id], standsAt(ROOMS[id]), TURN, placement), cups: () => null } : null;
    // `obstacles` stay those of the empty hall: every test lays out the ways anew, and the page does so once, before any room stands there.
    await before?.(house.room);
    return house.room;
  }
  return house;
}
