// The roller doors of the garages on Localhost Lane. They stay down until somebody knocks: the city does not look for programs by itself.
import { Group, Matrix4, Mesh } from 'three/webgpu';
import { rollerDoor } from './rollerDoor.js';

const SECONDS = 1.1;

/** @returns {{group:Group, add:(id:string, roller:{matrix:Matrix4, width:number, height:number, text:string})=>void, open:(id:string, on:boolean, o?:{quick?:boolean})=>void,
 *    lift:(id:string, y:number)=>void, remove:(id:string)=>void, update:(dt:number)=>void}}
 *  matrix: the middle of the opening on the paving, +z to the street. text: the port. lift: the house is that much below its place, while it rises.
 *  An id nobody has added is no mistake: most doors have no roller. */
export function createRollers({ materials }) {
  const group = new Group(), rollers = new Map();
  group.name = 'rollers';
  group.userData.bake = false;
  const settle = (r) => {
    r.mesh.position.setFromMatrixPosition(r.matrix);
    r.mesh.position.y += r.height / 2 + r.up * r.height + r.low;
    r.mesh.visible = r.up < 1;
  };
  return {
    group,
    add(id, { matrix, width, height, text }) {
      const mesh = new Mesh(rollerDoor({ width, height, text, seed: id }), materials.get('metal_painted'));
      mesh.quaternion.setFromRotationMatrix(new Matrix4().extractRotation(matrix));
      mesh.castShadow = mesh.receiveShadow = true;
      const roller = { matrix, height, mesh, up: 0, goal: 0, low: 0 };
      rollers.set(id, roller);
      group.add(mesh);
      settle(roller);
    },
    open(id, on, { quick = false } = {}) {
      const r = rollers.get(id);
      if (!r) return;
      r.goal = on ? 1 : 0;
      if (quick) { r.up = r.goal; settle(r); }
    },
    lift(id, y) { const r = rollers.get(id); if (r) { r.low = y; settle(r); } },
    remove(id) { const r = rollers.get(id); if (!r) return; rollers.delete(id); group.remove(r.mesh); r.mesh.geometry.dispose(); },
    update(dt) {
      for (const r of rollers.values()) if (r.up !== r.goal) { r.up += Math.sign(r.goal - r.up) * Math.min(Math.abs(r.goal - r.up), dt / SECONDS); settle(r); }
    },
  };
}
