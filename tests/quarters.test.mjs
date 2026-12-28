// The two quarters behind the ends of the streets: can one walk in, does a gate keep people out, is everything where the plan says.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { bundleSource } from '../tools/bundle.mjs';
import { readAddress } from '../src/web/address.js';
import { placeOf } from '../src/audio/places.js';

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'internet-city-test-'));
await bundleSource(`export * from './src/world/quarters/plan.js'; export { buildQuarters } from './src/world/quarters/index.js'; export { createWays } from './src/world/ways.js'; export { createWalker } from './src/player/walker.js'; export { ARMS, open, placeName } from './src/world/plan.js';
  export { underfoot } from './src/world/ground/underfoot.js'; export { groundHeight } from './src/world/ground/layout.js'; export { PLACES } from './src/world/placement.js'; export { createSight } from './src/player/sight.js'; export { quarterDoors } from './src/ui/map/quarters.js';
  export { Vector3, Matrix4, MeshBasicMaterial } from 'three/webgpu';`, path.join(dir, 'a.mjs'), { platform: 'node' });
const { REHEARSAL, GARDENS, REGISTRY, NAMED, quarterAt, gardenAt, buildQuarters, createWays, createWalker, ARMS, open, placeName, underfoot, groundHeight, PLACES, createSight, quarterDoors, Vector3, Matrix4, MeshBasicMaterial } = await import(path.join(dir, 'a.mjs'));
test.after(() => fs.rmSync(dir, { recursive: true, force: true }));

const built = buildQuarters({ materials: { get: () => new MeshBasicMaterial() }, signs: { add() {} } });
const SIZE = { tree: [0.7, 0.7], lamp: [0.4, 0.4], bench: [1.8, 0.6], panel: [1.4, 0.3], vehicle: [1.9, 4.3] };
const placed = PLACES.filter((p) => SIZE[p.kind]).map((p) => ({ matrix: p.matrix, w: SIZE[p.kind][0], d: SIZE[p.kind][1] }));
const ways = createWays([...placed, ...built.obstacles]);
const at = ([x, z]) => new Vector3(x, 0, z), start = new Vector3(0, 0, 14);
const long = (way) => way.slice(1).reduce((sum, p, i) => sum + p.distanceTo(way[i]), 0);

test('from the square one walks into the studio lot, into every garden and up to the Registry', () => {
  for (const [name, [x, z], most] of [['the lot', REHEARSAL.arrive.stand, 125], ['the desk of the lot', [REHEARSAL.desk.x - 2, REHEARSAL.desk.z], 140], ['the stage', [-12, 134], 150], ['the goal', [9.5, REHEARSAL.goal[1] - 1], 190], ['the Registry', REGISTRY.arrive.stand, 220], ...GARDENS.plots.map((p) => [p.id, [p.table[0], p.table[1] - p.side * 1.9], 230])]) {
    const way = ways.path(start, at([x, z]));
    assert.ok(way, `no way to ${name}`);
    assert.ok(Math.hypot(way.at(-1).x - x, way.at(-1).z - z) < 1, `the way to ${name} ends at ${way.at(-1).x}, ${way.at(-1).z}`);
    assert.ok(long(way) < most, `the way to ${name} is ${long(way).toFixed(0)} m long`);
    for (const p of way) assert.ok(open(p.x, p.z, 0.3), `the way to ${name} leaves open ground at ${p.x}, ${p.z}`);
  }
});

test('where somebody arrives, keeps a gate or reads a page nothing stands', () => {
  const spots = [...Object.values(NAMED).map((q) => q.arrive.stand), ...GARDENS.plots.map((p) => p.keeper), ...GARDENS.plots.map((p) => [p.gate.x, p.side * 2.2]), ...GARDENS.plots.map((p) => [p.board.x, p.board.z - p.side * 2.4])];
  for (const { x, z, faces } of [REHEARSAL.desk, REHEARSAL.branches, REGISTRY.desk]) spots.push([x + faces[0] * 2.4, z + faces[1] * 2.4]);
  for (const [x, z] of spots) assert.ok(ways.free(x, z), `something stands at ${x}, ${z}`);
});

