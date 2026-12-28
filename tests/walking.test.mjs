import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { bundleSource } from '../tools/bundle.mjs';

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'internet-city-test-'));
await bundleSource(`export * from './src/world/ways.js'; export * from './src/player/walker.js'; export * from './src/world/plan.js'; export { PLACES } from './src/world/placement.js'; export { underfoot } from './src/world/ground/underfoot.js'; export { createCameraRig, pose } from './src/player/camera.js'; export { createSight } from './src/player/sight.js'; export { Vector3, Matrix4, PerspectiveCamera } from 'three/webgpu';`, path.join(dir, 'a.mjs'), { platform: 'node' });
const { createWays, createWalker, underfoot, along, LOTS, PLACES, Vector3, Matrix4, open, createCameraRig, createSight, pose, PerspectiveCamera } = await import(path.join(dir, 'a.mjs'));
test.after(() => fs.rmSync(dir, { recursive: true, force: true }));

const size = { tree: [1.5, 1.2], vehicle: [1.9, 4.3], panel: [1.4, 0.3], bench: [1.8, 0.6], lamp: [0.4, 0.4] };
const obstacles = PLACES.filter((p) => p.kind !== 'barrier').map((p) => ({ matrix: p.matrix, w: (size[p.kind] || [0.6, 0.6])[0], d: (size[p.kind] || [0.6, 0.6])[1] }));
const ways = createWays(obstacles);
const doorOf = (lot) => new Vector3(0, 0, 1.2).applyMatrix4(lot.matrix);

test('the ground is a kerb higher beside the road than on it', () => {
  const near = (x, z, height) => assert.ok(Math.abs(ways.height(x, z) - height) < 0.02, `${ways.height(x, z)} instead of about ${height} at ${x}, ${z}`);
  near(0, -60, 0.015); // the road is a little higher in its middle
  near(8, -60, 0.15);
  near(0, 0, 0.15);
});

test('steps sound of what lies there: stone beside the road, asphalt on it, leaves where they are heaped along the kerb', () => {
  assert.equal(underfoot(0, 0), 'stone');
  const heard = { sidewalk: new Set(), road: new Set(), gutter: new Set() };
  for (const arm of ['timeline', 'com', 'org', 'localhost']) for (let s = 8; s < 90; s += 0.5) for (const [where, t] of [['sidewalk', 8.4], ['road', 2], ['gutter', 4.95], ['gutter', -4.95]]) {
    const p = along(arm, s, t);
    heard[where].add(underfoot(p.x, p.z));
  }
  assert.deepEqual([...heard.sidewalk], ['stone']);
  assert.deepEqual([...heard.road], ['asphalt']);
  assert.deepEqual([...heard.gutter].sort(), ['asphalt', 'leaves']);
});

test('there is a way from the square to every building, quickly, and it never leads through anything', () => {
  let slowest = 0;
  for (const lot of LOTS) {
    const t = process.cpuUsage(), way = ways.path(new Vector3(0, 0, 15), doorOf(lot)), { user, system } = process.cpuUsage(t);
    slowest = Math.max(slowest, (user + system) / 1000); // work done, not time gone by: other programs may be busy
    assert.ok(way, `no way to ${lot.id}`);
    assert.ok(way.at(-1).distanceTo(doorOf(lot)) < 2, `${lot.id}: ends ${way.at(-1).distanceTo(doorOf(lot)).toFixed(1)} m away`);
    for (let i = 1; i < way.length; i++) assert.ok(ways.clear(way[i - 1], way[i]), `${lot.id}: corner ${i} cuts through something`);
  }
  assert.ok(slowest < 40, `the slowest way was ${slowest.toFixed(0)} ms of work`);
});

