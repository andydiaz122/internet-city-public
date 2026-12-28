// The set house: a hall in which one room after another is put up, behind a curtain in the way in.
//   const house = await buildSetHouse({ materials, engine });
//   const room = await house.show('office');      the curtain falls, the old room goes, the new one is built, the curtain opens
//   await house.show('kitchen', { before: async (room) => { … } });      the curtain waits until, say, everybody has sat down
//   await house.clear();
// A room is data (sets/rooms.js). Nothing is compiled when it changes: all rooms wear the same materials (sets/light.js), which read their
// light and their pictures from textures that are filled anew. The work is cut into slices, so that the street goes on being drawn.
import { Group, Vector3 } from 'three/webgpu';
import { Batch, placement } from '../../geometry/batch.js';
import { compileBeside } from '../../people/visitors/compile.js';
import { slab } from '../../world/shopfronts/kit.js';
import { gather, meshes } from './sets/build.js';
import { ENTRANCE, FLOOR, HALL, SLATE, buildCurtain, buildHall } from './sets/hall.js';
import { boundsOf, describe, sidesOf, tallOf } from './sets/describe.js';
import { createRoomLight } from './sets/light.js';
import { createPrint } from './sets/print.js';
import { ROOMS } from './sets/rooms.js';

const FRONT = 14.12; // x of the inner side of the wall with the door: whoever comes through the curtain has a step to go
const WALL = 0.1; // metres, with its uprights a little more
const SLICE = 5; // milliseconds of work between two pictures
const TURN = -Math.PI / 2; // a room has its door toward the street, which lies in the west
const CURTAIN = 0.32; // seconds it takes to fall or to open
/** Metres from the door of a room: it falls shut behind whoever is farther in, and opens for whoever comes nearer than OPENS. The nearest chair stands 1.9 m from its door. */
export const SHUTS = 1.75;
const OPENS = 1.6;

/** Whatever a room may be made of. Each is compiled once, when the house is built, and never again. */
const SURFACES = ['stucco', 'wood_painted', 'wood_varnished', 'plywood', 'fabric', 'metal_painted', 'glazed_tile', 'lino', 'glaze', 'polish', 'glow', 'print', 'outside', 'clear'];

const picture = () => new Promise((done) => { requestAnimationFrame(done); });
const smooth = (t) => t * t * (3 - 2 * t);

/** Where a room stands: its door before the way in, unless it is so wide that it would go through the wall of the hall. */
export function standsAt({ size: [w, d], openings }) {
  const door = openings.find((o) => o.kind === 'door' && o.wall === 's'), room = (HALL.z1 - HALL.z0) / 2 - w / 2 - WALL - 0.04;
  return placement({ x: FRONT + d / 2, y: FLOOR, z: Math.max(-room, Math.min(room, -(door?.at ?? 0))), ry: TURN });
}

