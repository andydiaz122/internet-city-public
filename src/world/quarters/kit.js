// What both quarters are put together from: walls that stand on their own, piers, and footprints that nobody walks through.
import { Matrix4 } from 'three/webgpu';
import { placement } from '../../geometry/batch.js';
import { box, moulding, turned } from '../../geometry/shapes.js';
import { STREET } from '../plan.js';

export const FLOOR = STREET.height; // everything in the quarters lies level with the paving of the streets
const COPING = [[0.06, 0], [0.06, 0.03], [0.02, 0.05], [0.02, 0.07], [0.075, 0.09], [0.075, 0.15], [0, 0.19]];

/** The matrix of something flat on a wall, `y` metres up: its front looks along `faces`. */
export const onWall = ({ x, z, faces: [fx, fz] }, y) => new Matrix4().makeRotationY(Math.atan2(fx, fz)).setPosition(x, FLOOR + y, z);

/** The same paint, a little lighter or darker. */
export const shade = (tint, by) => tint.map((v) => v * by);

let ball = null; // a stone ball on its neck, radius 1
const stoneBall = () => (ball ||= turned([[0.0001, 0], [0.55, 0], [0.55, 0.14], [0.3, 0.22], [0.3, 0.32], ...Array.from({ length: 11 }, (_, i) => { const a = -1.27 + (i * 2.84) / 10; return [Math.max(0.0001, Math.cos(a)), 1.28 + Math.sin(a)]; })]));

/** Collects what one quarter is made of.
 *  @returns {{batch, obstacles:{matrix, w, d, top?:number}[], block, wall, pier}} top: how high it reaches, for things that can stand between the camera and the visitor */
export function createSite(batch) {
  const obstacles = [];
  /** A footprint: w along x, d along z, turned by `ry`. */
  function block(x, z, w, d, { ry = 0, top = 0 } = {}) { obstacles.push({ matrix: placement({ x, y: FLOOR, z, ry }), w, d, ...(top && { top: FLOOR + top }) }); }

  /** A straight wall between two plan points, finished on both sides, with a plinth and a coping.
   *  `solid` where the plan does not keep people out already; `foot`: height of the plinth; `stone`: null for a wall without either */
  function wall([x0, z0], [x1, z1], { height = 2.7, thick = 0.45, material = 'brick', tint, stone = 'limestone', stoneTint, foot = 0.32, grime = 0.12, solid = false } = {}) {
    const long = Math.hypot(x1 - x0, z1 - z0), ry = Math.atan2(z0 - z1, x1 - x0), x = (x0 + x1) / 2, z = (z0 + z1) / 2, at = batch.at({ x, y: FLOOR, z, ry });
    at.add(material, box(long, height, thick, { base: true }), { tint, grime });
    if (stone && foot) at.add(stone, box(long + 0.04, foot, thick + 0.09, { base: true, bevel: 0.03 }), { tint: stoneTint, grime: 0.34 });
    if (stone) {
      const cap = moulding(COPING, long + 0.05);
      at.add(stone, cap, { y: height, z: thick / 2, tint: stoneTint, grime: 0.2 });
      at.add(stone, cap, { y: height, z: -thick / 2, ry: Math.PI, tint: stoneTint, grime: 0.2 });
      at.add(stone, box(long + 0.05, 0.04, thick), { y: height + 0.17, tint: stoneTint, grime: 0.3 });
    }
    if (solid) block(x, z, long, thick, { ry, top: height });
  }

  /** What ends a wall or stands beside a gate. */
  function pier(x, z, { height = 3.3, wide = 0.7, material = 'brick', tint, stone = 'limestone', stoneTint, topped = false, solid = false } = {}) {
    const at = batch.at({ x, y: FLOOR, z });
    at.add(stone, box(wide + 0.14, 0.4, wide + 0.14, { base: true, bevel: 0.03 }), { tint: stoneTint, grime: 0.36 });
    at.add(material, box(wide, height, wide, { base: true }), { tint, grime: 0.1 });
    at.add(stone, box(wide + 0.2, 0.1, wide + 0.2, { base: true, bevel: 0.03 }), { y: height, tint: stoneTint, grime: 0.2 });
    at.add(stone, box(wide + 0.06, 0.12, wide + 0.06, { base: true, bevel: 0.05 }), { y: height + 0.1, tint: stoneTint, grime: 0.2 });
    if (topped) at.add(stone, stoneBall(), { y: height + 0.22, s: wide * 0.4, tint: stoneTint, grime: 0.24 });
    if (solid) block(x, z, wide + 0.14, wide + 0.14, { top: height });
  }
  return { batch, obstacles, block, wall, pier };
}
