// Faces as somebody sees them who sits in the visitor's chair, in the light of the bar: the four who live here on their own chairs (evening.js), everybody else, one at a time, on Tobin's.
//   node tools/lab.mjs src/town/figures/faces.lab.js --size 720x900 --frames 14 --view quiet-ines --view smile-ines
//   --view quiet-  smile-  laugh-  speak-  down-  brows-  blink-  half-  side-  day-  dressed-  and one of ines tobin margo sunil liv ruben …: from 1.2 m
//   --view table                 all four from the chair; table-laugh, table-drink, table-talk
import { PlaneGeometry, Vector3 } from 'three/webgpu';
import { createCompany, murmur } from './table.js';
import { LOOKS, OTHERS } from './looks.js';
import { createTalk } from './demo.js';
import { bakeLight } from '../../engine/light.js';
import { SUN_DIRECTION } from '../../engine/sky.js';
import { Batch } from '../../geometry/batch.js';
import { random } from '../../geometry/random.js';
import { box } from '../../geometry/shapes.js';
import { createSigns } from '../../materials/signs.js';
import { raise } from '../../world/facades/build.js';
import { LOTS } from '../../world/plan.js';
import { buildGroundFloor } from '../../world/shopfronts.js';
import { buildBar } from '../rooms/bar.js';
import { DOOR, FLOOR, ROOM, ROUND, SEATS, WALL, WINDOW, eyesAt } from '../rooms/bar/plan.js';
import { blocks } from '../rooms/bar/shell.js';

export const ground = false;
const ROOF = 30, SUN = Math.atan2(SUN_DIRECTION.x, SUN_DIRECTION.z); // up there no house stands in the sun
const CHAIRS = { ines: 'round-1', tobin: 'round-2', sunil: 'round-3', margo: 'round-4' }, seat = (id) => SEATS.find((s) => s.id === id), across = [ROUND.x, FLOOR + 1.05, ROUND.z], chair = eyesAt(seat('round-5')), NAMES = Object.keys(LOOKS), ALL = [...NAMES, ...Object.keys(OTHERS)];
const MOODS = { quiet: {}, smile: {}, laugh: {}, speak: {}, down: {}, brows: {}, blink: {}, half: { turn: 0.8 }, side: { turn: 1.5708 }, day: { day: true }, dayside: { day: true, turn: 0.8 }, dressed: { far: 1.45, low: 0.24 } };
// Whoever leans back a little has all four before them.
const turned = Math.atan2(across[0] - chair[0], across[2] - chair[2]), back = [chair[0] - Math.sin(turned) * 0.16, chair[1] + 0.03, chair[2] - Math.cos(turned) * 0.16];
const table = { cam: back, look: [back[0] + Math.sin(turned), back[1] - 0.17, back[2] + Math.cos(turned)], fov: 72, t: 16.6, all: true };
export const views = {
  ...Object.fromEntries(Object.entries(MOODS).flatMap(([mood, o]) => ALL.map((id) => [`${mood}-${id}`, { cam: chair, look: across, fov: 24, face: id, mood, t: id in LOOKS && !(id in OTHERS) ? 6 : 5.6, ...o }]))),
  table, 'table-laugh': { ...table, t: 4.6, play: ['laugh', 3.6] }, 'table-drink': { ...table, t: 5.6, play: ['drink', 3] }, 'table-talk': { ...table, t: 21 },
};

export default async function lab({ scene, camera, materials, engine }) {
  const bar = await buildBar({ materials, engine });
  for (const group of [...bar.still, ...bar.moving]) scene.add(group);
  outside({ scene, materials, engine });
  const eyes = new Vector3(), STEP = 1 / 60;
  let company = null, busy = false;
  async function settle(view) {
    busy = true; company?.close(); company = await createCompany({ group: scene, materials, seed: 'evening' });
    const people = {};
    ALL.forEach((name, k) => {
      if (view.all ? k >= NAMES.length : name !== view.face) return;
      const s = seat(CHAIRS[name] || CHAIRS.tobin), place = view.day ? { seat: { kind: 'stand', x: 0, y: ROOF, z: 0, ry: SUN - 0.7 }, table: null, cup: null } : { seat: s, table: bar.tables.find((t) => t.id === s.table), cup: bar.cups(s.id) };
      people[name] = company.seat({ id: name, look: LOOKS[name], ...place });
    });
    if (view.day) eyes.set(Math.sin(SUN - 0.7) * 2, ROOF + 1.55, Math.cos(SUN - 0.7) * 2); else eyes.set(...view.cam);
    for (let t = 0; !company.ready; t++) { company.update(0, t, eyes); await new Promise((ok) => { setTimeout(ok, 4); }); }
    const talk = createTalk({ company, people }), until = view.t; let played = 0; const p = people[view.face], close = (t) => Math.abs(played - (until - t)) < STEP / 2;
    if (p || view.play) for (const o of Object.values(people)) o.look('you');
    while (played < until) {
      if (view.all && !view.play) talk.update(STEP);
      if (view.play && Math.abs(played - view.play[1]) < STEP / 2) for (const o of Object.values(people)) o.play(view.play[0]);
      if (view.mood === 'smile' && close(0.9)) p.show({ smile: 0.85, brows: 0.25 });
      if (view.mood === 'brows' && close(0.6)) p.show({ brows: 1 });
      if (view.mood === 'laugh' && close(0.85)) p.play('laugh');
      if (view.mood === 'speak') p.speak(played > until - 0.2 ? 0.95 : murmur(played));
      if (view.mood === 'down' && close(1.6)) p.look('table');
      if (view.mood === 'blink' && close(0.08)) company.people.get(view.face).figure.hero.inside().face.close();
      company.update(STEP, 1e6 + played, eyes); played += STEP;
    }
    if (p) { const at = p.head(), way = eyes.clone().sub(at).setY(0).normalize(), c = Math.cos(view.turn || 0), s = Math.sin(view.turn || 0), side = new Vector3(way.x * c + way.z * s, 0, way.z * c - way.x * s); camera.position.copy(at).addScaledVector(side, view.far || 1.2).setY(view.day ? at.y + 0.02 : eyes.y); camera.lookAt(at.x, at.y - (view.low || 0.03), at.z); }
    busy = false;
  }
  await settle(views.table);
  await bakeLight({ scene, engine, areas: [{ x0: -13, z0: -9, x1: 13, z1: 9 }] });
  await engine.pipeline.prepare();
  for (const group of bar.still) engine.replay.add(group);
  engine.replay.start();
  return {
    onView(view) { settle(view).catch((e) => console.error(e)); },
    update(dt, t) { bar.update(dt, t); if (busy || company.compiling.busy) engine.frame--; else company.update(0, t, eyes); },
  };
}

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
