// The trees of the town. The one on the square has all the room it wants: wide, light, the sky shows through it. The others stand in the streets, behind
// the wall of South Lane and at the far ends. Drawn like the city's trees (world/trees/forest.js), with colours and sun of their own.
import { DynamicDrawUsage, Frustum, Group, InstancedBufferGeometry, InstancedInterleavedBuffer, InterleavedBufferAttribute, Matrix4, Mesh, Sphere, Vector3 } from 'three/webgpu';
import { SUN_DIRECTION } from '../../engine/sky.js';
import { breathe } from '../../world/trees/air.js';
import { leafGeometry } from '../../world/trees/leaves.js';
import { growTree } from '../../world/trees/skeleton.js';
import { standIns } from '../../world/trees/standins.js';
import { FADE, LEAVES, WOOD, share } from '../../world/trees/thinning.js';
import { woodGeometry } from '../../world/trees/wood.js';
import { PAVING, TREE } from '../plan.js';

const NUMBERS = 12; // per tree: place, turn and dress, as the leaves in materials/recipes/foliage.js want them

/** The big one: low wide limbs that reach halfway over the square, three leaders, and some of its leaves already on the ground. */
const OLD = {
  name: 'square', height: 12.6, clear: 3.3, trunk: 0.29, lean: 0.35, limbs: 30, rise: [0.08, 0.95], leaders: 3, arch: 0,
  reach: { street: 7.4, house: 6.2, along: 7.0 }, outline: [[0, 0.66], [0.2, 0.96], [0.46, 1], [0.76, 0.82], [1, 0.36]], fullness: 1, leaves: 0.95,
};
const TALL = {
  name: 'vase', height: 11.4, clear: 3.6, trunk: 0.18, lean: 0.15, limbs: 21, rise: [0.32, 0.95], leaders: 3, arch: 0,
  reach: { street: 4.6, house: 4.2, along: 4.4 }, outline: [[0, 0.44], [0.3, 0.84], [0.58, 1], [0.86, 0.88], [1, 0.4]], fullness: 0.9, leaves: 0.8,
};

/** ripe: how far the leaves have turned, .42 pale yellow, .58 gold, .74 amber, .88 orange red; spread: how much they differ; sun: height over its foot
 *  where the sun comes over the roofs. */
const KINDS = [
  { habit: OLD, seed: 'town-old', sprays: { size: 0.175, cards: 3.5 }, trees: [{ x: TREE.x, y: PAVING + 0.12, z: TREE.z, size: 1, turn: 0.6, ripe: 0.62, spread: 0.17, sun: -8 }] },
  {
    habit: TALL, seed: 'town-tall', trees: [
      { x: -27, z: 2.2, size: 0.82, turn: 1.2, ripe: 0.5, spread: 0.14, sun: 1 }, { x: -44.5, z: -1.6, size: 1.02, turn: 3.9, ripe: 0.78, spread: 0.2, sun: 0 }, { x: -50, z: 8.5, size: 1.0, turn: 5.2, ripe: 0.4, spread: 0.2, sun: 2 },
      { x: -7.2, z: 20.6, size: 0.92, turn: 2.4, ripe: 0.86, spread: 0.2, sun: 1 }, { x: 0.8, z: 42, size: 1.05, turn: 0.3, ripe: 0.55, spread: 0.18, sun: 0 }, { x: -5.6, z: 44, size: 1.1, turn: 4.4, ripe: 0.7, spread: 0.2, sun: 0 },
    ],
  },
];

function drawList(name, source, index, count, material, room, casts, order) {
  const g = new InstancedBufferGeometry(), data = new InstancedInterleavedBuffer(new Float32Array(room * NUMBERS), NUMBERS, 1);
  for (const [key, a] of Object.entries(source.attributes)) g.setAttribute(key, a);
  g.setIndex(index);
  g.setDrawRange(0, count);
  data.setUsage(DynamicDrawUsage);
  ['place', 'turn', 'dress'].forEach((key, i) => g.setAttribute(key, new InterleavedBufferAttribute(data, 4, i * 4)));
  g.instanceCount = 0;
  const mesh = new Mesh(g, material);
  Object.assign(mesh, { name, castShadow: casts, receiveShadow: true, frustumCulled: false, matrixAutoUpdate: false, renderOrder: order });
  return { mesh, count, fill(trees) { trees.forEach((t, i) => data.array.set(t.values, i * NUMBERS)); g.instanceCount = trees.length; mesh.visible = trees.length > 0; data.needsUpdate = true; } };
}

