// What stands on the street, side by side: node tools/lab.mjs src/world/furniture.lab.js --sheet
import { Vector3 } from 'three/webgpu';
import { Batch } from '../geometry/batch.js';
import { random } from '../geometry/random.js';
import { createSigns } from '../materials/signs.js';
import { sleepingCat } from './furniture/cat.js';
import { buildFurniture } from './furniture.js';
import { facing } from './plan.js';

const SOUTH = new Vector3(0, 0, 1), at = (kind, x, z, more = {}) => ({ kind, matrix: facing(new Vector3(x, 0, z), more.towards || SOUTH), seed: `${kind} ${x} ${z}`, ...more });
const CARS = ['hatch', 'wagon', 'saloon'], AGES = [10, 77, 113]; // metres up The Timeline
const places = [
  ...AGES.map((s, i) => at('panel', -2.4 + i * 2.4, 0, { arm: 'timeline', s, side: 1 })),
  ...CARS.map((body, i) => at('vehicle', 12 + i * 2.6, 0, { model: 'car', body, paint: ['#a4a8aa', '#1f2b40', '#dcdcd6'][i] })),
  at('bikes', 30, 0, { arm: 'org', side: 1 }),
];
export const views = {
  cases: { cam: [1.4, 1.65, 6.4], look: [0, 1.55, 0], fov: 46 },
  case_now: { cam: [-3.4, 1.65, 2.6], look: [-2.4, 1.75, 0], fov: 62 },
  case_first: { cam: [3.7, 1.65, 2.7], look: [2.4, 1.75, 0], fov: 62 },
  cars: { cam: [11, 1.65, 7], look: [14.8, 0.7, 0], fov: 46 },
  cars_behind: { cam: [19.6, 1.65, -6.6], look: [15, 0.7, 0], fov: 46 },
  saloon: { cam: [21.6, 1.5, 2.4], look: [17.2, 0.75, -0.2], fov: 46 },
  bikes: { cam: [28.4, 1.6, 3.4], look: [30, 0.55, 0], fov: 46 },
  cats: { cam: [40, 1.5, 1.5], look: [40, 0.95, 0], fov: 40 },
};
export default async function lab({ scene, materials, engine }) {
  const signs = createSigns(materials), ctx = { materials, signs, engine }, batch = new Batch();
  buildFurniture(batch, places, ctx);
  ['ginger', 'grey', 'tuxedo'].forEach((coat, i) => sleepingCat(batch, ctx, random(coat), { x: 39.4 + i * 0.6, y: 0.85, coat }));
  scene.add(batch.build(materials));
  signs.finish();
}
