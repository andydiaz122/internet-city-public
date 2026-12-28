import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { bundleSource } from '../tools/bundle.mjs';

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'internet-city-test-'));
await bundleSource(`export * from './src/world/ways.js'; export * from './src/player/walker.js'; export * from './src/player/riding.js'; export * from './src/world/plan.js'; export { PLACES } from './src/world/placement.js'; export { Vector3, Matrix4 } from 'three/webgpu';`, path.join(dir, 'a.mjs'), { platform: 'node' });
const { createWays, createWalker, CRUISE, SPRINT, BESIDE, RUN, LOTS, PLACES, Vector3, Matrix4, open } = await import(path.join(dir, 'a.mjs'));
test.after(() => fs.rmSync(dir, { recursive: true, force: true }));

const size = { tree: [0.5, 0.5], vehicle: [1.9, 4.3], panel: [1.4, 0.3], bench: [1.8, 0.6], lamp: [0.4, 0.4] };
const ways = createWays(PLACES.filter((p) => p.kind !== 'barrier').map((p) => ({ matrix: p.matrix, w: (size[p.kind] || [0.6, 0.6])[0], d: (size[p.kind] || [0.6, 0.6])[1] })));
const empty = createWays([]), DT = 1 / 60, NOTHING = { x: 0, z: 0, run: false };
const soon = () => new Promise(setImmediate); // lets promises settle
const run = (walker, seconds, want = NOTHING, each = () => {}) => { for (let i = 0; i < seconds * 60; i++) { walker.update(DT, typeof want === 'function' ? want(i * DT) : want); each(i * DT); } };
/** Somebody in the saddle in the middle of The Timeline, looking up the street. */
const rider = (where = ways, z = -40) => { const w = createWalker({ ways: where, position: new Vector3(0, 0, z), heading: Math.PI }); w.getOn(); run(w, 1.6); assert.ok(w.riding && w.bike.seat === 1, 'does not sit'); return w; };
/** Where the figure is seen: beside the bicycle, over it, or in the saddle. */
const seen = (w) => [w.position.x + Math.cos(w.heading) * w.bike.side * (1 - w.bike.seat), w.position.z - Math.sin(w.heading) * w.bike.side * (1 - w.bike.seat)];

test('a called bicycle comes to your right hand and nobody jumps while getting on and off', async () => {
  const w = createWalker({ ways, position: new Vector3(0, 0, -40), heading: Math.PI });
  let sits = null, stands = null, last = [w.position.x, w.position.z], jump = 0;
  const watch = () => { const now = w.riding ? seen(w) : [w.position.x, w.position.z]; jump = Math.max(jump, Math.hypot(now[0] - last[0], now[1] - last[1])); last = now; };
  w.getOn().then((ok) => { sits = ok; });
  await soon();
  assert.ok(Math.abs(w.bike.side - BESIDE) < 1e-9);
  assert.ok(w.position.x > 0.3, 'facing north, the right hand is in the east');
  run(w, 1.6, NOTHING, watch);
  await soon();
  assert.equal(sits, true);
  w.getOff().then((ok) => { stands = ok; });
  run(w, 1.2, NOTHING, watch);
  await soon();
  assert.equal(stands, true);
  assert.equal(w.riding, false);
  assert.ok(jump < 0.03, `moved ${jump.toFixed(3)} m between two pictures`);
  assert.ok(Math.hypot(w.position.x, w.position.z + 40) < 0.05, 'you stand where you stood before');
  assert.ok(w.bike.here && Math.hypot(w.bike.x - w.position.x, w.bike.z - w.position.z) > 0.3, 'the bicycle stays beside you');
});

test('it gathers speed, holds it, and rolls out when nobody pedals', () => {
  const w = rider(empty);
  const north = { x: 0, z: -1, run: false };
  run(w, 1, north);
  assert.ok(w.speed > 2 && w.speed < 5, `${w.speed.toFixed(1)} m/s after one second`);
  run(w, 4, north);
  assert.ok(Math.abs(w.speed - CRUISE) < 0.3, `${w.speed.toFixed(1)} m/s`);
  run(w, 3, { ...north, run: true });
  assert.ok(w.speed > SPRINT - 0.5);
  const from = w.position.z;
  run(w, 6);
  assert.equal(w.speed, 0);
  assert.ok(from - w.position.z > 6 && from - w.position.z < 22, `rolled ${(from - w.position.z).toFixed(1)} m`);
  assert.ok(w.bike.foot > 0.95 && w.bike.lean < -0.08, 'a foot is on the ground');
});

test('it leans exactly as much as its curve asks for, and not further than a rider dares', () => {
  const w = rider(empty, 0); // on the square, where there is room for a circle
  run(w, 2, { x: 0, z: -1, run: false });
  let most = 0, tight = Infinity;
  // Always a little to the right of where it is going: a circle.
  run(w, 5, () => ({ x: Math.sin(w.heading - 0.7), z: Math.cos(w.heading - 0.7), run: false }), (t) => {
    if (t < 1.5) return;
    most = Math.max(most, Math.abs(w.bike.lean + Math.atan((w.speed * w.turn) / 9.81)));
    tight = Math.min(tight, w.speed / Math.abs(w.turn));
  });
  assert.ok(w.turn < 0, 'to the right');
  assert.ok(w.bike.lean > 0.2, `leans ${w.bike.lean.toFixed(2)}`);
  assert.ok(most < 0.03, `the lean is off by ${most.toFixed(3)}`);
  assert.ok(tight > 1.3, `radius ${tight.toFixed(1)} m`);
  assert.ok(Math.abs(w.speed * w.turn) < 6.6, `${(w.speed * w.turn).toFixed(1)} m/s² sideways`);
});