test('walking there arrives, stays on open ground and out of obstacles', async () => {
  for (const id of ['corner-n-e', 'corner-s-w', LOTS.at(-1).id, LOTS.find((l) => l.arm === 'timeline' && l.s > 100).id]) {
    const walker = createWalker({ ways, position: new Vector3(0, 0.15, 15) });
    const target = doorOf(LOTS.find((l) => l.id === id));
    let arrived = null;
    walker.goTo(target, { run: true }).then((ok) => { arrived = ok; });
    for (let i = 0; i < 60 * 90 && walker.busy; i++) {
      walker.update(1 / 60, { x: 0, z: 0, run: false });
      assert.ok(open(walker.position.x, walker.position.z, 0.3), `${id}: left the street at ${walker.position.toArray().map((v) => v.toFixed(1))}`);
    }
    await null;
    assert.equal(arrived, true, `${id} was not reached`);
    assert.ok(walker.position.distanceTo(target) < 2.2, id);
  }
});

test('running against a van stops at the van and slides along it', () => {
  const van = { matrix: new Matrix4().makeTranslation(0, 0, 0), w: 2, d: 4 };
  const only = createWays([van]);
  const walker = createWalker({ ways: only, position: new Vector3(-4, 0.15, 0.4) });
  for (let i = 0; i < 240; i++) walker.update(1 / 60, { x: 1, z: 0.1, run: true });
  assert.ok(walker.position.x < -1.25 || walker.position.z > 2.2, `inside the van at ${walker.position.toArray()}`);
});

/** Somebody who holds one key and lets go of the mouse. */
function hold(only, [fromX, fromZ], [x, z], seconds, run = false) {
  const walker = createWalker({ ways: only, position: new Vector3(fromX, 0.15, fromZ), heading: Math.atan2(x, z) }), way = [];
  for (let i = 0; i < seconds * 60; i++) { walker.update(1 / 60, { x, z, run }); way.push(walker.position.clone()); }
  return { walker, way, end: walker.position };
}
const box = (x, z, w, d) => ({ matrix: new Matrix4().makeTranslation(x, 0, z), w, d });

test('whoever walks into something small walks round it and goes on in the same direction', () => {
  const bed = createWays([box(7.6, -60, 1.2, 1.5)]);
  for (const run of [false, true]) {
    const { walker, way, end } = hold(bed, [8.1, -52], [0, -1], run ? 4 : 8, run);
    assert.ok(end.z < -68, `${run ? 'running' : 'walking'} ends at ${end.z.toFixed(1)}`);
    for (const p of way) assert.ok(p.x < 8.8 && p.x > 8.05 && (Math.abs(p.z + 60) > 1.06 || p.x > 8.5), `at ${p.x.toFixed(2)}, ${p.z.toFixed(2)}`);
    assert.ok(Math.abs(Math.sin(walker.heading)) < 0.02, 'looks straight ahead again');
    assert.ok(Math.abs(Math.sin(walker.course)) < 1e-6, 'and has meant to go there all the time');
  }
});
test('there is room between the steps of a house and the tree in front of it', () => {
  const narrow = createWays([box(9.05, -60, 1.9, 2.4), box(6.75, -60.4, 1.2, 1.5)]);
  for (const x of [6.8, 7.2, 7.7, 8.4, 9]) assert.ok(hold(narrow, [x, -54], [0, -1], 6).end.z < -66, `from ${x} it goes on to ${hold(narrow, [x, -54], [0, -1], 6).end.z.toFixed(1)}`);
});
test('whoever walks straight up to something wide, or to a wall, stops there', () => {
  const steps = hold(createWays([box(9.05, -60, 1.9, 1.8)]), [4, -60.3], [1, 0], 5).end;
  assert.ok(Math.abs(steps.x - 7.78) < 0.03 && Math.abs(steps.z + 60.3) < 0.02, `before the steps: ${steps.x.toFixed(2)}, ${steps.z.toFixed(2)}`);
  const window = hold(createWays([box(9.6, -61.4, 0.5, 0.5)]), [7, -60], [1, 0], 5).end;
  assert.ok(window.x > 9.6 && Math.abs(window.z + 60) < 0.02, `before the window: ${window.x.toFixed(2)}, ${window.z.toFixed(2)}`);
});

