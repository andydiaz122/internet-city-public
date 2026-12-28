import test from 'node:test';
import assert from 'node:assert/strict';
import { chances, dice, pieces } from '../normal.js';
import { createPicture } from '../picture.js';

const shares = [[0.1, 0.2, 0.2, 0.3, 0.2], [0.05, 0.15, 0.3, 0.3, 0.2], [0.2, 0.2, 0.2, 0.2, 0.2], [0.02, 0.08, 0.2, 0.4, 0.3]], related = [[1, 0.6, -0.4, 0], [0.6, 1, -0.3, 0], [-0.4, -0.3, 1, 0], [0, 0, 0, 1]], ids = ['a', 'b', 'c', 'd'];
const PLAIN = { spread: 1, width: 1e9, steps: 1e9, floor: 0.02 }, make = (tuning) => createPicture({ ids, shares, related, tuning: { ...PLAIN, ...tuning } }), row = (id) => ({ id }), near = (p, q, off = 1e-6) => p.forEach((x, i) => assert.ok(Math.abs(x - q[i]) < off, `${p} against ${q}`));
test('one known answer moves a related line by just as much as they hang together', () => {
  const { borders, size } = pieces(shares[1]), { places } = pieces(shares[0]), r = 0.6, wide = Math.sqrt(1 - r * r / (size * size)), hope = chances(borders, r * places[4] / size, wide).map((p) => 0.02 + 0.9 * p);
  near(make().follow([row('a'), row('b')], [5]).at(-1), hope, 1e-4); near(make().follow([row('a'), row('d')], [5]).at(-1), make().stranger(row('d')), 1e-4);
});
test('without personal habits the order of the answers does not matter', () => {
  const p = make(); near(p.follow(['a', 'b', 'c', 'd'].map(row), [5, 1, 2]).at(-1), p.follow(['c', 'a', 'b', 'd'].map(row), [2, 5, 1]).at(-1), 1e-4); near(p.follow(['a', 'c', 'b'].map(row), [4, 1]).at(-1), p.follow(['c', 'a', 'b'].map(row), [1, 4]).at(-1), 1e-4);
  near(p.follow(['a', 'c', 'b'].map(row), [4, 1]).at(-1), make().follow(['a', 'c', 'b'].map(row), [4, 1]).at(-1), 1e-12);
});
test('somebody who only uses the outer steps is expected to go on so', () => {
  const p = make({ steps: 4 }), q = make(), known = [5, 1, 1], lines = ['a', 'b', 'c', 'd'].map(row), outer = (x) => x[0] + x[4]; assert.ok(outer(p.follow(lines, known).at(-1)) > outer(q.follow(lines, known).at(-1)) + 0.1); assert.ok(p.follow(lines, [3, 3, 3]).at(-1)[2] > q.follow(lines, [3, 3, 3]).at(-1)[2] + 0.1);
  const wide = make({ width: 4 }).follow(lines, known).at(-1), calm = q.follow(lines, known).at(-1); assert.ok(outer(wide) !== outer(calm)); for (const x of [wide, calm]) assert.ok(Math.abs(x.reduce((a, b) => a + b, 0) - 1) < 1e-9);
});
test('made-up people answer like people: the shares and the ties between lines come back', () => {
  const p = make(), toss = dice(3), made = Array.from({ length: 6000 }, () => p.invent(ids.map(row), toss)); shares.forEach((s, i) => near([1, 2, 3, 4, 5].map((a) => made.filter((m) => m[i] === a).length / 6000), s, 0.03));
  const tie = (i, j) => { const x = pieces(shares[i]).places, y = pieces(shares[j]).places; return made.reduce((s, m) => s + x[m[i] - 1] * y[m[j] - 1], 0) / 6000; }; near([tie(0, 1), tie(0, 2), tie(0, 3)], [0.6, -0.4, 0], 0.09);
});
