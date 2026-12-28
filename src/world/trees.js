// Street trees with their pits, the round beds on the square, and leaves on their way down.
import { Group } from 'three/webgpu';
import { Batch } from '../geometry/batch.js';
import { random } from '../geometry/random.js';
import { breathe } from './trees/air.js';
import { fallingLeaves } from './trees/falling.js';
import { createForest } from './trees/forest.js';
import { HABITS } from './trees/habits.js';
import { BED, PIT, addBed, addPit } from './trees/pits.js';

const SHAPES = HABITS.map((habit) => ({ habit, seed: `ginkgo-${habit.name}` }));
const FREE_STANDING = [0, 5]; // shapes that look right from all sides
const BARE = SHAPES.length - 1;

/** @param places [{matrix, seed, size, bed, arm}]
 *  @returns {{group:Group, update:(dt:number,t:number)=>void, obstacles:{matrix:Matrix4,w:number,d:number}[]}} */
export function buildTrees(places, ctx) {
  const { materials } = ctx, camera = ctx.engine.camera;
  let last = -1;
  const trees = places.map((p) => {
    const r = random(p.seed), e = p.matrix.elements, size = p.size || 1;
    let shape = p.bed ? r.pick(FREE_STANDING) : r.int(0, BARE - 1);
    if (shape === last) shape = (shape + r.int(1, BARE - 1)) % BARE;
    if (!p.bed && last !== BARE && r.chance(0.09)) shape = BARE;
    last = shape;
    // A little turning is all a crown allows that is short on the house side; free-standing ones may face anywhere.
    const facing = Math.atan2(e[8], e[10]), angle = facing + (p.bed ? r.range(-3.1, 3.1) : r.range(-0.45, 0.45));
    const green = r.chance(0.16) ? r.range(0.45, 0.85) : r.range(0, 0.22);
    const x = e[12], y = e[13] + (p.bed ? BED.soil + 0.03 : p.wild ? 0 : 0.05), z = e[14];
    return { place: p, bed: p.bed, shape, size, x, y, z, ground: e[13], facing, green, values: [x, y, z, size, Math.cos(angle), Math.sin(angle), r(), green] };
  });
  const forest = createForest(SHAPES, trees, materials);
  const group = new Group();
  group.name = 'trees';
  group.add(forest.group, forest.forLight, fallingLeaves(trees, materials));

  const chunks = new Map();
  for (const t of trees) {
    if (t.place.wild) continue; // it stands in the grass
    const arm = t.place.arm || 'row';
    if (!chunks.has(arm)) chunks.set(arm, { low: new Batch(), high: new Batch() });
    const { low, high } = chunks.get(arm), o = { trunk: HABITS[t.shape].trunk * t.size * 1.3, green: t.green, shed: t.shape === BARE ? 3.5 : 1 };
    (t.bed ? addBed : addPit)(low.at(t.place.matrix), high.at(t.place.matrix), random(`${t.place.seed}-pit`), o);
  }
  for (const [arm, { low, high }] of chunks) group.add(low.build(materials, { name: `pits:${arm}:low`, castShadow: false }), high.build(materials, { name: `pits:${arm}` }));

  return {
    group,
    obstacles: trees.map(({ place, bed }) => { const [w, d] = place.wild ? [0.7, 0.7] : bed ? [BED.radius * 2, BED.radius * 2] : [PIT.length, PIT.depth]; return { matrix: place.matrix, w, d }; }), // nobody walks over the plants
    update(dt, t) {
      camera.updateMatrixWorld();
      breathe(t, camera);
      forest.arrange(camera);
    },
  };
}