/** @returns what the contract of the town asks for, see brief: { still, moving, obstacles, tall, box, show, clear, list, update } */
export async function buildSetHouse({ materials, engine }) {
  const print = createPrint(), lo = [FRONT - 0.2, FLOOR - 0.05, HALL.z0 + 0.02], hi = [HALL.x1 - 0.55, FLOOR + 3.15, HALL.z1 - 0.02];
  const light = createRoomLight({ materials, name: 'set', lo, hi, print });
  const dusk = createRoomLight({ materials, name: 'hall', lo: [ENTRANCE.x0 - 0.1, FLOOR - 0.05, HALL.z0 - 0.1], hi: [HALL.x1 + 0.1, HALL.y1 + 0.1, HALL.z1 + 0.1], print });
  const hall = buildHall({ materials, light: dusk }), curtain = buildCurtain({ materials, light: dusk });
  await dusk.shine({ parts: hall.parts, lights: hall.lights, room: { lo: [HALL.x0, HALL.y0, HALL.z0], hi: [HALL.x1, HALL.y1, HALL.z1], sides: Array(6).fill([0.05, 0.045, 0.04]) } });
  const moving = new Group(), stage = new Group();
  moving.name = 'set house, what changes'; moving.userData.bake = false;
  moving.add(curtain.group, stage);
  const compiling = compileBeside((o) => { for (let p = o; p; p = p.parent) if (p === stage) return true; return false; });
  compiling.watch(engine.renderer);

  const crumbs = samples({ materials, light });
  stage.add(crumbs);
  moving.add(hall.spare);

  const box = { x0: HALL.x0, z0: HALL.z0, x1: HALL.x1, z1: HALL.z1, y0: HALL.y0, y1: HALL.y1 };
  const house = { still: hall.still, moving, obstacles: [...hall.obstacles], tall: tallOf(hall.obstacles, FLOOR), box, list: Object.keys(ROOMS), titles: Object.values(ROOMS).map(({ title }) => title), slate: SLATE, show, clear, update,
    /** Where the chairs and tables of a room will be, before it is put up; null for a room that there is not. */
    plan: (id) => (ROOMS[id] ? { ...describe(ROOMS[id], standsAt(ROOMS[id]), TURN, placement), cups: () => null } : null), room: null, times: null,
    /** Writes the light of the room into the city's own once more, for the people in it: needed whenever the light of the town has been worked out anew. */
    air() { up?.air(); },
    /** Holds the curtain at a place between 0 and 1, for pictures of it. */
    curtain(at) { open = wanted = at; curtain.set(smooth(at)); } };
  let up = null, open = 0, wanted = 0, seen = 0, turn = Promise.resolve(), clock = 0;
  curtain.set(0);

  /** Lets a picture be drawn whenever a slice of work is over. */
  function slices(times) {
    let from = performance.now();
    return async () => { const spent = performance.now() - from; if (spent < SLICE) return; times.longest = Math.max(times.longest, spent); times.work += spent; await picture(); from = performance.now(); };
  }

  const gone = []; // rooms that have been taken away: what three keeps about each of their meshes goes when the next room has been drawn, for until then it holds the programs on the chip
  function takeAway() {
    if (!up) return;
    stage.remove(up.group);
    up.group.traverse((o) => o.geometry?.dispose());
    gone.push(up.group);
    up = null; house.room = null;
    house.obstacles.splice(0, house.obstacles.length, ...hall.obstacles);
    house.tall.splice(0, house.tall.length, ...tallOf(hall.obstacles, FLOOR));
  }

  async function curtainAt(to) { wanted = to; while (Math.abs(open - to) > 0.001) await picture(); }

  /** Opens the curtain once everybody has sat down; also when somebody could not come, or the visitor would stand before it for ever. */
  async function reveal(before) { try { await before?.(house.room); } finally { await curtainAt(1); } }

  async function change(id, before) {
    if (id && id === house.room?.id) { if (before) await curtainAt(0); await reveal(before); return house.room; } // it stands there already
    const data = ROOMS[id];
    if (id && !data) throw new RangeError(`There is no room called "${id}". There are: ${Object.keys(ROOMS).join(', ')}.`); // before the curtain falls
    const times = { id, longest: 0, work: 0, begun: performance.now() }, mark = (name) => { times[name] = Math.round(performance.now() - times.begun); };
    const falls = curtainAt(0);
    if (!id) { await falls; takeAway(); house.times = times; return null; }
    const matrix = standsAt(data), wide = boundsOf(matrix, data.size).lo[2] < HALL.z0 + 1.2;
    print.wipe();
    await falls; mark('fallen');
    takeAway();
    hall.spare.visible = !wide;
    const pause = slices(times);
    const site = await gather(data, { matrix, light, hall: dusk, print, materials, pause }); mark('gathered');
    const inside = boundsOf(matrix, data.size);
    await light.shine({ parts: site.parts, lights: site.lights, room: { ...inside, sides: sidesOf(matrix, data), inner: boundsOf(matrix, data.size, data.beyond) }, pause }); mark('lit');
    print.send(); await picture();
    const group = new Group(), turns = [], state = { door: 1 };
    const air = () => light.air(engine, { lo: [HALL.x0 + 0.6, FLOOR, HALL.z0], hi: [HALL.x1, HALL.y1, HALL.z1] }, inside);
    group.name = `room ${id}`;
    stage.add(group);
    const door = data.openings.find((o) => o.kind === 'door' && o.wall === 's'), way = new Vector3(door.at ?? 0, 0, data.size[1] / 2).applyMatrix4(matrix);
    up = { id, group, turns, state, air, way, within: false, byHand: false }; // from here on it can be taken away again, whatever goes wrong
    for (const { mesh, turn: moves } of meshes(site, materials, id)) {
      mesh.traverse((o) => { o.frustumCulled = false; }); // so that everything is on the chip before the curtain opens, also what lies behind whoever looks
      group.add(mesh);
      if (moves) turns.push([mesh, moves]);
      await pause();
    }
    air(); mark('built');
    do { await picture(); await picture(); } while (compiling.busy);
    for (const old of gone.splice(0)) old.traverse((o) => o.dispatchEvent({ type: 'dispose' }));
    group.traverse((o) => { o.frustumCulled = true; });
    mark('ready');
    house.room = describe(data, matrix, TURN, placement);
    const mine = up;
    /** 1 the door stands open, 0 it is shut and light shows below it. Whoever calls this has the door in hand until the next room; otherwise it minds itself. */
    house.room.door = (to) => { mine.byHand = true; state.door = to; };
    house.room.cups = () => null; // nobody is served here, unlike at the bar
    house.obstacles.push(...house.room.obstacles);
    house.tall.push(...house.room.tall);
    house.times = times;
    await reveal(before); mark('open');
    return house.room;
  }

  /** One change after the other, whatever is asked meanwhile. @param {{before?:(room)=>Promise<void>}} [o] before: what else has to be there when the curtain opens, such as people on the chairs */
  function show(id, { before } = {}) { const mine = turn.then(() => change(id, before)); turn = mine.catch(() => {}); return mine; }
  function clear() { return show(null); }

  /** The door falls shut behind whoever has come in and opens for whoever goes back to it: through an open one the room shows that it is built.
   *  The eyes count, not the feet: whoever sits down leaves the body that walks beside the chair, and that may be close to the door. */
  function mindDoor({ x, z }) {
    const { way, within, state } = up, far = x > way.x ? Math.hypot(x - way.x, z - way.z) : 0;
    if (within ? far < OPENS : far > SHUTS) { up.within = !within; state.door = within ? 1 : 0; }
  }

  function update(dt, t) {
    clock = t;
    if (up && house.room && !up.byHand) mindDoor(engine.camera.position);
    if (crumbs.visible && ++seen > 8 && !compiling.busy) crumbs.visible = false;
    if (open !== wanted) { open = wanted > open ? Math.min(wanted, open + dt / CURTAIN) : Math.max(wanted, open - dt / CURTAIN); curtain.set(smooth(open)); }
    if (up) for (const [group, moves] of up.turns) moves(group, dt, clock, up.state);
  }
  return house;
}

/** A crumb of every surface behind the curtain. As long as they are there the chip keeps the programs; once they are compiled nobody draws them. */
function samples({ materials, light }) {
  const batch = new Batch();
  SURFACES.forEach((s, i) => batch.add(light.get(s), slab(0.01, 0.01, 0.01), { x: HALL.x0 + 0.5, y: FLOOR + 0.1, z: 1.2 + i * 0.02 }));
  const group = batch.build(materials, { castShadow: false, receiveShadow: false, name: 'samples' });
  group.traverse((o) => { o.frustumCulled = false; });
  return group;
}