test('a hundred people have the whole way for themselves, and those who stopped have room beside it', () => {
  const { x, half, from, to } = REHEARSAL.way;
  for (let z = from; z < to; z += 0.5) for (let dx = -half + 0.35; dx <= half - 0.35; dx += 0.5) assert.ok(ways.free(x + dx, z), `something stands on the way at ${x + dx}, ${z}`);
  for (let z = from + 4; z < to; z += 1) assert.ok(ways.free(x + half + 1.6, z), `no room to wait at ${x + half + 1.6}, ${z}`);
});

test('a gate that closes keeps everybody out of its garden and of no other, and open again it is as before', () => {
  for (const plot of GARDENS.plots) {
    const { gate, table } = plot, inside = at([table[0], table[1] - plot.side * 1.9]), before = ways.path(start, inside).length;
    const open = ways.add({ matrix: new Matrix4().setPosition(gate.x, 0.15, gate.z), w: gate.half * 2, d: 0.12 });
    assert.equal(ways.path(start, inside), null, `${plot.id} can be entered although its gate is closed`);
    const other = GARDENS.plots[(GARDENS.plots.indexOf(plot) + 1) % GARDENS.plots.length];
    assert.ok(ways.path(start, at([other.table[0], other.table[1] - other.side * 1.9])), `${other.id} is closed as well`);
    open();
    assert.equal(ways.path(start, inside).length, before);
  }
});

test('whoever walks at a gate a little askew is led through it, whoever walks at the wall is not', () => {
  for (const { id, gate, side } of GARDENS.plots) for (const off of [-1.6, -1.2, -0.8, 0, 0.7, 1.1, 1.6, 3, -3]) {
    const walker = createWalker({ ways, position: new Vector3(gate.x + off, 0.15, side * 0.5), heading: side > 0 ? 0 : Math.PI });
    let ticks = 0;
    for (; ticks < 60 * 3.2 && Math.abs(walker.position.z) < 6.5; ticks++) walker.update(1 / 60, { x: 0, z: side, run: false });
    assert.equal(Math.abs(walker.position.z) >= 6.5, Math.abs(off) < 2, `${id}, ${off} m beside the middle: got to ${walker.position.x.toFixed(2)}, ${walker.position.z.toFixed(2)} after ${(ticks / 60).toFixed(1)} s`);
  }
});

test('what is taken away frees only its own ground', () => {
  const box = (x, w) => ({ matrix: new Matrix4().setPosition(x, 0.15, 160), w, d: 1 });
  const first = ways.add(box(12, 3)), second = ways.add(box(13.5, 3));
  first();
  assert.ok(ways.free(10.9, 160) && !ways.free(12.9, 160) && !ways.free(14, 160));
  const p = new Vector3(13.5, 0, 160.3);
  assert.ok(ways.pushOut(p).z > 160.7, 'what is left still pushes');
  second();
  assert.ok(ways.free(12.9, 160) && ways.free(14, 160));
  assert.equal(ways.pushOut(new Vector3(13.5, 0, 160.3)).z.toFixed(1), '160.3');
});

test('walls are walls: nobody passes beside a gate, and the camera does not look through the scenery', () => {
  for (const [x, z] of [[-10, 119.2], [21.9, 150], [0, 187.9], [-22.1, 160], [-160, 21.9], [-136, 10], [-153.6, 12], [-150, 4.4], [-201, 0], [-195, 6]]) assert.ok(!open(x, z, 0.1), `one can stand in the wall at ${x}, ${z}`);
  const stands = createSight([], built.obstacles);
  assert.ok(stands(-12, 2, 140.9, 0.1), 'the back of the stage hides nothing');
  assert.ok(!stands(-12, 2, 135, 0.1), 'inside the stage nothing stands');
  assert.ok(!stands(-12, 1.6, 126, 0.1), 'the camera flies over the chairs');
});

