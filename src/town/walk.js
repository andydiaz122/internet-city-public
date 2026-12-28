// The ground of the town, the visitor on it, the doors and the camera: everything about going in and out that needs no picture.
import { Matrix4, Vector3 } from 'three/webgpu';
import { createWays } from '../world/ways.js';
import { createWalker } from '../player/walker.js';
import { createCameraRig } from '../player/camera.js';
import { createSight } from '../player/sight.js';
import { angleBetween } from '../player/angle.js';
import { createDoorways, from } from './doors.js';

const CELL = 0.1, REACH = 30; // metres: of the grid people walk on, fine enough for the gap between two chairs
const TURNED = 0.6; // radians: whoever looks this nearly where they want to go sets out
const CORNER = 0.15; // metres from a corner of the way at which one turns to the next: doors and the gaps between chairs are hardly wider than a person
const THERE = 0.6, STEP = 0.3; // metres from the goal at which somebody has arrived; so near a goal nobody turns round for it
const MOST = 1 / 30; // seconds of walking at a time: in a slow picture somebody who runs would be on the other side of a door leaf before anybody has asked whether it is there
const GIVES = 0.12; // metres: so much narrower is a chair for whoever squeezes past it, because it is pushed a little

/** What is in the way in a room, as footprints: everything, and of the chairs as much as does not give way. */
export function inTheWay({ obstacles, seats = [] }) {
  const isChair = ({ elements: e }) => seats.some(({ x, z }) => Math.hypot(e[12] - x, e[14] - z) < 0.12);
  return obstacles.map((print) => (isChair(print.matrix) ? { ...print, w: print.w - GIVES, d: print.d - GIVES } : print));
}

/** Between chairs and in narrow doors nobody walks in an arc: whoever has to turn round does so first, and whoever was caught by a corner sets out once more.
 *  @param {(target:Vector3)=>void} heading hears where the visitor is being taken */
function careful(walker, ways, heading) {
  const { goTo, update, stop, place } = walker, underWay = Object.getOwnPropertyDescriptor(walker, 'busy').get;
  let turn = null; // { heading, go }
  Object.defineProperty(walker, 'busy', { get: () => Boolean(turn) || underWay(), configurable: true, enumerable: true }); // whoever still turns round is on the way already
  const over = (go) => { const was = turn; turn = null; was?.go(go); };
  walker.stop = () => { over(false); stop(); };
  // Whoever is put somewhere goes on looking the way they were put, and does not turn back to where they were walking before.
  walker.place = (p, h) => { place(p, h); walker.faceTo(new Vector3(walker.position.x + Math.sin(walker.heading), 0, walker.position.z + Math.cos(walker.heading))); };
  walker.update = (dt, want) => {
    if (Math.hypot(want.x, want.z) > 0.05) over(false);
    const times = Math.max(1, Math.ceil(dt / MOST - 1e-6));
    for (let i = 0; i < times; i++) update(dt / times, want);
    if (turn && Math.abs(angleBetween(walker.heading, turn.heading)) < TURNED) over(true);
  };
  walker.goTo = async (target, o) => {
    walker.stop();
    heading(target);
    for (let tries = 0; tries < 3; tries++) {
      const path = ways.path(walker.position, target);
      if (!path) return false;
      const next = path[1] || path[0], dx = next.x - walker.position.x, dz = next.z - walker.position.z, toward = Math.atan2(dx, dz);
      if (Math.hypot(dx, dz) > STEP && Math.abs(angleBetween(walker.heading, toward)) > TURNED) {
        walker.faceTo(next);
        if (!(await new Promise((go) => { turn = { heading: toward, go }; }))) return false;
      }
      if (!(await goTo(target, { corner: CORNER, ...o }))) return false;
      if (Math.hypot(walker.position.x - target.x, walker.position.z - target.z) < THERE || !ways.free(target.x, target.z)) return true;
    }
    return false;
  };
}

/** @param {{town, bar, home, setHouse, houses:object, start:{x:number,z:number,yaw:number}, open:Function, height:Function, camera, tall?:()=>number}} o
 *  the parts of the town as they were built, and what plan.js knows; tall: height of the visitor */
export function createWalk({ town, bar, home, setHouse, houses, start, open, height, camera, tall = () => 1.76 }) {
  const parts = [town, bar, setHouse, home];
  const gates = town.doors.map(({ x, z, ry, w }) => ({ x, z, half: w / 2, turned: Math.abs(Math.sin(ry)) > 0.5 }));
  const ways = createWays(parts.flatMap(inTheWay), { open, height, cost: () => [10, 10], gates, half: Infinity, cell: CELL, reach: REACH });
  // Nooks between two things that no way leads to are closed: whoever squeezed into one by keys would find that no click and no chair takes them out again.
  for (const { x, z } of ways.within(start).lost()) ways.add({ matrix: new Matrix4().makeTranslation(x, 0, z), w: 0.02, d: 0.02 });
  const walker = createWalker({ ways, position: new Vector3(start.x, height(start.x, start.z), start.z), heading: start.yaw + Math.PI });
  const doorways = createDoorways({ doors: town.doors, houses, walker });
  careful(walker, ways, doorways.heading);
  /** The house the visitor is in, by its id, or null for the open air. */
  const house = () => doorways.at(walker.position.x, walker.position.z);
  // For the camera every front is one wall while the visitor is outside, doors or not: somebody who has come out is not looked at from within the house.
  const behindFront = (x, z, margin) => town.doors.some((door) => { const { out, side } = from(door, x, z); return out < margin && out > -4 && Math.abs(side) < door.w / 2 + margin; });
  const rig = createCameraRig({
    camera, walker, height: tall, stands: createSight([], parts.flatMap((part) => part.tall)), indoors: doorways.soon,
    open: (x, z, margin = 0) => open(x, z, margin) && (Boolean(house()) || !behindFront(x, z, margin)),
  });
  rig.yaw = start.yaw;
  rig.pitch = -0.03;
  return {
    ways, walker, doorways, rig, house,
    /** The point so many metres before a door, or behind it. */
    beside({ x, z, ry }, away) { return new Vector3(x + Math.sin(ry) * away, height(x, z), z + Math.cos(ry) * away); },
  };
}
