// Trees: what they wear, how far they reach over the road and what they leave free.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { bundleSource } from '../tools/bundle.mjs';

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'internet-city-test-'));
await bundleSource(`export * from './src/world/trees/dress.js'; export * from './src/world/trees/habits.js'; export { growTree } from './src/world/trees/skeleton.js'; export { PLACES } from './src/world/placement.js'; export { ARMS, STREET } from './src/world/plan.js';`, path.join(dir, 'a.mjs'), { platform: 'node' });
const { dressOf, turnedTo, sunrise, whereabouts, HABITS, FREE, growTree, PLACES, ARMS, STREET } = await import(path.join(dir, 'a.mjs'));
test.after(() => fs.rmSync(dir, { recursive: true, force: true }));

const trees = PLACES.filter((p) => p.kind === 'tree').map(({ matrix }) => {
  const { 12: x, 14: z } = matrix.elements;
  return { x, z, ...whereabouts(x, z), dress: dressOf(matrix) };
});
const streets = Object.values(ARMS).map(({ id }) => ({ id, row: trees.filter((t) => t.id === id) }));
const grown = [...HABITS, FREE].map((habit) => ({ habit, spots: growTree(habit, `ginkgo-${habit.name}`).spots.map((s) => s.point) }));

test('no two trees that stand next to each other or face each other wear the same', () => {
  assert.ok(trees.length > 50, `only ${trees.length} trees`);
  for (const { id, row } of streets) for (const a of row) for (const b of row) {
    if (a === b || Math.abs(a.s - b.s) > (a.side === b.side ? 9 : 1)) continue;
    assert.notDeepEqual(a.dress, b.dress, `${id}: the trees ${a.s.toFixed(0)} m and ${b.s.toFixed(0)} m up the street look alike`);
  }
});

test('every street has a hue of its own, and yellow in it', () => {
  const means = streets.map(({ id, row }) => {
    const yellow = row.filter(({ dress: [ripe, spread] }) => ripe - spread < 0.58 && ripe + spread > 0.42).length;
    assert.ok(yellow > row.length / 3, `${id}: only ${yellow} of ${row.length} trees have yellow leaves`);
    return { id, mean: row.reduce((sum, t) => sum + t.dress[0], 0) / row.length };
  });
  for (const a of means) for (const b of means) if (a !== b) assert.ok(Math.abs(a.mean - b.mean) > 0.08, `${a.id} and ${b.id} have turned equally far: ${a.mean.toFixed(2)} and ${b.mean.toFixed(2)}`);
});

test('no leaf that hangs on a tree is brown: even the last one is redder than it is dark', () => {
  for (let ripe = 0; ripe <= 1; ripe += 0.05) {
    const [r, g, b] = turnedTo(ripe);
    assert.ok(Math.max(r, g) > 0.3 && b < Math.max(r, g) * 0.6, `${ripe.toFixed(2)}: ${[r, g, b].map((v) => v.toFixed(2))}`);
  }
});

test('crowns of both sides meet over the road, high enough for a van, and stay off the houses', () => {
  const wide = grown.filter(({ spots }) => spots.filter((p) => p.z > STREET.road * 0.83).length > 250);
  assert.ok(wide.length >= 4, `only ${wide.map((w) => w.habit.name)} reach over the road`);
  for (const { habit, spots } of grown) {
    const low = Math.min(...spots.filter((p) => p.z > 2.2).map((p) => p.y)), house = -Math.min(...spots.map((p) => p.z));
    assert.ok(low > 3.9, `${habit.name} hangs down to ${low.toFixed(1)} m over the road`);
    if (habit !== FREE) assert.ok(house < 2.5, `${habit.name} reaches ${house.toFixed(1)} m toward the houses`);
  }
});

test('the row whose houses stand between it and the sun gets light only at its top', () => {
  const at = (side) => { const { dir: d, right } = ARMS.timeline, s = 23 + 33, t = side * 6.75; return sunrise(d.x * s + right.x * t, d.z * s + right.z * t); };
  const [west, east] = [at(-1), at(1)];
  assert.ok(west > 6 && west < 20, `the sun comes to the west side ${west.toFixed(1)} m above the ground`);
  assert.ok(east < west - 4, `${east.toFixed(1)} m on the east side, ${west.toFixed(1)} m on the west side`);
});
