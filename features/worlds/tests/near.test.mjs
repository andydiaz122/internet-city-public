import test from 'node:test';
import assert from 'node:assert/strict';
import { HEARING, chooseStreet, everybodyHears, hasTurn, layOut, whoHears } from '../near.js';

const dice = (seed) => { let s = seed >>> 0; return () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
/** People in a cross of streets, half of them in groups; seats with gaps. */
function people(roll, n) {
  const groups = Array.from({ length: Math.ceil(n / 15) }, () => (roll() - 0.5) * 220);
  return Array.from({ length: n }, (_, i) => { const far = roll() < 0.5 ? groups[i % groups.length] + roll() * 8 : (roll() - 0.5) * 240, side = (roll() - 0.5) * 19; return i % 2 ? { seat: i * 3 + 1, x: far, z: side } : { seat: i * 3 + 1, x: side, z: far }; });
}
const away = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const nearest = (all, me, k) => all.filter((p) => p !== me).sort((a, b) => away(a, me) - away(b, me)).slice(0, k).map((p) => p.seat);
const sorted = (list) => [...list].sort((a, b) => a - b);

test('without a past: exactly the nearest, in both circles, whatever the crowd and the size of the squares', () => {
  const roll = dice(3);
  for (const n of [1, 2, 12, 41, 60, 300]) for (const cell of [2, 8, 60]) {
    const all = people(roll, n), street = layOut(all, { cell });
    for (const me of all.filter((_, i) => i % 7 === 0)) for (const [most, full] of [[40, 40], [40, 12], [12, 0], [5, 9], [0, 0]]) {
      const { full: every, slow, gone } = whoHears(street, me.seat, { most, full });
      assert.deepEqual(sorted(every), sorted(nearest(all, me, Math.min(most, full))), `full, ${n} people, squares of ${cell} m`);
      assert.deepEqual(sorted([...every, ...slow]), sorted(nearest(all, me, most)), `all, ${n} people, squares of ${cell} m`);
      assert.deepEqual(gone, []);
    }
  }
});

test('a street of forty: everybody hears everybody at every tick, and nobody themselves', () => {
  const all = people(dice(8), 40), answers = everybodyHears(all);
  assert.equal(answers.size, 40);
  for (const [seat, { full, slow, gone }] of answers) { assert.equal(full.length, 39); assert.ok(!full.includes(seat)); assert.deepEqual([slow, gone], [[], []]); }
});

test('at the border nobody flickers, but who really comes nearer is heard', () => {
  const row = (last) => [{ seat: 0, x: 0, z: 0 }, { seat: 1, x: 5, z: 0 }, { seat: 2, x: 10, z: 0 }, { seat: 3, x: 0, z: last }];
  let before = whoHears(row(10.1), 0, { most: 2, full: 2 }), changes = 0;
  assert.deepEqual(sorted(before.full), [1, 2]);
  for (let k = 0; k < 50; k++) { const now = whoHears(row(k % 2 ? 9.6 : 10.4), 0, { most: 2, full: 2, before }); changes += now.gone.length; before = now; }
  assert.equal(changes, 0, 'a step to and fro changes nothing');
  const now = whoHears(row(10 * (1 - HEARING.margin) - 0.1), 0, { most: 2, full: 2, before });
  assert.deepEqual([sorted(now.full), now.gone], [[1, 3], [2]]);
  assert.deepEqual(whoHears(row(9.6), 0, { most: 2, full: 2, before, margin: 0 }).gone, [2], 'without a margin the nearer one comes at once');
  // The inner circle has a margin of its own.
  before = whoHears(row(10.1), 0, { most: 3, full: 2 });
  assert.deepEqual(whoHears(row(9.6), 0, { most: 3, full: 2, before }).slow, [3]);
  assert.deepEqual(whoHears(row(7), 0, { most: 3, full: 2, before }).slow, [2]);
});

test('gone: who is further off now and who has left the street, each of them once', () => {
  const all = people(dice(5), 80), street = layOut(all), me = all[0].seat, before = whoHears(street, me);
  const left = before.full[3], further = before.full[5], moved = all.filter((p) => p.seat !== left).map((p) => (p.seat === further ? { ...p, x: 900 } : p));
  const now = whoHears(moved, me, { before });
  assert.deepEqual(sorted(now.gone), sorted([left, further]));
  assert.ok(!now.full.includes(left) && !now.full.includes(further));
  assert.deepEqual(whoHears(moved, me, { before: now }).gone, [], 'told once');
  assert.deepEqual(sorted(whoHears(all, me, { before: now }).full), sorted(before.full), 'and back again');
  const alone = whoHears([all[0]], me, { before });
  assert.equal(alone.gone.length, before.full.length); assert.deepEqual(alone.full, []);
});

test('asking changes nothing: not the people, not the map, not the last answer, not the next one', () => {
  const all = people(dice(6), 120).map((p) => Object.freeze(p)), street = layOut(Object.freeze(all)), first = whoHears(street, all[4].seat, { full: 12 });
  const before = Object.freeze({ full: Object.freeze([...first.full]), slow: Object.freeze([...first.slow]) });
  const map = structuredClone(street);
  for (const p of all) whoHears(street, p.seat, { full: 12, before });
  assert.deepEqual(street, map);
  assert.deepEqual(whoHears(street, all[4].seat, { full: 12 }), first);
  assert.deepEqual(everybodyHears(street, { full: 12 }).get(all[4].seat), first);
});

test('a thousand questions to one map give what each would give to a map of its own', () => {
  const roll = dice(9), all = people(roll, 150), o = { most: 30, full: 10 }, before = everybodyHears(all, o), later = all.map((p) => ({ ...p, x: p.x + (roll() - 0.5) * 6, z: p.z + (roll() - 0.5) * 6 }));
  const together = everybodyHears(later, o, before);
  for (const { seat } of later) {
    const now = together.get(seat), was = before.get(seat), heard = [...now.full, ...now.slow];
    assert.deepEqual(now, whoHears(layOut(later), seat, { ...o, before: was }), `seat ${seat}`);
    assert.deepEqual(sorted(now.gone), sorted([...was.full, ...was.slow].filter((s) => !heard.includes(s))), `seat ${seat}: gone are those who were heard and are not any more`);
    assert.equal(new Set(heard).size, 30);
    // The rule itself, the slow way: who was heard counts as a fifth nearer.
    const me = later.find((p) => p.seat === seat), counts = (p) => away(p, me) * (was.full.includes(p.seat) || was.slow.includes(p.seat) ? 1 - HEARING.margin : 1);
    assert.deepEqual(sorted(heard), sorted(later.filter((p) => p !== me).sort((a, b) => counts(a) - counts(b)).slice(0, 30).map((p) => p.seat)), `seat ${seat}: the nearest with the margin`);
  }
});

test('the slow ones take turns: each once in every round, about as many at every tick', () => {
  for (const slow of [1, 2, 4]) for (let seat = 0; seat < 9; seat++) assert.equal([...Array(slow * 5).keys()].filter((tick) => hasTurn(tick, seat, slow)).length, 5);
  for (let tick = 0; tick < 8; tick++) assert.equal([...Array(40).keys()].filter((seat) => hasTurn(tick, seat, 4)).length, 10);
});

test('wrong orders are errors, and one person far away costs no memory', () => {
  for (const bad of [{ seat: -1, x: 0, z: 0 }, { seat: 70_000, x: 0, z: 0 }, { seat: 0.5, x: 0, z: 0 }, { seat: 1, x: NaN, z: 0 }, { seat: 1, x: 0 }]) assert.throws(() => layOut([bad]), RangeError, JSON.stringify(bad));
  assert.throws(() => layOut([{ seat: 1, x: 0, z: 0 }, { seat: 1, x: 5, z: 0 }]), /two people in seat 1/);
  assert.throws(() => layOut('x'), TypeError); assert.throws(() => layOut([], { cell: 0 }), RangeError);
  assert.throws(() => whoHears([{ seat: 1, x: 0, z: 0 }], 2), /nobody sits in seat 2/);
  for (const o of [{ most: -1 }, { most: 1.5 }, { full: NaN }, { margin: 1 }, { margin: -0.1 }]) assert.throws(() => whoHears([{ seat: 1, x: 0, z: 0 }], 1, o), RangeError, JSON.stringify(o));
  assert.throws(() => whoHears([{ seat: 1, x: 0, z: 0 }], 1, { before: { full: [1] } }), TypeError);
  const street = layOut([{ seat: 1, x: 0, z: 0 }, { seat: 2, x: 1e9, z: -1e9 }, { seat: 3, x: 1, z: 0 }]);
  assert.ok(street.start.length < 200);
  assert.deepEqual(whoHears(street, 1, { most: 1, full: 1 }).full, [3]);
  assert.equal(everybodyHears([]).size, 0);
});

test('a thousand people, all of them at one tick', () => {
  const roll = dice(4), all = people(roll, 1000), times = [];
  let before = everybodyHears(all);
  for (let k = 0; k < 60; k++) { const next = all.map((p) => ({ ...p, x: p.x + (roll() - 0.5) * 0.4 })), t = performance.now(); before = everybodyHears(next, {}, before); times.push(performance.now() - t); }
  const best = Math.min(...times);
  assert.ok(best < 8, `${best.toFixed(1)} ms at best`); // about 2 when it was written; comparing everybody with everybody takes far longer. Others use this computer too, so no tighter
});

test('streets: to one\'s friends, else to the liveliest with seats to spare, else a new one', () => {
  const crowd = (n, ...more) => [...Array.from({ length: n - more.length }, (_, i) => `s${n}-${i}`), ...more], o = { size: 40, keep: 8 };
  const streets = [{ id: 'a', people: crowd(20) }, { id: 'b', people: crowd(31) }, { id: 'c', people: crowd(36, 'Bo', 'Cy') }, { id: 'd', people: crowd(12, 'Di') }];
  assert.equal(chooseStreet(streets, {}, o), 'b', 'the liveliest that keeps eight seats');
  assert.equal(chooseStreet(streets, { friends: ['Bo', 'Cy', 'Di'] }, o), 'c', 'where most friends are, into a kept seat');
  assert.equal(chooseStreet(streets, { friends: new Set(['Di']) }, o), 'd');
  assert.equal(chooseStreet([{ id: 'c', people: crowd(40, 'Bo') }, { id: 0, people: crowd(5) }], { friends: ['Bo'] }, o), 0, 'full is full, and 0 is a name like any other');
  assert.equal(chooseStreet([{ id: 'c', people: crowd(32) }], {}, o), null);
  assert.equal(chooseStreet([], { friends: ['Bo'] }), null);
  assert.throws(() => chooseStreet('x'), TypeError); assert.throws(() => chooseStreet([], {}, { size: 5, keep: 5 }), RangeError);
});
