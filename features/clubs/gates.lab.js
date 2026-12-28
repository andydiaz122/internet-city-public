// The six gates as they look when six clubs have been founded: node tools/lab.mjs features/clubs/gates.lab.js --sheet
import { bakeLight } from '../../src/engine/light.js';
import { buildCity } from '../../src/world/city.js';
import { GARDENS } from '../../src/world/quarters/plan.js';
import { createGates } from './gates.js';

const [x0, z0, x1, z1] = GARDENS.box;
const RULES = ['Tell us about a night on which you looked up.', 'Come when you have nothing to say.', 'One book that you have read twice.', 'Be on time once.', 'Know one bird by its voice.', 'Somebody inside opens for you.'];
export const ground = false;
export const views = Object.fromEntries(GARDENS.plots.flatMap(({ id, gate, side }) => {
  const from = gate.x - side * 1.2;
  return [[`plate ${id.slice(7)}`, { cam: [from - side * 0.5, 1.75, side * 2.2], look: [from + side * 0.12, 1.72, side * 4.4], fov: 42 }]];
}));

export default async function lab({ scene, materials, engine }) {
  const near = (o) => { const x = o.matrix.elements[12], z = o.matrix.elements[14]; return x > x0 - 10 && x < x1 + 10 && z > z0 - 10 && z < z1 + 10; };
  const city = await buildCity({ scene, materials, engine, lots: near, places: near }), gates = createGates({ materials, ways: { add: () => () => {} }, calm: () => true });
  RULES.forEach((text, i) => gates.set(i + 1, { title: `Club ${i + 1}`, text, foot: 'You are invited', free: false, open: i % 2 > 0, lit: i !== 3, club: true }, { quick: true }));
  scene.add(gates.group);
  await bakeLight({ scene, engine, areas: [{ x0: x0 - 1, z0: z0 - 1, x1: x1 + 1, z1: z1 + 1 }] });
  await engine.pipeline.prepare();
  return { update: (...o) => { city.update?.(...o); gates.update(1); } };
}
