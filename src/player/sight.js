// What can stand between the camera and the visitor: trunks, lamps, poster cases, cars and vans. Walls are not in here, the plan knows those.
import { PLACES } from '../world/placement.js';

// Width, depth and height as the camera meets them, in metres. Benches and hydrants are lower than it ever flies.
const SIZE = { tree: [0.44, 0.44, 4], lamp: [0.2, 0.2, 4], panel: [1.4, 0.36, 2.95], car: [1.8, 4.4, 1.55], van: [2, 5.5, 2.75], trike: [0.9, 2.2, 1.3], newsbox: [1.1, 0.5, 1.25], bin: [0.6, 0.6, 1.15], fingerpost: [0.3, 0.3, 3.4], mailbox: [0.6, 0.6, 1.45] };
const CELL = 4, REACH = 1; // the largest margin anybody asks for

/** @param places entries of placement.js  @param more {matrix, w, d, top}[]: whatever else is tall; without a `top` it is not
 *  @returns {(x:number, y:number, z:number, margin:number) => boolean} is something here, or closer than the margin? */
export function createSight(places = PLACES, more = []) {
  const cells = new Map(), key = (i, j) => i * 4096 + j;
  const sized = places.map(({ kind, model, matrix }) => { const [w, d, high] = SIZE[model] || SIZE[kind] || []; return { matrix, w, d, top: high && matrix.elements[13] + high }; });
  for (const { matrix, w, d, top } of [...sized, ...more]) {
    if (!top) continue;
    const e = matrix.elements, scale = Math.hypot(e[0], e[2]) || 1, r = Math.hypot(w, d) / 2 + REACH;
    const box = { x: e[12], z: e[14], ax: e[0] / scale, az: e[2] / scale, w: w / 2, d: d / 2, top };
    for (let i = Math.floor((box.x - r) / CELL); i <= Math.floor((box.x + r) / CELL); i++) for (let j = Math.floor((box.z - r) / CELL); j <= Math.floor((box.z + r) / CELL); j++) {
      if (!cells.has(key(i, j))) cells.set(key(i, j), []);
      cells.get(key(i, j)).push(box);
    }
  }
  return (x, y, z, margin) => (cells.get(key(Math.floor(x / CELL), Math.floor(z / CELL))) || []).some((b) => {
    const dx = x - b.x, dz = z - b.z;
    return y < b.top + margin && Math.abs(dx * b.ax + dz * b.az) < b.w + margin && Math.abs(dz * b.ax - dx * b.az) < b.d + margin;
  });
}
