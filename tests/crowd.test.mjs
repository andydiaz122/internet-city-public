// The passers-by: who gives way in the picture, and what bodies do. No graphics chip needed: a real camera, and rules that are only numbers.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { PerspectiveCamera, Vector3 } from 'three/webgpu';
import { bundleSource } from '../tools/bundle.mjs';
import { Aside } from '../src/people/crowd/aside.js';
import { Body } from '../src/people/crowd/body.js';
import { dressCrowd } from '../src/people/crowd/bodies.js';

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'internet-city-test-'));
await bundleSource(`export * from './src/people/crowd/cast.js'; export * from './src/people/crowd/ground.js'; export * from './src/people/crowd/minds.js'; export * from './src/people/crowd/spots.js'; export * from './src/people/crowd/streets.js'; export { open } from './src/world/plan.js'; export { createWays } from './src/world/ways.js';`, path.join(dir, 'a.mjs'), { platform: 'node' });
const { cast, Ground, Minds, findSpots, Streets, open, createWays } = await import(path.join(dir, 'a.mjs'));
test.after(() => fs.rmSync(dir, { recursive: true, force: true }));

const FRAME = 1 / 60, me = { x: 0, y: 0.15, z: 0 };
/** The camera as it follows the visitor, who walks north: 4.7 metres behind them and looking past their right shoulder. */
function behind({ at = me, distance = 4.7, pitch = -0.1 } = {}) {
  const camera = new PerspectiveCamera(47, 16 / 9, 0.08, 900), head = [at.x + 0.4, at.y + 1.52, at.z];
  camera.position.set(head[0], head[1] - Math.sin(pitch) * distance, head[2] + Math.cos(pitch) * distance);
  camera.lookAt(...head);
  return camera;
}
const somebody = (x, z, more = {}) => ({ x, y: 0.15, z, head: 1.62, ...more });
/** Lets somebody go along `way(seconds)` and says how much of them is gone in every picture. */
function watch(way, { camera = behind(), visitor = me, seconds = 6, heads } = {}) {
  const aside = new Aside(), who = somebody(...way(0)), gone = [];
  for (let t = 0; t < seconds; t += FRAME) { [who.x, who.z] = way(t); aside.look(camera, visitor); gone.push(aside.step(who, FRAME, heads)); }
  return gone;
}
/** How often somebody begins to go or to come. */
const turns = (gone) => gone.reduce((n, g, i) => n + (i > 0 && g !== gone[i - 1] && (i < 2 || Math.sign(g - gone[i - 1]) !== Math.sign(gone[i - 1] - gone[i - 2])) ? 1 : 0), 0);

test('who walks through between the camera and the visitor leaves the picture and comes back, once and evenly', () => {
  const gone = watch((t) => [-4 + t * 1.4, 2.2]);
  assert.equal(gone[0], 0);
  assert.equal(Math.max(...gone), 1, 'nothing of them is left in the middle');
  assert.equal(gone.at(-1), 0, 'and afterwards all of them is back');
  assert.ok(turns(gone) <= 2 + 2, `they went and came ${turns(gone)} times`);
  assert.ok(gone.every((g, i) => !i || Math.abs(g - gone[i - 1]) <= FRAME / 0.1), 'nobody blinks');
});

test('at the edge nobody flickers, however they sway', () => {
  for (let x = -1.6; x < 2.4; x += 0.05) {
    const gone = watch((t) => [x + Math.sin(t * 5) * 0.03, 2.2], { seconds: 5 });
    assert.ok(turns(gone.slice(30)) <= 1, `at ${x.toFixed(2)} m they changed ${turns(gone.slice(30))} times`);
  }
});

test('right in front of the lens there is nobody, and behind the camera nobody is missed', () => {
  const camera = behind(), last = (x, z) => watch(() => [x, z], { camera, seconds: 1 }).at(-1), { x, z } = camera.position;
  for (const [aside, ahead] of [[0, 0.3], [0.6, 1], [-0.9, 1.6], [1.2, 1.6]]) assert.equal(last(x + aside, z - ahead), 1, `${ahead} m before it`);
  for (const [aside, ahead] of [[0, -1], [0.5, -0.6], [2, -2]]) assert.equal(last(x + aside, z - ahead), 0, 'their shadow would vanish with them');
  assert.equal(last(x + 2.6, z - 2.4), 0, 'beside the visitor there is room');
});

