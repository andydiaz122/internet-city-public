// A thousand small figures, for a goal that fewer than one in a hundred reach. Pieces of a game, not people: they have no faces and take no steps.
import { Color, Group, InstancedMesh, Matrix4 } from 'three/webgpu';
import { MeshStandardNodeMaterial } from 'three/webgpu';
import { turned } from '../../../src/geometry/shapes.js';

const SHAPE = [[0, 0], [0.105, 0], [0.105, 0.03], [0.075, 0.09], [0.06, 0.36], [0.085, 0.44], [0.04, 0.49], [0.068, 0.53], [0.08, 0.59], [0.062, 0.65], [0, 0.675]];

export function createSmall({ count = 1000 } = {}) {
  const group = new Group(), material = new MeshStandardNodeMaterial({ roughness: 0.6 }), mesh = new InstancedMesh(turned(SHAPE, 10), material, count), at = new Matrix4(), paint = new Color(), shown = new Array(count).fill('');
  mesh.castShadow = mesh.receiveShadow = true;
  mesh.frustumCulled = false;
  group.add(mesh);
  return {
    group, count,
    show(list) {
      list.forEach((p, i) => {
        mesh.setMatrixAt(i, at.makeTranslation(p.x, p.y, p.z));
        if (shown[i] === p.colour) return;
        shown[i] = p.colour;
        mesh.setColorAt(i, paint.set(p.colour).multiplyScalar(0.82 + 0.36 * ((i * 0.618) % 1))); // no two beside each other quite alike, or a row looks like a fence
        mesh.instanceColor.needsUpdate = true;
      });
      mesh.instanceMatrix.needsUpdate = true;
    },
  };
}
