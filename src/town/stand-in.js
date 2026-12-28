// Stands in for the square, its houses, the rooms and the people: plain ground and boxes at the places of the plan, with the contracts of plan.js,
// town.js, rooms/bar.js, rooms/sets.js, rooms/home.js, figures/table.js and figures/looks.js. parts.js names what main.js takes, from here or from there.
import { Group, Mesh, Vector3 } from 'three/webgpu';
import { Batch, placement } from '../geometry/batch.js';
import { linear } from '../geometry/colour.js';
import { box } from '../geometry/shapes.js';
import { createActors } from '../../features/stage/actor.js';
import { from } from './doors.js';

export const PAVING = 0.15;
const WALL = 0.3, SHOULDER = 0.2; // metres; whoever goes through a door turns a shoulder
const HAIR = 0.012; // metres by which one surface stays behind another, so that they do not flicker
const EAST = Math.PI / 2, WEST = -Math.PI / 2, NORTH = Math.PI, SOUTH = 0; // which way a front, a chair or somebody looks

// ---- the plan ----

/** box: the whole house, x0, z0, x1, z1. rooms: the floors inside, each with its height. doors: on the square; passages: between two of its rooms. */
export const HOUSES = {
  bar: { box: [-10.5, -19, -2.5, -7], rooms: [[-10.2, -13.6, -2.8, -7.3, 3.1]], doors: [{ id: 'bar', x: -4, z: -7, ry: SOUTH, w: 1, h: 2.2 }], window: { x: -7.3, z: -7, w: 3.8, h: 1.75, y: 0.8 } },
  reading: { box: [-2.5, -19, 10.5, -7], rooms: [[2.7, -9.6, 5.3, -7.3, 3.2]], doors: [{ id: 'reading', x: 4, z: -7, ry: SOUTH, w: 1.3, h: 2.5 }] },
  set: { box: [10.5, -7, 26.5, 7], rooms: [[10.8, -0.95, 12.9, 0.95, 2.6], [12.9, -4, 21.9, 4, 4]], doors: [{ id: 'set', x: 10.5, z: 0, ry: WEST, w: 1.8, h: 2.4 }], passages: [{ x: 12.9, z: 0, ry: WEST, w: 1.9 }] },
  home: { box: [-10.5, 7, -3, 17], rooms: [[-10.05, 7.3, -3.45, 13.3, 2.7]], doors: [{ id: 'home', x: -6.7, z: 7, ry: NORTH, w: 0.95, h: 2.1 }], window: { x: -9, z: 7, w: 1.5, h: 1.4, y: 0.9 } },
  restaurant: { box: [3, 7, 10.5, 17], rooms: [], doors: [] },
  post: { box: [-16.5, -13, -10.5, -4], rooms: [], doors: [] },
  club: { box: [-20.5, 4, -10.5, 13], rooms: [], doors: [] },
};
const SQUARE = [-10.5, -7, 10.5, 7], LANE = [-3, 6, 3, 12], MAIN = [-15.5, -4, -9.5, 4];
export const START = { x: 1.3, z: 5.9, yaw: 0.36 };

const within = ([x0, z0, x1, z1], x, z, m) => x >= x0 + m && x <= x1 - m && z >= z0 + m && z <= z1 - m;
const through = (door, deep, x, z, margin) => { const { out, side } = from(door, x, z); return Math.abs(side) <= door.w / 2 - Math.min(margin, SHOULDER) && out <= margin + 0.01 && out >= -deep - margin - 0.01; };

/** May somebody whose half width is `margin` stand here? */
export function open(x, z, margin = 0) {
  if ([SQUARE, LANE, MAIN].some((area) => within(area, x, z, margin))) return true;
  return Object.values(HOUSES).some(({ rooms, doors, passages = [] }) => rooms.some((room) => within(room, x, z, margin))
    || doors.some((door) => through(door, WALL, x, z, margin)) || passages.some((door) => through(door, 0, x, z, margin)));
}
export const height = () => PAVING;

// ---- boxes ----

const footprint = (x, z, w, d, top) => ({ matrix: placement({ x, y: PAVING, z }), w, d, top });

