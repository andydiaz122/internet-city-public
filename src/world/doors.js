// Visited links are purple. When you have used a door, its blue step turns.
import { Mesh, MeshStandardNodeMaterial, PlaneGeometry, Matrix4 } from 'three/webgpu';
import { VISITED } from '../geometry/colour.js';

const marked = new Map();
let material = null;

/** @param door an entry of city.doors: { at: Matrix4 (threshold, on the paving), door: { width, step? } } */
export function markDoor(scene, door, visited = true) {
  const old = marked.get(door);
  if (!visited) { if (old) { scene.remove(old); marked.delete(door); } return; }
  if (old) return;
  material ||= Object.assign(new MeshStandardNodeMaterial({ color: VISITED, roughness: 0.6, emissive: VISITED, emissiveIntensity: 0.35 }), { polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  const step = door.door.step || { x: 0, y: 0.032, z: 0.25, width: 1.1, depth: 0.5 };
  const mesh = new Mesh(new PlaneGeometry(step.width + 0.004, step.depth + 0.004).rotateX(-Math.PI / 2), material);
  mesh.matrixAutoUpdate = false;
  mesh.matrix.multiplyMatrices(door.at, new Matrix4().makeTranslation(step.x, step.y + 0.002, step.z));
  mesh.receiveShadow = true;
  mesh.name = 'visited-step';
  scene.add(mesh);
  marked.set(door, mesh);
}