test('no head grows out of the visitor\'s own, but everybody else on the sidewalk stays', () => {
  const last = (x, z, more) => watch(() => [x, z], { seconds: 1, ...more }).at(-1);
  assert.equal(last(-0.05, -1.5), 1, 'a head right behind the visitor\'s');
  assert.equal(last(-0.05, -1.5, { heads: false }), 0, 'somebody the visitor talks to stands just there');
  for (const [x, z] of [[-0.9, -1.5], [0.9, -1.5], [1.4, 0], [-1.2, 0.2], [0.1, -9], [0, -20], [2, -5]]) assert.equal(last(x, z), 0, `${x}, ${z}`);
});

test('a camera that looks at something else sends away only who stands before the lens', () => {
  const far = behind({ distance: 30, pitch: 0 }), last = (x, z, visitor = me) => watch(() => [x, z], { camera: far, visitor, seconds: 1 }).at(-1);
  assert.equal(last(0.2, 15), 0, 'half way to a visitor who is far away');
  assert.equal(last(0.2, 15, null), 0, 'nobody knows where the visitor is');
  assert.equal(last(far.position.x, far.position.z - 1.5, null), 1);
});

test('after a cut everybody is where they belong at once', () => {
  const aside = new Aside(), who = somebody(0.2, 2.2);
  aside.look(behind(), me);
  assert.equal(aside.step(who, FRAME), 1);
  aside.look(behind({ at: { x: 40, y: 0.15, z: 0 } }), { x: 40, y: 0.15, z: 0 });
  assert.equal(aside.step(who, FRAME), 0);
  // Where they stood in the picture before has no say in the new one, not even at its edge.
  const there = { x: 40, y: 0.15, z: 0 }, edge = Array.from({ length: 200 }, (_, i) => somebody(40 + i * 0.01, 2.2)).find((q) => !aside.hides(q, false) && aside.hides(q, true));
  Object.assign(who, edge, { hides: true, gone: 1 });
  aside.look(behind(), me); aside.look(behind({ at: there }), there);
  assert.equal(aside.step(who, FRAME), 0);
});

/** Passers-by who can think but have no bodies, on the real streets. */
function minded(count = 24) {
  const ground = new Ground([], open), spots = findSpots(ground);
  return new Minds(cast(count), { streets: new Streets(ground, createWays([])), ground, spots, seen: () => false, seed: 'test' });
}
const standing = (x, z) => ({ x, z, vx: 0, vz: 0 });

test('the window somebody has stopped at belongs to them: who stands there goes on', () => {
  const minds = minded(), shop = minds.spots.find((s) => s.kind === 'window' && s.on), alone = minds.leads.find((p) => !p.mate), before = (more) => ({ ...standing(shop.x + 0.6, shop.z + 0.3), ...more });
  minds.settle(before(), true); minds.free(alone); shop.taken = false; minds.arrive(alone, shop);
  for (let t = 0; t < 3; t += FRAME) minds.makeWay(FRAME, before({ vx: 1.3 }), null);
  assert.equal(alone.spot, shop, 'nobody is chased away by a visitor who walks past');
  minds.makeWay(FRAME, before(), null);
  assert.equal(alone.spot, shop, 'nor at once');
  for (let t = 0; t < 1.5; t += FRAME) minds.makeWay(FRAME, before(), null);
  assert.notEqual(alone.spot, shop); assert.equal(alone.state, 'walk'); assert.ok(alone.path.length > 1); assert.equal(shop.taken, false);
  minds.makeWay(FRAME, standing(shop.x + 30, shop.z), null);
  assert.equal(minds.used.size, 0, 'afterwards it is everybody\'s again');
});

test('the camera of somebody who reads keeps its window free, one that only passes does not', () => {
  const minds = minded(), shop = minds.spots.find((s) => s.kind === 'window' && s.on), [x, y, z] = shop.look, out = [shop.x - x, shop.z - z].map((v) => v / Math.hypot(shop.x - x, shop.z - z));
  const looks = (far, turn = 0) => { const c = new PerspectiveCamera(); c.position.set(x + out[0] * far, 1.6, z + out[1] * far); c.lookAt(x, y, z); c.rotateY(turn); c.updateMatrixWorld(); return { eye: c.position, ahead: c.getWorldDirection(new Vector3()) }; };
  const used = (view) => { minds.makeWay(FRAME, standing(500, 500), view); return minds.used.has(shop); };
  // Do others come? As often as not when nobody reads, never when somebody does: neither from nowhere nor from along the street.
  const away = standing(x + out[0] * 9, z + out[1] * 9), alone = minds.leads.filter((p) => !p.mate), node = { ...shop.on, s: shop.on.s - 12, dir: 1 };
  const comes = (view) => {
    minds.makeWay(FRAME, away, view);
    let from = 0, along = 0;
    for (let k = 0; k < 80; k++) for (const p of alone) { minds.place(p, away, true); from += p.spot === shop; minds.free(p); along += minds.spotAhead(p, node) === shop; }
    return [from > 0, along > 0];
  };
  assert.deepEqual(comes(null), [true, true]);
  assert.deepEqual(comes(looks(3.2)), [false, false]);
  assert.equal(used(looks(3.2)), true);
  assert.equal(used(looks(3.2, 1.3)), false, 'it looks along the street');
  assert.equal(used(looks(6)), false, 'it stands in the road');
  assert.equal(used(null), false);
});

