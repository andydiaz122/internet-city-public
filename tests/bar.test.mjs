// The bar as a plan and as a thing to be used: where one sits, where the glasses stand, how one gets there, and how large it all is.
// How it looks is for the eye: node tools/lab.mjs src/town/rooms/bar.lab.js --sheet
import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync } from 'node:fs';
import { Box3, Matrix4, MeshStandardNodeMaterial, Texture, Vector3 } from 'three/webgpu';
import { float, vec3, vec4 } from 'three/tsl';

// Nothing is painted here: every pen stroke goes nowhere, every colour is one.
const stroke = () => new Proxy({}, {
  get: (kept, name) => (name in kept ? kept[name] : name === 'measureText' ? (text) => ({ width: text.length * 8 }) : name === 'getImageData' ? (x, y, w, h) => ({ data: new Uint8ClampedArray(w * h * 4) })
    : /^create.*Gradient$/.test(name) ? () => ({ addColorStop() {} }) : () => {}),
  set: (kept, name, value) => { kept[name] = value; return true; },
});
globalThis.document = { createElement: () => { const pen = stroke(); return { width: 0, height: 0, getContext: () => pen }; } };
const { buildBar } = await import('../src/town/rooms/bar.js');
const { DOOR, FLOOR, ROOM, ROUND, TABLES, TWO, WINDOW } = await import('../src/town/rooms/bar/plan.js');
const { CHAIRS, SEAT, stool } = await import('../src/world/indoors/chairs.js');
const { LAMPS, ROOMS, RoomLight } = await import('../src/engine/light/rooms.js');
const { Batch } = await import('../src/geometry/batch.js');

const HOUSE = { x0: -10.5, z0: -19, x1: -2.5, z1: -7 }; // what the town leaves the bar

/** Materials that know their names and nothing else. */
function shelf() {
  const made = new Map(), surfaces = new Set(readdirSync(new URL('../assets/surfaces', import.meta.url))), missing = new Set();
  const kit = { paint: vec3(1), grime: float(0), surfaces: { wood_varnished: { albedo: 'a', normal: 'n', orm: 'o' } }, load: () => new Texture(), clouds: () => vec4(0), standard: () => Object.assign(new MeshStandardNodeMaterial(), { colorNode: vec3(1), normalNode: {} }) };
  return { kit, missing, define: (name, m) => made.set(name, m), get: (name) => { if (!made.has(name)) { if (!surfaces.has(name)) missing.add(name); made.set(name, new MeshStandardNodeMaterial()); } return made.get(name); } };
}
const materials = shelf(), engine = { sky: { bounce: { rooms: null } } };
let bar;
try { bar = await buildBar({ materials, engine }); } catch (e) { console.error(e); throw e; }
const seat = (id) => bar.seats.find((s) => s.id === id), table = (id) => bar.tables.find((t) => t.id === id);
const ahead = (s) => [Math.sin(s.ry), Math.cos(s.ry)];

test('ten places, and whoever sits there looks at their table', () => {
  assert.deepEqual(bar.seats.map((s) => s.id), ['round-1', 'round-2', 'round-3', 'round-4', 'round-5', 'two-1', 'two-2', 'bar-1', 'bar-2', 'bar-3']);
  for (const s of bar.seats) {
    assert.ok(s.x > ROOM.x0 + 0.25 && s.x < ROOM.x1 - 0.25 && s.z > ROOM.z0 + 0.25 && s.z < ROOM.z1 - 0.25, `${s.id} stands in the room`);
    assert.equal(s.y, FLOOR, `${s.id}: y is the floor`);
    const t = table(s.table), [x, z] = ahead(s), before = [s.x + x * 0.5, s.z + z * 0.5];
    const on = t.r ? Math.hypot(before[0] - t.x, before[1] - t.z) < t.r : Math.abs(before[0] - t.x) < t.w / 2 + 0.1 && Math.abs(before[1] - t.z) < t.d / 2 + 0.1;
    assert.ok(on, `half a metre before ${s.id} there is its table`);
  }
  // The fifth chair is the visitor's: a chair's width free on both sides, nobody nearer than an arm can reach, and all four in the middle of what they see.
  const yours = seat('round-5'), x = yours.x - Math.sin(yours.ry) * 0.24, z = yours.z - Math.cos(yours.ry) * 0.24; // the eyes of somebody who leans back a little
  for (const id of ['round-1', 'round-2', 'round-3', 'round-4']) {
    const s = seat(id), far = Math.hypot(s.x - x, s.z - z), off = Math.abs(((Math.atan2(s.x - x, s.z - z) - seat('round-5').ry + 3 * Math.PI) % (2 * Math.PI)) - Math.PI);
    assert.ok(far > 1.1, `${id} sits ${far.toFixed(2)} m from the eyes of the visitor`);
    assert.ok(Math.tan(off) + 0.12 / far < 0.75 * Math.tan((58 * Math.PI) / 360) * (16 / 9), `${id} is ${((off * 180) / Math.PI).toFixed(0)} degrees off the middle`);
  }
  const turn = Math.abs(seat('two-1').ry - seat('two-2').ry);
  assert.ok(Math.abs(turn - Math.PI / 2) < 1e-6, 'the two at the window sit across the corner, not opposite each other');
});

