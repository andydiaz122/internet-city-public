// The ground on its own: roadway, kerbs, sidewalks, the square, drains, covers, inlays and leaves, with plain blocks
// standing in for the houses and trees so the light falls the way it does in the street.
//   --query part=sheets   the baked textures on boards
//   --query part=street   the same views between the real houses, trees and lamps, as far as they are finished
//   --query bake=1        with the bounce light worked out for the scene; goes with part=street as 'part=street&bake=1'
import { CylinderGeometry, Frustum, IcosahedronGeometry, InstancedMesh, Matrix4, Mesh, MeshBasicNodeMaterial, MeshStandardNodeMaterial, PlaneGeometry } from 'three/webgpu';
import { texture, uv, vec4 } from 'three/tsl';
import { bakeLight } from '../engine/light.js';
import { Batch } from '../geometry/batch.js';
import { box } from '../geometry/shapes.js';
import { buildCity } from '../world/city.js';
import { buildGround } from '../world/ground.js';
import { sheets } from '../world/ground/shaders/sheets.js';
import { LOTS, totalHeight } from '../world/plan.js';
import { PLACES } from '../world/placement.js';

export const ground = false;
export const views = {
  walk: { cam: [8.3, 1.8, -29], look: [6.1, 0.3, -40], fov: 50 },
  gutter: { cam: [3.55, 1.3, -31.1], look: [5.55, 0.05, -29.2], fov: 48 },
  across: { cam: [-6.9, 1.75, -47.3], look: [6, -0.5, -46.1], fov: 50 },
  crossing: { cam: [-2.4, 1.8, -19.5], look: [1.4, 0, -29], fov: 50 },
  square: { cam: [0, 1.75, 15], look: [0, 0.6, -10], fov: 50 },
  cover: { cam: [-2.3, 1.45, -29.3], look: [-1.05, 0, -30.45], fov: 45 },
  year: { cam: [8.45, 1.6, -28.4], look: [8.4, 0.1, -30.2], fov: 45 },
  far: { cam: [1.5, 1.7, -72], look: [0, 0.4, -23], fov: 30 },
};

function boards(scene) {
  const names = ['grain', 'relief', 'setts', 'settsRelief', 'arcs', 'arcsRelief', 'cracks', 'gravel'];
  names.forEach((name, i) => {
    const m = new MeshBasicNodeMaterial(), c = texture(sheets[name].texture, uv());
    m.colorNode = name.includes('elief') ? vec4(c.rgb, 1) : vec4(c.rgb.mul(c.rgb), 1);
    const board = new Mesh(new PlaneGeometry(1.9, 1.9), m);
    board.position.set((i % 4) * 2 - 3, 3 - Math.floor(i / 4) * 2, 0);
    scene.add(board);
  });
}

export default async function lab({ scene, materials, engine, query, camera }) {
  const bake = async () => {
    if (!query.has('bake')) return;
    const { looks, ...numbers } = await bakeLight({ scene, engine });
    console.log(`light ${JSON.stringify(numbers)}`);
    for (const [m, look] of looks) if (/^ground_/.test(m.name)) console.log(`${m.name} ${look ? look.colour.map((c) => c.toFixed(3)).join(' ') : 'lets light through'}`);
  };
  if (query.get('part') === 'street') {
    const near = (o) => { const e = o.matrix.elements; return Math.abs(e[12]) < 40 && e[14] < 30 && e[14] > -75; };
    const city = await buildCity({ scene, materials, engine, lots: near, places: near });
    await bake();
    return { update: city.update };
  }
  const batch = new Batch(), t0 = performance.now();
  const floor = buildGround(batch, { materials, engine });
  console.log(`ground built in ${Math.round(performance.now() - t0)} ms`);
  if (query.get('part') === 'sheets') { boards(scene); return {}; }
  if (floor.group) scene.add(floor.group);
  scene.add(batch.build(materials, { castShadow: false, name: 'ground' }));
  const kinds = {};
  floor.group.traverse((o) => { if (o.isMesh && !o.geometry.isInstancedBufferGeometry) { const k = o.name.replace(/^ground:/, ''); kinds[k] = (kinds[k] || 0) + (o.geometry.index || o.geometry.attributes.position).count / 3; } });
  console.log(`triangles: ${Object.entries(kinds).map(([k, n]) => `${k} ${Math.round(n)}`).join(', ')}, together ${Math.round(Object.values(kinds).reduce((a, b) => a + b, 0))}`);
  /** What of the ground is in the picture right now: static triangles, leaves and their shadows, meshes. */
  window.__groundOnScreen = () => {
    const frustum = new Frustum().setFromProjectionMatrix(new Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)), sum = { still: 0, leaves: 0, meshes: 0 };
    floor.group.traverse((o) => {
      if (!o.isMesh || !o.visible || !frustum.intersectsObject(o)) return;
      const n = (o.geometry.index || o.geometry.attributes.position).count / 3;
      if (o.geometry.isInstancedBufferGeometry) sum.leaves += n * o.geometry.instanceCount; else sum.still += n;
      sum.meshes++;
    });
    return sum;
  };

  const houses = new Batch();
  for (const lot of LOTS) if (lot.spec) houses.at(lot.matrix).add('brick', box(lot.width, totalHeight(lot.spec), 12, { base: true }), { z: -6.02, tint: [0.42, 0.24, 0.18] });
  scene.add(houses.build(materials, { name: 'houses' }));
  const trees = PLACES.filter((p) => p.kind === 'tree'), m = new Matrix4();
  const trunk = new InstancedMesh(new CylinderGeometry(0.11, 0.15, 5, 10), new MeshStandardNodeMaterial({ color: 0x55483b, roughness: 1 }), trees.length);
  const twigs = new InstancedMesh(new IcosahedronGeometry(0.34, 0), new MeshStandardNodeMaterial({ color: 0xcf9a18, roughness: 1 }), trees.length * 40);
  trees.forEach((p, i) => {
    trunk.setMatrixAt(i, m.copy(p.matrix).multiply(new Matrix4().makeTranslation(0, 2.5, 0)));
    for (let k = 0; k < 40; k++) { const a = k * 2.4, y = 3.7 + (k / 40) * 4, r = 1.9 * Math.sin(((k + 3) / 46) * Math.PI) * (0.5 + ((k * 7) % 5) / 8); twigs.setMatrixAt(i * 40 + k, m.copy(p.matrix).multiply(new Matrix4().makeTranslation(Math.cos(a) * r, y, Math.sin(a) * r))); }
  });
  for (const mesh of [trunk, twigs]) { mesh.castShadow = mesh.receiveShadow = true; scene.add(mesh); }
  await bake();
  let shown = '';
  return {
    update(dt, t) {
      floor.update(dt, t);
      const { still, leaves, meshes } = window.__groundOnScreen(), line = `on screen: ${Math.round(still / 1000)}k still, ${Math.round(leaves / 1000)}k leaves with shadows, ${meshes} meshes`;
      if (line !== shown && query.has('count')) { console.log(line); shown = line; }
    },
  };
}
