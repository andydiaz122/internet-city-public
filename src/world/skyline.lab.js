// The city behind the city: node tools/lab.mjs src/world/skyline.lab.js --sheet   (--query bare=1 without our own streets)
import { buildCity } from './city.js';
import { buildSkyline } from './skyline.js';

export const ground = false;
export const views = {
  north: { cam: [0, 1.75, 15], look: [0, 6, -40], fov: 47 },
  east: { cam: [-10, 1.75, 0], look: [40, 7, 0], fov: 47 },
  south: { cam: [0, 1.75, -10], look: [0, 6, 40], fov: 47 },
  west: { cam: [10, 1.75, 0], look: [-40, 7, 0], fov: 47 },
  gap: { cam: [1, 1.7, -78], look: [16, 5, -84], fov: 55 },
  above: { cam: [-60, 70, 90], look: [10, 10, -60], fov: 45 },
};
export default async function lab({ scene, materials, engine, query }) {
  const t0 = performance.now(), { group } = buildSkyline({ materials, engine });
  scene.add(group);
  console.log(`skyline in ${Math.round(performance.now() - t0)} ms`);
  if (!query.get('bare')) return { update: (await buildCity({ scene, materials, engine })).update };
  return {};
}