test('a flight of the camera takes as long as it says, however slowly the pictures come', async () => {
  for (const [name, real] of [['60 pictures a second', 1 / 60], ['2 pictures a second', 0.5]]) {
    const camera = new PerspectiveCamera(), walker = createWalker({ ways, position: new Vector3(0, 0.15, 15) });
    const rig = createCameraRig({ camera, walker, open }), goal = pose(new Vector3(3, 2, 5), new Vector3(0, 1, 0), 40);
    rig.update(0.016);
    let there = false, seconds = 0;
    rig.show(goal, 1.5).then(() => { there = true; });
    while (!there && seconds < 20) { rig.update(Math.min(real, 0.1), real); seconds += real; await null; }
    assert.ok(Math.abs(seconds - 1.5) <= real + 0.02, `${name}: ${seconds.toFixed(2)} s`);
    assert.ok(camera.position.distanceTo(goal.position) < 1e-6);
  }
});

/** A visitor who stands at (x, z) and looks north, and the camera behind them. */
function behind(x, z, { stands, wall = open, heading = Math.PI } = {}) {
  const camera = new PerspectiveCamera(47, 1.6), walker = { position: new Vector3(x, 0.15, z), heading, speed: 0 }, rig = createCameraRig({ camera, walker, open: wall, stands });
  const settle = () => { for (let i = 0; i < 240; i++) rig.update(1 / 60); return Math.hypot(camera.position.x - walker.position.x, camera.position.z - walker.position.z); };
  return { camera, walker, rig, settle };
}
const at = (kind, x, z, turned = 0) => ({ kind, model: kind, matrix: new Matrix4().makeRotationY(turned).setPosition(x, 0, z) });

test('nothing stands between the camera and the visitor: it turns aside, or comes nearer when a hand has turned it', () => {
  const free = behind(0, 0).settle(), wall = () => true;
  assert.ok(free > 4 && free < 5.2, `${free}`);
  const hidden = behind(0, 0, { wall, stands: createSight([at('tree', 0.1, 2.4)]) });
  assert.ok(hidden.settle() < 2.3, 'before the trunk');
  hidden.rig.turn(0);
  assert.ok(Math.abs(hidden.rig.yaw) > 0.1 && Math.abs(hidden.rig.yaw) < 0.9, `the view turns by ${hidden.rig.yaw}`);
  assert.ok(hidden.settle() > 4, 'and keeps its distance');
  const beside = behind(0, 0, { wall, stands: createSight([at('tree', 1.5, 3), at('car', -3, 3)]) });
  beside.rig.turn(0);
  assert.equal(beside.rig.yaw, 0);
  assert.ok(Math.abs(beside.settle() - free) < 0.01, 'what stands aside changes nothing');
});

test('at the wardrobe the visitor is seen from the sunny side, or from the next one that is free', () => {
  const south = new Vector3(0, 0, 1), seen = (o) => { const { way, free } = behind(0, 0, o).rig.facing(south, 3.4); return [Math.round(way.x * 100) / 100, Math.round(way.z * 100) / 100, Math.round(free * 10) / 10]; };
  assert.deepEqual(seen({ wall: () => true }), [0, 1, 3.4]);
  assert.deepEqual(seen({ wall: (x, z) => z < 2 }), [1, 0, 3.4], 'a wall in the south, and across the corner as well');
  assert.deepEqual(seen({ wall: () => true, stands: createSight([at('tree', 0, 2.4)]) }), [0.71, 0.71, 3.4], 'a trunk only takes one of them');
  assert.deepEqual(seen({ wall: (x, z) => Math.hypot(x, z) < 1.5 || (z < 0 && Math.abs(x) < 0.3 && z > -2.7) }), [0, -1, 2.6], 'nowhere enough: the most there is');
});

