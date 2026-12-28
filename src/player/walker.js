// The visitor's body on the ground: where it is, which way it faces, how fast it goes. No drawing here.
import { Vector3 } from 'three/webgpu';
import { angleBetween } from './angle.js';
import { createRiding } from './riding.js';

export const WALK = 2.5, RUN = 6.2; // metres a second
const TURN = 9; // how quickly the body turns toward where it goes, per second
const step = new Vector3();

export function createWalker({ ways, position, heading = Math.PI }) {
  const walker = {
    position: position.clone(), heading, speed: 0, turn: 0,
    /** Where the visitor means to go. The body looks aside for a moment when it walks round something. */
    course: heading,
    /** Goes there by itself. `face`: a point to look at on arrival. Any key of your own takes over. Resolves true on arrival.
     *  Somebody on a bicycle rides, and gets off for the last steps unless `stay` says to stay on it.
     *  `corner`: metres from a corner of the way at which the body already turns to the next one. An arc is pleasant in a street, and leads into the wall beside a narrow door. */
    goTo(target, { run = false, face = null, near = 0.25, stay = false, corner = 0.5 } = {}) {
      walker.stop();
      const path = ways.path(walker.position, target, { riding: riding.active });
      if (!path) return Promise.resolve(false);
      return new Promise((done) => { errand = { path, at: 1, run, face, near, stay, corner, done, stuck: 0 }; });
    },
    stop() { if (errand) { const { done } = errand; errand = null; done(false); } },
    get busy() { return Boolean(errand); },
    /** Puts the body somewhere at once. */
    place(p, h = walker.heading) { walker.stop(); riding.drop(); walker.position.set(p.x, ways.height(p.x, p.z), p.z); walker.heading = walker.course = wantHeading = h; walker.speed = 0; },
    faceTo(p) { wantHeading = Math.atan2(p.x - walker.position.x, p.z - walker.position.z); },
    /** On a bicycle, or getting on or off. */
    get riding() { return riding.active; },
    /** Where the bicycle is and how it moves, see riding.js. */
    bike: null,
    /** Gets on the bicycle: walks over to it when it stands near, calls it otherwise. Resolves true when you sit. */
    async getOn() {
      if (riding.active) return riding.getOn();
      if (riding.within(8) && !riding.within(1.1)) {
        const { x, z } = riding.stand(), { heading } = walker.bike;
        await walker.goTo(new Vector3(x, 0, z), { near: 0.12, face: new Vector3(x + Math.sin(heading) * 9, 0, z + Math.cos(heading) * 9) });
      }
      walker.stop();
      return riding.getOn();
    },
    getOff: () => riding.getOff(),
    /** @param {{x:number,z:number,run:boolean}} want direction in the world, length 0..1 */
    update(dt, want) {
      let dx = want.x, dz = want.z, run = want.run;
      let amount = Math.min(1, Math.hypot(dx, dz));
      if (amount > 0.05 && errand) walker.stop();
      if (errand) [dx, dz, amount, run] = follow(dt);
      if (riding.active) { ride(dt, { x: dx, z: dz, amount, run }); walker.course = walker.heading; return; }
      const target = amount * (run ? RUN : WALK);
      walker.speed += (target - walker.speed) * (1 - Math.exp(-dt * (target > walker.speed ? 7 : 11)));
      if (walker.speed < 0.02) walker.speed = 0;
      if (amount > 0.05) {
        walker.course = wantHeading = Math.atan2(dx, dz);
        const thing = errand ? null : ways.round(walker.position, Math.sin(wantHeading), Math.cos(wantHeading), 0.4 + walker.speed * 0.25);
        if (thing) wantHeading -= Math.atan2(thing.shift, Math.max(thing.before, 0.2));
      }
      const before = walker.heading;
      walker.heading += angleBetween(walker.heading, wantHeading) * (1 - Math.exp(-dt * TURN));
      walker.turn = dt > 0 ? angleBetween(before, walker.heading) / dt : 0;
      if (!walker.speed) return;
      step.set(Math.sin(walker.heading), 0, Math.cos(walker.heading)).multiplyScalar(walker.speed * dt);
      const was = walker.position.clone();
      moveBy(step.x, step.z);
      const moved = Math.hypot(walker.position.x - was.x, walker.position.z - was.z);
      if (dt > 0) walker.speed = Math.min(walker.speed, moved / dt + 0.6); // walking against a wall is standing
      walker.position.y += (ways.height(walker.position.x, walker.position.z) - walker.position.y) * (1 - Math.exp(-dt * 14));
      if (errand) errand.stuck = moved < step.length() * 0.2 ? errand.stuck + dt : 0;
    },
  };
  let errand = null, wantHeading = heading;
  const riding = createRiding({ body: walker, ways, moveBy });
  walker.bike = riding.bike;

  function ride(dt, want) {
    const p = walker.position, was = { x: p.x, z: p.z }, wish = walker.speed * dt;
    riding.update(dt, want);
    wantHeading = walker.heading;
    if (errand && !riding.active) findAgain(); // off the bicycle: from here on foot
    if (!errand || !riding.rolling) return;
    if (!errand.stay && remaining() < 1.2 + walker.speed ** 2 / 11) riding.getOff();
    errand.stuck = Math.hypot(p.x - was.x, p.z - was.z) < Math.max(wish, 0.3 * dt) * 0.2 ? errand.stuck + dt : 0;
  }
  function findAgain() {
    const path = ways.path(walker.position, errand.path.at(-1), { riding: riding.active });
    errand.stuck = 0;
    if (path) { errand.path = path; errand.at = 1; }
  }
  function remaining() {
    const { path } = errand, at = Math.min(errand.at, path.length - 1), p = walker.position;
    let sum = Math.hypot(path[at].x - p.x, path[at].z - p.z);
    for (let i = at + 1; i < path.length; i++) sum += Math.hypot(path[i].x - path[i - 1].x, path[i].z - path[i - 1].z);
    return sum;
  }

  function moveBy(x, z) {
    const p = walker.position;
    const tryAt = (nx, nz) => { const q = ways.pushOut({ x: nx, z: nz }); return walkable(q.x, q.z) ? q : null; };
    const q = tryAt(p.x + x, p.z + z) || tryAt(p.x + x, p.z) || tryAt(p.x, p.z + z);
    if (q) { p.x = q.x; p.z = q.z; }
  }
  const walkable = (x, z) => ways.open(x, z);

  function follow(dt) {
    const p = walker.position, goal = errand.path[Math.min(errand.at, errand.path.length - 1)];
    const last = errand.at >= errand.path.length - 1;
    const dx = goal.x - p.x, dz = goal.z - p.z, d = Math.hypot(dx, dz), v = riding.active ? walker.speed : 0; // a bicycle cuts corners, and rolls out when its rider stays on it
    if (d < (last ? errand.near + (errand.stay && v ? 0.5 + v * 1.1 : 0) : errand.corner + v * 0.25) || (last && errand.stuck > 0.8)) {
      if (!last) { errand.at++; return follow(dt); }
      const { done, face } = errand;
      errand = null;
      if (face) walker.faceTo(face);
      done(true);
      return [0, 0, 0, false];
    }
    if (errand.stuck > 0.8) findAgain(); // something new is in the way: look for another one
    return [dx / d, dz / d, last ? Math.min(1, d / 0.9 + 0.25) : 1, errand.run];
  }
  return walker;
}
