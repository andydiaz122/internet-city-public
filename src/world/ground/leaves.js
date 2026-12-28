// Fallen leaves as instances, a chunk of street at a time. Every chunk is shuffled, so its first part is a thinner version
// of the whole, and distance only shortens the list; the shader shrinks those that are about to go.
import { Group, InstancedBufferAttribute, InstancedBufferGeometry, Matrix4, Mesh, Sphere, Vector3 } from 'three/webgpu';
import { ARM_IDS, seeded, streetFrame } from './layout.js';
import { leafShape, simpleLeafShape } from './leaves/shape.js';
import { squareLeaves, streetLeaves } from './leaves/scatter.js';
import { breeze, share } from './shaders/leaf.js';

const CHUNK = 16, NEAR = 15, SHADOWS = 26, LAST = 96; // metres

function chunkOf(leaves, frame, axis, materials, name) {
  const r = seeded(name), n = leaves.length, at = new Float32Array(n * 4), pose = new Float32Array(n * 4), look = new Float32Array(n * 4), tint = new Uint8Array(n * 4);
  const order = leaves.map((leaf) => [r(), leaf]).sort((a, b) => a[0] - b[0]);
  const p = new Vector3(), sphere = new Sphere(), points = new Map(), turn = Math.atan2(-frame.elements[2], frame.elements[0]);
  order.forEach(([, [, , l]], i) => {
    p.set(l.at[0], l.at[1], -l.at[2]).applyMatrix4(frame);
    at.set([p.x, p.y, p.z, l.at[3] + turn], i * 4);
    pose.set(l.pose, i * 4);
    look.set([l.look[0], (i + 0.5) / n, l.look[2] * axis.x, l.look[2] * axis.z], i * 4);
    tint.set(l.tint.map((v, k) => Math.round(255 * Math.min(1, k < 3 ? Math.sqrt(Math.max(0, v)) : v))), i * 4);
    const metre = `${Math.floor(p.x)} ${Math.floor(p.z)}`;
    if (!points.has(metre)) points.set(metre, p.clone()); // one for every square metre, so a leaf far from the others counts as well
  });
  sphere.setFromPoints([...points.values()]).radius += 1.5;
  const shared = { leafAt: new InstancedBufferAttribute(at, 4), leafPose: new InstancedBufferAttribute(pose, 4), leafLook: new InstancedBufferAttribute(look, 4), leafTint: new InstancedBufferAttribute(tint, 4, true) };
  const mesh = (shape, material) => {
    const g = new InstancedBufferGeometry();
    for (const key of ['position', 'normal', 'uv']) g.setAttribute(key, shape.attributes[key]);
    g.setIndex(shape.index);
    for (const [key, attribute] of Object.entries(shared)) g.setAttribute(key, attribute);
    g.instanceCount = n;
    g.boundingSphere = sphere;
    const m = new Mesh(g, materials.get(material));
    m.name = `ground:${material}:${name}`;
    m.matrixAutoUpdate = false;
    m.receiveShadow = true;
    m.castShadow = false;
    return m;
  };
  return { near: mesh(leafShape, 'ground_leaf'), far: mesh(simpleLeafShape, 'ground_leaf'), shadow: mesh(simpleLeafShape, 'ground_leaf_shadow'), count: n, sphere, points: [...points.values()] };
}

export function scatterLeaves({ materials, engine }) {
  const group = new Group(), chunks = [];
  group.name = 'fallen-leaves';
  for (const id of ARM_IDS) {
    const bins = new Map(), frame = streetFrame(id), axis = new Vector3(0, 0, -1).transformDirection(frame);
    for (const leaf of streetLeaves(id)) { const k = Math.floor(leaf[1] / CHUNK); if (!bins.has(k)) bins.set(k, []); bins.get(k).push(leaf); }
    for (const [k, leaves] of bins) chunks.push(chunkOf(leaves, frame, axis, materials, `${id}-${k}`));
  }
  const bins = [[], [], [], []];
  for (const leaf of squareLeaves()) bins[(leaf[0] > 0 ? 1 : 0) + (leaf[1] > 0 ? 2 : 0)].push(leaf);
  bins.forEach((leaves, k) => chunks.push(chunkOf(leaves, new Matrix4(), new Vector3(1, 0, 0), materials, `square-${k}`)));
  for (const c of chunks) { c.shadow.renderOrder = 3; group.add(c.near, c.far, c.shadow); }

  const eye = new Vector3();
  function arrange() {
    engine.camera.getWorldPosition(eye);
    for (const c of chunks) {
      let d = Infinity;
      if (eye.distanceTo(c.sphere.center) - c.sphere.radius < LAST) for (const p of c.points) d = Math.min(d, (p.x - eye.x) ** 2 + (p.z - eye.z) ** 2);
      d = Math.max(0, Math.sqrt(d) - Math.SQRT2); // a leaf may lie this much nearer than the one that stands for its square metre
      const n = Math.min(c.count, Math.ceil(c.count * share(d)));
      c.near.visible = d < NEAR; c.far.visible = d >= NEAR && d < LAST; c.shadow.visible = d < SHADOWS;
      c.near.geometry.instanceCount = c.far.geometry.instanceCount = c.shadow.geometry.instanceCount = n;
    }
  }
  arrange();
  return { group, update(dt, t) { breeze.before.value = breeze.now.value; breeze.now.value = t; arrange(); } };
}