/** Soles and hips of somebody for so many seconds, picture by picture. `speed` says how fast they go at that time. */
function film(body, seconds, speed = () => 0) {
  const at = { x: 0, y: 0, z: 0, heading: 0, speed: 0, turn: 0 }, want = { phone: 0, sit: null, yaw: 0, pitch: 0, nod: false };
  const pictures = [];
  for (let t = 0; t < seconds; t += FRAME) {
    at.speed = speed(t); at.z += at.speed * FRAME;
    body.update(FRAME, at, want);
    const { width, height } = body.person;
    pictures.push({ hips: body.sway * width, toes: body.feet.map(({ x, y, z }) => [x * width, y * height, z * width + at.z]) });
  }
  return pictures;
}
const bodyOf = (p, i) => new Body(p, (i * 0.618) % 1);

test('whoever waits stands on one leg and then on the other, and no sole slides over the ground', () => {
  for (const [i, person] of cast(48).slice(0, 12).entries()) {
    const pictures = film(bodyOf(person, i), 45), over = pictures.slice(180).map((v) => v.hips);
    assert.ok(Math.max(...over) - Math.min(...over) > 0.05, `${person.seed}: the hips go from one side to the other`);
    for (const foot of [0, 1]) {
      const path = pictures.map((v) => v.toes[foot]), low = Math.min(...path.map((v) => v[1]));
      const slid = path.reduce((sum, v, n) => sum + (n && v[1] < low + 0.008 ? Math.hypot(v[0] - path[n - 1][0], v[2] - path[n - 1][2]) : 0), 0);
      assert.ok(slid < 0.015, `${person.seed}: ${(slid * 100).toFixed(1)} cm in 45 seconds`);
      assert.ok(Math.max(...path.map((v) => v[2])) - Math.min(...path.map((v) => v[2])) > 0.04, 'the free foot stands a little ahead');
    }
  }
});

test('the supporting foot stays planted while the other strides forward', () => {
  for (const [i, person] of cast(8).entries()) {
    const pictures = film(bodyOf(person, i), 3, () => 1.3).slice(60);
    for (const foot of [0, 1]) {
      const path = pictures.map((v) => v.toes[foot]);
      assert.ok(path.some((v) => v[1] > 0.05));
      assert.ok(path.some((v) => v[1] === 0));
      path.forEach(([x, y, z], j) => {
        if (j && !y && !path[j - 1][1]) assert.ok(Math.abs(z - path[j - 1][2]) < 0.001);
      });
    }
  }
});

test('all the figures share one draw with separate colours, poses and visibility', () => {
  const drawn = dressCrowd(cast(48)), [mesh] = drawn.group.children;
  assert.equal(drawn.group.children.length, 1);
  assert.ok(mesh.isInstancedMesh);
  const at = { x: 2, y: 0, z: -1, heading: Math.PI / 2, speed: 0, jumped: true };
  const draw = (i, colour, gone) => drawn.show(i, at, FRAME, { sit: 0.42, phone: 1, yaw: 0.5 }, gone, colour);
  draw(0, '#ffeecc', 0.45); draw(1, '#abcdef', 0); drawn.done();
  const before = mesh.instanceColor.array.slice(), fades = mesh.geometry.attributes.gone.array;
  assert.ok(fades.some((x) => Math.abs(x - 0.45) < 1e-5));
  assert.ok(fades.some((x) => x === 0));
  draw(0, '#551177', 0); drawn.hide(1); drawn.done();
  assert.notDeepEqual(mesh.instanceColor.array, before);
  assert.ok(mesh.instanceMatrix.array.every(Number.isFinite));
  drawn.hide(0); drawn.done();
  assert.ok(fades.every((x) => x === 1));
});