test('asked to go back it brakes first and then turns round within the street', () => {
  const w = rider();
  run(w, 3, { x: 0, z: -1, run: false });
  const from = w.position.z;
  let furthest = from, fastest = 0;
  run(w, 6, { x: 0, z: 1, run: false }, (t) => { furthest = Math.min(furthest, w.position.z); fastest = Math.max(fastest, Math.abs(w.turn)); assert.ok(open(w.position.x, w.position.z, 0.3)); });
  assert.ok(from - furthest < 9, `went on for ${(from - furthest).toFixed(1)} m`);
  assert.ok(w.position.z > furthest + 6, 'does not come back');
  assert.ok(fastest < 3.4, `spins with ${fastest.toFixed(1)} rad/s`);
});

test('walls and vans turn the front wheel along, nothing is ridden through', () => {
  const van = createWays([{ matrix: new Matrix4().makeTranslation(0, 0, -60), w: 2, d: 4.4 }]);
  for (const x of [0, 0.5, -0.9]) {
    const w = rider(van);
    w.position.x = x;
    run(w, 7, { x: 0, z: -1, run: true }, () => {
      const p = w.position;
      assert.ok(!(Math.abs(p.x) < 1.25 && Math.abs(p.z + 60) < 2.45), `rides through the van at ${p.toArray().map((v) => v.toFixed(2))}`);
      assert.ok(Number.isFinite(p.x + p.y + p.z + w.heading + w.bike.lean + w.bike.crank));
    });
  }
  const w = rider();
  run(w, 8, { x: 1, z: -0.6, run: false }, () => assert.ok(open(w.position.x, w.position.z, 0.3), `left the street at ${w.position.toArray().map((v) => v.toFixed(1))}`));
  assert.ok(w.position.z < -50, `the wall holds it at z = ${w.position.z.toFixed(1)}`);
});

test('"take me there" rides, gets off near the door and walks the last steps, faster than running', async () => {
  for (const id of [LOTS.find((l) => l.arm === 'timeline' && l.s > 100).id, 'corner-s-w', LOTS.filter((l) => l.arm === 'com').at(-1).id]) {
    const lot = LOTS.find((l) => l.id === id), target = new Vector3(0, 0, 1.25).applyMatrix4(lot.matrix), times = {};
    for (const how of ['foot', 'bicycle']) {
      const w = createWalker({ ways, position: new Vector3(0, 0.15, 15) });
      let arrived = null, seconds = 0;
      if (how === 'bicycle') { w.getOn(); run(w, 1.6); }
      w.goTo(target, { run: true }).then((ok) => { arrived = ok; });
      while (w.busy && seconds < 90) { w.update(DT, NOTHING); seconds += DT; assert.ok(open(w.position.x, w.position.z, 0.3), `${id}: left the street`); }
      await null;
      assert.equal(arrived, true, `${id} was not reached by ${how}`);
      assert.equal(w.riding, false);
      assert.ok(Math.hypot(w.position.x - target.x, w.position.z - target.z) < 0.6, `${id} by ${how}: ends ${Math.hypot(w.position.x - target.x, w.position.z - target.z).toFixed(1)} m away`);
      times[how] = seconds;
    }
    if (times.foot > 14) assert.ok(times.bicycle < times.foot, `${id}: ${times.bicycle.toFixed(1)} s by bicycle, ${times.foot.toFixed(1)} s on foot (${RUN} m/s)`);
  }
});

test('a click on the ground is ridden to without getting off', async () => {
  const w = rider();
  let arrived = null;
  w.goTo(new Vector3(0, 0, -75), { stay: true }).then((ok) => { arrived = ok; });
  run(w, 12);
  await soon();
  assert.equal(arrived, true);
  assert.equal(w.riding, true);
  assert.equal(w.speed, 0);
  assert.ok(Math.abs(w.position.z + 75) < 4, `stops ${Math.abs(w.position.z + 75).toFixed(1)} m away`);
});

test('the parked bicycle is walked to and used again; being put somewhere else leaves it behind', async () => {
  const w = rider();
  w.getOff();
  run(w, 1.5);
  const { x, z } = w.bike;
  w.goTo(new Vector3(3, 0, -44));
  run(w, 4);
  let sits = null;
  w.getOn().then((ok) => { sits = ok; });
  for (let i = 0; i < 8 * 60 && !sits; i++) { w.update(DT, NOTHING); if (i % 10 === 0) await soon(); }
  assert.equal(sits, true);
  assert.ok(Math.hypot(w.position.x - x, w.position.z - z) < 0.01, 'another bicycle came');
  w.place(new Vector3(0, 0, 10));
  assert.equal(w.riding, false);
  assert.ok(Math.hypot(w.bike.x - x, w.bike.z - z) < 0.01 && w.bike.here);
});
