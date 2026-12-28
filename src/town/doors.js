// Doors as the walk and the camera see them: { x, z, ry, w } on the outer face of a wall, where `ry` says which way the house looks, 0 south.
import { WALK } from '../player/walker.js';

/** Where a point lies from a door. out: metres before the wall, negative behind it; side: metres to the right for somebody who comes out. */
export function from({ x, z, ry }, px, pz) {
  const s = Math.sin(ry), c = Math.cos(ry), dx = px - x, dz = pz - z;
  return { out: dx * s + dz * c, side: dx * c - dz * s };
}

const JAMB = 0.3; // metres beside the opening from which somebody who walks at the wall still gets through the door
const SOON = 0.7, SLOW = 1.5; // seconds before a door at which the camera begins to come along, as long as its way to the eyes takes; metres a second: nobody who has just set out stays slower
const CLOSE = 1.4, NEAR = 2.4, GONE = 3.2; // metres: a visitor on their way in is about to step over the threshold; a door opens; it closes

/** Says who is in which house, who is about to be, and lets the doors open for them.
 *  @param {{doors:{id:string,x:number,z:number,ry:number,w:number,open?:(k:number)=>void}[], houses:Record<string,{box:number[]}>, walker:object}} o
 *  houses: the outlines of the plan, x0, z0, x1, z1. A door has the id of its house */
export function createDoorways({ doors, houses, walker }) {
  const ajar = new Map(doors.map((door) => [door, 0])), wanted = new Set(), outlines = Object.entries(houses);
  const at = (x, z) => outlines.find(([, { box: [x0, z0, x1, z1] }]) => x > x0 && x < x1 && z > z0 && z < z1)?.[0] || null;
  /** Seconds until somebody who wants to go where they are going walks through a door, or Infinity. What counts is the way they have chosen: the body takes a moment to turn. */
  const until = () => {
    const { position: p, course, speed } = walker;
    if (speed < 0.3) return Infinity;
    const x = Math.sin(course), z = Math.cos(course), pace = Math.max(speed, SLOW);
    return Math.min(...doors.map((door) => {
      const here = from(door, p.x, p.z), next = from(door, p.x + x, p.z + z), toward = here.out - next.out;
      if (here.out <= 0 || toward < 0.2 || Math.abs(here.side + (next.side - here.side) * (here.out / toward)) > door.w / 2 + JAMB) return Infinity;
      return here.out / toward / pace;
    }));
  };
  let bound = null; // the point somebody has asked to be taken to
  return {
    /** The house a point is in, by its id, or null for the open air. A house begins at its outer walls, so its doorways belong to it. */
    at,
    /** Seconds until the visitor is in a house: 0 for somebody who is in one, Infinity for everybody who does not walk up to a door just then. */
    soon() {
      const p = walker.position;
      if (at(p.x, p.z)) return 0;
      const house = bound && walker.busy && at(bound.x, bound.z), door = house && doors.find((d) => d.id === house), away = door ? Math.hypot(p.x - door.x, p.z - door.z) : Infinity;
      const seconds = Math.min(until(), away < CLOSE ? away / WALK : Infinity);
      return seconds < SOON ? seconds : Infinity;
    },
    /** Where the visitor's feet are being taken: whoever is on the way to a room goes through its door, whichever way they look just then. */
    heading(point) { bound = point; },
    /** Is this door closed? Then nobody sees who is behind it. */
    shut: (id) => doors.every((door) => door.id !== id || !ajar.get(door)),
    /** For every picture: a door is open while somebody is near it who may want to go through. @param {{x:number, z:number, door:string}[]} [others] who else walks about, and the one door they go through */
    update(dt, others = []) {
      const p = walker.position, inside = at(p.x, p.z);
      for (const door of doors) {
        const away = Math.hypot(p.x - door.x, p.z - door.z);
        if (away < NEAR || (inside === door.id && away < GONE)) wanted.add(door); else if (away > GONE) wanted.delete(door);
        const passes = others.some((one) => one.door === door.id && Math.hypot(one.x - door.x, one.z - door.z) < NEAR);
        const k = ajar.get(door), next = Math.max(0, Math.min(1, k + (wanted.has(door) || passes ? dt : -dt) / 0.6));
        if (next !== k) { ajar.set(door, next); door.open?.(next * next * (3 - 2 * next)); }
      }
    },
  };
}
