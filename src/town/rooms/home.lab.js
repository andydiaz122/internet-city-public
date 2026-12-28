// The visitor's home on its own, with the wall of its house and a piece of street outside the window.
//   node tools/lab.mjs src/town/rooms/home.lab.js --sheet
import { Group, Vector3 } from 'three/webgpu';
import { createActors } from '../../../features/stage/actor.js';
import { Batch } from '../../geometry/batch.js';
import { box } from '../../geometry/shapes.js';
import { buildHome } from './home.js';

export const ground = false;
const EYES = 1.6, SITS = 1.18;
const GUEST = { body: 'b', height: '1.70', build: 'usual', skin: '#c98d68', hair: 'bun', hairColour: '#5b3a22', topStyle: 'sweater', top: '#46606b', bottomStyle: 'chinos', bottom: '#3a3a40', shoes: '#2a2420', eyes: '#4a3a2a' };

/** cam and look in the world; at: one of the home's places, seen with the eyes of whoever is there */
export const views = {
  stairs: { cam: [-6.6, 1.7, 10.0], look: [-4.2, 1.05, 13.4], fov: 58 },
  door: { cam: [-6.75, 0.15 + EYES, 7.6], look: [-7.5, 1.2, 11.6], fov: 70 },
  desk: { at: 'desk', sits: true, look: [-8.98, 1.0, 7.4], cam: [0, 0, 0], fov: 66 },
  mirror: { at: 'mirror', look: [-3.45, 1.32, 8.75], cam: [0, 0, 0], fov: 60 },
  aside: { cam: [-5.0, 1.75, 9.9], look: [-3.45, 1.3, 8.6], fov: 60 },
  ledger: { at: 'ledger', look: [-6.8, 1.12, 12.9], cam: [0, 0, 0], fov: 60 },
  fire: { cam: [-8.3, 1.18, 10.9], look: [-9.6, 0.62, 11.05], fov: 50 },
  stove: { cam: [-5.2, 1.7, 9.2], look: [-8.9, 0.85, 12.0], fov: 62 },
};

export default async function lab({ engine, scene, camera, materials, query }) {
  const home = await buildHome({ materials, engine });
  scene.add(home.still, home.moving);
  home.air();
  if (query.get('written') !== '0') { // what the shell of the town will write there: the visitor's own words
    home.write('desk', 'On Thursday I tell my father that I will not take over the shop. I want to say it before he shows me the new oven.');
    home.write('ledger', [
      { day: '3.', room: 'The office', did: 'Asked what the work is like before I spoke about money. Took the glass of water. Was asked about the gap of two years and said it plainly.' },
      { day: '5.', room: 'The bakery', did: 'Said it in the second minute. He talked about flour for a while.' },
      { day: '5.', room: 'The bakery', did: 'Let him finish first. He asked who told me that I had to.' },
      { day: '9.', room: 'The long table', did: 'Did not say anything until somebody asked me.' },
    ]);
  }
  // The front of the house with its two holes, and what one sees through them.
  const street = new Batch(), front = (x0, x1, y0, y1) => street.add('brick_painted', box(x1 - x0, y1 - y0, 0.28), { x: (x0 + x1) / 2, y: (y0 + y1) / 2, z: 7.15, tint: [0.9, 0.86, 0.76] });
  front(-10.5, -9.75, 0, 3.2); front(-8.25, -7.175, 0, 3.2); front(-6.225, -3, 0, 3.2); front(-9.75, -8.25, 0, 1.05); front(-9.75, -8.25, 2.45, 3.2); front(-7.175, -6.225, 2.25, 3.2);
  street.add('paving_stone', box(40, 0.1, 30), { x: -6, y: 0.1, z: -8 }); street.add('brick_red', box(12, 8, 0.4), { x: -12, y: 4, z: -8, tint: [0.9, 0.8, 0.7] }); street.add('stucco', box(9, 7, 0.4), { x: -1, y: 3.5, z: -9, tint: [0.95, 0.85, 0.65] });
  scene.add(street.build(materials));
  const people = new Group(); scene.add(people);
  const actors = createActors({ group: people, materials });
  actors.compiling.watch(engine.renderer);
  let guest = null;
  if (query.get('people') !== '0') { const s = home.seats.find((q) => q.id === 'reading'); guest = actors.enter({ look: GUEST, name: 'guest', at: new Vector3(s.x, s.y, s.z), heading: s.ry, seat: s.kind, hands: 'knees' }); }
  let held = null, seen = false; // the lab counts pictures before it takes one: it has to wait until the guest has come, piece by piece
  return {
    update(dt, t) { if (held !== null) engine.frame = held; home.update(dt, t); actors.update(dt, t, camera.position); },
    async onView(view) {
      if (!seen) {
        seen = true; held = engine.frame;
        for (let calm = 0, i = 0; calm < 40 && i < 900; i++) { await new Promise(requestAnimationFrame); calm = actors.compiling.busy || (guest && !guest.ready) ? 0 : calm + 1; }
        held = null;
      }
      if (!view.at) return;
      const p = home.places[view.at]; camera.position.set(p.x + Math.sin(p.ry) * 0.12, p.y + (view.sits ? SITS : EYES), p.z + Math.cos(p.ry) * 0.12); camera.lookAt(...view.look);
    },
  };
}
