// Street trees and plants, staged on a piece of street: node tools/lab.mjs src/lab/trees.lab.js --sheet
import { Box3, Matrix4, Vector3 } from 'three/webgpu';
import { Batch } from '../geometry/batch.js';
import { box } from '../geometry/shapes.js';
import { linear } from '../geometry/colour.js';
import { facing } from '../world/plan.js';
import { addPlants } from '../world/plants.js';
import { buildTrees } from '../world/trees.js';

export const ground = false;
export const views = {
  walk: { cam: [8.4, 1.7, 14], look: [5.6, 3.6, -14], fov: 50 },
  middle: { cam: [0.6, 1.7, 16], look: [0, 4.4, -14], fov: 50 },
  sun: { cam: [3.5, 1.7, -7], look: [8, 7.5, 6], fov: 50 },
  across: { cam: [-9.2, 1.7, 4], look: [6.75, 5.6, 4], fov: 62 },
  far: { cam: [2, 1.7, 46], look: [2, 5, 0], fov: 40 },
  pit: { cam: [8.7, 1.55, 2.1], look: [6.7, 0.35, -0.1], fov: 50 },
  garden: { cam: [7.75, 1.55, 25.2], look: [9.9, 0.95, 20.6], fov: 55 },
  bed: { cam: [56.4, 1.6, 4.4], look: [60, 1.25, 0], fov: 50 },
};
const WALLS = ['brick_red', 'limestone', 'brick_painted', 'brownstone', 'brick_red', 'stucco', 'brick', 'limestone', 'brick_red', 'brownstone', 'stucco', 'brick_red'];

function street(b, length) {
  b.add('asphalt', box(10.8, 0.1, length), { y: -0.05, z: -length / 2 + 40 });
  for (const side of [-1, 1]) {
    b.add('granite', box(0.3, 0.3, length, { bevel: 0.02 }), { x: side * 5.55, z: -length / 2 + 40 });
    b.add('sidewalk', box(4.3, 0.3, length), { x: side * 7.85, z: -length / 2 + 40 });
    WALLS.forEach((name, i) => {
      const h = 12 + ((i * 7) % 5) * 1.6, z = 40 - i * 12.5;
      b.add(name, box(8, h, 12.5, { base: true }), { x: side * 14, z: z - 6.2, tint: { brick_painted: linear('#5b6a5e'), stucco: linear('#c9b79c'), brick: linear('#8a4a35') }[name] });
      for (let w = 0; w < 4; w++) for (let f = 0; f < 4; f++) if (side < 0 || i !== 2 || w > 1) b.add('window_glass', box(0.1, 1.8, 1.1), { x: side * 9.98, y: 2 + f * 3.1, z: z - 1.8 - w * 3 });
    });
  }
}

/** Every kind of plant along the sunny wall between z = 27 and z = 13. */
function garden(b) {
  const wall = { x: 9.86, ry: -Math.PI / 2 };
  ['mums', 'greens', 'asters', 'kale', 'heather', 'mums'].forEach((plant, i) => addPlants(b, { kind: 'windowbox', length: 1.15, height: 0.4, seed: `box${i}`, plant: i < 5 ? plant : null, brackets: true, ...wall, y: 0.9 + (i > 3 ? 3.1 : 0), z: [22.7, 19.7, 16.7, 25.7, 22.7, 19.7][i] }));
  ['box', 'mums', 'conifer', 'burgundy', 'asters', 'grass', 'laurel', 'fern', 'mums'].forEach((plant, i) => addPlants(b, { kind: 'pot', plant, seed: `pot${i}`, size: 0.62 + (i % 3) * 0.12, x: 9.55 - (i % 2) * 0.12, y: 0.15, z: 24.4 - i * 0.92 }));
  addPlants(b, { kind: 'planter', length: 1.6, seed: 'street', x: 6.3, y: 0.15, z: 20, ry: -Math.PI / 2 });
  addPlants(b, { kind: 'planter', length: 1.2, seed: 'street2', plant: 'mums', x: 6.3, y: 0.15, z: 12, ry: -Math.PI / 2 });
  addPlants(b, { kind: 'hedge', length: 2.2, height: 0.75, seed: 'hedge', x: 9.6, y: 0.15, z: 14.4, ry: -Math.PI / 2 });
  addPlants(b, { kind: 'ivy', width: 4.4, height: 8.5, seed: 'vine', x: 9.99, y: 0.15, z: 11.6, ry: -Math.PI / 2 });
  addPlants(b, { kind: 'ivy', width: 2, height: 4, seed: 'evergreen3', x: 9.99, y: 0.15, z: 28.6, ry: -Math.PI / 2 });
}

