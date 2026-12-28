// Proves the toolkit: every shape, tint and grime, the light, and a live page behind the canvas.
import { Batch } from '../geometry/batch.js';
import { box, moulding, tube, turned, wallWithOpenings } from '../geometry/shapes.js';
import { linear } from '../geometry/colour.js';

export const views = {
  front: { cam: [0, 1.7, 9], look: [0, 2.2, 0], fov: 50 },
  side: { cam: [6, 1.7, 5], look: [0, 2, 0], fov: 45 },
  close: { cam: [-1.2, 1.6, 2.2], look: [-2.2, 1.7, 0], fov: 45 },
};

export default async function lab({ scene, materials, engine, THREE }) {
  const b = new Batch();
  b.add('brick_red', wallWithOpenings(8, 6, [
    { x: -2.6, y: 0.9, w: 1.1, h: 1.9 }, { x: 0, y: 0, w: 1.2, h: 2.6, rise: 0.6 }, { x: 2.6, y: 0.9, w: 1.6, h: 1.4, rise: 0.25 },
    { x: -2.6, y: 3.6, w: 1.1, h: 1.7 }, { x: 0, y: 3.6, w: 1.1, h: 1.7 }, { x: 2.6, y: 3.6, w: 1.1, h: 1.7 },
  ], { reveal: 0.22 }));
  const cornice = [[0, 0], [0.05, 0], [0.05, 0.12], [0.12, 0.2], [0.3, 0.26], [0.3, 0.32], [0.42, 0.42], [0.42, 0.5], [0, 0.55]];
  b.add('metal_painted', moulding(cornice, 8.2), { y: 5.75, tint: linear('#2f3b34') });
  b.add('limestone', moulding([[0, 0], [0.08, 0], [0.08, 0.05], [0.04, 0.09], [0.04, 0.2], [0, 0.22]], 8), { y: 3.0 });
  for (const x of [-2.6, 0, 2.6]) b.add('stone_trim', box(1.4, 0.12, 0.3, { bevel: 0.015 }), { x, y: 3.54, z: 0.06, grime: 0.3 });
  b.add('wood_painted', box(1.0, 2.2, 0.06, { bevel: 0.01, base: true }), { x: 0, z: -0.18, tint: linear('#7c1f1c') });
  b.add('iron', tube([[-3.6, 0, 1], [-3.6, 0.9, 1], [-3.4, 1.05, 1], [-1.4, 1.05, 1]], 0.025), {});
  b.add('brass', turned([[0, 0], [0.12, 0], [0.14, 0.05], [0.05, 0.12], [0.05, 0.8], [0.12, 0.9], [0.16, 1.05], [0, 1.2]]), { x: 3.4, z: 1.2 });
  b.add('granite', box(9, 0.15, 0.3, { bevel: 0.02, base: true }), { z: 2.4, tint: [1, 1, 1] });
  for (const [i, g] of [0, 0.25, 0.5, 0.75, 1].entries()) b.add('limestone', box(0.5, 0.5, 0.5, { bevel: 0.03, base: true }), { x: -2 + i, z: 1.6, grime: g });
  scene.add(b.build(materials, { name: 'foundation' }));
  const hole = new THREE.Matrix4().makeTranslation(5.6, 1.6, 0);
  engine.cutouts[0].place({ matrix: hole, width: 2.4, height: 1.6, pageWidth: 960 });
  engine.cutouts[0].element.innerHTML = '<div style="font:700 90px Georgia;padding:60px;color:#111">A page<br>behind the canvas</div>';
  engine.cutouts[0].opacity = 1;
  b.add('steel', box(0.1, 2.4, 0.1), {});
  const post = new Batch();
  post.add('steel', tube([[5.2, 0, 0.8], [5.2, 3, 0.8]], 0.06));
  scene.add(post.build(materials));
}