/** A wall along x or along z with openings in it, and what of it stands in the way. */
function wall(batch, obstacles, { material = 'stucco', tint, x0, z0, x1, z1, high, holes = [] }) {
  const along = x1 - x0 > z1 - z0, a0 = along ? x0 : z0, a1 = along ? x1 : z1, thick = along ? z1 - z0 : x1 - x0, c = along ? (z0 + z1) / 2 : (x0 + x1) / 2;
  const piece = (from, to, y0, y1) => {
    if (to - from < 0.01 || y1 - y0 < 0.01) return;
    const mid = (from + to) / 2, w = along ? to - from : thick, d = along ? thick : to - from, x = along ? mid : c, z = along ? c : mid;
    batch.add(material, box(w, y1 - y0, d, { base: true }), { x, y: PAVING + y0, z, tint, grime: 0.12 });
    if (y0 < 1.2) obstacles.push(footprint(x, z, w, d, PAVING + y1));
  };
  let at = a0;
  for (const { at: middle, w, y = 0, h } of [...holes].sort((p, q) => p.at - q.at)) {
    piece(at, middle - w / 2, 0, high);
    piece(middle - w / 2, middle + w / 2, 0, y);
    piece(middle - w / 2, middle + w / 2, y + h, high);
    at = middle + w / 2;
  }
  piece(at, a1, 0, high);
}

/** Floor, ceiling and four walls round a room, seen from inside. */
function room(batch, obstacles, [x0, z0, x1, z1, high], { floor, walls, holes = {}, skin = 0.12, lift = 0 }) {
  const w = x1 - x0, d = z1 - z0, x = (x0 + x1) / 2, z = (z0 + z1) / 2;
  batch.add('wood_varnished', box(w, 0.02, d), { x, y: PAVING - 0.008 + lift, z, tint: linear(floor), grime: 0.1 });
  batch.add('stucco', box(w + 0.2, 0.1, d + 0.2, { base: true }), { x, y: PAVING + high, z, tint: linear('#e9e3d6') });
  const paint = { tint: linear(walls), high }; // openings are a hair wider than in the outer wall: what one sees in a doorway belongs to the house
  holes = Object.fromEntries(Object.entries(holes).map(([side, list]) => [side, list.map(({ w: wide, h, y: sill, ...o }) => ({ ...o, w: wide + 2 * HAIR, h: h + (sill ? 2 : 1) * HAIR, y: sill ? sill - HAIR : 0 }))]));
  wall(batch, obstacles, { ...paint, x0: x0 - skin, z0: z0 - skin, x1: x1 + skin, z1: z0, holes: holes.north });
  wall(batch, obstacles, { ...paint, x0: x0 - skin, z0: z1, x1: x1 + skin, z1: z1 + skin, holes: holes.south });
  wall(batch, obstacles, { ...paint, x0: x0 - skin, z0, x1: x0, z1, holes: holes.west });
  wall(batch, obstacles, { ...paint, x0: x1, z0, x1: x1 + skin, z1, holes: holes.east });
}

/** The four outer walls and the roof of a house that one can go into. `holes`: in the wall on the square. */
function shell(batch, obstacles, { box: [x0, z0, x1, z1], doors, window }, { tint, high, front }) {
  const holes = [...doors, window].filter(Boolean).map((o) => ({ ...o, at: front === 'west' ? o.z : o.x })), paint = { tint: linear(tint), high };
  const thick = WALL - HAIR, sides = { north: [x0, z0, x1, z0 + thick], south: [x0, z1 - thick, x1, z1], west: [x0, z0 + thick, x0 + thick, z1 - thick], east: [x1 - thick, z0 + thick, x1, z1 - thick] };
  for (const [side, [ax, az, bx, bz]] of Object.entries(sides)) wall(batch, obstacles, { ...paint, x0: ax, z0: az, x1: bx, z1: bz, holes: side === front ? holes : [] });
  batch.add('limestone', box(x1 - x0 + 0.3, 0.3, z1 - z0 + 0.3, { base: true, bevel: 0.04 }), { x: (x0 + x1) / 2, y: PAVING + high, z: (z0 + z1) / 2, tint: linear('#8a7f72'), grime: 0.3 });
}

