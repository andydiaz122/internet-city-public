// The camera behind the visitor, and the shots that take over from it: in front of a page, at the wardrobe, the opening.
// A room is too small to stand behind anybody. There the camera is where the visitor's eyes are, standing or on a chair.
import { MathUtils, Matrix4, Quaternion, Vector3 } from 'three/webgpu';
import { angleBetween } from './angle.js';

const UP = new Vector3(0, 1, 0), ORIGIN = new Vector3(), FORWARD = new Vector3(0, 0, 1), roll = new Quaternion();
const FOV = 47;
const NEAREST = 0.9, CLOSE = 2.2, FAR = 9;
const ASIDE = 0.4; // metres: so far right of the head the camera looks past it, and the visitor stands a little left in the picture
const TURNS = [0, 0.2, 0.4, 0.6, 0.8, 1]; // so far, to either side, a view is turned when something hides the visitor
/** On a sidewalk, between the houses and the poster cases, the camera comes nearer and looks from a little higher: with a wall so many metres beside
 *  the visitor it begins, with one so near it is done. `less`: this share of the distance, `up`: metres. */
const BESIDE_WALLS = { begins: 3.4, done: 2.2, less: 0.3, up: 0.25 };
/** eyes, seated: metres above the floor; fov, wide: degrees, standing and at a table, where the faces are near and side by side; seconds: from behind the head to the eyes and back; aside, tilt: how far somebody on a chair turns their head;
 *  across: metres to what they look at from there, which they go on looking at when they get up;
 *  cramped: with less room than this behind the head the camera is at the eyes outdoors as well, and stays there until it has the second number */
const LED = { rate: 4, most: 2.6, after: 2 }; // of the eyes of somebody who is taken to a place in a room: how eagerly they turn, radians a second at most, seconds that they go on turning after the last step
const ROOM = { eyes: 1.6, seated: 1.18, fov: 52, wide: 58, seconds: 0.7, aside: MathUtils.degToRad(75), tilt: MathUtils.degToRad(30), across: 1.24, cramped: [0.95, 1.35] };
const matrix = new Matrix4(), direction = new Vector3(), right = new Vector3(), head = new Vector3();

export const smooth = (t) => t * t * t * (t * (6 * t - 15) + 10);
/** A pose looks from `position` at `target`. */
export function pose(position, target, fov = FOV) {
  return { position: position.clone(), quaternion: new Quaternion().setFromRotationMatrix(matrix.lookAt(position, target, UP)), fov };
}

/** One step of `value` towards `goal`, like something with a weight: slowly at first, slowly at last. @returns {[number, number]} the value and its speed */
function glide(value, goal, speed, haste, dt) {
  const x = haste * dt, slow = 1 / (1 + x + 0.48 * x * x + 0.235 * x ** 3), off = value - goal, push = (speed + haste * off) * dt;
  return [goal + (off + push) * slow, (speed - haste * push) * slow];
}

/** @param {{camera:PerspectiveCamera, walker:object, open:(x:number,z:number,margin?:number)=>boolean, stands?:(x:number,y:number,z:number,margin:number)=>boolean, height?:()=>number, indoors?:()=>number}} o
 *  open: is there no wall here?  stands: does a tree or a van stand here (sight.js)?  height: of the visitor, who may change it at the wardrobe
 *  indoors: seconds until the visitor is in a room, 0 for one who is, Infinity for one who does not go into any. A place without rooms leaves it out */