/** Triangles of one piece of each kind, without what it hands to other materials' batches. */
function perPiece() {
  const sum = (options) => { const b = new Batch(); addPlants(b, options); let n = 0; b.parts.forEach((list) => { for (const p of list) n += p.geometry.index.count / 3; }); return n; };
  const worst = (options, plants) => Math.max(...plants.flatMap((plant) => [0, 1, 2, 3, 4, 5].map((i) => sum({ seed: `n${i}`, plant, ...options }))));
  const box = ['greens', 'mums', 'asters', 'kale', 'heather'];
  return {
    windowbox: worst({ kind: 'windowbox', length: 1.15 }, box), withBrackets: worst({ kind: 'windowbox', length: 1.15, brackets: true }, box),
    pot: worst({ kind: 'pot' }, ['box', 'mums', 'laurel', 'conifer', 'grass', 'burgundy', 'asters', 'fern']), planter: worst({ kind: 'planter', length: 1.6 }, box.filter((p) => p !== 'kale')),
    hedge: worst({ kind: 'hedge', length: 2.2, height: 0.75 }, [null]), ivy: worst({ kind: 'ivy', width: 2, height: 4 }, [null]), creeper: worst({ kind: 'ivy', width: 4.4, height: 8.5 }, [null]),
  };
}

export default async function lab({ scene, materials, engine, query }) {
  const b = new Batch();
  street(b, 150);
  b.add('brick_paving', box(24, 0.1, 24), { x: 60, y: 0.1 });
  scene.add(b.build(materials, { name: 'stage' }));
  const greens = new Batch();
  garden(greens);
  scene.add(greens.build(materials, { name: 'garden' }));

  const places = [{ kind: 'tree', matrix: new Matrix4().makeTranslation(60, 0.15, 0), seed: 'square', size: 1.12, bed: true, arm: 'square' }];
  for (const side of [1, -1]) for (let z = 32; z > -105; z -= 8) places.push({ kind: 'tree', arm: `side${side}`, matrix: facing(new Vector3(side * 6.75, 0.15, z), new Vector3(-side, 0, 0)), seed: `lab-${side}-${z}`, size: 0.88 + ((z * 13 + side * 5 + 400) % 26) / 100 });
  const trees = buildTrees(places, { materials, engine });
  if (!query.has('empty')) scene.add(trees.group); // --perf --query empty=1 shows what the street costs without them
  if (query.has('count')) {
    const count = {}, levels = {};
    greens.parts.forEach((list, name) => { count[name] = list.reduce((n, p) => n + p.geometry.index.count / 3, 0); });
    trees.group.traverse((m) => {
      const [part, shape, level] = m.name.split(':');
      if (m.isMesh && /^(leaves|wood)$/.test(part)) ((levels[shape] ||= { leaves: [], wood: [] })[part])[level] = Math.min(m.geometry.drawRange.count, m.geometry.index.count) / 3;
    });
    console.log(`garden ${JSON.stringify(count)}`);
    console.log(`one of each, the largest variant: ${JSON.stringify(perPiece())}`);
    console.log(`triangles near to far: ${Object.entries(levels).map(([shape, { leaves, wood }]) => `${shape} ${leaves.join(' ')} + ${wood.join(' ')}`).join(', ')}`);
  }
  if (query.has('bake') && engine.sky.bounce) {
    const { bakeLight } = await import('../engine/light.js');
    console.log(`light ${JSON.stringify(await bakeLight({ scene, engine, bounds: new Box3(new Vector3(-12, 0, -70), new Vector3(12, 24, 42)) })).slice(0, 380)}`);
  }
  const still = query.has('still'), counting = query.has('count');
  let frames = 0;
  return { update(dt, t) {
    trees.update(dt, still ? 4 : t);
    if (!counting || ++frames % 60) return;
    const sum = { leaves: 0, wood: 0, rest: 0, draws: 0 };
    trees.group.traverse((m) => {
      if (!m.isMesh) return;
      const g = m.geometry, copies = g.isInstancedBufferGeometry ? g.instanceCount : 1;
      if (!copies) return;
      const n = (Math.min(g.drawRange.count, g.index.count) / 3) * copies;
      sum[m.name.startsWith('leaves') ? 'leaves' : m.name.startsWith('wood') ? 'wood' : 'rest'] += n;
      sum.draws++;
    });
    console.log(`on screen ${JSON.stringify(sum)}`);
  } };
}