test('every place in a quarter has a name, an address, a sound and a floor', () => {
  for (const [name, x, z, id] of [['The Rehearsal', 3, 150, 'rehearsal'], ['The Walled Gardens', -150, 0, 'gardens'], ['The Walled Gardens', -146, 12, 'gardens'], ['The Registry', ...REGISTRY.arrive.stand, 'registry']]) {
    assert.equal(placeName(x, z), name);
    assert.equal(placeOf(name), id);
  }
  assert.deepEqual([[-12, 135], [9.5, 150], [2.5, 150], [-146, 0], [-142, 8], [GARDENS.plots[1].table[0], GARDENS.plots[1].table[1]]].map(([x, z]) => underfoot(x, z)), ['wood', 'wood', 'stone', 'stone', 'gravel', 'stone']);
  for (const q of Object.values(NAMED)) assert.ok(Math.abs(groundHeight(...q.arrive.stand) - 0.15) < 0.01);
  assert.equal(quarterAt(0, 0), null);
  assert.equal(gardenAt(...GARDENS.plots[4].table).id, 'garden-5');
});

test('quarters are typed like places', () => {
  const read = (text) => readAddress(text);
  assert.deepEqual(read('internet://rehearsal'), { kind: 'place', id: 'rehearsal' });
  assert.deepEqual(read('internet://gardens/3'), { kind: 'place', id: 'gardens', at: 3 });
  assert.deepEqual(read('internet://registry'), { kind: 'place', id: 'registry' });
  for (const words of ['the rehearsal', 'Rehearsal', 'the walled gardens', 'gardens', 'registry']) assert.equal(read(words)?.kind, 'place', words);
});

test('the streets with a quarter end at its gate, and there the roadway is as high as the paving', () => {
  for (const arm of Object.values(ARMS).filter((a) => a.quarter)) {
    const end = 23 + arm.length, h = (s) => groundHeight(arm.dir.x * s, arm.dir.z * s);
    assert.ok(Math.abs(h(end - 0.05) - 0.15) < 0.01, `${arm.name}: ${h(end - 0.05)} at the gate`);
    for (let s = end - 6; s < end + 2; s += 0.05) assert.ok(Math.abs(h(s + 0.05) - h(s)) < 0.012, `${arm.name}: a step of ${(h(s + 0.05) - h(s)).toFixed(3)} m at ${s.toFixed(2)}`);
  }
});

test('on the map each quarter is a door with walls, a step before its gate and a name beside it', () => {
  const doors = quarterDoors(NAMED);
  assert.deepEqual(doors.map((d) => d.lot.id), ['rehearsal', 'gardens', 'registry']);
  for (const d of doors) {
    assert.ok(d.corners.length >= 4 && d.step.length === 2 && d.door.url === `internet://${d.lot.id}`);
    const { box, label } = d;
    assert.ok(label.x > box.right || label.x < box.left || label.z < box.top || label.z > box.bottom, `${d.door.name} is written over its own walls`);
  }
  assert.deepEqual(quarterDoors(), []);
});

test('pages hang where the plan says, upright and facing whoever stands before them', () => {
  const facing = (m) => new Vector3(0, 0, 1).transformDirection(m), names = ['goal', 'branches', 'sign', 'registry', ...GARDENS.plots.map((p) => p.id)];
  assert.deepEqual(Object.keys(built.panes).sort(), [...names].sort());
  const kinds = (...ids) => new Set(ids.map((id) => built.panes[id].kind)).size;
  assert.equal(kinds('goal', 'branches', 'sign'), 3, 'three boards of one lot can all be live');
  assert.equal(kinds('registry', 'garden-5'), 2);
  for (const [id, { matrix, width, height, kind }] of Object.entries(built.panes)) {
    assert.match(kind, /^(shop|post|screen)$/, id);
    const p = new Vector3().setFromMatrixPosition(matrix), f = facing(matrix), before = p.clone().addScaledVector(f, 2);
    assert.ok(width > 1 && height > 1 && p.y - height / 2 > 0.4, id);
    assert.ok(Math.abs(f.y) < 1e-6 && open(before.x, before.z, 0.3), `${id} looks into a wall`);
  }
});
