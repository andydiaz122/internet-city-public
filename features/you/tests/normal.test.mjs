import test from 'node:test';
import assert from 'node:assert/strict';
import { bell, below, chanceOf, chances, dice, odds, pieces, placeOf, within } from '../normal.js';

const near = (a, b, off, what) => assert.ok(Math.abs(a - b) <= off, `${what ?? ''} ${a} is not near ${b}`);
test('the normal curve and its inverse', () => {
  near(below(0), 0.5, 1e-6); near(below(1.959964), 0.975, 1e-6); near(below(-1.281552), 0.1, 1e-6); for (const p of [0.01, 0.3, 0.5, 0.77, 0.999]) near(below(placeOf(p)), p, 1e-9);
});
test('five shares become five pieces, and give the same shares back', () => {
  const shares = [0.05, 0.2, 0.15, 0.4, 0.2], { borders, places, size } = pieces(shares); chances(borders, 0, 1).forEach((p, i) => near(p, shares[i], 1e-6)); assert.ok(places.every((x, i) => !i || x > places[i - 1])); assert.ok(size < 1);
  near(shares.reduce((s, p, i) => s + p * places[i], 0), 0, 1e-6, 'mean'); near(shares.reduce((s, p, i) => s + p * places[i] ** 2, 0), 1, 1e-6, 'spread'); const moved = chances(borders, 1, 0.5); near(moved.reduce((a, b) => a + b, 0), 1, 1e-9); assert.ok(moved[4] > shares[4] && moved[0] < shares[0]);
});
test('dice are the same for the same seed and spread evenly', () => {
  const a = dice(5), b = dice(5), list = Array.from({ length: 20000 }, () => a()); assert.deepEqual(list.slice(0, 5), Array.from({ length: 5 }, () => b())); assert.notEqual(dice(6)(), list[0]); near(list.reduce((s, x) => s + x, 0) / 20000, 0.5, 0.01); assert.ok(list.every((x) => x >= 0 && x < 1));
  const r = dice(9), z = Array.from({ length: 20000 }, () => bell(r)); near(z.reduce((s, x) => s + x, 0) / 20000, 0, 0.03); near(z.reduce((s, x) => s + x * x, 0) / 20000, 1, 0.04);
});
test('odds and back, and the edges', () => { near(chanceOf(odds(0.3)), 0.3, 1e-12); assert.equal(within(0.99, 0.05), 0.95); assert.equal(within(0.01, 0.05), 0.05); assert.equal(within(0.4, 0.05), 0.4); });
