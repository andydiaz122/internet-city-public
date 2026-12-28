// A few leaves on their way down from every street tree. Where each one is follows from the time alone (see ginkgo_falling).
import { InstancedBufferGeometry, InstancedInterleavedBuffer, InterleavedBufferAttribute, Mesh, Sphere, Vector3 } from 'three/webgpu';
import { random } from '../../geometry/random.js';
import { Cards, v3 } from './cards.js';
import { dressOf } from './dress.js';

const PER_TREE = 9;

export function fallingLeaves(trees, materials) {
  const r = random('falling'), one = new Cards();
  one.leaf({ at: v3(0, 0, 0), heading: 0, size: 0.115, dry: 0, kind: 0, curl: 0.35 });
  const leaf = one.build(), g = new InstancedBufferGeometry();
  for (const key of ['position', 'normal', 'uv']) g.setAttribute(key, leaf.attributes[key]);
  g.setIndex(leaf.index);
  const loose = trees.filter((t) => !t.bed), data = new Float32Array(loose.length * PER_TREE * 8);
  loose.forEach(({ x, ground, z, facing, place }, i) => {
    const [ripe] = dressOf(place.matrix);
    for (let j = 0; j < PER_TREE; j++) data.set([x, ground, z, 1, Math.cos(facing), Math.sin(facing), r(), ripe], (i * PER_TREE + j) * 8);
  });
  const shared = new InstancedInterleavedBuffer(data, 8, 1);
  g.setAttribute('place', new InterleavedBufferAttribute(shared, 4, 0));
  g.setAttribute('turn', new InterleavedBufferAttribute(shared, 4, 4));
  g.instanceCount = loose.length * PER_TREE;
  g.boundingSphere = new Sphere(new Vector3(), 400);
  const mesh = new Mesh(g, materials.get('ginkgo_falling'));
  Object.assign(mesh, { name: 'falling leaves', frustumCulled: false, matrixAutoUpdate: false, castShadow: false, receiveShadow: true });
  mesh.userData.bake = false;
  return mesh;
}
