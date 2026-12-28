// The wires over the roofs: node tools/lab.mjs src/world/wires.lab.js --sheet
import { LINKED } from '../web/linked.js';
import { LOTS, lotOf, totalHeight } from './plan.js';
import { buildCity } from './city.js';
import { createWires } from './wires.js';

const pole = (id, out, up = 3, right = 0) => { const { matrix, spec } = LOTS.find((l) => l.id === id), e = matrix.elements, y = totalHeight(spec), at = (r, h, o) => [e[12] + e[0] * r + e[8] * o, h, e[14] + e[2] * r + e[10] * o]; return { cam: at(right, y + up, out), look: at(0, y + 1.6, -0.6), fov: 40 }; };
export const ground = false;
export const views = {
  hub: { cam: [2, 19, -8], look: [-10.5, 22.4, -23.5], fov: 40 },
  pole: pole('timeline-right-03', 5, 2.4, 2),
  row: { cam: [6, 1.7, 14], look: [-12, 11, -30], fov: 60 },
  up_the_timeline: { cam: [7.6, 1.7, -30], look: [-2.5, 11, -78], fov: 55 },
  above: { cam: [30, 40, 34], look: [-6, 12, -36], fov: 50 },
  pulled: { cam: [6, 1.7, 14], look: [-4, 14, -30], fov: 60, out: 0.6 }, // a new wire on its way across the square
  packet: { cam: [2, 1.7, 8], look: [4, 21, -24], fov: 40, packet: true },
};
export default async function lab({ scene, materials, engine, query }) {
  const city = await buildCity({ scene, materials, engine }), wires = createWires({ materials });
  if (query.get('roofs')) for (const line of roofs(city)) console.log(line);
  scene.add(wires.group);
  const pairs = LINKED.pairs.map((pair) => pair.map(lotOf)), { packets } = materials.get('wire').userData;
  wires.set(pairs);
  let still = false;
  return {
    update(dt, t) { city.update(dt, t); if (!still) wires.update(dt); },
    onView({ out, packet }) {
      still = !!out || !!packet;
      if (out) { wires.set([...pairs, [lotOf('youtube'), lotOf('wikipedia')]], { seconds: 1 }); wires.update(out); }
      // A packet on each of four wires, there where they come closest to four spots over the street.
      if (packet) packets.forEach((p, k) => { const { position: at, run } = wires.group.children[0].geometry.attributes; let near = Infinity; for (let i = 0; i < at.count; i += 2) { const d = Math.hypot(at.getX(i) - [-4, 4, 10, 1][k], at.getZ(i) + [22, 20, 18, 40][k]); if (d < near) { near = d; p.value.set(run.getY(i), run.getX(i)); } } });
    },
  };
}

/** How far the houses reach above totalHeight(): near the street, there in the middle, and anywhere. For the numbers in wires/net.js. */
function roofs(city) {
  const list = LOTS.filter((l) => l.spec).map((lot) => ({ lot, back: lot.matrix.clone().invert().elements, key: `${lot.arm}${lot.side}-${Math.floor(lot.s / 34)}${lot.arm === 'square' ? lot.id : ''}`, edge: 0, middle: 0, top: 0 }));
  city.group.traverse((o) => {
    if (!o.isMesh) return;
    const mine = list.filter((l) => l.key === o.parent.name), p = o.geometry.attributes.position.array;
    for (const l of mine) for (let i = 0, e = l.back; i < p.length; i += 3) {
      const [x, y, z] = [p[i], p[i + 1], p[i + 2]], across = e[0] * x + e[4] * y + e[8] * z + e[12], deep = e[2] * x + e[6] * y + e[10] * z + e[14];
      if (Math.abs(across) > l.lot.width / 2 || deep < -13 || deep > 1) continue;
      l.top = Math.max(l.top, y);
      if (deep > -1.2) { l.edge = Math.max(l.edge, y); if (Math.abs(across) < 1) l.middle = Math.max(l.middle, y); }
    }
  });
  const styles = new Map();
  for (const { lot: { spec }, edge, middle, top } of list) styles.set(spec.style, [...(styles.get(spec.style) || []), [edge, middle, top].map((y) => (y - 0.15 - totalHeight(spec)).toFixed(1)).join('/')]);
  return [...styles].map(([style, all]) => `${style} ${all.join(' ')}`);
}
