// Nobody stands in the way of the picture. Whoever passes between the camera and the visitor, or right in front of the lens, or has a head
// that would seem to grow out of the visitor's own, leaves the picture until that is over. In the street they are still there: they walk on,
// and everybody steps aside for them.
//
// They go point by point, other points in every picture, and the smoothing of moving pictures (engine/upscale.js) turns that into an even
// fading. It needs no sorting, as glass would, and their shadow goes with them.
import { Vector3 } from 'three/webgpu';
import { interleavedGradientNoise, renderGroup, screenCoordinate, uniform } from 'three/tsl';

const LENS = 2.2; // metres: whoever is nearer fills the picture from top to bottom. A page is looked at from 2.9 at most, so it is kept free as well
const LEASH = 12; // metres: a camera farther than that from the visitor looks at something else (player/camera.js goes to 9, more on a bicycle)
const BODY = 0.31, HEAD = 0.17; // metres: half the width of somebody in a coat, and of a head with its hair and a little air
const LEVEL = 0.35; // metres: who is not that much nearer to the camera stands beside the visitor, not in front of them
const BEHIND = 2; // times as far from the camera as the visitor: a head beyond that is too small to be taken for theirs
const BACK = 1.22; // somebody needs so much more room to come back than to stay, or they would flicker at the edge
const GOES = 0.14, COMES = 0.3; // seconds
const CUT = 3; // metres in one picture: the camera has jumped, and after a cut nobody fades

// Another pattern in every picture, the same for all passes of one.
const moment = uniform(0).setGroup(renderGroup).onRenderUpdate(({ frameId }) => (frameId % 64) * 5.588238);
/** For the maskNode of a material. @param gone node, 0: all of somebody is there, 1: nothing */
export const present = (gone) => interleavedGradientNoise(screenCoordinate.xy.add(moment)).mul(0.999).greaterThanEqual(gone);

const last = new Vector3();

export class Aside {
  constructor() { Object.assign(this, { eye: new Vector3(Infinity, 0, 0), right: new Vector3(), up: new Vector3(), ahead: new Vector3(), wide: 1, tall: 1, cut: true, visitor: null }); }

  /** Once per picture, when the camera stands where it will be drawn from.
   *  @param {PerspectiveCamera} camera @param {{x:number, y:number, z:number, head?:number}|null} visitor head: metres from the feet to the middle of the head. Null when nobody knows where they are */
  look(camera, visitor) {
    const { eye, right, up, ahead } = this;
    last.copy(eye); eye.copy(camera.position);
    this.cut = !(last.distanceTo(eye) < CUT);
    right.set(1, 0, 0).applyQuaternion(camera.quaternion); up.set(0, 1, 0).applyQuaternion(camera.quaternion); ahead.set(0, 0, -1).applyQuaternion(camera.quaternion);
    this.tall = Math.tan((camera.fov * Math.PI) / 360) / camera.zoom; this.wide = this.tall * camera.aspect;
    this.visitor = null;
    if (!visitor) return;
    const at = this.measure(visitor.x, visitor.y, visitor.z, visitor.head ?? 1.62);
    if (at.depth > 0.5 && at.depth < LEASH && Math.abs(at.x) < this.wide && Math.abs(at.y) < this.tall * 1.1) this.visitor = at; // otherwise the camera looks at something else
  }

  /** Somebody as the camera sees them. depth, side: metres ahead and to the right; x, y: the middle of the head in the picture; top, bottom: head and feet, all as slopes */
  measure(x, y, z, head) {
    const { eye, right, up, ahead } = this, dx = x - eye.x, dz = z - eye.z, far = (h) => Math.max(0.05, dx * ahead.x + (y + h - eye.y) * ahead.y + dz * ahead.z), high = (h) => (dx * up.x + (y + h - eye.y) * up.y + dz * up.z) / far(h);
    const side = dx * right.x + dz * right.z, breast = head * 0.75;
    return { depth: dx * ahead.x + (y + breast - eye.y) * ahead.y + dz * ahead.z, side, x: side / far(head), y: high(head), top: high(head + HEAD), bottom: high(0) };
  }

  /** @param {{x:number, y:number, z:number, head:number}} who @param {boolean} gone they have left the picture already
   *  @param {boolean} heads whether a head over the visitor's own counts. It does not for somebody the visitor may want to talk to: they stand face to face */
  hides({ x, y, z, head }, gone = false, heads = true) {
    const { eye, visitor: v } = this, more = gone ? BACK : 1, at = this.measure(x, y, z, head), { depth, side } = at;
    if (depth < -BODY || Math.abs(side) > this.wide * Math.max(depth, 0) + BODY * 1.5) return false; // outside of the picture
    if (Math.hypot(x - eye.x, z - eye.z, Math.max(0, eye.y - y - head - HEAD)) < LENS * more) return true;
    if (!v) return false;
    if (depth < v.depth - LEVEL / more) return Math.abs(side / depth - v.x) < (BODY * more) / depth + BODY / v.depth && at.bottom < v.top && at.top > v.bottom;
    return heads && depth < v.depth * BEHIND * more && Math.hypot(at.x - v.x, at.y - v.y) < (HEAD / depth + HEAD / v.depth) * more;
  }

  /** One picture further. Reads x, y, z, head of `who`, keeps `hides` and `gone` there. @returns {number} how much of them is gone, 0..1 */
  step(who, dt, heads = true) {
    who.hides = this.hides(who, who.hides && !this.cut, heads);
    const was = who.gone || 0;
    who.gone = this.cut ? Number(who.hides) : who.hides ? Math.min(1, was + dt / GOES) : Math.max(0, was - dt / COMES);
    return who.gone;
  }
}
