// The five houses of the square and their neighbours, all of one piece: everything that stands still is merged into one mesh per material.
import { Group } from 'three/webgpu';
import { Batch } from '../geometry/batch.js';
import { box } from '../geometry/shapes.js';
import { createSigns } from '../materials/signs.js';
import { HOUSES, PAVING, STEPS } from './plan.js';
import { bar } from './houses/bar.js';
import { home } from './houses/home.js';
import { backdrop, neighbours } from './houses/neighbours.js';
import { site } from './houses/parts.js';
import { letterBoard, namePlate } from './houses/writing.js';
import { reading } from './houses/reading.js';
import { restaurant } from './houses/restaurant.js';
import { CANOPY, set } from './houses/set.js';
import { BLUE, blueLeaf, hang } from './houses/things.js';
import { leaf } from '../world/shopfronts/doors.js';
import { linear } from '../geometry/colour.js';
import { Sculpt } from '../world/facades/sculpt.js';

const BUILDERS = { bar: [bar, 6.6], reading: [reading, 7.6], set: [set, 8.9], home: [home, 5.75], restaurant: [restaurant, 7.15] };

/** @returns {{still: Group[], doors: object[], moving: Group[], triangles: object}} doors: { id, x, z, ry, w, h, open(k) }, k from 0 (closed) to 1 */
export function buildHouses({ materials, engine }) {
  const signs = createSigns(materials, { size: 1024 }), batch = new Batch(), fine = new Batch(), ctx = { materials, signs, engine, batch, fine }, triangles = {};
  let before = 0;
  const count = (id) => { const all = batch.triangles + fine.triangles; triangles[id] = Math.round(all - before); before = all; };
  for (const [id, [build, h]] of Object.entries(BUILDERS)) { build(site(ctx, id, HOUSES[id].front, h, PAVING)); count(id); }
  footings(batch);
  neighbours(ctx);
  count('neighbours');
  const far = backdrop(ctx);
  triangles.backdrop = far.triangles;
  const still = [batch.build(materials, { name: 'town houses' }), fine.build(materials, { name: 'town houses fine', castShadow: false }), far.mesh];
  signs.finish();
  const { doors, moving } = hangDoors(ctx), { board, plate, group } = writings();
  return { still, triangles, doors, moving: [...moving, group], board, plate };
}

/** The words that change: over the way into the set house, and under the lamp of the home. */
function writings() {
  const group = new Group(), { set: { front }, home } = HOUSES;
  const letters = letterBoard({ x: front.x - CANOPY.out - 0.012, y: PAVING + CANOPY.y + CANOPY.high / 2, z: front.z, ry: front.ry }), name = namePlate({ x: home.door.x + home.door.w / 2 + 0.36, y: PAVING + 1.42, z: home.front.z - 0.022, ry: home.front.ry });
  group.name = 'town writing';
  group.userData.bake = false;
  group.add(letters.mesh, name.mesh);
  letters.write('TODAY: A SECOND INTERVIEW');
  name.write('');
  return { group, board: letters.write, plate: name.write };
}

/** The ground falls a few centimetres toward the drain, so the walls go on below it. */
function footings(batch) {
  for (const { box: [x0, z0, x1, z1], front } of Object.values(HOUSES)) {
    if (!front) continue;
    batch.add('stucco', new Sculpt().block(x0 + 0.004, x1 - 0.004, PAVING - 0.3, PAVING - 0.001, z0, z1 - 0.004, 'flrb').block(x0 + 0.004, x1 - 0.004, 0, PAVING - 0.001, z0 + 0.004, z0 + 0.004, 'b').build(), { tint: [0.2, 0.19, 0.17], grime: 0.6 });
  }
}

/** Every door on the square that opens. The leaf belongs to the house, whoever comes near decides how far it is open. */
function hangDoors(ctx) {
  const dark = linear('#1f2d28'), wood = linear('#3a221a'), floor = PAVING + STEPS.count * STEPS.rise;
  // `air`: how much lower than its opening a leaf is, for the threshold and so that it does not scrape
  const door = (id, air, o, dress) => hang(ctx, id, { ...HOUSES[id].door, h: HOUSES[id].door.h - air, y: PAVING + 0.012, ...o }, dress);
  const made = {
    bar: door('bar', 0.01, { set: 0.12, edge: dark, pane: true }, (b, hand, w, h) => leaf(b, { w, h, kind: 'half', paint: dark, hand, letterbox: false, wear: 0.16 })),
    reading: door('reading', 0.015, { y: floor + 0.01, set: 0.2, leaves: 2, edge: BLUE }, (b, hand, w, h) => {
      blueLeaf(b, { w, h, hand, letterbox: false });
      // Half the town has pushed it open: brass at the foot and where the hands go.
      b.add('brass', box(w - 0.07, 0.24, 0.005, { base: true }), { y: 0.025, z: 0.0025, grime: 0.2 });
      b.add('brass', box(0.075, 0.42, 0.005, { base: true }), { x: hand * (w / 2 - 0.0575), y: 1.13, z: 0.0025, grime: 0.12 });
    }),
    set: door('set', 0.015, { set: 0.14, leaves: 2, edge: wood, pane: true }, (b, hand, w, h) => leaf(b, { w, h, kind: 'half', paint: wood, hand, letterbox: false, handle: 'bar', wear: 0.12 })),
    home: door('home', 0.05, { y: PAVING + 0.045, hand: -1, edge: BLUE }, (b, hand, w, h) => blueLeaf(b, { w, h, hand, letterbox: true })),
  };
  const doors = Object.entries(made).map(([id, door]) => {
    const { x, z, ry, w, h } = HOUSES[id].door;
    return { id, x, z, ry, w, h, open: (k) => door.set(Math.max(0, Math.min(1, k))) };
  });
  return { doors, moving: Object.values(made).map((d) => d.group) };
}