function solid(batch, obstacles, { box: [x0, z0, x1, z1] }, { tint, high }) {
  const w = x1 - x0, d = z1 - z0, x = (x0 + x1) / 2, z = (z0 + z1) / 2;
  batch.add('stucco', box(w, high, d, { base: true, bevel: 0.03 }), { x, y: PAVING, z, tint: linear(tint), grime: 0.2 });
  batch.add('limestone', box(w + 0.3, 0.3, d + 0.3, { base: true, bevel: 0.04 }), { x, y: PAVING + high, z, tint: linear('#8a7f72'), grime: 0.3 });
  obstacles.push(footprint(x, z, w, d, PAVING + high));
}

const WOOD = linear('#8b6a48'), DARK = linear('#4a3a2e');
function chair(batch, { x, z, ry, kind = 'chair' }) {
  const at = batch.at({ x, y: PAVING, z, ry }), high = kind === 'stool' ? 0.75 : 0.45;
  at.add('wood_varnished', box(0.42, 0.04, 0.42, { bevel: 0.01 }), { y: high, tint: WOOD });
  for (const [px, pz] of [[-0.18, -0.18], [0.18, -0.18], [-0.18, 0.18], [0.18, 0.18]]) at.add('wood_varnished', box(0.035, high, 0.035, { base: true }), { x: px, z: pz, tint: DARK });
  if (kind === 'chair') at.add('wood_varnished', box(0.42, 0.24, 0.03, { base: true }), { y: 0.62, z: -0.2, tint: WOOD });
}
function table(batch, obstacles, { x, z, r, w = 2 * r, d = 2 * r, h = 0.74 }) {
  if (r) for (let i = 0; i < 4; i++) batch.add('wood_varnished', box(2 * r * 0.924, 0.04, 2 * r * 0.383), { x, y: PAVING + h - 0.02 - i * 0.0004, z, ry: (i * Math.PI) / 4, tint: WOOD });
  else batch.add('wood_varnished', box(w, 0.04, d, { bevel: 0.01 }), { x, y: PAVING + h - 0.02, z, tint: WOOD });
  batch.add('wood_varnished', box(0.1, h - 0.04, 0.1, { base: true }), { x, y: PAVING, z, tint: DARK });
  obstacles.push(footprint(x, z, w * 0.9, d * 0.9, PAVING + h));
}
const seatPrint = ({ x, z }) => footprint(x, z, 0.36, 0.36, PAVING + 0.86);
const boxOf = ([x0, z0, x1, z1, high]) => ({ x0, z0, x1, z1, y0: PAVING, y1: PAVING + high });
/** `count` chairs round a table, the first one at `first` radians from north, all of them looking at its middle. */
const around = (name, x, z, away, count, first = 0) => Array.from({ length: count }, (_, i) => {
  const a = first + (i / count) * 2 * Math.PI, dx = Math.sin(a), dz = -Math.cos(a);
  return { id: `${name}-${i + 1}`, table: name, kind: 'chair', x: x + dx * away, y: PAVING, z: z + dz * away, ry: Math.atan2(-dx, -dz) };
});
const cupsOn = (tables) => (seat) => { const t = tables.find(({ id }) => id === seat.table), a = Math.atan2(seat.x - t.x, seat.z - t.z); return { matrix: placement({ x: t.x + Math.sin(a) * 0.4, y: PAVING + t.h, z: t.z + Math.cos(a) * 0.4 }), kind: 'cup' }; };
const inside = (batch, materials, name) => batch.build(materials, { name });

// ---- town.js ----

