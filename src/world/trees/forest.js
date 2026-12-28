// Draws all street trees. Every frame each tree is put in the list its distance asks for. What the camera cannot see
// comes at the end of a list and is only drawn into the shadow map, and only if its shadow can reach the picture.
import { DynamicDrawUsage, Frustum, Group, InstancedBufferGeometry, InstancedInterleavedBuffer, InterleavedBufferAttribute, Matrix4, Mesh, Sphere, Vector3 } from 'three/webgpu';
import { SUN_DIRECTION } from '../../engine/sky.js';
import { dressOf, sunrise } from './dress.js';
import { FREE } from './habits.js';
import { leafGeometry } from './leaves.js';
import { standIns } from './standins.js';
import { FADE, LEAVES, WOOD, share } from './thinning.js';
import { woodGeometry } from './wood.js';
import { growTree } from './skeleton.js';

const SHADOW_WOOD = 2; // closer trees cast the shadow of this simpler wood: nobody can tell
const FINE = { size: 0.158, cards: 2.7 }; // sprays of the trees on the square, small ones and many
const NUMBERS = 12; // per tree: place, turn and dress, see the leaves in materials/recipes/foliage.js

/** A tree with the colours of its street, and with the height at which the sun comes over the houses at its foot and 4 m further toward the street. */
function dressed(t) {
  const [x, y, z, size, c, s, phase] = t.values, [ripe, spread] = dressOf(t.place.matrix), here = sunrise(x, z), there = sunrise(x + s * 4, z + c * 4);
  return { ...t, values: [x, y, z, size, c, s, phase, ripe, spread, here - y, Math.max(-4, Math.min(4, (there - here) / 4)), 0], distance: 0, seen: false, casting: false };
}

/** One draw: a geometry shared with other lists, and its own trees: those between `from` and `to` metres away.
 *  Its shadow pass also takes the closer ones, down to `castFrom`. */
function drawList(name, source, index, indexCount, material, room, { from, to, castFrom = from, casts = true, order = 0 }) {
  const g = new InstancedBufferGeometry();
  for (const [key, a] of Object.entries(source.attributes)) g.setAttribute(key, a);
  g.setIndex(index);
  g.setDrawRange(0, indexCount);
  const data = new InstancedInterleavedBuffer(new Float32Array(room * NUMBERS), NUMBERS, 1);
  data.setUsage(DynamicDrawUsage);
  g.setAttribute('place', new InterleavedBufferAttribute(data, 4, 0));
  g.setAttribute('turn', new InterleavedBufferAttribute(data, 4, 4));
  g.setAttribute('dress', new InterleavedBufferAttribute(data, 4, 8));
  g.instanceCount = 0;
  const mesh = new Mesh(g, material);
  Object.assign(mesh, { name, castShadow: casts, receiveShadow: true, frustumCulled: false, matrixAutoUpdate: false, renderOrder: order });
  let seen = 0, all = 0;
  mesh.onBeforeShadow = () => { g.instanceCount = all; };
  mesh.onAfterShadow = () => { g.instanceCount = seen; };
  return {
    mesh,
    /** trees: nearest first, with `distance`, `seen` and `casting` up to date */
    fill(trees) {
      all = 0;
      for (const t of trees) if (t.seen && t.distance >= from && t.distance < to) data.array.set(t.values, all++ * NUMBERS);
      seen = all;
      if (casts) for (const t of trees) if (t.distance < to && (t.seen ? t.distance >= castFrom && t.distance < from : t.casting && t.distance >= castFrom)) data.array.set(t.values, all++ * NUMBERS);
      g.instanceCount = seen;
      mesh.visible = all > 0; // an empty list costs three as much as a full one
      data.needsUpdate = true;
    },
  };
}

export function createForest(shapes, places, materials) {
  const group = new Group();
  group.name = 'trees';
  group.userData.bake = false; // see standins.js
  const bark = materials.get('ginkgo_bark'), leaf = materials.get('ginkgo_leaves');
  const kinds = [...shapes, { habit: FREE, seed: `ginkgo-${FREE.name}`, sprays: FINE }].map(({ habit, seed, sprays }, k) => {
    const trees = places.filter((t) => (t.bed ? shapes.length : t.shape) === k).map(dressed);
    if (!trees.length) return null;
    const grown = growTree(habit, seed), leaves = leafGeometry(grown, `${seed}-leaves`, sprays), { cards, flat } = leaves.userData;
    const timbers = WOOD.map((_, level) => woodGeometry(grown, level)), range = (starts, level) => ({ from: starts[level], to: starts[level + 1] ?? Infinity });
    const lists = [
      ...LEAVES.map((from, level) => {
        const count = Math.min(cards, Math.ceil(cards * share(from) * (1 + FADE)));
        return drawList(`leaves:${habit.name}:${level}`, leaves, level ? flat : leaves.index, count * (level ? 6 : 12), leaf, trees.length, { ...range(LEAVES, level), order: 1 + level }); // after everything solid and near ones first: hidden leaves cost nothing then
      }),
      ...timbers.map((g, level) => drawList(`wood:${habit.name}:${level}`, g, g.index, g.index.count, bark, trees.length, { ...range(WOOD, level), casts: level >= SHADOW_WOOD, castFrom: level === SHADOW_WOOD ? 0 : WOOD[level] })),
    ];
    lists.forEach((l) => group.add(l.mesh));
    return { trees, lists, height: habit.height, wide: Math.max(habit.height * 0.62, Math.hypot(habit.reach.street, habit.height * 0.3)), leaves, wood: timbers.at(-1) };
  }).filter(Boolean);

  const frustum = new Frustum(), projection = new Matrix4(), ball = new Sphere(), eye = new Vector3();
  function arrange(camera) {
    camera.updateMatrixWorld();
    eye.setFromMatrixPosition(camera.matrixWorld);
    frustum.setFromProjectionMatrix(projection.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse), camera.coordinateSystem, camera.reversedDepth);
    for (const { trees, lists, height, wide } of kinds) {
      for (const t of trees) {
        const middle = height * t.size * 0.55, fall = middle / SUN_DIRECTION.y; // how far its shadow falls
        t.distance = Math.hypot(t.x - eye.x, t.z - eye.z);
        ball.center.set(t.x, t.y + middle, t.z);
        ball.radius = wide * t.size;
        t.seen = frustum.intersectsSphere(ball);
        ball.center.addScaledVector(SUN_DIRECTION, -fall / 2);
        ball.radius += fall / 2;
        t.casting = t.seen || frustum.intersectsSphere(ball);
      }
      trees.sort((a, b) => a.distance - b.distance);
      for (const list of lists) list.fill(trees);
    }
  }
  return { group, arrange, forLight: standIns(kinds, materials) };
}