test('whoever walks past trees and poster cases is not followed by a restless camera', () => {
  const { camera, walker, rig } = behind(0, 0, { wall: () => true, stands: createSight([at('panel', 1.25, -8), at('tree', 0.9, -16), at('panel', 1.25, -24)]) });
  const away = () => Math.hypot(camera.position.x - walker.position.x, camera.position.z - walker.position.z);
  walker.speed = 5;
  let least = 9, most = 0;
  for (let i = 0; i < 60 * 8; i++) { walker.position.z -= 5 / 60; rig.update(1 / 60); if (i > 60) { least = Math.min(least, away()); most = Math.max(most, away()); } }
  assert.ok(most - least < 0.5, `between ${least.toFixed(2)} and ${most.toFixed(2)} m away`);
});

test('on a sidewalk the camera comes nearer and looks from higher up, on the road and on the square it does not', () => {
  const seen = (x, z, o) => { const one = behind(x, z, o), away = one.settle(); return { away, up: one.camera.position.y - one.walker.position.y }; }, wide = seen(0, 0);
  for (const arm of ['timeline', 'com', 'org', 'localhost']) for (const side of [-1, 1]) {
    const from = (t) => { const p = along(arm, 40, side * t), next = along(arm, 41, side * t); return [p.x, p.z, { heading: Math.atan2(next.x - p.x, next.z - p.z) }, Math.atan2(next.x - p.x, next.z - p.z) + Math.PI]; };
    const look = (t) => { const [x, z, o, yaw] = from(t), one = behind(x, z, o); one.rig.yaw = yaw; const away = one.settle(); return { away, up: one.camera.position.y - one.walker.position.y }; };
    const beside = look(8.4), road = look(0);
    assert.ok(beside.away > 3 && beside.away < 3.6, `${arm} ${side}: ${beside.away.toFixed(2)} m behind on the sidewalk`);
    assert.ok(beside.up > wide.up + 0.05, `${arm} ${side}: ${beside.up.toFixed(2)} m up on the sidewalk, ${wide.up.toFixed(2)} elsewhere`);
    assert.ok(Math.abs(road.away - wide.away) < 0.01 && Math.abs(road.up - wide.up) < 0.01, `${arm}: on the road as on the square`);
  }
  // From the road to the sidewalk and along the houses: it comes nearer once, and then it rests.
  const { camera, walker, rig } = behind(0, -60), away = () => Math.hypot(camera.position.x - walker.position.x, camera.position.z - walker.position.z), gaps = [];
  walker.speed = 5; // nobody moves the camera here, so its yaw stays north
  for (let i = 0; i < 60 * 9; i++) { if (walker.position.x < 8.4) walker.position.x += 5 / 60; else walker.position.z -= 5 / 60; rig.yaw = 0; rig.update(1 / 60); gaps.push(away()); }
  const along5 = gaps.slice(60 * 4);
  assert.ok(Math.max(...along5) - Math.min(...along5) < 0.1, `between ${Math.min(...along5).toFixed(2)} and ${Math.max(...along5).toFixed(2)} m away along the houses`);
  assert.ok(gaps.every((g, i) => !i || Math.abs(g - gaps[i - 1]) * 60 < 3.5), 'and it never jumps');
});

test('along every sidewalk the camera keeps its distance, and it is never inside a trunk or a van', () => {
  const stands = createSight(), short = [];
  let looked = 0;
  for (const arm of ['timeline', 'com', 'org', 'localhost']) for (const side of [-1, 1]) for (let s = 8; s < 90; s += 1.5) {
    const p = along(arm, s, side * 8.3), ahead = along(arm, s + 1, side * 8.3), heading = Math.atan2(ahead.x - p.x, ahead.z - p.z), one = behind(p.x, p.z, { stands, heading });
    one.rig.yaw = heading + Math.PI;
    if (one.settle() < 2.9) short.push(`${arm} ${side} ${s}`);
    one.rig.yaw = s * 2.399; one.rig.pitch = 0.3 * Math.sin(s); // any other direction
    one.settle();
    looked++;
    const { x, y, z } = one.camera.position;
    assert.ok(!stands(x, y, z, -0.1), `inside something, ${s} m up ${arm}`); // right beside a poster case it may touch it
  }
  assert.ok(short.length < looked * 0.03, `${short.length} of ${looked}: ${short.slice(0, 6)}`);
});
