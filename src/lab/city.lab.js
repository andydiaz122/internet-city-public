// The whole city, or one block of it: node tools/lab.mjs src/lab/city.lab.js [--query part=block]
import { bakeLight } from '../engine/light.js';
import { buildCity } from '../world/city.js';

export const ground = false;
export const views = {
  arrival: { cam: [0, 1.75, 15], look: [0, 4.2, -30], fov: 50 },
  bikeshop: { cam: [11, 1.7, -9], look: [16.8, 2.4, -23], fov: 50 },
  timeline: { cam: [2.5, 1.7, -30], look: [-1, 3, -70], fov: 50 },
  sidewalk: { cam: [8.2, 1.7, -36], look: [7.6, 2.0, -60], fov: 50 },
  facade: { cam: [-3, 1.7, -44], look: [10, 6, -48], fov: 50 },
  high: { cam: [-6, 24, 18], look: [4, 3, -40], fov: 50 },
};

export default async function lab({ scene, materials, engine, query }) {
  const block = query.get('part') === 'block';
  const near = (x, z) => Math.abs(x) < 40 && z < 30 && z > -75;
  const inside = (o) => near(o.matrix.elements[12], o.matrix.elements[14]);
  const t0 = performance.now();
  const city = await buildCity({ scene, materials, engine, lots: block ? inside : undefined, places: block ? inside : undefined });
  console.log(`built in ${Math.round(performance.now() - t0)} ms, ${city.group.children.reduce((n, c) => n + (c.children.length || 1), 0)} meshes, ${city.doors.length} doors, ${city.pages.length} pages`);
  await bakeLight({ scene, engine }); // without it the shade is flat
  await engine.pipeline.prepare();
  return { update: city.update };
}
