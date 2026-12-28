// The visitor's home: one room behind the door on the north side of its house. It never changes, so it is worked out once.
//   const home = await buildHome({ materials, engine });
//   scene.add(home.still, home.moving);  home.air();          the second after the light of the town has been worked out
//   home.places.desk  { x, y, z, ry }                          where one stands or sits, in the world; ry 0 looks toward +z
//   home.write('desk', 'the talk about the job, on Thursday')            stands on the sheet at the window
//   home.write('ledger', [{ day: '3.', room: 'The office', did: 'Asked what the work is before I spoke about money.' }])      the last ten are shown
//   home.mirror  { matrix, w, h }                              the glass on the wall
//   home.reflection.update(eyes, hero.group, there)            shows the visitor in it, see house/reflection.js
import { Group } from 'three/webgpu';
import { placement } from '../../geometry/batch.js';
import { home as data } from './house/room.js';
import { gather, meshes } from './sets/build.js';
import { boundsOf, describe, sidesOf } from './sets/describe.js';
import { createRoomLight } from './sets/light.js';
import { createPrint } from './sets/print.js';
import { createReflection } from './house/reflection.js';

const FLOOR = 0.15, EYES = 1.6;
export const STANDS = { x: -6.75, y: FLOOR, z: 10.3, ry: Math.PI }; // its door looks north

/** @returns the shape the contract asks of a room, see brief, and places */
export async function buildHome({ materials, engine, scene = null }) {
  const matrix = placement(STANDS), inside = boundsOf(matrix, data.size), all = boundsOf(matrix, data.size, data.beyond);
  const lo = [all.lo[0] - 0.12, FLOOR - 0.05, all.lo[2] - 0.12], hi = [all.hi[0] + 0.12, inside.hi[1] + 0.9, all.hi[2] + 0.12];
  const print = createPrint({ size: 1024, view: [4, 4] }), light = createRoomLight({ materials, name: 'home', lo, hi, print });
  const site = await gather(data, { matrix, light, print, materials, pause: async () => {} });
  await light.shine({ parts: site.parts, lights: site.lights, room: { ...inside, sides: sidesOf(matrix, data), inner: all } });
  print.send();
  const still = new Group(), moving = new Group(), turns = [];
  still.name = 'home'; moving.name = 'home, what moves'; moving.userData.bake = false;
  for (const { mesh, turn } of meshes(site, materials, 'home')) { if (turn) { moving.add(mesh); turns.push([mesh, turn]); } else still.add(mesh); }
  const { id, box, seats, tables, noise, obstacles, tall } = describe(data, matrix, STANDS.ry, placement);
  const e = matrix.elements, place = ({ x, z, ry }) => ({ x: e[0] * x + e[8] * z + e[12], y: FLOOR, z: e[2] * x + e[10] * z + e[14], ry: ry + STANDS.ry });
  const places = Object.fromEntries(Object.entries(data.places).map(([name, p]) => [name, place(p)]));
  await materials.ready(); // the photograph for the mirror needs the pictures of all surfaces
  for (const glass of site.mirrors) light.photograph(engine.renderer, { group: still, ...glass, eye: [places.mirror.x, FLOOR + EYES, places.mirror.z], sky: [0.85, 0.95, 1.1] });
  return {
    id, still, moving, obstacles, tall, box, seats, tables, noise,
    cups: () => null, // nobody is served here
    places,
    /** People in here take their light from the city's own; it is written into it once that has been worked out. */
    air() { light.air(engine, { lo: [box.x0 - 0.5, FLOOR, box.z0 - 0.3], hi: [box.x1 + 0.5, box.y1, box.z1 + 0.5] }, inside); },
    mirror: site.mirrors[0],
    reflection: scene && engine.renderer ? createReflection({ renderer: engine.renderer, scene, glass: site.mirrors[0], photo: light.photo }) : null,
    write(where, words) {
      if (where === 'desk') print.write('sheet', words);
      else if (where === 'ledger') for (const page of ['ledger left', 'ledger right']) print.write(page, words);
      else throw new RangeError(`One can write at the desk and in the ledger, not at "${where}".`);
    },
    update(dt, t) { for (const [group, turn] of turns) turn(group, dt, t); },
  };
}
