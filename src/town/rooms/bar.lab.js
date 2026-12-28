// The bar from where one sits: node tools/lab.mjs src/town/rooms/bar.lab.js --sheet
//   --view round-1 ... round-5 | two-1 | two-2 | bar-2 | door | square | top    --query empty=1  nobody there
import { PlaneGeometry, Vector3 } from 'three/webgpu';
import { createActors } from '../../../features/stage/actor.js';
import { bakeLight } from '../../engine/light.js';
import { LAMPS } from '../../engine/light/rooms.js';
import { Batch } from '../../geometry/batch.js';
import { random } from '../../geometry/random.js';
import { box } from '../../geometry/shapes.js';
import { createSigns } from '../../materials/signs.js';
import { raise } from '../../world/facades/build.js';
import { LOTS } from '../../world/plan.js';
import { buildGroundFloor } from '../../world/shopfronts.js';
import { buildBar } from './bar.js';
import { DOOR, FLOOR, ROOM, ROUND, SEATS, TWO, WALL, WINDOW, eyesAt } from './bar/plan.js';
import { blocks } from './bar/shell.js';

export const ground = false;
const seat = (id) => SEATS.find((s) => s.id === id), across = [ROUND.x, FLOOR + 1.05, ROUND.z];
const from = (id, look, fov) => ({ cam: eyesAt(seat(id)), look, fov, from: id });
export const views = {
  ...Object.fromEntries([1, 2, 3, 4, 5].map((n) => [`round-${n}`, from(`round-${n}`, across, 58)])),
  'two-1': from('two-1', [TWO.x + 1.2, FLOOR + 1, TWO.z - 0.75], 58),
  'two-2': from('two-2', [TWO.x + 0.4, FLOOR + 1.05, ROOM.z1], 58),
  'bar-2': from('bar-2', [-7, FLOOR + 1.45, ROOM.z0], 62),
  door: { cam: [DOOR.x, FLOOR + 1.6, ROOM.z1 - 0.1], look: [-7.6, FLOOR + 0.95, -11.2], fov: 62 },
  counter: { cam: [-6.4, FLOOR + 1.6, -10.6], look: [-7.1, FLOOR + 1.2, ROOM.z0], fov: 60 },
  piano: { cam: [-7.7, FLOOR + 1.5, -10.2], look: [ROOM.x0, FLOOR + 0.95, -10.75], fov: 52 },
  photo: { cam: [-9.05, FLOOR + 1.5, -10.62], look: [ROOM.x0 + 0.2, FLOOR + 1.27, -10.68], fov: 26 },
  slate: { cam: [-4.1, FLOOR + 1.6, -11.6], look: [-3.98, FLOOR + 1.62, ROOM.z0], fov: 58 },
  coats: { cam: [-5.6, FLOOR + 1.6, -9.6], look: [ROOM.x1, FLOOR + 1.35, -9.5], fov: 62 },
  square: { cam: [-6.2, FLOOR + 1.6, -3.4], look: [-7.2, FLOOR + 1.35, -9], fov: 46 },
  top: { cam: [ROUND.x + 0.42, FLOOR + 1.22, ROUND.z + 0.62], look: [ROUND.x - 0.04, FLOOR + 0.75, ROUND.z], fov: 46 },
};
const look = (body, height, build, skin, hair, hairColour, topStyle, top, more = {}) => ({ body, height, build, skin, hair, hairColour, topStyle, top, bottomStyle: 'chinos', bottom: '#2a2a2c', shoes: '#1d1b1a', ...more });
/** Stand-ins for the four who sit here; their real looks come from the figures. */
const PEOPLE = [
  ['Ines', look('b', '1.65', 'usual', '#d6a785', 'bob', '#77736d', 'sweater', '#7a3b2e', { eyes: '#4f6f86' })],
  ['Tobin', look('a', '1.90', 'slim', '#e8c3ad', 'sweep', '#4a3120', 'coat', '#33475b', { beard: 'short', eyes: '#6f7a80' })],
  ['Margo', look('b', '1.60', 'slim', '#e1b69a', 'waves', '#cfcac0', 'sweater', '#6f7f6c', { glasses: 'round', eyes: '#6f7a80' })],
  ['Sunil', look('a', '1.75', 'heavy', '#935f3e', 'curls', '#14100e', 'hoodie', '#3c5473', { beard: 'stubble', eyes: '#6b4a24' })],
];