test('a chair is as high as its place says, and no two at the round table are alike', () => {
  const top = (build) => { const b = new Batch(); build(b); const box = new Box3(), one = new Box3(); for (const parts of b.parts.values()) for (const { geometry: g, matrix } of parts) { g.computeBoundingBox(); one.copy(g.boundingBox).applyMatrix4(matrix); box.union(one); } return { box, triangles: b.triangles }; };
  const counts = Object.values(CHAIRS).map((build) => top(build).triangles);
  assert.equal(new Set(counts).size, 6, `six kinds: ${counts}`);
  assert.ok(Math.abs(top((b) => stool(b, 0.76)).box.max.y - 0.76) < 0.03, 'the stool');
  assert.deepEqual([seat('round-4').h, seat('two-2').h, seat('bar-1').h], [SEAT, SEAT, 0.76]);
});

test('every glass stands on a table before whoever drinks from it, and comes back', () => {
  const at = new Vector3(), taken = [];
  for (const s of bar.seats) {
    const cup = bar.cups(s.id), t = table(s.table);
    at.setFromMatrixPosition(cup.matrix);
    assert.ok(at.y - (FLOOR + t.h) >= 0 && at.y - (FLOOR + t.h) < 0.004, `${s.id}: on the wood, not in it`);
    const inside = t.r ? t.r - Math.hypot(at.x - t.x, at.z - t.z) : Math.min(t.w / 2 + 0.1 - Math.abs(at.x - t.x), t.d / 2 + 0.1 - Math.abs(at.z - t.z));
    assert.ok(inside > 0.05, `${s.id}: not over the edge, ${inside.toFixed(3)} m`);
    assert.ok(Math.hypot(at.x - s.x, at.z - s.z) < 0.75, `${s.id}: within reach`);
    for (const [id, p] of taken) assert.ok(p.distanceTo(at) > 0.09, `the glasses of ${s.id} and ${id} stand in each other`);
    taken.push([s.id, at.clone()]);
  }
  assert.equal(bar.cups('nobody'), null);
  const cup = bar.cups('round-2'), meshes = bar.moving.flatMap((g) => g.children), found = () => { const m = new Matrix4(); let n = 0; for (const mesh of meshes) for (let i = 0; i < mesh.count; i++) { mesh.getMatrixAt(i, m); if (m.elements.every((v, k) => Math.abs(v - cup.matrix.elements[k]) < 1e-5)) n++; } return n; };
  const stands = found();
  assert.ok(stands >= 2, 'glass and beer');
  cup.move(new Matrix4().makeTranslation(-7, 1.3, -9)); assert.equal(found(), 0, 'in a hand');
  cup.move(null); assert.equal(found(), 0, 'out of sight');
  cup.move(); assert.equal(found(), stands, 'back on its mat');
});

test('from the door one gets to every place', () => {
  const STEP = 0.05, BODY = 0.25, free = (x, z) => {
    if (x < ROOM.x0 + BODY || x > ROOM.x1 - BODY || z < ROOM.z0 + BODY || z > ROOM.z1 - BODY) return false;
    for (const { matrix, w, d } of bar.obstacles) { const p = new Vector3(x, 0, z).applyMatrix4(matrix.clone().invert()); if (Math.abs(p.x) < w / 2 + BODY && Math.abs(p.z) < d / 2 + BODY) return false; }
    return true;
  };
  const start = [DOOR.x, ROOM.z1 - 0.5], key = (x, z) => `${Math.round(x / STEP)},${Math.round(z / STEP)}`, seen = new Set([key(...start)]), queue = [start];
  assert.ok(free(...start), 'nothing stands in the door');
  for (const [x, z] of queue) for (const [dx, dz] of [[STEP, 0], [-STEP, 0], [0, STEP], [0, -STEP]]) { const k = key(x + dx, z + dz); if (!seen.has(k) && free(x + dx, z + dz)) { seen.add(k); queue.push([x + dx, z + dz]); } }
  for (const s of bar.seats) assert.ok(queue.some(([x, z]) => Math.hypot(x - s.x, z - s.z) < 0.72), `${s.id} can be reached`);
});

