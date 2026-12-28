// What closes the view at the end of a street that does not lead into a quarter, out of reach behind the hoarding: another street with its houses,
// and one thing worth walking towards.
import { Group, Matrix4 } from 'three/webgpu';
import { Batch } from '../geometry/batch.js';
import { linear } from '../geometry/colour.js';
import { ARMS, along, facing } from './plan.js';
import { createHands, DIAL, raiseClock } from './landmarks/clock.js';
import { BEYOND, raiseRow } from './landmarks/row.js';

const PROUD = 1.4; // metres the tower stands in front of its neighbours

/** Called by buildCity with its own materials and sign sheets, before the light is baked.
 *  @param {{materials, engine, signs}} ctx
 *  @returns {{group:Group, still:Group[], update:(dt:number, t:number)=>void}} still: the parts of `group` in which nothing ever moves, for the recorder */
export function buildLandmarks(ctx) {
  const group = new Group(), still = [], { surfaces } = ctx.materials.kit;
  let hands = null;
  group.name = 'landmarks';
  for (const id of ['timeline', 'com']) {
    const arm = ARMS[id], batch = new Batch(), at = batch.at(facing(along(id, arm.length + BEYOND), arm.dir.clone().negate()));
    raiseRow(at, id, surfaces, { material: id === 'com' ? 'metal_painted' : 'copper_patina', tint: id === 'com' ? linear('#3c3b3a') : [0.3, 0.17, 0.22] });
    if (id === 'timeline') {
      const tower = at.at({ z: PROUD });
      raiseClock(tower, ctx);
      hands = createHands(ctx.materials);
      hands.mesh.applyMatrix4(tower.origin.clone().multiply(new Matrix4().makeTranslation(0, DIAL.y, DIAL.out)));
    }
    still.push(batch.build(ctx.materials, { name: `end:${id}` }));
  }
  group.add(...still, hands.mesh);
  return { group, still, update: () => hands.set(new Date()) };
}
