// The square on its own: node tools/lab.mjs src/town/square.lab.js --sheet
//   --query light=0      without the baked light, which is quicker
//   --query light=near   the light worked out for the square and its houses only, the streets behind the ropes take what they get
//   --query rays=240     more rays for every point of the baked light
//   --query rooms=0      nothing behind the windows of bar and home
//   --query open=1       all doors open
//   --query visitor=2,1  somebody stands there, for the pigeons
import { Box3, Vector3 } from 'three/webgpu';
import { bakeLight } from '../engine/light.js';
import { Batch } from '../geometry/batch.js';
import { linear } from '../geometry/colour.js';
import { box } from '../geometry/shapes.js';
import { lit } from '../world/shopfronts/room.js';
import { HOUSES, PAVING, START } from './plan.js';
import { buildTown } from './town.js';

export const ground = false;
// Where the camera of the page hangs when somebody arrives: 4.7 m behind the figure and 0.4 m to its right. This is the first picture a visitor really gets.
const BEHIND = [START.x + Math.sin(START.yaw) * 4.7 + Math.cos(START.yaw) * 0.4, 1.8, START.z + Math.cos(START.yaw) * 4.7 - Math.sin(START.yaw) * 0.4];
const EYE = 1.75, ahead = (yaw, far = 10, up = 0.7) => [START.x - Math.sin(yaw) * far, EYE + up, START.z - Math.cos(yaw) * far];
const from = (cam, look, fov = 50) => ({ cam, look, fov });
export const views = {
  start: from([START.x, EYE, START.z], ahead(START.yaw), 55),
  behind: from(BEHIND, [BEHIND[0] - Math.sin(START.yaw), BEHIND[1] - 0.032, BEHIND[2] - Math.cos(START.yaw)], 47),
  home: from([-6.7, EYE, 5.2], [1.5, 2.6, -7], 55),
  bardoor: from([-4, EYE, -6.6], [2.5, 2.0, 7], 60),
  bar: from([-3.0, EYE, 2.6], [-6.4, 2.7, -7], 50),
  reading: from([-0.5, EYE, 3.6], [4.4, 3.2, -7], 52),
  set: from([-1.5, EYE, 2.4], [10.5, 3.4, -0.4], 55),
  homefront: from([-3.6, EYE, -2.2], [-7.2, 2.6, 7], 50),
  restaurant: from([1.5, EYE, -3.2], [6.9, 2.9, 7], 55),
  main: from([4.5, EYE, 0.8], [-12, 2.6, -0.4], 50),
  lane: from([0.8, EYE, -3], [0, 2.2, 12], 50),
  seat: from([-7.0, 1.18, -9.6], [-5.6, 1.5, 3], 60),
  tree: from([-4.1, EYE, 0.8], [-3.2, 1.9, -7], 60),
  above: from([0, 34, 26], [0, 0, 0], 45),
};
// Close to what a hand or an eye comes near.
Object.assign(views, {
  c_barup: from([-5.2, 3.6, -3.2], [-6.6, 5.2, -7], 45), c_bardoor: from([-3.4, 1.7, -4.2], [-4.6, 1.5, -7], 50), c_readdoor: from([3.2, 2.2, -2.6], [4, 3.2, -7], 50),
  c_readwin: from([0.6, 1.9, -4.4], [-0.6, 2.6, -7], 50), c_homedoor: from([-5.6, 1.7, 3.9], [-6.9, 1.7, 7], 50), c_canopy: from([6.2, 1.9, 1.5], [10.5, 2.7, 0.3], 50), c_mixer: from([1.4, 1.7, 3.2], [4.6, 1.2, 7], 50),
  c_bench: from([-2.6, 1.65, 0.9], [-5.2, 0.5, -1.6], 50), c_table: from([-0.6, 1.6, -2.4], [0.9, 0.6, -4.8], 50), c_pump: from([4.6, 1.6, -0.4], [6.2, 0.5, -3.2], 50), c_cart: from([-0.6, 1.6, 8.6], [0.2, 0.6, 12.4], 50),
  c_puddle: from([2.6, 1.6, 1.2], [3.7, 0.2, -1.75], 45), c_birds: from([-0.6, 1.5, 2.6], [1.5, 0.2, 0.75], 45), c_farpuddle: from([0.2, 1.75, 5.6], [3.6, 0.2, -1.75], 24),
  c_letters: from([-7.6, 1.6, -4.0], [-10.0, 1.0, -5.0], 50), c_rope: from([-11.6, 1.6, 0.9], [-15.6, 1.0, -0.3], 50), c_pots: from([-6.4, 1.6, -4.4], [-8.4, 0.7, -7], 50),
});
for (let i = 0; i < 5; i++) views[`turn${i}`] = from([START.x, EYE, START.z], ahead(START.yaw + 0.95 - i * 0.42), 55);

