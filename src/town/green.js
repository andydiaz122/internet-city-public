// The middle of the square: one big tree with a bench around it, and whatever stands about below it.
import { Group } from 'three/webgpu';
import { Batch } from '../geometry/batch.js';
import { createSigns } from '../materials/signs.js';
import { plantTrees } from './green/trees.js';
import { furnish } from './green/things.js';
import { closeStreets } from './green/ends.js';
import { fallenOnTheSquare } from './green/leaves.js';
import { townPigeons } from './green/pigeons.js';

export function buildGreen({ materials, engine }) {
  const signs = createSigns(materials, { size: 1024 }), batch = new Batch(), fine = new Batch(), ctx = { materials, engine, signs, batch, fine };
  const trees = plantTrees(ctx), things = furnish(ctx), ends = closeStreets(ctx), leaves = fallenOnTheSquare(ctx, ends.heaps), pigeons = townPigeons(ctx);
  const still = [batch.build(materials, { name: 'town things' }), fine.build(materials, { name: 'town things fine', castShadow: false })];
  signs.finish();
  const moving = new Group();
  moving.name = 'town green';
  moving.userData.bake = false;
  moving.add(trees.group, leaves.group, pigeons.mesh);
  return {
    still, moving: [moving], forLight: trees.forLight, obstacles: [...trees.obstacles, ...things.obstacles, ...ends.obstacles], tall: [...trees.tall, ...things.tall], seats: things.seats,
    triangles: { things: Math.round(batch.triangles + fine.triangles), trees: trees.triangles, leaves: leaves.count, pigeons: pigeons.triangles },
    update(dt, t, visitor) { trees.update(dt, t); leaves.update(t); pigeons.update(dt, visitor); },
  };
}