test('the clock is seven minutes fast, and it goes', () => {
  const hands = bar.moving[0].children.find((m) => m.name === 'hands of the clock'), m = new Matrix4();
  const shows = (i) => { hands.getMatrixAt(i, m); const e = m.elements; return ((Math.atan2(e[4], e[5]) / (Math.PI * 2)) + 1) % 1; }; // share of the round, from twelve on
  bar.update(0.016, 0);
  assert.ok(Math.abs(shows(1) * 60 - 41) < 0.01, `the minute hand at 16:34 shows ${(shows(1) * 60).toFixed(2)}`);
  assert.ok(Math.abs(shows(0) * 12 - (4 + 41 / 60)) < 0.01, 'and the hour hand agrees');
  bar.update(0.016, 300);
  assert.ok(Math.abs(shows(1) * 60 - 46) < 0.01, 'five minutes later');
});

test('the lamplight stays in the house, and there is a limit to it', () => {
  const { rooms } = engine.sky.bounce;
  assert.ok(rooms instanceof RoomLight && rooms.used === 1);
  const [low, high] = rooms.values;
  assert.ok(low.x > HOUSE.x0 && low.z > HOUSE.z0 && high.x < HOUSE.x1 && high.z < HOUSE.z1, 'nothing on the square is lit by it');
  assert.ok(low.x < ROOM.x0 && low.y < ROOM.y0 && low.z < ROOM.z0 && high.x > ROOM.x1 && high.y > ROOM.y1 && high.z > ROOM.z1, 'but the walls are');
  assert.ok(low.w > 0 && low.w <= LAMPS);
  const box = { x0: 0, y0: 0, z0: 0, x1: 1, y1: 1, z1: 1 }, lamp = { at: [0, 0, 0], colour: [1, 1, 1] }, light = new RoomLight(), dark = { box, above: [0, 0, 0], below: [0, 0, 0], lamps: [] };
  assert.throws(() => light.add({ ...dark, lamps: Array(LAMPS + 1).fill(lamp) }), RangeError);
  const more = new RoomLight();
  for (let i = 0; i < ROOMS; i++) more.add(dark);
  assert.throws(() => more.add(dark), RangeError);
});

test('it fits into its house and into what a room may cost', () => {
  assert.deepEqual([...materials.missing], [], 'every surface exists');
  const all = [...bar.still, ...bar.moving].flatMap((g) => g.children), triangles = all.reduce((n, m) => n + ((m.geometry.index?.count ?? m.geometry.attributes.position.count) / 3) * (m.count > 1 && m.isInstancedMesh ? m.count : 1), 0);
  assert.ok(triangles < 200_000, `${Math.round(triangles)} triangles`);
  assert.ok(all.length <= 60, `${all.length} draws`);
  const box = new Box3(), part = new Box3();
  for (const m of bar.still.flatMap((g) => g.children)) { m.geometry.computeBoundingBox(); box.union(part.copy(m.geometry.boundingBox)); }
  assert.ok(box.min.x >= HOUSE.x0 - 1e-3 && box.max.x <= HOUSE.x1 + 1e-3 && box.max.z <= HOUSE.z1 + 1e-3, `it sticks out of the house: ${box.min.toArray()} ${box.max.toArray()}`);
  for (const { geometry, name } of bar.still.flatMap((g) => g.children)) { // the window is for looking out: above what stands on the sill nothing of the room is in it
    const { position: p } = geometry.attributes;
    for (let i = 0; i < p.count; i++) if (p.getZ(i) > ROOM.z1 + 0.02 && Math.abs(p.getX(i) - WINDOW.x) < WINDOW.w / 2 - 0.02 && p.getY(i) > FLOOR + WINDOW.sill + 0.45 && p.getY(i) < FLOOR + WINDOW.sill + WINDOW.h - 0.02) assert.fail(`${name} stands in the window`);
  }
  assert.ok(Math.hypot(ROUND.x - TWO.x, ROUND.z - TWO.z) > 2 && TABLES.length === 3);
});
