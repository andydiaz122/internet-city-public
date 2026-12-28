// Puts the city together from the plan. Each street side is merged into one group of meshes, so a whole row
// of buildings costs a handful of draws and can be skipped when it is out of view.
import { Group, Matrix4 } from 'three/webgpu';
import { Batch } from '../geometry/batch.js';
import { random } from '../geometry/random.js';
import { createSigns } from '../materials/signs.js';
import { LOTS } from './plan.js';
import { PLACES } from './placement.js';
import { buildFacade } from './facades.js';
import { buildGroundFloor } from './shopfronts.js';
import { buildGround } from './ground.js';
import { buildTrees } from './trees.js';
import { buildFurniture } from './furniture.js';
import { buildLandmarks } from './landmarks.js';
import { buildQuarters } from './quarters/index.js';

const CHUNK = 34; // metres of street per group

/** One building into `batch` (already placed). Also used for buildings that rise while you watch. */
export function buildBuilding(batch, spec, ctx) {
  const own = { ...ctx, rng: random(spec.seed) };
  const ground = buildGroundFloor(batch, spec, own);
  buildFacade(batch, spec, { ...ctx, rng: random(spec.seed + '-upper') });
  return ground;
}

/** @param {{lots?:(lot)=>boolean, places?:(place)=>boolean}} only build a part of the city, for close-up work
 *  @returns still: the groups in which nothing ever moves. panes: where pages can hang in the quarters, by name */
export async function buildCity({ scene, materials, engine, lots = () => true, places = () => true }) {
  const group = new Group();
  group.name = 'city';
  const signs = createSigns(materials);
  const ctx = { materials, signs, engine };
  const updates = [], doors = [], pages = [], rollers = [], obstacles = [], chunks = new Map();
  const chunk = (key) => { if (!chunks.has(key)) chunks.set(key, new Batch()); return chunks.get(key); };

  const ground = new Batch();
  const floor = buildGround(ground, ctx) || {};
  if (floor.update) updates.push(floor.update);
  if (floor.group) group.add(floor.group);

  for (const lot of LOTS.filter(lots)) {
    if (!lot.spec) continue;
    const key = `${lot.arm}${lot.side}-${Math.floor(lot.s / CHUNK)}` + (lot.arm === 'square' ? lot.id : '');
    const built = buildBuilding(chunk(key).at(lot.matrix), lot.spec, ctx);
    const world = (m) => new Matrix4().multiplyMatrices(lot.matrix, m);
    if (lot.spec.enter) doors.push({ lot, site: lot.spec.site, at: world(new Matrix4().makeTranslation(built.door.x, 0, 0)), door: built.door });
    if (built.page) pages.push({ lot, site: lot.spec.site, kind: 'shop', matrix: world(built.page.matrix), width: built.page.width, height: built.page.height });
    if (built.roller) rollers.push({ site: lot.spec.site, matrix: world(built.roller.matrix), width: built.roller.width, height: built.roller.height, text: lot.spec.sign });
    for (const o of built.obstacles) obstacles.push({ matrix: world(new Matrix4().makeTranslation(o.x, 0, o.z)), w: o.w, d: o.d });
  }

  const standing = PLACES.filter(places);
  const trees = buildTrees(standing.filter((p) => p.kind === 'tree'), ctx);
  group.add(trees.group);
  if (trees.update) updates.push(trees.update);
  obstacles.push(...trees.obstacles);

  const rest = standing.filter((p) => p.kind !== 'tree');
  for (const key of new Set(rest.map((p) => `f-${p.arm}-${Math.floor((p.s || 0) / (2 * CHUNK))}`))) {
    const mine = rest.filter((p) => `f-${p.arm}-${Math.floor((p.s || 0) / (2 * CHUNK))}` === key);
    const f = buildFurniture(chunk(key), mine, ctx);
    f.pages.forEach((page, place) => pages.push({ place, kind: 'post', matrix: new Matrix4().multiplyMatrices(place.matrix, page.matrix), width: page.width, height: page.height }));
    obstacles.push(...f.obstacles);
    if (f.update) updates.push(f.update);
  }

  group.add(ground.build(materials, { castShadow: false, name: 'ground' }));
  const rows = [...chunks].map(([key, batch]) => batch.build(materials, { name: key }));
  const ends = [buildLandmarks(ctx), buildQuarters(ctx)], [, quarters] = ends;
  updates.push(...ends.map((e) => e.update));
  obstacles.push(...quarters.obstacles);
  group.add(...rows, ...ends.map((e) => e.group));
  signs.finish();
  scene.add(group);
  return { group, still: [...rows, ...(floor.still || []), ...ends.flatMap((e) => e.still)], doors, pages, panes: quarters.panes, rollers, obstacles, signs, ctx, update(dt, t) { for (const fn of updates) fn(dt, t); } };
}
