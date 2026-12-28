import test from 'node:test';
import assert from 'node:assert/strict';
import { createChoices, marksOf } from '../choices.js';
import { dice } from '../normal.js';

const C = createChoices({ shares: { bread: 0.8 }, tuning: { prior: 0.6, edge: 0.05 } }), one = (id, ...marks) => ({ id, marks: [marks] }), two = (id, a, b) => ({ id, marks: [a, b] }), yes = (rows, answers) => C.follow(rows, answers).at(-1)[1], many = (n, row) => Array.from({ length: n }, (_, i) => ({ ...row, id: `${row.id}${i}` }));
test('marks: second minus first, what both have falls out, a single thing also carries "yes"', () => { assert.deepEqual(marksOf(two('q', ['long', 'music'], ['short', 'music'])), [['long', -1], ['short', 1]]); assert.deepEqual(marksOf(one('q', 'music')), [['music', 1], ['yes', 1]]); });
test('with nothing known: the published share, or one half', () => { assert.ok(Math.abs(yes([one('bread', 'food')], []) - 0.8) < 0.05); assert.equal(yes([two('q', ['a'], ['b'])], []), 0.5); assert.ok(Math.abs(C.stranger(one('bread', 'food'))[1] - 0.8) < 1e-12); assert.equal(C.stranger(two('x', ['a'], ['b']))[1], 0.5); });
test('choices move the marks they are about, and only those', () => {
  const rows = many(10, two('m', ['news'], ['music'])), after = (row) => yes([...rows, row], Array(10).fill(1)); assert.ok(after(two('q', ['news'], ['music'])) > 0.75); assert.ok(after(two('q', ['music'], ['news'])) < 0.25); assert.ok(Math.abs(after(two('q', ['garden'], ['trains'])) - 0.5) < 1e-12); assert.ok(after(two('q', ['garden'], ['music'])) > 0.6 && after(two('q', ['garden'], ['music'])) < after(two('q', ['news'], ['music'])));
  assert.ok(yes([...many(10, one('s', 'x')), one('q', 'other')], Array(10).fill(1)) > 0.6, 'who says yes ten times says yes more often'); assert.ok(yes([...many(60, two('m', ['news'], ['music'])), two('q', ['news'], ['music'])], Array(60).fill(1)) <= 0.95);
});
test('made-up people have tastes: their choices hang together', () => { const toss = dice(4), rows = many(30, two('m', ['news'], ['music'])), made = Array.from({ length: 400 }, () => C.invent(rows, toss).reduce((a, b) => a + b, 0) / 30), mean = made.reduce((a, b) => a + b, 0) / 400; assert.ok(Math.abs(mean - 0.5) < 0.04); assert.ok(Math.sqrt(made.reduce((s, x) => s + (x - mean) ** 2, 0) / 400) > 0.14, 'more spread than throwing a coin'); });
