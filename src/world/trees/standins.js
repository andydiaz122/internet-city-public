// What the light bake sees of the trees. It walks the scene and does not know our way of drawing many trees at once, so
// it gets plain instanced copies: stem, limbs and a thinned crown. They are in no layer, so nothing ever draws them.
import { BufferAttribute, BufferGeometry, Group, InstancedMesh, Matrix4, Quaternion, Vector3 } from 'three/webgpu';

const CROWN = 0.16; // share of the sprays that stands for the whole crown, made bigger to cover the same area

function crown(leaves) {
  const { position, foot } = leaves.attributes, cards = Math.floor(leaves.userData.cards * CROWN), grown = 1 / Math.sqrt(CROWN);
  const P = new Float32Array(cards * 12), I = new Uint32Array(cards * 6);
  for (let i = 0; i < cards; i++) {
    [0, 2, 5, 3].forEach((corner, j) => { // the outer corners of a card, its fold does not matter here
      const v = i * 6 + corner, k = (i * 4 + j) * 3;
      P[k] = foot.getX(v) + position.getX(v) * grown;
      P[k + 1] = foot.getY(v) + position.getY(v) * grown;
      P[k + 2] = foot.getZ(v) + position.getZ(v) * grown;
    });
    I.set([0, 1, 2, 0, 2, 3].map((c) => c + i * 4), i * 6);
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(P, 3));
  g.setIndex(new BufferAttribute(I, 1));
  return g;
}

/** shapes: [{ trees, leaves, wood }], with the geometry all trees of that shape share. */
export function standIns(shapes, materials) {
  const group = new Group(), matrix = new Matrix4(), turn = new Quaternion(), up = new Vector3(0, 1, 0);
  group.name = 'trees for the light bake';
  for (const { trees, leaves, wood } of shapes) {
    for (const [geometry, material] of [[crown(leaves), 'ginkgo_leaves'], [wood, 'ginkgo_bark']]) {
      const mesh = new InstancedMesh(geometry, materials.get(material), trees.length);
      trees.forEach(({ values: [x, y, z, size, c, s] }, i) => mesh.setMatrixAt(i, matrix.compose(new Vector3(x, y, z), turn.setFromAxisAngle(up, Math.atan2(s, c)), new Vector3(size, size, size))));
      mesh.layers.disableAll();
      Object.assign(mesh, { castShadow: false, receiveShadow: false });
      group.add(mesh);
    }
  }
  return group;
}
