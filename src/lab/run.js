// Stages one module on its own in the real engine, so a builder can look at it closely. Used by tools/lab.mjs.
import * as THREE from 'three/webgpu';
import { createEngine } from '../engine/engine.js';
import { createMaterials } from '../materials/library.js';

export async function runLab(lab) {
  const query = new URLSearchParams(location.search);
  const engine = await createEngine({ scale: Number(query.get('scale') || 1), maxPixelRatio: 3 });
  const materials = await createMaterials();
  const ctx = { THREE, engine, scene: engine.scene, camera: engine.camera, materials, query };
  if (lab.ground !== false) {
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(240, 240), new THREE.MeshStandardNodeMaterial({ color: 0x77736c, roughness: 0.95 }));
    ground.rotation.x = -Math.PI / 2;
    ground.receiveShadow = true;
    ground.position.y = -0.002;
    engine.scene.add(ground);
  }
  const staged = (await lab.default(ctx)) || {};
  if (staged.update) engine.onUpdate(staged.update);
  await materials.ready();
  const place = ({ cam, look, fov = 45 }) => {
    engine.camera.position.set(...cam);
    engine.camera.fov = fov;
    engine.camera.updateProjectionMatrix();
    engine.camera.lookAt(...look);
  };
  const views = lab.views || { default: { cam: [0, 1.7, 8], look: [0, 1.5, 0] } };
  place(Object.values(views)[0]);
  engine.start();
  window.__engine = engine;
  window.__lab = {
    views,
    async show(view, frames = 36) {
      place(view);
      if (staged.onView) staged.onView(view);
      const end = engine.frame + frames;
      await new Promise((ok) => { const tick = () => (engine.frame >= end ? ok() : requestAnimationFrame(tick)); tick(); });
      return engine.stats();
    },
  };
  const first = engine.frame + 4;
  await new Promise((ok) => { const tick = () => (engine.frame >= first ? ok() : requestAnimationFrame(tick)); tick(); });
  window.__lab.ready = true;
}
