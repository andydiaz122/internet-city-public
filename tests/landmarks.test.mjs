// What closes the view at the end of a street: does the clock tell the time, does the axis stay free, and is all of it as cheap as it has to be?
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { bundleSource } from '../tools/bundle.mjs';

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'internet-city-test-'));
await bundleSource(`export { buildLandmarks } from './src/world/landmarks.js'; export { createHands, handsAt } from './src/world/landmarks/clock.js'; export { FOOTPRINT } from './src/world/landmarks/datacentre.js';
  export { buildSkyline } from './src/world/skyline.js'; export { ARMS, SQUARE } from './src/world/plan.js'; export { default as surfaces } from 'virtual:surfaces'; export { MeshBasicMaterial, Vector3 } from 'three/webgpu';`, path.join(dir, 'a.mjs'), { platform: 'node' });
const { buildLandmarks, createHands, handsAt, FOOTPRINT, buildSkyline, ARMS, SQUARE, surfaces, MeshBasicMaterial, Vector3 } = await import(path.join(dir, 'a.mjs'));
test.after(() => fs.rmSync(dir, { recursive: true, force: true }));

const lettered = [], ctx = { materials: { get: () => new MeshBasicMaterial(), kit: { surfaces } }, signs: { add: (_, size) => lettered.push(size) } };
const { group, still } = buildLandmarks(ctx), skyline = buildSkyline(ctx).group;
const TURN = 2 * Math.PI, at = (h, m, s = 30, ms = 0) => new Date(2026, 9, 14, h, m, s, ms);
const near = (a, b, why) => assert.ok(Math.abs(a - b) < 1e-9, `${why}: ${a}, not ${b}`);

test('the clock shows the time on the visitor\'s own watch', () => {
  for (const [h, m] of [[0, 0], [3, 0], [7, 19], [12, 30], [15, 45], [23, 59]]) {
    const { hour, minute } = handsAt(at(h, m));
    near(hour, (((h % 12) + m / 60) / 12) * TURN, `the short hand at ${h}:${m}`);
    near(minute, (m / 60) * TURN, `the long hand at ${h}:${m}`);
  }
});

test('the long hand waits for the full minute, jumps, and is steady before a second is over', () => {
  const minute = (s, ms) => (handsAt(at(10, 20, s, ms)).minute / TURN) * 60;
  near(minute(0, 0), 19, 'at the stroke it still stands on the old minute');
  assert.ok(Math.max(...Array.from({ length: 55 }, (_, i) => minute(0, i * 10))) > 20.01, 'it does not swing over');
  for (const ms of [560, 700, 999]) near(minute(0, ms), 20, `after ${ms} ms`);
  near(minute(59, 999), 20, 'at the end of the minute');
});

test('at three o\'clock the short hand points to the right of somebody who walks up The Timeline', () => {
  const hands = createHands(ctx.materials), tip = (date) => {
    hands.set(date);
    const { position, color } = hands.mesh.geometry.attributes, dark = [];
    for (let i = 0; i < position.count; i++) if (color.getX(i) < 0.12) dark.push(new Vector3().fromBufferAttribute(position, i));
    return dark.filter((p) => p.z < 0.16).sort((a, b) => b.length() - a.length())[0]; // the short hand lies under the long one
  };
  const three = tip(at(3, 0)), nine = tip(at(9, 0)), six = tip(at(6, 0));
  assert.ok(three.x > 1 && Math.abs(three.y) < 0.1, `at three it points to ${three.x}, ${three.y}`);
  assert.ok(nine.x < -1, `at nine it points to ${nine.x}`);
  assert.ok(six.y < -1, `at six it points to ${six.y}`);
  const placed = group.getObjectByName('clock-hands'), e = placed.matrix.elements;
  assert.ok(e[0] > 0.99 && e[10] > 0.99, 'the dial does not look down the street');
});

test('nothing tall stands within 35 m of the axis of a street for half a kilometre behind its end, but the computer', () => {
  const [x0, z0, x1, z1] = FOOTPRINT, p = new Vector3();
  let looked = 0;
  skyline.traverse((o) => {
    const points = o.geometry?.attributes.position;
    for (let i = 0; points && i < points.count; i++) {
      p.fromBufferAttribute(points, i);
      looked++;
      if (p.y < 24 || (p.x > x0 - 2 && p.x < x1 + 2 && p.z > z0 - 2 && p.z < z1 + 2)) continue; // the houses across its end may
      for (const [id, { dir, length }] of Object.entries(ARMS)) {
        const past = p.x * dir.x + p.z * dir.z - SQUARE.half - length, aside = Math.abs(p.x * dir.z - p.z * dir.x);
        assert.ok(past < 0 || past > 500 || aside > 34, `something ${p.y.toFixed(0)} m tall stands ${past.toFixed(0)} m behind the end of ${id}, ${aside.toFixed(0)} m from its axis`);
      }
    }
  });
  assert.ok(looked > 20000, `only ${looked} points looked at`);
});

test('each end costs at most 9,000 triangles and six draws, and what moves is not among what is recorded', () => {
  assert.equal(still.length, 2);
  const triangles = (list) => list.reduce((n, o) => n + o.geometry.index.count / 3, 0), hands = group.getObjectByName('clock-hands');
  for (const end of still) {
    assert.ok(end.children.every((o) => o.isMesh && !o.children.length && o.material), 'the recorder wants plain meshes');
    const moving = end.name.includes('timeline') ? [hands] : [];
    assert.ok(triangles([...end.children, ...moving]) <= 9000, `${end.name} has ${triangles([...end.children, ...moving])} triangles`);
    assert.ok(end.children.length + moving.length + (end.name.includes('timeline') ? 1 : 0) <= 6, `${end.name} has ${end.children.length} draws and its letters`);
  }
  assert.equal(hands.userData.bake, false);
  assert.ok(!still.some((end) => end.getObjectByName('clock-hands')), 'the hands would stand still');
  assert.ok(lettered.length >= 2, 'the dial is missing');
});

test('the sky line costs no more than the flat one did', () => {
  let triangles = 0, draws = 0;
  skyline.traverse((o) => { if (o.isMesh) { triangles += o.geometry.index.count / 3; draws++; } });
  assert.ok(triangles <= 29102, `${triangles} triangles`);
  assert.ok(draws <= 4, `${draws} draws`);
});