export async function buildTown({ materials }) {
  const batch = new Batch(), obstacles = [], moving = new Group();
  batch.add('limestone', box(40, 0.3, 34), { x: -1, y: PAVING - 0.16, z: 0, tint: linear('#a89f92'), grime: 0.25 });
  shell(batch, obstacles, HOUSES.bar, { tint: '#8f5f45', high: 6.4, front: 'south' });
  shell(batch, obstacles, HOUSES.reading, { tint: '#b9ae9a', high: 7.6, front: 'south' });
  shell(batch, obstacles, HOUSES.set, { tint: '#a6937c', high: 7.2, front: 'west' });
  shell(batch, obstacles, HOUSES.home, { tint: '#c9b48f', high: 5.2, front: 'north' });
  solid(batch, obstacles, HOUSES.restaurant, { tint: '#8d8a80', high: 6 });
  solid(batch, obstacles, HOUSES.post, { tint: '#9c7f6b', high: 7 });
  solid(batch, obstacles, HOUSES.club, { tint: '#7d8a86', high: 6.2 });
  room(batch, obstacles, HOUSES.reading.rooms[0], { floor: '#b9ae9a', walls: '#e8e4da', holes: { south: [{ at: 4, w: 1.3, h: 2.5 }] } });
  for (const [x, z, w, d] of [[0, 12.4, 6, 0.5], [-15.9, 0, 0.5, 8]]) { batch.add('stucco', box(w, 1.3, d, { base: true }), { x, y: PAVING, z, tint: linear('#6d7a55'), grime: 0.3 }); obstacles.push(footprint(x, z, w, d, PAVING + 1.3)); }
  batch.add('wood_varnished', box(0.4, 5, 0.4, { base: true }), { x: -5.4, y: PAVING, z: -1.5, tint: DARK });
  obstacles.push(footprint(-5.4, -1.5, 0.9, 0.9, PAVING + 5));

  const doors = Object.values(HOUSES).flatMap((house) => house.doors).map((door) => {
    const leaf = new Batch();
    leaf.add('wood_painted', box(door.w, door.h, 0.05, { base: true, bevel: 0.01 }), { x: door.w / 2, z: -0.05, tint: linear(['reading', 'home'].includes(door.id) ? '#0000EE' : '#3c4a3e') });
    const hinge = new Group();
    hinge.add(...leaf.build(materials, { name: `${door.id} door` }).children);
    hinge.position.set(door.x, PAVING, door.z).add(new Vector3(-door.w / 2, 0, -0.12).applyAxisAngle(new Vector3(0, 1, 0), door.ry));
    hinge.rotation.y = door.ry;
    hinge.userData.bake = false;
    moving.add(hinge);
    return { ...door, open(k) { hinge.rotation.y = door.ry + k * 1.65; } };
  });
  return { still: [batch.build(materials, { name: 'town' })], moving: [moving], obstacles, tall: obstacles, doors, board() {}, plate() {}, update() {} };
}

// ---- rooms/bar.js ----

export async function buildBar({ materials }) {
  const batch = new Batch(), obstacles = [], [floor] = HOUSES.bar.rooms, { window } = HOUSES.bar;
  room(batch, obstacles, floor, { floor: '#9a7550', walls: '#a8794f', holes: { south: [{ at: -4, w: 1, h: 2.2 }, { at: window.x, ...window }] } });
  const tables = [{ id: 'round', x: -6.85, z: -9.05, r: 0.68, h: 0.75 }, { id: 'two', x: -9.12, z: -8.02, w: 0.62, d: 0.62, h: 0.75 }], counter = { id: 'counter', x: -6.95, z: -12.3, w: 5.3, d: 0.62, h: 1.08 };
  const seats = [
    ...[150, 212, 268, 331, 32, 91].map((degrees, i) => { const a = (degrees * Math.PI) / 180; return { id: `round-${i + 1}`, table: 'round', kind: 'chair', x: -6.85 + Math.sin(a) * 1.06, y: PAVING, z: -9.05 + Math.cos(a) * 1.06, ry: a + Math.PI }; }),
    { id: 'two-1', table: 'two', kind: 'chair', x: -9.81, y: PAVING, z: -8.02, ry: EAST }, { id: 'two-2', table: 'two', kind: 'chair', x: -9.12, y: PAVING, z: -8.71, ry: SOUTH },
    ...[-8.1, -7.15, -6.2].map((x, i) => ({ id: `bar-${i + 1}`, table: 'counter', kind: 'stool', x, y: PAVING, z: -11.69, ry: NORTH })),
  ];
  for (const one of tables) table(batch, obstacles, one);
  for (const seat of seats) { chair(batch, seat); obstacles.push(seatPrint(seat)); }
  batch.add('wood_varnished', box(counter.w, counter.h, counter.d, { base: true, bevel: 0.02 }), { x: counter.x, y: PAVING, z: counter.z, tint: DARK });
  obstacles.push(footprint(counter.x, counter.z, counter.w, counter.d, PAVING + counter.h));
  batch.add('wood_painted', box(1.46, 1.24, 0.6, { base: true, bevel: 0.02 }), { x: -9.88, y: PAVING, z: -10.75, ry: EAST, tint: DARK });
  obstacles.push(footprint(-9.88, -10.75, 0.62, 1.46, PAVING + 1.24));
  tables.push(counter);
  const cups = cupsOn(tables);
  return { still: [inside(batch, materials, 'bar')], moving: [], obstacles, tall: [], box: boxOf(floor), seats, tables, cups: (id) => cups(seats.find((s) => s.id === id)), noise: 0.35, update() {} };
}

