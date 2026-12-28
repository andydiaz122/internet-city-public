// Everything underfoot: roadway, gutters, kerbs, sidewalks, the paving of the square, drains, covers and fallen leaves.
import { Group, Matrix4, Vector3 } from 'three/webgpu';
import { Batch } from '../geometry/batch.js';
import { linear } from '../geometry/colour.js';
import { layCovers } from './ground/covers.js';
import { Decals } from './ground/decals.js';
import { layDrains } from './ground/drain.js';
import { layPlates, layYears } from './ground/inlays.js';
import { layKerb } from './ground/kerb.js';
import { ARM_IDS, PAVING, asphaltHeight, settle, streetFrame } from './ground/layout.js';
import { scatterLeaves } from './ground/leaves.js';
import { layLitter } from './ground/litter.js';
import { layOutskirts, layYards } from './ground/lots.js';
import { Paver } from './ground/paver.js';
import { layAsphalt, layGutter, layKerbCore } from './ground/road.js';
import { paintSheets } from './ground/shaders/sheets.js';
import { layBed, layCorners, laySidewalk } from './ground/sidewalk.js';
import { laySquare } from './ground/square.js';

export { groundHeight } from './ground/layout.js';

const SAND = linear('#5a4d3e');
const CHUNK = 32, DETAIL = 26; // metres of street per mesh, distance up to which stones have chips and bevels

/** @returns {{update:(dt:number,t:number)=>void, group:Object3D, still:Group[]}} still: the groups in which nothing ever moves */
export function buildGround(batch, ctx) {
  const group = new Group(), { materials } = ctx;
  group.name = 'ground-surfaces';
  paintSheets(ctx.engine.renderer);
  const chunks = [], still = [];
  let street = null;
  const together = (name, ...meshes) => { const g = new Group(); g.name = name; still.push(g); if (meshes.length) g.add(...meshes); group.add(g); return g; };
  const pave = (paver, material, matrix, { bake = true, ...o } = {}) => {
    for (const { near, far } of paver.meshes(materials, material, matrix, o)) {
      near.userData.bake = bake;
      if (far) chunks.push({ sphere: near.geometry.boundingSphere, near: together('ground-near', near), far: together('ground-far', far) });
      else street.add(near);
    }
  };
  const put = (decals, material, matrix, order) => { const mesh = decals.mesh(materials, material, matrix, order); if (mesh) street.add(mesh); };

  for (const id of ARM_IDS) {
    street = together(`ground-${id}`);
    const frame = streetFrame(id), [asphalt, setts, bed] = Array.from({ length: 3 }, () => new Paver()), [kerb, flags] = Array.from({ length: 2 }, () => new Paver({ chunk: CHUNK })), [lids, brass, litter] = Array.from({ length: 3 }, () => new Decals());
    layAsphalt(asphalt, id);
    layGutter(setts, id);
    layKerb(kerb, id);
    laySidewalk(flags, id);
    layCorners(flags, id);
    layBed(bed, id, SAND);
    layKerbCore(bed, id);
    layYards(bed, id);
    layCovers(lids, id, (t, s) => asphaltHeight(t, s, id));
    if (id === 'timeline') layYears(brass);
    layPlates(brass, id);
    layLitter(litter, id);
    pave(asphalt, 'ground_road', frame);
    pave(setts, 'ground_setts', frame);
    pave(kerb, 'ground_slab', frame, { castShadow: true });
    pave(flags, 'ground_slab', frame);
    pave(bed, 'ground_earth', frame);
    put(lids, 'ground_lid', frame, 0);
    put(litter, 'ground_litter', frame, 1);
    put(brass, 'ground_inlay', frame, 2);
    const iron = new Batch();
    layDrains(iron, id);
    street.add(...iron.build(materials, { castShadow: false, name: `ground-drains-${id}` }).children);
  }

  const [stones, setts, outskirts] = Array.from({ length: 3 }, () => new Paver()), brass = new Decals(), lids = new Decals(), here = new Matrix4();
  street = together('ground-square');
  laySquare({ stones, setts, brass });
  layCovers(lids, 'square', (a, b) => PAVING + settle(a, b));
  layOutskirts(outskirts);
  pave(stones, 'ground_slab', here);
  pave(setts, 'ground_arcs', here);
  pave(outskirts, 'ground_earth', here, { bake: false }); // far too large to scatter light samples over
  put(lids, 'ground_lid', here, 0);
  put(brass, 'ground_inlay', here, 2);

  const leaves = scatterLeaves(ctx), eye = new Vector3();
  leaves.group.userData.bake = false; // their places are known to the shader only
  group.add(leaves.group);
  function update(dt, t) {
    ctx.engine.camera.getWorldPosition(eye);
    for (const { near, far, sphere } of chunks) {
      const close = eye.distanceTo(sphere.center) - sphere.radius < DETAIL;
      near.visible = close; far.visible = !close;
    }
    leaves.update(dt, t);
  }
  update(0, 0);
  return { group, still, update };
}