export function createCameraRig({ camera, walker, open, stands = () => false, height = () => 1.76, indoors = null }) {
  const rig = {
    yaw: 0, // 0 looks north
    pitch: -0.1,
    distance: 4.7,
    /** true while a shot is in charge */
    get busy() { return Boolean(shot); },
    get moving() { return blend < 1; },
    /** 0: behind the visitor, 1: at their eyes. */
    get near() { return seat ? 1 : near; },
    /** The place somebody sits on, as `sit` got it, or null. */
    get seat() { return seat; },
    /** Visitor drags or swipes: radians. */
    look(yaw, pitch) {
      rig.yaw -= yaw;
      rig.pitch = MathUtils.clamp(rig.pitch - pitch, seat ? -ROOM.tilt : -1.05, seat ? ROOM.tilt : 0.62);
      if (seat) rig.yaw = seat.ry + Math.PI + MathUtils.clamp(angleBetween(seat.ry + Math.PI, rig.yaw), -ROOM.aside, ROOM.aside);
      lastTouch = clock;
    },
    /** Takes a seat: the eyes go down to it and look where it faces, or a little beside that.
     *  @param {{x:number, y:number, z:number, ry:number, eyes?:number, first?:number}} at y: of the floor; ry as of a figure, 0 looks south; eyes: metres above the floor; first: radians beside `ry` of the first look */
    sit(at, seconds = 0.9) { seat = at; rig.looks(at.first ?? 0); return change(null, seconds); },
    /** Whoever sits there looks so many radians beside straight ahead from the next picture on, however they have turned their head. */
    looks(aside) { if (!seat) return; rig.yaw = seat.ry + Math.PI + MathUtils.clamp(aside, -ROOM.aside, ROOM.aside); rig.pitch = -0.05; },
    /** Radians from the middle of the picture to its left and right edge, for somebody on a chair, in the window as it is. */
    get sides() { return Math.atan(Math.tan(MathUtils.degToRad(ROOM.wide) / 2) * camera.aspect); },
    /** Gets up again, to where the visitor's body stands, and goes on looking at what was before them. */
    rise(seconds = 0.7) {
      if (!seat) return Promise.resolve();
      const { x, z } = walker.position;
      rig.yaw = Math.atan2(x - seat.x + Math.sin(rig.yaw) * ROOM.across, z - seat.z + Math.cos(rig.yaw) * ROOM.across);
      seat = null; near = indoors?.() === 0 ? 1 : 0;
      return change(null, seconds);
    },
    zoom(factor) { rig.distance = MathUtils.clamp(rig.distance * factor, CLOSE, FAR); },
    /** Directions on the ground as the visitor sees them. */
    forward: () => new Vector3(-Math.sin(rig.yaw), 0, -Math.cos(rig.yaw)),
    right: () => new Vector3(Math.cos(rig.yaw), 0, -Math.sin(rig.yaw)),
    /** Hand the camera to `pose` (or a function of the shot's age in seconds that returns one). Resolves when it got there. */
    show(next, seconds = 0.9) { return change(typeof next === 'function' ? next : () => next, seconds); },
    /** Back behind the visitor. */
    release(seconds = 0.9) { return shot ? change(null, seconds) : Promise.resolve(); },
    behind() { rig.pitch = -0.1; rig.turn(walker.heading + Math.PI); },
    /** Looks in this direction, or as nearly so as nothing stands between the camera and the visitor. For views nobody has chosen by hand. */
    turn(yaw) {
      const from = walker.position.clone(), wide = rig.distance * (1 - BESIDE_WALLS.less * besideWall(from, yaw)), free = (turned) => behindHead(from, yaw + turned, rig.pitch, wide).free;
      const ways = TURNS.flatMap((t) => (t ? [t, -t] : [0])).map((turned) => ({ turned, free: free(turned) }));
      rig.yaw = yaw + (ways.find((w) => w.free > wide * 0.8) || ways.reduce((a, b) => (b.free > a.free + 0.4 ? b : a))).turned;
    },
    /** The direction closest to `wanted` in which the visitor can be looked at from so far away; when all are blocked, the one with the most
     *  room.  @param {Vector3} wanted level, 1 long  @returns {{way:Vector3, free:number}} free: metres without a wall, a tree or a van */
    facing(wanted, wide) {
      const free = (way) => {
        for (let d = 0.4; d <= wide; d += 0.2) {
          const x = walker.position.x + way.x * d, z = walker.position.z + way.z * d;
          if (!open(x, z, 0.25) || stands(x, walker.position.y + 1.2, z, 0.3)) return d - 0.2;
        }
        return wide;
      };
      const all = [0, 1, -1, 2, -2, 3, -3, 4].map((eighths) => wanted.clone().applyAxisAngle(UP, (eighths * Math.PI) / 4)).map((way) => ({ way, free: free(way) }));
      return all.find((one) => one.free >= wide) || all.reduce((a, b) => (b.free > a.free ? b : a));
    },
    /** `real`: seconds that truly went by. A shot lasts as long as it says, however slowly the computer draws. */
    update(dt, real = dt) {
      clock += real;
      age += real;
      blend = duration > 0 ? Math.min(1, blend + real / duration) : 1;
      const goal = shot ? shot(age) : seat ? seated() : follow(dt, real);
      if (blend < 1 && from) {
        const k = smooth(blend);
        camera.position.lerpVectors(from.position, goal.position, k);
        camera.quaternion.slerpQuaternions(from.quaternion, goal.quaternion, k);
        setFov(MathUtils.lerp(from.fov, goal.fov, k));
      } else {
        camera.position.copy(goal.position);
        camera.quaternion.copy(goal.quaternion);
        setFov(goal.fov);
        if (arrived) { const done = arrived; arrived = null; from = null; done(); }
      }
    },
  };
  let shot = null, from = null, blend = 1, duration = 0, age = 0, clock = 0, lastTouch = -10, arrived = null;
  let shown = rig.distance, pace = 0, lens = FOV, tip = 0, beside = 0; // shown: how far behind the head the camera is, pace: how fast that changes, beside: 1 on a sidewalk
  let near = 0, cramped = false, seat = null, led = -10; // near: 0 behind the visitor, 1 at their eyes; led: when somebody was last on the way to a place they had been sent to
  const eased = new Vector3(NaN), eyes = new Vector3();

  function change(next, seconds) {
    if (arrived) { const done = arrived; arrived = null; done(); }
    from = { position: camera.position.clone(), quaternion: camera.quaternion.clone(), fov: camera.fov };
    shot = next; blend = seconds > 0 ? 0 : 1; duration = seconds; age = 0;
    return new Promise((ok) => { arrived = ok; });
  }
  /** 1 for somebody with a wall right beside them who looks along it, 0 for somebody in the open. */
  function besideWall(position, yaw) {
    if (walker.riding) return 0;
    const x = Math.cos(yaw), z = -Math.sin(yaw), { begins, done } = BESIDE_WALLS;
    for (let d = 0.6; d < begins; d += 0.2) for (const side of [d, -d]) if (!open(position.x + x * side, position.z + z * side)) return Math.min(1, (begins - d) / (begins - done));
    return 0;
  }
  /** How far behind the visitor's head the camera can be. `head` lies beside the head. */
  function behindHead(position, yaw, pitch, wide) {
    const c = Math.cos(pitch);
    direction.set(-Math.sin(yaw) * c, Math.sin(pitch), -Math.cos(yaw) * c);
    right.set(Math.cos(yaw), 0, -Math.sin(yaw));
    head.copy(position).addScaledVector(right, ASIDE);
    if (!open(head.x, head.z, 0.3)) head.copy(position).addScaledVector(right, indoors ? roomAside(position) : 0);
    head.y += height() * 0.86 + BESIDE_WALLS.up * beside;
    // What is close to the camera hides more, so it has to be farther aside; but while somebody walks, things only pass by.
    const aside = 0.07 * Math.max(0, 1 - walker.speed / 2);
    let free = wide, thing = false, wall = false;
    for (let d = 0.3; d <= wide; d += 0.15) {
      const x = head.x - direction.x * d, z = head.z - direction.z * d, y = head.y - direction.y * d;
      // Not only the middle of the picture has to be free, the line to the body as well.
      thing = stands(x, y, z, 0.05 + aside * d) || stands(x - right.x * 0.4 * (1 - d / wide), y, z - right.z * 0.4 * (1 - d / wide), 0.05);
      wall = !open(x, z, 0.25);
      if (thing || wall || y < 0.35) { free = Math.max(indoors ? 0.15 : NEAREST, d - 0.15); break; }
    }
    return { free, thing, wall };
  }
  /** Between houses this close one passes walls all the time: the camera gives way to them bit by bit. */
  function roomAside(position) { let aside = 0; while (aside < ASIDE && open(position.x + right.x * (aside + 0.04), position.z + right.z * (aside + 0.04), 0.3)) aside += 0.04; return aside; }
  const setFov = (fov) => { if (Math.abs(camera.fov - fov) > 1e-4) { camera.fov = fov; camera.updateProjectionMatrix(); } };

  const looking = () => { const c = Math.cos(rig.pitch); return new Quaternion().setFromRotationMatrix(matrix.lookAt(ORIGIN, direction.set(-Math.sin(rig.yaw) * c, Math.sin(rig.pitch), -Math.cos(rig.yaw) * c), UP)); };
  const seated = () => ({ position: new Vector3(seat.x, seat.y + (seat.eyes ?? ROOM.seated), seat.z), quaternion: looking(), fov: ROOM.wide });

  function follow(dt, real) {
    // Whoever is taken somewhere in a room looks where their body turns, and in the end at what they came for: there the camera is their eyes.
    if (walker.busy) led = clock; else if (walker.speed > 0.4 && clock - led > 0.5) led = -10;
    if (near > 0.5 && !walker.riding && clock - led < LED.after && clock - lastTouch > 1.1) {
      rig.yaw += MathUtils.clamp(angleBetween(rig.yaw, walker.heading + Math.PI) * (1 - Math.exp(-dt * LED.rate)), -LED.most * dt, LED.most * dt);
      rig.pitch += (-0.12 - rig.pitch) * (1 - Math.exp(-dt * 1.5));
    // While you walk and leave the mouse alone, the camera drifts round behind you, but never when you walk toward it. Eyes turn sooner than a camera.
    } else if (walker.speed > 0.4 && clock - lastTouch > 1.1) {
      const off = angleBetween(rig.yaw, (walker.course ?? walker.heading) + Math.PI);
      if (Math.abs(off) < 2.4) rig.yaw += off * (1 - Math.exp(-dt * (walker.riding ? 1.9 : 1.15 + 1.6 * near) * Math.min(1, walker.speed / 2.5)));
      rig.pitch += (-0.1 - rig.pitch) * (1 - Math.exp(-dt * 0.35));
    }
    const p = walker.position;
    const jumped = Number.isNaN(eased.x) || eased.distanceTo(p) > 4;
    if (jumped) eased.copy(p);
    eased.x += (p.x - eased.x) * (1 - Math.exp(-dt * 16));
    eased.z += (p.z - eased.z) * (1 - Math.exp(-dt * 16));
    eased.y += (p.y - eased.y) * (1 - Math.exp(-dt * 7)); // kerbs are felt by the feet, not by the eye
    beside += (besideWall(eased, rig.yaw) - beside) * (jumped ? 1 : 1 - Math.exp(-dt * 3));
    const { free, thing, wall } = behindHead(eased, rig.yaw, rig.pitch, rig.distance * (1 - BESIDE_WALLS.less * beside) + Math.max(0, walker.speed - 3) * 0.16 + (walker.riding ? 0.5 : 0));
    if (indoors && (near === 1 || (wall && free < shown))) { shown = free; pace = 0; } // not one picture from inside a wall
    else if (thing || free > shown) [shown, pace] = glide(shown, free, pace, free > shown ? 5 : 14, dt); // it may glide through a trunk, but never through a wall
    else { shown += (free - shown) * (1 - Math.exp(-dt * 18)); pace = 0; }
    const position = head.clone().addScaledVector(direction, -shown);
    // On a bicycle the lens opens with the speed, and the horizon tips a little into the curve.
    lens += (FOV + (walker.riding ? MathUtils.clamp((walker.speed - 3.5) * 1.6, 0, 9) : 0) - lens) * (1 - Math.exp(-dt * 2.5));
    tip += ((walker.riding ? -walker.bike.lean * 0.14 : 0) - tip) * (1 - Math.exp(-dt * 6));
    if (indoors) {
      cramped = free < ROOM.cramped[cramped ? 1 : 0];
      // Whoever turns into a door at the last moment has less time than the camera likes to take: it has to be at their eyes before the wall is between them.
      const soon = indoors(), left = (1 - near) * ROOM.seconds, haste = Math.max(1, left / Math.max(soon, 0.1));
      near = MathUtils.clamp(near + (soon < Infinity || cramped ? haste : -1) * (real / ROOM.seconds), 0, 1);
      const k = smooth(near), view = looking(); // from behind the head and from the eyes one looks the same way
      return { position: position.lerp(eyes.copy(eased).setY(eased.y + ROOM.eyes), k), quaternion: view, fov: MathUtils.lerp(lens, ROOM.fov, k) };
    }
    return { position, quaternion: new Quaternion().setFromRotationMatrix(matrix.lookAt(position, head, UP)).multiply(roll.setFromAxisAngle(FORWARD, tip)), fov: lens };
  }
  return rig;
}

/** Straight in front of a flat page so that it fills `fill` of the window. Stays within `room` metres of it by using a wider lens.
 *  `shift` moves the page down in the picture (part of the window's height), to leave room for the address line. */
export function frontOf({ matrix: at, width, height }, aspect, { fill = 0.86, room = 2.9, shift = 0.02 } = {}) {
  const centre = new Vector3().setFromMatrixPosition(at), out = new Vector3().setFromMatrixColumn(at, 2).normalize();
  const tall = Math.max(height, width / aspect) / fill; // height of the world that must fit in the window at the page's distance
  let distance = tall / 2 / Math.tan(MathUtils.degToRad(FOV) / 2);
  let fov = FOV;
  if (distance > room) { distance = room; fov = MathUtils.radToDeg(2 * Math.atan(tall / 2 / distance)); }
  const eye = centre.clone().addScaledVector(out, distance);
  eye.y += tall * shift;
  const p = pose(eye, eye.clone().sub(out), fov); // looks straight ahead, so the page keeps its right angles
  return p;
}
