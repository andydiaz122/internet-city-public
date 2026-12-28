// The set house on its own: every room from the visitor's seat and from its door with people in the other seats, and the change of rooms.
//   node tools/lab.mjs src/town/rooms/sets.lab.js --view office-seat
//   node tools/lab.mjs src/town/rooms/sets.lab.js --query room=office --query numbers=1
import { Group, Vector3 } from 'three/webgpu';
import { createActors } from '../../../features/stage/actor.js';
import { buildSetHouse } from './sets.js';

export const ground = false;
const HOST = { body: 'b', height: '1.70', build: 'usual', skin: '#c98d68', hair: 'bun', hairColour: '#5b3a22', topStyle: 'sweater', top: '#46606b', bottomStyle: 'chinos', bottom: '#3a3a40', shoes: '#2a2420', glasses: true, eyes: '#4a3a2a' };
const THIRD = { body: 'a', height: '1.82', build: 'sturdy', skin: '#e0b090', hair: 'short', hairColour: '#8a8478', topStyle: 'sweater', top: '#7a5a3a', bottomStyle: 'chinos', bottom: '#4a4640', shoes: '#2a2420', beard: 'stubble', eyes: '#5a7080' };
const LOOKS = [HOST, THIRD, { ...HOST, hair: 'long', hairColour: '#2a2220', top: '#8a4a3a', glasses: false }, { ...THIRD, build: 'slim', top: '#4a5a48', hairColour: '#3a2a20' }, { ...HOST, body: 'b', top: '#c0a060' }];

/** Views in the room's own frame: from the seat of the visitor, and from the door. */
export const views = {
  'office-seat': { room: 'office', seat: 'you', cam: [0, 0, 0], look: [0.95, 1.02, -0.9], fov: 60 },
  'office-door': { room: 'office', eye: [-1.28, 1.6, 1.75], cam: [0, 0, 0], look: [0.1, 1.0, -0.9], fov: 66 },
  'office-window': { room: 'office', seat: 'you', cam: [0, 0, 0], look: [-1.6, 1.0, -0.75], fov: 60 },
  'office-desk': { room: 'office', seat: 'you', cam: [0, 0, 0], look: [0.42, 0.62, -0.2], fov: 48 },
  'meeting-seat': { room: 'meeting', seat: 'you', cam: [0, 0, 0], look: [0.9, 0.98, -0.32], fov: 68 },
  'meeting-screen': { room: 'meeting', seat: 'you', cam: [0, 0, 0], look: [-0.2, 1.1, -2.2], fov: 62 },
  'meeting-door': { room: 'meeting', eye: [0.8, 1.6, 3.1], cam: [0, 0, 0], look: [-0.75, 0.95, -0.6], fov: 68 },
  'meeting-board': { room: 'meeting', eye: [0.5, 1.6, -2.4], cam: [0, 0, 0], look: [-0.75, 1.15, 2], fov: 64 },
  'kitchen-seat': { room: 'kitchen', seat: 'you', cam: [0, 0, 0], look: [-0.62, 1.02, -0.6], fov: 64 },
  'kitchen-door': { room: 'kitchen', eye: [0.75, 1.6, 2.1], cam: [0, 0, 0], look: [-0.75, 1.0, -0.4], fov: 68 },
  'kitchen-dresser': { room: 'kitchen', seat: 'you', cam: [0, 0, 0], look: [1.6, 1.05, 0.0], fov: 64 },
  'kitchen-back': { room: 'kitchen', eye: [1.6, 1.6, -1.2], cam: [0, 0, 0], look: [-1.4, 0.95, 1.0], fov: 68 },
  'bakery-seat': { room: 'bakery', seat: 'you', cam: [0, 0, 0], look: [-0.68, 1.02, -0.6], fov: 66 },
  'bakery-door': { room: 'bakery', eye: [0.75, 1.6, 2.1], cam: [0, 0, 0], look: [-0.75, 1.0, -0.5], fov: 70 },
};

/** The change of rooms as six pictures in a row: curtain shut, half, open; and the hall from the side. eye in the world */
// One room gives way to another: a, b before; c shut; d, e, f after.
for (const [name, room, at] of [['a', 'bakery', 1], ['b', 'bakery', 0.45], ['c', 'bakery', 0], ['d', 'office', 0.35], ['e', 'office', 0.6], ['f', 'office', 1]]) views[`change-${name}`] = { room, curtain: at, world: true, cam: [10.95, 1.72, 0.42], look: [15.5, 1.38, -0.55], fov: 64 };
// Somebody asks for a room that does not exist, and then a guest does not come: the curtain has to be open in the end and the kitchen has to stand.
views.unknown = { room: 'kitchen', unknown: 'attic', world: true, cam: [10.95, 1.72, 0.42], look: [15.5, 1.35, -0.3], fov: 74 };
// The door behind the visitor: shut once they sit, open when they get up and go back to it.
views['door-in'] = { room: 'kitchen', seat: 'you', walks: [[12, 1.7, 0], [15.26, 1.33, -2]], cam: [0, 0, 0], look: [0.8, 1.1, 2.5], fov: 74 };
views['door-out'] = { room: 'kitchen', eye: [0.35, 1.6, 1.15], walks: [[12, 1.7, 0], [15.26, 1.33, -2]], cam: [0, 0, 0], look: [0.85, 1.1, 2.5], fov: 74 };
views.hall = { room: 'office', curtain: 1, world: true, cam: [13.25, 1.75, -3.4], look: [17.5, 1.6, 0.2], fov: 74 };
views.numbers = { numbers: ['office', 'meeting', 'kitchen', 'bakery', null, 'meeting', 'bakery', 'kitchen', 'office', null], cam: [11.0, 1.75, 0.25], look: [15.5, 1.35, -0.15], fov: 62 };

