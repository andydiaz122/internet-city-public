// The pigeons of the square: node tools/lab.mjs src/world/pigeons.lab.js --sheet
import { Vector3 } from 'three/webgpu';
import { createPigeons } from './pigeons.js';

const [x, z] = [2.2, 7.3];
export const views = {
  near: { cam: [x + 0.2, 0.55, z + 2.6], look: [x, 0.2, z], fov: 34 },
  side: { cam: [x - 2.6, 0.5, z + 0.4], look: [x, 0.2, z], fov: 30 },
  arrival: { cam: [0.4, 2.2, 17.6], look: [0.4, 1.2, 6], fov: 47 },
  off: { cam: [0.4, 2.2, 17.6], look: [2, 3, 6], fov: 47, scare: 0.75 },
  air: { cam: [0.4, 2.2, 15], look: [0, 8, 0], fov: 60, scare: 4 },
  lands: { cam: [0.4, 1.7, 2], look: [0.4, 1, -11], fov: 60, scare: 9.6 },
};
export default async function lab({ scene, materials }) {
  const pigeons = createPigeons({ materials }), far = { position: new Vector3(0, 0, 40), speed: 0, riding: false };
  scene.add(pigeons.group);
  pigeons.group.position.y = -0.15;
  let still = 0;
  return {
    update(dt, t) { if (still) pigeons.update(1e-5, t, far); else pigeons.update(dt, t, far); },
    // Everything about a flight can be looked at in peace: it is run up to the moment, and then nearly stands.
    onView({ scare }) { still = 0; if (!scare) return; pigeons.update(0.016, 0, { position: new Vector3(0.4, 0, 10.4), speed: 2, riding: false }); for (let s = 0; s < scare; s += 1 / 60) pigeons.update(1 / 60, 0, far); still = 1; },
  };
}
