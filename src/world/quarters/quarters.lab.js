// The two quarters without the streets: node tools/lab.mjs src/world/quarters/quarters.lab.js --query of=rehearsal --sheet   (or of=gardens)
import { bakeLight } from '../../engine/light.js';
import { buildCity } from '../city.js';
import { buildSkyline } from '../skyline.js';
import { QUARTERS } from './plan.js';

const VIEWS = {
  rehearsal: {
    gate: { cam: [0.4, 2.25, 117.4], look: [0.2, 2.3, 150], fov: 52 },
    lane: { cam: [2.2, 1.75, 104], look: [0, 4, 150], fov: 45 },
    yard: { cam: [14, 1.7, 131], look: [2, 2.4, 172], fov: 55 },
    stage: { cam: [-12, 1.7, 124.6], look: [-12, 2.2, 141], fov: 55 },
    corner: { cam: [1.2, 1.7, 146], look: [-12, 3.6, 160], fov: 60 },
    street: { cam: [-1, 1.7, 162], look: [-14, 3.8, 150], fov: 60 },
    hall: { cam: [-5.6, 1.7, 149.6], look: [-11, 3, 163], fov: 60 },
    inside: { cam: [-10.4, 1.7, 156.4], look: [-10.8, 1.75, 168], fov: 55 },
    timber: { cam: [2.2, 1.7, 155.5], look: [-0.8, 3.6, 166], fov: 58 },
    desk: { cam: [15.6, 1.75, 127.6], look: [21.4, 2, 124.6], fov: 55 },
    back: { cam: [3.4, 1.7, 184], look: [-3, 4, 130], fov: 55 },
    hundred: { cam: [12, 11.5, 122], look: [12.4, 0, 160], fov: 40 },
    east: { cam: [2, 1.7, 141], look: [21, 4.6, 152], fov: 62 },
  },
  gardens: {
    lane: { cam: [-134.6, 2.25, 0.4], look: [-170, 2.2, 0], fov: 52 },
    street: { cam: [-96, 2.1, 1.5], look: [-150, 5, 0], fov: 40 },
    gate: { cam: [-146.4, 1.9, 3.4], look: [-146.2, 2, -8], fov: 55 },
    garden: { cam: [-146.1, 1.75, -7.2], look: [-147, 2.4, -20], fov: 62 },
    second: { cam: [-141, 1.75, 6.4], look: [-149, 2, 19], fov: 62 },
    third: { cam: [-164, 1.75, 7], look: [-160, 2.4, 21], fov: 62 },
    alley: { cam: [-163, 2.0, 2.9], look: [-176, 2.6, -8], fov: 55 },
    registry: { cam: [-180, 1.75, 1.4], look: [-201, 5.6, 0], fov: 55 },
    desk: { cam: [-187.2, 1.75, 1.1], look: [-192, 2.4, -0.2], fov: 60 },
    side: { cam: [-187.8, 1.75, 10], look: [-200, 6, -1], fov: 60 },
    above: { cam: [-128, 26, 30], look: [-170, 0, 0], fov: 45 },
  },
};
const of = new URLSearchParams(globalThis.location?.search ?? '').get('of') ?? 'rehearsal';
export const ground = false;
export const views = VIEWS[of];

export default async function lab({ scene, materials, engine }) {
  scene.add(buildSkyline({ materials, engine }).group);
  const [x0, z0, x1, z1] = QUARTERS[of].box, near = (o) => { const x = o.matrix.elements[12], z = o.matrix.elements[14]; return x > x0 - 30 && x < x1 + 30 && z > z0 - 30 && z < z1 + 30; };
  const city = await buildCity({ scene, materials, engine, lots: near, places: near });
  await bakeLight({ scene, engine, areas: [{ x0: x0 - 1, z0: z0 - 1, x1: x1 + 1, z1: z1 + 1 }] });
  await engine.pipeline.prepare();
  return { update: city.update };
}