// ---- rooms/home.js ----

export async function buildHome({ materials }) {
  const batch = new Batch(), obstacles = [], [floor] = HOUSES.home.rooms, { window } = HOUSES.home;
  room(batch, obstacles, floor, { floor: '#b08d62', walls: '#d9cdb4', holes: { north: [{ at: -6.7, w: 0.95, h: 2.1 }, { at: window.x, ...window }] } });
  const tables = [{ id: 'desk', x: -9.1, z: 7.85, w: 1.4, d: 0.65, h: 0.74 }], seats = [{ id: 'desk-1', table: 'desk', kind: 'chair', x: -9.1, y: PAVING, z: 8.55, ry: NORTH }];
  for (const one of tables) table(batch, obstacles, one);
  for (const seat of seats) { chair(batch, seat); obstacles.push(seatPrint(seat)); }
  batch.add('wood_painted', box(0.6, 1.6, 0.03, { base: true }), { x: -10.02, y: PAVING + 0.4, z: 10.4, ry: EAST, tint: linear('#aeb9bd') });
  batch.add('wood_varnished', box(0.6, 1.05, 0.45, { base: true }), { x: -3.85, y: PAVING, z: 9.6, ry: WEST, tint: WOOD });
  obstacles.push(footprint(-3.85, 9.6, 0.45, 0.6, PAVING + 1.05));
  // Where one stands or sits for what can be done there, and where one looks then.
  const places = { desk: { x: -9.1, y: PAVING, z: 8.55, ry: NORTH }, mirror: { x: -9.3, y: PAVING, z: 10.4, ry: WEST }, ledger: { x: -4.6, y: PAVING, z: 9.6, ry: EAST }, window: { x: -8.2, y: PAVING, z: 8.4, ry: NORTH } };
  const cups = cupsOn(tables);
  return { still: [inside(batch, materials, 'home')], moving: [], obstacles, tall: [], box: boxOf(floor), seats, tables, places, cups: (id) => cups(seats.find((s) => s.id === id)), noise: 0.05, update() {} };
}

// ---- rooms/sets.js ----