/** Something plausible behind the glass and the doors until the rooms of the other lanes are there. The bar gets its inner south wall with both openings. */
function standIn(materials) {
  const b = new Batch(), put = (g, o) => lit(b, g, { rough: 0.7, ...o }), { bar, home, set } = HOUSES, y = PAVING;
  for (const [[x0, z0, x1, z1], h, wall, light] of [[bar.room, 3.1, '#6b4a30', 0.3], [home.room, 2.7, '#d8c49a', 0.55], [set.room, 2.8, '#6e2f2a', 0.35]]) {
    const w = x1 - x0, d = z1 - z0, x = (x0 + x1) / 2, z = (z0 + z1) / 2, tint = linear(wall);
    put(box(w, 0.02, d, { base: true }), { x, y: y - 0.02, z, tint: linear('#6b4527'), light: 0.4, day: 0.4 }); put(box(w, 0.02, d), { x, y: y + h, z, tint, light: light * 0.9 });
    for (const [px, pz, a, c] of [[x, z0, w, 0.04], [x0, z, 0.04, d], [x1, z, 0.04, d]]) if (z1 !== 0.95 || px !== x0) put(box(a, h, c, { base: true }), { x: px, y, z: pz, tint, light });
    if (z1 === 0.95) { put(box(w, h, 0.04, { base: true }), { x, y, z: z1, tint, light }); continue; }
    for (const s of [-0.25, 0.22]) { put(box(0.22, 0.14, 0.22), { x: x + w * s, y: y + 2.0, z: z - 0.4, tint: [1, 0.78, 0.45], glow: 3 }); put(box(1.0, 0.05, 1.0), { x: x + w * s, y: y + 0.74, z: z - 0.4, tint: linear('#7a4c28'), light: 0.8 }); }
  }
  const [x0, , x1] = bar.room, { door, window: hole } = bar, from = hole.x - hole.w / 2, to = hole.x + hole.w / 2, wall = (a, c, y0, y1) => put(box(c - a, y1 - y0, 0.02, { base: true }), { x: (a + c) / 2, y: y + y0, z: -7.31, tint: linear('#7a5a3c'), light: 0.35, day: 0.2 });
  wall(x0, from, 0, 3.1); wall(from, to, 0, hole.y); wall(from, to, hole.y + hole.h, 3.1); wall(to, door.x - door.w / 2, 0, 3.1); wall(door.x - door.w / 2, door.x + door.w / 2, door.h, 3.1); wall(door.x + door.w / 2, x1, 0, 3.1);
  return b.build(materials, { name: 'stand-in rooms', castShadow: false });
}

export default async function lab({ scene, materials, engine, query }) {
  const t0 = performance.now(), town = await buildTown({ scene, materials, engine }), built = Math.round(performance.now() - t0);
  if (query.get('rooms') !== '0') scene.add(standIn(materials));
  if (query.has('open')) for (const door of town.doors) door.open(+query.get('open'));
  town.update(0, 0);
  await materials.ready();
  if (query.get('light') !== '0') {
    const t1 = performance.now();
    const near = query.get('light') === 'near', rays = query.has('rays') ? { rays: +query.get('rays') } : {};
    const area = near ? { bounds: new Box3(new Vector3(-17, 0, -15), new Vector3(24, 14, 15)), areas: [{ x0: -11.5, z0: -14, x1: 22.5, z1: 14 }] } : { bounds: new Box3(new Vector3(-34, 0, -20), new Vector3(28, 14, 30)) };
    await bakeLight({ scene, engine, ...area, ...rays });
    window.__baked = Math.round(performance.now() - t1);
  }
  await engine.pipeline.prepare();
  window.__town = { built, baked: window.__baked, triangles: town.triangles };
  return { update: (dt, t) => town.update(dt, t, query.has('visitor') ? { x: +query.get('visitor').split(',')[0], z: +query.get('visitor').split(',')[1] } : { x: START.x, z: START.z }) };
}
