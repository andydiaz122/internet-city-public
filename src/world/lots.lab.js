// Empty lots: node tools/lab.mjs src/world/lots.lab.js --sheet
import { Vector3 } from 'three/webgpu';
import { buildCity } from './city.js';
import { buildLots } from './lots.js';
import { buildSkyline } from './skyline.js';
import { LOTS } from './plan.js';

const front = (id, right, up, out, look = [0, 1.3, -0.5]) => {
  const m = LOTS.find((l) => l.id === id).matrix, at = (x, y, z) => new Vector3(x, y, z).applyMatrix4(m).toArray();
  return { cam: at(right, up, out), look: at(...look), fov: 47 };
};
const empty = LOTS.filter((l) => l.empty).map((l) => l.id);
console.log(empty.join(' '));
export const ground = false;
export const views = {
  link: front(empty[0], -2.4, 1.6, 4.6),
  link_close: front(empty[0], 0.9, 1.55, 1.7, [-0.6, 0.9, -1.6]),
  boards: front(empty[1], 2.6, 1.6, 4.8),
  blank: front(empty[3], -1.8, 1.6, 4.4, [0, 1.3, -2]),
  across: front(empty[0], 6, 1.7, 13, [0, 2.6, 0]),
};
export default async function lab({ scene, materials, engine }) {
  const lots = buildLots({ materials });
  scene.add(lots.group, buildSkyline({ materials, engine }).group);
  const near = (o) => { const e = o.matrix.elements; return empty.slice(0, 4).some((id) => { const m = LOTS.find((l) => l.id === id).matrix.elements; return Math.hypot(e[12] - m[12], e[14] - m[14]) < 30; }); };
  const city = await buildCity({ scene, materials, engine, lots: near, places: near });
  return { update(dt, t) { city.update(dt, t); lots.update(dt); } };
}
