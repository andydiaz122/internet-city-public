import test from 'node:test';
import assert from 'node:assert/strict';
import { createHabits, isWeekend } from '../habits.js';
import { dice } from '../normal.js';

const H = createHabits({ shares: { cook: { weekday: 0.6, weekend: 0.4 }, sport: { weekday: 0.2, weekend: 0.2 } }, tuning: { weight: 3, days: 60, edge: 0.05, alike: 1.4 } }), MONDAY = 20003;
const day = (id, d) => ({ id, day: d }), week = (id, d) => ({ id: `${id}.week`, of: id, days: 7, day: d }), yes = (rows, answers) => H.follow(rows, answers).at(-1)[1], near = (a, b) => assert.ok(Math.abs(a - b) < 1e-9, `${a} is not ${b}`);
test('weekends are weekends', () => { for (const [text, end] of [['2026-12-25', false], ['2026-12-26', true], ['2026-12-27', true], ['2026-12-28', false]]) assert.equal(isWeekend(Date.parse(`${text}T00:00Z`) / 864e5), end, text); assert.equal(isWeekend(MONDAY), false); });
test('the usual share, moved by the days before it', () => {
  near(yes([day('cook', MONDAY)], []), 0.6); near(yes([day('cook', MONDAY + 5)], []), 0.4); near(yes([day('cook', MONDAY), day('cook', MONDAY + 1)], [1]), 0.6 + 0.4 / 4); near(yes([day('cook', MONDAY), day('cook', MONDAY + 1)], [0]), 0.6 - 0.6 / 4); near(yes([day('sport', MONDAY), day('cook', MONDAY + 1)], [1]), 0.6);
  near(yes([week('cook', MONDAY - 1), day('cook', MONDAY)], [5]), 0.6 + (5 - 3.8) / 10); near(yes([week('cook', MONDAY - 1), day('cook', MONDAY)], [0]), 0.6 - 3.8 / 10); near(yes([week('sport', MONDAY - 1), day('sport', MONDAY)], [7]), 0.2 + 5.6 / 10);
});
test('the same days give the same guess in any order, and a later answer about a day counts', () => {
  const rows = [day('cook', MONDAY), day('cook', MONDAY + 1), day('cook', MONDAY + 5)], ask = day('cook', MONDAY + 7); near(yes([...rows, ask], [1, 0, 1]), yes([rows[2], rows[0], rows[1], ask], [1, 1, 0])); near(yes([rows[0], rows[1], rows[0], ask], [0, 1, 1]), yes([rows[0], rows[1], ask], [1, 1]));
  assert.equal(H.behind(ask, [week('cook', MONDAY + 1), rows[1]], [3, 1]), 7);
});
test('nothing is forecast from later days, nor from days long past', () => {
  near(yes([day('cook', MONDAY + 3), day('cook', MONDAY)], [1]), 0.6); near(yes([day('cook', MONDAY), day('cook', MONDAY + 61)], [0]), H.stranger(day('cook', MONDAY + 61))[1]); assert.ok(yes([day('cook', MONDAY), day('cook', MONDAY + 60)], [0]) < H.stranger(day('cook', MONDAY + 60))[1]); assert.deepEqual([H.behind(day('cook', MONDAY + 9), [week('cook', MONDAY - 1), day('cook', MONDAY)], [3, 1]), H.behind(day('cook', MONDAY + 70), [day('cook', MONDAY)], [1])], [8, 0]);
});
test('made-up people do it about as often as everybody, but each in their own way', () => {
  const toss = dice(2), rows = Array.from({ length: 28 }, (_, i) => day('cook', MONDAY + i)), made = Array.from({ length: 800 }, () => H.invent(rows, toss).reduce((a, b) => a + b, 0) / 28), mean = made.reduce((a, b) => a + b, 0) / 800; assert.ok(Math.abs(mean - 0.543) < 0.03, `${mean}`); assert.ok(Math.sqrt(made.reduce((s, x) => s + (x - mean) ** 2, 0) / 800) > 0.2); const count = H.invent([week('cook', MONDAY)], toss)[0]; assert.ok(Number.isInteger(count) && count >= 0 && count <= 7);
});