export default async function lab({ engine, scene, camera, materials, query }) {
  const house = await buildSetHouse({ materials, engine });
  scene.add(house.still, house.moving);
  const people = new Group();
  scene.add(people);
  const actors = createActors({ group: people, materials });
  actors.compiling.watch(engine.renderer);
  let there = [], current = null;
  async function furnish(id) {
    if (current === id) return;
    current = id;
    for (const a of there) a.leave();
    there = [];
    const room = await house.show(id);
    console.log(JSON.stringify(house.times)); // the lab prints what a change took
    if (query.get('people') === '0') return;
    room.seats.filter((s) => s.id !== 'you').forEach((s, i) => { there.push(actors.enter({ look: LOOKS[i % LOOKS.length], name: `${id}-${s.id}`, at: new Vector3(s.x, s.y, s.z), heading: s.ry, seat: s.kind, hands: s.table ? 'table' : 'knees' })); });
    const from = performance.now();
    for (let calm = 0; calm < 40 && performance.now() - from < 20000;) { await new Promise(requestAnimationFrame); calm = actors.compiling.busy || there.some((a) => !a.ready) ? 0 : calm + 1; } // people come in pieces, one a picture
  }
  /** What must not leave the visitor before a shut curtain: a room that does not exist, a guest who does not come. */
  async function refused({ room, unknown }) {
    const wait = async (n) => { for (let i = 0; i < n; i++) await new Promise(requestAnimationFrame); }, message = (promise) => promise.then(() => 'nothing', (error) => error.message);
    const said = await message(house.show(unknown)), late = await message(house.show(room, { before: async () => { await wait(30); throw new Error('nobody came'); } }));
    let chairs = 0;
    await house.show('office', { before: async (there) => { await wait(60); chairs = there.seats.length; } });
    await house.show(room);
    console.log(JSON.stringify({ asked: unknown, said, late, chairs, stands: house.room?.id ?? null }));
  }
  /** Changes rooms again and again and notes the longest pause between two pictures. */
  async function measure(ids) {
    for (let i = 0; i < 90; i++) await new Promise(requestAnimationFrame);
    const { info } = engine.renderer;
    for (const id of ids) {
      let last = performance.now(), longest = 0, on = true;
      const watch = (now) => { longest = Math.max(longest, now - last); last = now; if (on) requestAnimationFrame(watch); };
      requestAnimationFrame((now) => { last = now; requestAnimationFrame(watch); });
      const from = performance.now();
      await house.show(id);
      on = false;
      for (let i = 0; i < 20; i++) await new Promise(requestAnimationFrame);
      console.log(JSON.stringify({ to: id, ms: Math.round(performance.now() - from), longestPicture: +longest.toFixed(1), ...house.times, begun: undefined, geometries: info.memory.geometries, textures: info.memory.textures, megabytes: { textures: +(info.memory.texturesSize / 1048576).toFixed(1), corners: +((info.memory.attributesSize + info.memory.indexAttributesSize) / 1048576).toFixed(1) }, triangles: info.render.triangles, draws: info.render.drawCalls }));
    }
  }
  const eyes = new Vector3(), at = new Vector3();
  let held = null; // the lab counts pictures before it takes one: it has to wait until the room is up
  return {
    update(dt, t) { if (held !== null) engine.frame = held; house.update(dt, t); actors.update(dt, t, camera.position); },
    async onView(view) {
      if (view.numbers) { held = engine.frame; try { await measure(view.numbers); } finally { held = null; } return; }
      if (!view.room) return;
      held = engine.frame;
      if (view.walks) { current = null; await house.clear(); } // a door that nobody has touched yet
      try { await furnish(view.room); if (view.unknown) await refused(view); for (const at of view.walks ?? []) { camera.position.set(...at); for (let i = 0; i < 100; i++) await new Promise(requestAnimationFrame); } } finally { held = null; }
      const { matrix } = house.room;
      if (view.curtain !== undefined) house.curtain(view.curtain);
      house.air(); // as the town does after its light has been worked out: it has to look the same
      if (!view.walks) house.room.door(view.door ?? (view.world ? 1 : 0)); // whoever is in the room has shut the door
      if (view.world) { camera.position.set(...view.cam); camera.lookAt(...view.look); return; }
      if (view.seat) { const s = house.room.seats.find((q) => q.id === view.seat); eyes.set(s.x, s.y + 1.18, s.z); eyes.x += Math.sin(s.ry) * 0.12; eyes.z += Math.cos(s.ry) * 0.12; } else eyes.set(...view.eye).applyMatrix4(matrix);
      at.set(...view.look).applyMatrix4(matrix);
      camera.position.copy(eyes); camera.lookAt(at);
    },
  };
}
