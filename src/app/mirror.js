// What the visitor sees of themselves at the wardrobe: the whole figure, or only the head, as large as in the photo that hangs beside it.
import { MathUtils, Vector3 } from 'three/webgpu';
import { SUN_DIRECTION } from '../engine/sky.js';
import { pose } from '../player/camera.js';

const WHOLE = { away: 3.1, high: 2.26, wide: 1.2, middle: 1.05, above: 0.35 }; // metres: how far away the camera is, how much of the street it sees, where the middle of the figure is, how much higher the camera
const NEAR = 1.5; // metres to a head
const EDGE = 24, PRINT = { wide: 2.5, high: 3.2, above: 0.45 }; // pixels beside a photo; its size, and where its eyes are, in distances from eyes to mouth
const LARGEST = 0.165, TALL = 0.2, WIDE = 0.16; // that distance on the window: shares of its height, and of what the slip leaves free of it

/** What the slip leaves free of a window, from its upper left corner. right, bottom: pixels it covers there */
const freeOf = ({ width, height, right, bottom }) => ({ wide: width - right, high: height - bottom });

/** Where the head goes in a window, and the photo beside it. @param {{width:number, height:number, right:number, bottom:number}} w right, bottom: pixels the slip covers @param {boolean} photo
 *  @returns {{tall:number, x:number, y:number, print:{x:number, y:number, width:number, height:number}|null}} tall: pixels from the eyes to the mouth; x, y: the middle between the figure's eyes; print: upper left corner */
export function framed(w, photo) {
  const { wide, high } = freeOf(w), tall = Math.min(LARGEST * w.height, TALL * high, WIDE * wide), y = Math.round(high * 0.44);
  const print = photo ? { x: Math.min(EDGE, Math.round(wide * 0.03)), y: Math.round(y - PRINT.above * PRINT.high * tall), width: Math.round(PRINT.wide * tall), height: Math.round(PRINT.high * tall) } : null, left = print ? print.x + print.width : 0;
  return { tall, x: Math.round(left + (wide - left) / 2), y, print };
}

/** The camera at `from` in whose picture `point` appears at x, y. It turns towards that; stepping aside instead would show a head from the side or from below.
 *  @param {Vector3} from @param {Vector3} point @param {{x:number, y:number, metre:number, width:number, height:number}} at pixels of the window; metre: how many of them a metre has at the point */
export function aimed(from, point, { x, y, metre, width, height }) {
  const d = point.clone().sub(from), far = metre * d.length(), right = x - width / 2, up = height / 2 - y; // far: how many pixels the window is away from the eye
  d.normalize();
  const level = Math.hypot(d.x, d.z), turn = Math.asin(MathUtils.clamp(right / (Math.hypot(right, up, far) * level), -1, 1)), way = Math.atan2(d.x, d.z) + turn, rise = Math.atan2(d.y, level * Math.cos(turn)) - Math.atan2(up, far);
  return pose(from, from.clone().add(new Vector3(Math.sin(way) * Math.cos(rise), Math.sin(rise), Math.cos(way) * Math.cos(rise))), MathUtils.radToDeg(2 * Math.atan(height / 2 / far)));
}

/** @param {{rig:object, walker:object, hero:object, engine:object, room:()=>{right:number, bottom:number}}} o room: pixels the interface covers */
export function createMirror({ rig, walker, hero, engine, room }) {
  let stand = null, head = null; // head: { turned, photo } while only the head is looked at
  const size = () => ({ ...engine.size, ...room() });
  /** 0: the figure faces the camera, 90: its right cheek does. */
  const turnTo = (degrees) => { const h = Math.atan2(stand.way.x, stand.way.z) + MathUtils.degToRad(degrees), p = walker.position; walker.faceTo(new Vector3(p.x + Math.sin(h), p.y, p.z + Math.cos(h))); };

  function whole() {
    const w = size(), { wide, high } = freeOf(w), point = walker.position.clone();
    point.y += WHOLE.middle;
    const from = point.clone().addScaledVector(stand.way, stand.away);
    from.y += WHOLE.above;
    return aimed(from, point, { ...w, x: wide / 2, y: high / 2, metre: Math.min(high / WHOLE.high, wide / WHOLE.wide) });
  }
  /** Squarely before the eyes. Where those are is asked every time: another nose moves them, and so does a breath. */
  function close([eyes, mouth]) {
    const w = size(), h = walker.heading, point = walker.position.clone().add(new Vector3(eyes.x * Math.cos(h) + eyes.z * Math.sin(h), eyes.y, eyes.z * Math.cos(h) - eyes.x * Math.sin(h)));
    const { tall, x, y } = framed(w, head.photo), near = Math.min(NEAR, stand.away), metre = tall / (eyes.y - mouth.y);
    const drawn = 1 + ((y - w.height / 2) ** 2 + (x - w.width / 2) ** 2 / 2) / (metre * near) ** 2; // away from the middle of a picture everything is a little larger
    return aimed(point.clone().addScaledVector(stand.way, near), point, { ...w, x, y, metre: metre / drawn });
  }
  const view = () => { const marks = head && hero.marks(); return marks ? close(marks) : whole(); };

  return {
    /** The whole figure, in the sun if nothing stands in the way of that view. */
    open() {
      const { way, free } = rig.facing(SUN_DIRECTION.clone().setY(0).normalize(), WHOLE.away + 0.3);
      stand = { way, away: Math.min(WHOLE.away, free - 0.3) }; head = null;
      turnTo(0);
      hero.light(true);
      rig.show(view, 0.9);
    },
    /** Only the head. @param {{turned?:number, photo?:boolean}|null} next turned: degrees, as a photo says it; photo: one hangs beside it; null: the whole figure again */
    head(next) {
      if (!stand) return;
      const was = Boolean(head);
      head = next && { turned: 0, photo: false, ...head, ...next };
      turnTo(head?.turned ?? 0);
      if (was !== Boolean(head)) rig.show(view, 0.7);
    },
    /** Where a photo hangs so that its eyes and its mouth are as high up and as far apart as the figure's. null: nowhere. */
    get print() { if (!head?.photo || !hero.marks()) return null; const { print, tall, y } = framed(size(), true); return { ...print, tall, eyes: y }; },
    close() { if (!stand) return; stand = head = null; hero.light(false); rig.release(0.8); },
  };
}
