// The dust a building shakes off when it comes out of the ground. One cloud, used again for every building.
import { InstancedBufferAttribute, InstancedBufferGeometry, Mesh, PlaneGeometry, Vector3 } from 'three/webgpu';
import { random } from '../geometry/random.js';

const PUFFS = 120;

/** @returns {{mesh:Mesh, raise(matrix, width:number, seconds:number):void, update(dt:number):void}} */
export function createDust({ materials }) {
  const material = materials.get('dust'), { age, span, LIFE } = material.userData.clock;
  const plane = new PlaneGeometry(1, 1), geometry = new InstancedBufferGeometry();
  geometry.index = plane.index;
  geometry.setAttribute('position', plane.attributes.position);
  geometry.setAttribute('uv', plane.attributes.uv);
  geometry.setAttribute('normal', plane.attributes.normal);
  const puff = new InstancedBufferAttribute(new Float32Array(PUFFS * 4), 4), drift = new InstancedBufferAttribute(new Float32Array(PUFFS * 4), 4);
  geometry.setAttribute('puff', puff);
  geometry.setAttribute('drift', drift);
  geometry.instanceCount = PUFFS;
  const mesh = new Mesh(geometry, material);
  mesh.name = 'dust';
  mesh.frustumCulled = false;
  mesh.renderOrder = 5;
  mesh.visible = false;
  const p = new Vector3(), v = new Vector3(), r = random('dust');
  return {
    mesh,
    /** Dust along the front of a lot for as long as its building rises. `matrix` is the lot's. */
    raise(matrix, width, seconds) {
      for (let i = 0; i < PUFFS; i++) {
        const side = r.range(-0.5, 0.5), settling = i > PUFFS * 0.8; // the last fifth comes at once, when the weight arrives
        p.set(side * width * 1.02, r.range(0, 0.25), r.range(-0.3, 0.25)).applyMatrix4(matrix);
        v.set(side * r.range(0.4, 2.6), r.range(0.15, 0.9), r.range(0.5, settling ? 3.1 : 2.1)).transformDirection(matrix).multiplyScalar(r.range(0.7, settling ? 2.8 : 1.9));
        puff.setXYZW(i, p.x, p.y, p.z, settling ? r.range(0.9, 0.97) : r() ** 0.8 * 0.9);
        drift.setXYZW(i, v.x, Math.abs(v.y), v.z, r.range(0.7, 2.3));
      }
      puff.needsUpdate = drift.needsUpdate = true;
      age.value = 0; span.value = seconds; mesh.visible = true;
    },
    update(dt) {
      if (!mesh.visible) return;
      age.value += dt;
      if (age.value > span.value + LIFE) mesh.visible = false;
    },
  };
}
