// Where things lie on the ground, shared by the geometry, the shaders and anybody who needs the height under a foot.
//
// Everything on the ground is drawn in plan: (a, b) metres, a to the right, b away from you, outlines counter-clockwise
// as seen from above. On a street a = t (right of the middle) and b = s (metres from the square); on the square
// a = east and b = north.
import { Matrix4, Vector3 } from 'three/webgpu';
import { ARMS, LOTS, SQUARE, STREET, along, placeOfYear } from '../plan.js';
import { quarterAt } from '../quarters/plan.js';
import { placesOf } from '../placement.js';
import { random } from '../../geometry/random.js';

export const ROAD = STREET.road;
export const PAVING = STREET.height;
export const KERB = STREET.kerb;
export const GUTTER = 0.36; // width of the strip of setts between asphalt and kerb: three courses
export const CROSSING = { from: 1.5, to: 4.5 };
export const RAMP = { from: 1.75, to: 4.25, flare: 0.45, depth: 1.05, lip: 0.022 }; // where the kerb is lowered
export const LINE = 3.2; // the painted line, right of the middle: it keeps the walkers' side clear of the parked cars
export const CORNER = 0.9; // radius of the kerb where the roadway ends at the square
export const ARM_IDS = Object.keys(ARMS);
const BEYOND = 9; // metres of street behind the hoarding, so the world does not end at its foot. A quarter lays its own ground.
/** How far the ground of a street is laid. */
export const laidTo = (armId) => ARMS[armId].length + (ARMS[armId].quarter ? 0 : BEYOND);
const RISE = 2.6; // metres

/** Matrix from a street's plan (t, y, -s) to the world. */
export function streetFrame(armId) {
  const a = ARMS[armId];
  return new Matrix4().makeBasis(a.right, new Vector3(0, 1, 0), a.dir.clone().negate()).setPosition(along(armId, 0));
}

/** Decades of trucks have pressed the asphalt into shallow waves. */
export const asphaltHeight = (t, s, armId) => roadAt(t, s, armId) + 0.003 * Math.sin(s * 0.41 + t * 0.6) * Math.cos(s * 0.17 - t * 0.3) * (1 - risen(armId, s));

/** The road is 1.5 cm high in the middle and as low at the kerb: enough to see, not enough to trip a walker. */
export const roadHeight = (t) => 0.015 - 0.029 * Math.min(1, Math.abs(t) / ROAD) ** 2;

const ease = (x) => { const c = Math.min(1, Math.max(0, x)); return c * c * (3 - 2 * c); };

/** Before the gate of a quarter the roadway comes up to the paving: 0 where it has its own height, 1 at the gate. */
export const risen = (armId, s) => (ARMS[armId]?.quarter ? ease((s - ARMS[armId].length + RISE + 0.1) / RISE) : 0);

/** The height of the roadway at one place of a street, without the waves in its asphalt. */
export const roadAt = (t, s, armId) => { const h = roadHeight(t); return h + (PAVING - h) * risen(armId, s); };

/** 1 in the middle of a lowered kerb, 0 where it has its full height, along the street. */
export function lowered(s) {
  return ease((s - RAMP.from + RAMP.flare) / RAMP.flare) * ease((RAMP.to + RAMP.flare - s) / RAMP.flare);
}

/** Height of the sidewalk, which dips to the road at the crossing. */
export function sidewalkHeight(t, s) {
  const down = Math.max(0, 1 - Math.max(0, Math.abs(t) - ROAD) / (KERB + RAMP.depth)) * lowered(s);
  return PAVING + (RAMP.lip - PAVING) * down;
}

/** The square has settled a little over the years. */
export const settle = (a, b) => 0.0045 * (Math.sin(a * 0.31 + 1.3) * Math.cos(b * 0.27 - 0.6) + 0.6 * Math.sin(a * 0.73 - b * 0.58));

/** Bare earth on an empty lot, in shallow humps just below the paving. */
export const bareHeight = (t, s) => PAVING - 0.01 + 0.01 * Math.sin(s * 1.1 + t * 0.6) * Math.cos(t * 0.8 - s * 0.35);
const EMPTY = LOTS.filter((l) => l.empty);
export const isBare = (armId, side, s) => EMPTY.some((l) => l.arm === armId && l.side === side && Math.abs(l.s - s) < l.width / 2 + 0.6);