export default async function lab({ scene, materials, engine, query }) {
  const bar = await buildBar({ materials, engine });
  for (const group of [...bar.still, ...bar.moving]) scene.add(group);
  if (query.get('part') !== 'room') outside({ scene, materials, engine });
  const actors = createActors({ group: scene, materials }), eyes = new Vector3(), empty = query.has('empty');
  let people = [];
  const settle = (id) => {
    for (const p of people) p.leave();
    const round = ['round-1', 'round-2', 'round-3', 'round-4', 'round-5'].filter((s) => s !== id), places = id?.startsWith('two') ? [id === 'two-1' ? 'two-2' : 'two-1', 'round-1', 'round-3', 'round-4'] : round;
    people = empty ? [] : PEOPLE.map(([name, looks], i) => { const s = seat(places[i]); return actors.enter({ look: looks, name, at: new Vector3(s.x, s.y, s.z), heading: s.ry, seat: 'chair', hands: 'table' }); });
  };
  settle(Object.values(views)[0].from);
  await bakeLight({ scene, engine, areas: [{ x0: -13, z0: -9, x1: 13, z1: 9 }] });
  await engine.pipeline.prepare();
  for (const group of bar.still) engine.replay.add(group);
  engine.replay.start();
  return {
    onView(view) { eyes.set(...view.cam); settle(view.from); },
    update(dt, t) {
      actors.update(dt, t, eyes);
      bar.update(dt, t);
      if (query.has('dark') && t > Number(query.get('dark'))) dim(engine); // does a wall that was recorded follow its lamps?
      if (people.some((p) => !p.ready)) engine.frame--;
    },
  };
}

function dim(engine) { const { values } = engine.sky.bounce.rooms; for (let i = 0; i < LAMPS; i++) values[5 + i * 3].multiplyScalar(0); }

/** The square as others will build it, only good enough to look out at and for the sun to come from where it will. */
function outside(ctx) {
  const { scene, materials, engine } = ctx, batch = new Batch(), signs = createSigns(materials, { size: 2048 }), all = LOTS.filter((l) => l.spec && l.width < 11);
  const house = (i, x, z, ry) => { const lot = all[i], own = batch.at({ x, y: 0, z, ry }), spec = { ...lot.spec, left: 0, right: 0 }; buildGroundFloor(own, spec, { ...ctx, signs, rng: random(spec.seed) }); raise(own, spec, { ...ctx, signs, rng: random(`${spec.seed}-upper`) }); };
  house(3, -6.8, 7, Math.PI); house(7, 6.8, 7, Math.PI); house(11, 10.6, -2, -Math.PI / 2);
  const block = (x0, z0, x1, z1, h, name, tint) => batch.add(name, box(x1 - x0, h, z1 - z0), { x: (x0 + x1) / 2, y: h / 2 + 0.1, z: (z0 + z1) / 2, tint });
  block(-16.5, -13, -10.52, -4, 5, 'brick_red'); block(-20.5, 4, -10.52, 13, 9, 'brownstone'); block(-2.45, -19, 10.5, -7, 8, 'limestone', [0.6, 0.58, 0.52]);
  // the front of the bar: a wall with its two holes
  blocks((g, o) => batch.at({ x: (ROOM.x0 + ROOM.x1) / 2, y: FLOOR, z: ROOM.z1 + WALL - 0.02, ry: 0 }).add('brick_red', g, o), ROOM.x1 - ROOM.x0 + 0.6, 6, 0.04, [
    { x: WINDOW.x - (ROOM.x0 + ROOM.x1) / 2, y: WINDOW.sill, w: WINDOW.w, h: WINDOW.h }, { x: DOOR.x - (ROOM.x0 + ROOM.x1) / 2, y: 0, w: DOOR.w, h: DOOR.h },
  ], {});
  // both openings are lined with wood, and the frame of the window stands in the middle of the wall
  const PAINT = [0.014, 0.026, 0.021], line = (x, y, w, h) => batch.add('wood_painted', box(w, h, 0.32), { x, y: FLOOR + y, z: ROOM.z1 + 0.16, tint: PAINT });
  for (const s of [-1, 1]) { line(WINDOW.x + s * (WINDOW.w / 2 + 0.001), WINDOW.sill + WINDOW.h / 2, 0.002, WINDOW.h); line(DOOR.x + s * (DOOR.w / 2 + 0.001), DOOR.h / 2, 0.002, DOOR.h); }
  line(WINDOW.x, WINDOW.sill + WINDOW.h + 0.001, WINDOW.w, 0.002); line(DOOR.x, DOOR.h + 0.001, DOOR.w, 0.002);
  const pane = batch.at({ x: WINDOW.x, y: FLOOR + WINDOW.sill, z: -7.14 }), bar = (w, h, x, y) => pane.add('wood_painted', box(w, h, 0.07), { x, y, tint: PAINT });
  for (const x of [-WINDOW.w / 2 + 0.037, -WINDOW.w / 6, WINDOW.w / 6, WINDOW.w / 2 - 0.037]) bar(Math.abs(x) > 1 ? 0.075 : 0.038, WINDOW.h, x, WINDOW.h / 2);
  for (const y of [0.037, WINDOW.h * 0.74, WINDOW.h - 0.037]) bar(WINDOW.w, y > 1 && y < 1.5 ? 0.06 : 0.075, 0, y);
  batch.add('wood_painted', box(DOOR.w, DOOR.h, 0.05), { x: DOOR.x, y: FLOOR + DOOR.h / 2, z: -7.12, tint: PAINT });
  batch.add('bluestone', new PlaneGeometry(60, 60).rotateX(-Math.PI / 2), { y: FLOOR - 0.02 });
  signs.finish();
  scene.add(batch.build(materials, { name: 'outside' }));
}