/** Which version of a tree is drawn at this distance. */
const levelAt = (starts, metres) => starts.reduce((level, from, i) => (metres >= from ? i : level), 0);

export function plantTrees({ materials, engine }) {
  const group = new Group(), leaf = materials.get('ginkgo_leaves'), bark = materials.get('ginkgo_bark'), eye = new Vector3(), frustum = new Frustum(), projection = new Matrix4(), ball = new Sphere();
  group.name = 'town trees';
  group.userData.bake = false;
  let triangles = 0;
  const kinds = KINDS.map(({ habit, seed, sprays, trees }) => {
    const grown = growTree(habit, seed), leaves = leafGeometry(grown, `${seed}-leaves`, sprays), { cards, flat } = leaves.userData, timbers = WOOD.map((_, level) => woodGeometry(grown, level));
    const standing = trees.map(({ x, y = PAVING - 0.02, z, size, turn, ripe, spread, sun }, i) => ({ x, y, z, size, values: [x, y, z, size, Math.cos(turn), Math.sin(turn), (i * 0.37 + 0.21) % 1, ripe, spread, sun, 0, 0] }));
    const foliage = LEAVES.map((from, level) => drawList(`town leaves ${habit.name} ${level}`, leaves, level ? flat : leaves.index, Math.min(cards, Math.ceil(cards * share(from) * (1 + FADE))) * (level ? 6 : 12), leaf, trees.length, true, 1 + level));
    const wood = timbers.map((g, level) => drawList(`town wood ${habit.name} ${level}`, g, g.index, g.index.count, bark, trees.length, true, 0));
    for (const l of [...foliage, ...wood]) group.add(l.mesh);
    triangles += (foliage[0].count + timbers[0].index.count) / 3;
    return { trees: standing, foliage, wood, leaves, last: timbers.at(-1), height: habit.height, wide: Math.max(habit.height * 0.62, habit.reach.street) };
  });

  function arrange(camera) {
    camera.updateMatrixWorld();
    eye.setFromMatrixPosition(camera.matrixWorld);
    frustum.setFromProjectionMatrix(projection.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse), camera.coordinateSystem, camera.reversedDepth);
    for (const { trees, foliage, wood, height, wide } of kinds) {
      const near = [...foliage, ...wood].map(() => []);
      for (const t of trees) {
        const middle = height * t.size * 0.55, fall = middle / SUN_DIRECTION.y, metres = Math.hypot(t.x - eye.x, t.z - eye.z);
        ball.center.set(t.x, t.y + middle, t.z);
        ball.radius = wide * t.size;
        const seen = frustum.intersectsSphere(ball);
        ball.center.addScaledVector(SUN_DIRECTION, -fall / 2);
        ball.radius += fall / 2;
        if (!seen && !frustum.intersectsSphere(ball)) continue;
        near[levelAt(LEAVES, metres)].push(t);
        near[LEAVES.length + levelAt(WOOD, metres)].push(t);
      }
      [...foliage, ...wood].forEach((list, i) => list.fill(near[i]));
    }
  }

  const footprint = (x, z, w, top) => ({ matrix: new Matrix4().makeTranslation(x, PAVING, z), w, d: w, top });
  return {
    group, triangles: Math.round(triangles),
    forLight: standIns(kinds.map(({ trees, leaves, last }) => ({ trees, leaves, wood: last })), materials),
    obstacles: [footprint(TREE.x, TREE.z, TREE.bed * 2, 0.5)], tall: [footprint(TREE.x, TREE.z, 0.6, 5)],
    update(dt, t) { const { camera } = engine; camera.updateMatrixWorld(); breathe(t, camera); arrange(camera); },
  };
}