/** Where a world position lies: { arm, s, t } on a street, { arm: 'square', a, b } on the square. */
export function whereabouts(x, z) {
  if (Math.abs(x) <= SQUARE.half && Math.abs(z) <= SQUARE.half) return { arm: 'square', a: x, b: -z };
  const id = Math.abs(x) > Math.abs(z) ? (x > 0 ? 'com' : 'org') : z < 0 ? 'timeline' : 'localhost';
  const a = ARMS[id];
  return { arm: id, s: x * a.dir.x + z * a.dir.z - SQUARE.half, t: x * a.right.x + z * a.right.z };
}

/** Height of the ground under a foot, for anybody who walks: road crown, kerb, lowered kerb, the settled square, empty
 *  lots, the quarters behind the streets. The step up a kerb is spread over its width, so nobody hops. */
export function groundHeight(x, z) {
  if (quarterAt(x, z)) return PAVING;
  const at = whereabouts(x, z), square = at.arm === 'square', far = Math.max(Math.abs(x), Math.abs(z)), near = Math.min(Math.abs(x), Math.abs(z));
  const s = square ? far - SQUARE.half : at.s, t = square ? near : Math.abs(at.t);
  const paving = square ? PAVING + settle(at.a, at.b) : t > 10.1 && isBare(at.arm, Math.sign(at.t), s) ? bareHeight(at.t, s) : sidewalkHeight(t, s);
  // How far outside the roadway, whose end at the square has rounded corners.
  const u = t - (ROAD - CORNER), v = CORNER - s, out = (u > 0 && v > 0 ? Math.hypot(u, v) : Math.max(u, v)) - CORNER;
  const up = Math.max(ease((out + 0.05) / KERB), square ? 0 : risen(at.arm, s));
  return roadHeight(t) * (1 - up) + paving * up;
}

/** Things on a street, with hydrants and signs given an s of their own. */
export function on(armId, ...kinds) {
  return placesOf(...kinds).filter((p) => p.arm === armId).map((p) => {
    const e = p.matrix.elements, at = whereabouts(e[12], e[14]);
    return { place: p, s: p.s ?? at.s, t: at.t, side: Math.sign(at.t) };
  });
}

/** Storm drains sit in the gutter just before the crossing and then about every 30 m, wherever no car hides them. */
export function drains(armId) {
  const length = ARMS[armId].length, cars = on(armId, 'vehicle'), list = [];
  for (const side of [-1, 1]) for (let i = 0; i < 4; i++) {
    const wish = 5.9 + i * 31 + (side > 0 ? 0 : 3.2 * Math.min(1, i));
    const free = [0, 1.4, -1.4, 2.8, -2.8, 4.2, -4.2, 5.6].map((d) => wish + d)
      .find((s) => s > 5.5 && s < length - 6 && cars.every((c) => c.side !== side || Math.abs(c.s - s) > 3.1));
    if (free) list.push({ s: free, side });
  }
  return list;
}

/** Manhole covers: [what the utility carries, metres from the square, right of the middle]. FTP lies far down the
 *  Timeline because nobody has used it for years, and BGP at the edge of the map, where networks end. */
const COVERS = {
  timeline: [['HTTP', 7.4, -1.1], ['TCP/IP', 25.6, 1.35], ['DNS', 47, -1.5], ['HTTP', 71.5, 0.9], ['SMTP', 92, -1.2], ['FTP', 111, 0.7]],
  com: [['HTTP', 8.2, 1.2], ['DNS', 24, -1.4], ['TCP/IP', 46, 1.1], ['SMTP', 70, -0.9], ['BGP', 104, 0.4]],
  localhost: [['SSH', 7.8, 0.9], ['TCP/IP', 29, -1.3], ['SSH', 55, 1.2], ['DNS', 79, -0.8]],
  org: [['DNS', 8.6, -1], ['HTTP', 27.5, 1.4], ['FTP', 50.5, -1.2], ['TCP/IP', 74, 1], ['BGP', 104, -0.3]],
  square: [['TCP/IP', 12.6, -6.4], ['DNS', -13.4, 11.2]], // here: [name, a, b]
};
export const covers = (armId) => (COVERS[armId] || []).map(([name, x, y]) => (armId === 'square' ? { name, a: x, b: y } : { name, a: y, b: x }));

/** The stone course that carries a year: its width along the street, height of the figures, their distance from the middle. */
export const YEAR = { width: 0.52, height: 0.27, t: 8.4 };

/** The years of the Timeline: 2026 beside the square, 2006 at the far end. */
export function years() {
  return Array.from({ length: 21 }, (_, i) => ({ year: 2026 - i, s: placeOfYear(2026 - i) }));
}

export const seeded = (name) => random('ground-' + name);
