// Everything that stands on the street and is not a tree: lamps, benches, poster cases, signs, bikes, parked vans.
// Each kind has its own file; a builder gets a batch that is already standing on the spot.
import { Matrix4 } from 'three/webgpu';
import { random } from '../geometry/random.js';
import { buildBarrier } from './furniture/barrier.js';
import { buildBench } from './furniture/bench.js';
import { buildBikes } from './furniture/bikes.js';
import { buildCar } from './furniture/car.js';
import { buildBin, buildMailbox, buildNewsbox } from './furniture/boxes.js';
import { buildHydrant } from './furniture/hydrant.js';
import { buildLamp } from './furniture/lamp.js';
import { buildPanel } from './furniture/panel.js';
import { buildFingerpost, buildStreetsign } from './furniture/signposts.js';
import { buildScooter } from './furniture/scooter.js';
import { buildTrike } from './furniture/trike.js';
import { buildVan } from './furniture/van.js';
import { addPlants } from './plants.js';

const BUILDERS = {
  lamp: buildLamp, panel: buildPanel, bench: buildBench, bin: buildBin, mailbox: buildMailbox, newsbox: buildNewsbox,
  hydrant: buildHydrant, streetsign: buildStreetsign, fingerpost: buildFingerpost, bikes: buildBikes, planter: buildPlanter, barrier: buildBarrier,
};

const VEHICLES = { car: buildCar, van: buildVan, scooter: buildScooter, trike: buildTrike };

function buildPlanter(b, item, ctx, rng) {
  const length = item.arm === 'square' ? 1.8 : rng.pick([1.6, 2, 2.4]);
  addPlants(b, { kind: 'planter', length, height: 0.5, seed: item.seed });
  return { obstacle: { w: length + 0.06, d: 0.6 } };
}

const moved = (matrix, x, z) => (x || z ? matrix.clone().multiply(new Matrix4().makeTranslation(x, 0, z)) : matrix);

/** @param places items from placement.js
 *  @returns {{pages:Map<object,{matrix,width,height}>, obstacles:{matrix,w,d}[], update?:Function}}
 *  pages: the glass pane of each post panel, local to the item */
export function buildFurniture(batch, places, ctx) {
  const pages = new Map(), obstacles = [];
  for (const item of places) {
    const build = item.kind === 'vehicle' ? VEHICLES[item.model] : BUILDERS[item.kind];
    if (!build) continue;
    const built = build(batch.at(item.matrix), item, ctx, random(item.seed || item.kind)) || {};
    if (built.page) pages.set(item, built.page);
    for (const o of [built.obstacle, ...(built.obstacles || [])]) {
      if (o) obstacles.push({ matrix: moved(item.matrix, o.x || 0, o.z || 0), w: o.w, d: o.d });
    }
  }
  return { pages, obstacles };
}