const OPENS = 0.5; // seconds the curtain takes
export async function buildSetHouse({ materials }) {
  const batch = new Batch(), obstacles = [], [entrance, hall] = HOUSES.set.rooms, moving = new Group(), gap = [{ at: 0, w: 1.9, h: 2.1 }];
  const [ex0, ez0, , ez1, high] = entrance;
  room(batch, obstacles, [ex0, ez0, hall[0] - 0.12, ez1, high], { floor: '#6b4b3c', walls: '#7a4640', skin: 0.1, holes: { west: [{ at: 0, w: 1.8, h: 2.4 }], east: [{ at: 0, w: 1.9, h: high }] } });
  room(batch, obstacles, hall, { floor: '#8a8378', walls: '#6f6a62', holes: { west: gap } });
  const cloth = new Batch();
  cloth.add('fabric', box(2, 2.2, 0.06, { base: true }), { x: 1, tint: linear('#6d1f24') });
  const curtain = new Group();
  curtain.add(...cloth.build(materials, { name: 'curtain' }).children);
  curtain.position.set(12.86, PAVING, -1);
  curtain.rotation.y = WEST;
  curtain.userData.bake = false;
  moving.add(curtain);
  let up = null, shut = 1, wanted = 1, arrived = null;
  const draw = (to) => new Promise((ok) => { arrived?.(); wanted = to; arrived = ok; });
  const takeDown = () => { for (const mesh of up?.group.children || []) mesh.geometry.dispose(); up?.group.removeFromParent(); up = null; };
  const ROOMS = { office: { size: [5, 4, 2.8], floor: '#6f7466', walls: '#c9c6ba', chairs: 3 }, kitchen: { size: [4, 4, 2.6], floor: '#b9a98c', walls: '#d8c39a', chairs: 4 } };

  /** @param {{before?:(room)=>Promise<void>}} [o] before: what else has to be there when the curtain opens, such as people on the chairs */
  async function show(id, { before = async () => {} } = {}) {
    const { size: [long, wide, high], floor, walls, chairs } = ROOMS[id] || ROOMS.office;
    await draw(1);
    takeDown();
    const set = new Batch(), prints = [], x0 = 13.05, at = [x0, -wide / 2, x0 + long, wide / 2, high], middle = { id: 'table', x: x0 + long * 0.58, z: 0, r: 0.55, h: 0.74 };
    room(set, prints, at, { floor, walls, holes: { west: gap }, lift: 0.004 });
    const seats = around('table', middle.x, middle.z, 0.85, chairs, EAST);
    table(set, prints, middle);
    for (const seat of seats) { chair(set, seat); prints.push(seatPrint(seat)); }
    const group = set.build(materials, { name: `set ${id}` });
    group.userData.bake = false;
    moving.add(group);
    const cups = cupsOn([middle]);
    up = { id, group, still: [], moving: [], obstacles: prints, tall: [], box: boxOf(at), seats, tables: [middle], cups: (seat) => cups(seats.find((s) => s.id === seat)), noise: 0.1, update() {} };
    await before(up);
    draw(0);
    return up;
  }
  return {
    still: [inside(batch, materials, 'set house')], moving: [moving], obstacles, tall: [], box: { ...boxOf(hall), x0: entrance[0] }, list: Object.keys(ROOMS), show,
    async clear() { await draw(1); takeDown(); },
    update(dt) {
      shut += Math.sign(wanted - shut) * Math.min(Math.abs(wanted - shut), dt / OPENS);
      curtain.scale.x = 0.14 + 0.86 * shut;
      if (shut === wanted && arrived) { const done = arrived; arrived = null; done(); }
    },
  };
}

// ---- figures/table.js and figures/looks.js ----

const look = (body, height, build, skin, hair, hairColour, topStyle, top, more = {}) => ({ body, height, build, skin, hair, hairColour, topStyle, top, bottomStyle: 'chinos', bottom: '#2a2a2c', shoes: '#1d1b1a', ...more });
export const LOOKS = {
  ines: look('b', '1.70', 'usual', '#c89573', 'waves', '#2b1d14', 'sweater', '#2f4f3d'),
  tobin: look('a', '1.90', 'slim', '#e1b69a', 'sweep', '#4a3120', 'coat', '#5a5a52', { beard: 'stubble' }),
  margo: look('b', '1.65', 'sturdy', '#e8c3ad', 'bob', '#cfcac0', 'sweater', '#7a3b2e', { glasses: 'round' }),
  sunil: look('a', '1.75', 'usual', '#935f3e', 'part', '#14100e', 'sweater', '#33475b'),
};

/** People who sit in a room. They speak, look at the visitor or away from them, and do nothing else. */
export async function createCompany({ group, materials, engine }) {
  const actors = createActors({ group, materials });
  if (engine) actors.compiling.watch(engine.renderer);
  return {
    seat({ id, look: worn, seat, table: at }) {
      const spot = new Vector3(seat.x, seat.y, seat.z), actor = actors.enter({ look: worn, name: id, at: spot, heading: seat.ry, seat: 'chair', hands: at ? 'table' : 'knees' });
      return {
        get ready() { return actor.ready; },
        speak: (much) => actor.speak(Boolean(much)),
        look: (at) => actor.glance({ table: 'down', away: 'aside' }[at] || null, 3),
        show() {}, play() {},
        head: () => new Vector3(spot.x + Math.sin(seat.ry) * 0.12, spot.y + actor.tall, spot.z + Math.cos(seat.ry) * 0.12),
        leave: () => actor.leave(),
      };
    },
    update: (dt, t, eyes) => actors.update(dt, t, eyes),
  };
}
