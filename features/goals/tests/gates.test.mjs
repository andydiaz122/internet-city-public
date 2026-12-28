// node gates.test.js   Checks the arithmetic against the worked examples of method.md and 24 more ways from the Python original.
import assert from 'node:assert/strict';
import test from 'node:test';
import { inverse, normal, pass, range, setBars, weigh } from '../gates.js';

const near = (a, b, off, what) => assert.ok(Math.abs(a - b) <= off, `${what}: ${a} instead of ${b}`);
const byOne = (R) => R.map((a) => R.map((b) => a * b)); // one answer at every gate
const way = (gates, o) => { const R = gates.map((g) => g.R); return { R, bars: setBars(gates, byOne(R), o) }; };

test('bell curve and its inverse', () => {
  near(normal(1.96), 0.9750021048517795, 1e-13, 'normal'); near(normal(-8) / 6.22096057427178e-16, 1, 1e-6, 'far tail'); assert.equal(normal(0), 0.5);
  for (const p of [1e-6, 0.002, 0.02425, 0.3, 0.5, 0.841, 0.9999]) near(normal(inverse(p)), p, 1e-12, `there and back at ${p}`);
  for (const p of [0, 1, -0.1, NaN, undefined]) assert.throws(() => inverse(p), RangeError);
});

test('wrong input is refused', () => {
  const gate = { first: 0.4, likeness: 0.8, R: 0 }; assert.doesNotThrow(() => setBars([gate], [[0]], { common: 0 }));
  for (const bad of [{ first: 0 }, { first: 1.2 }, { first: undefined }, { again: 0 }, { again: 0.3, end: 1 }]) assert.throws(() => setBars([{ ...gate, ...bad }], [[0]], { common: 0 }), RangeError);
  assert.throws(() => setBars([gate], [[0]], { common: 1 }), RangeError); for (const known of [[], [NaN], [0, 0]]) assert.throws(() => pass(setBars([gate], [[0]], { common: 0 }), known), RangeError);
  assert.throws(() => range(Array.from({ length: 11 }, () => gate), [], [], { common: [0, 0], reliability: 0.8, group: 100, draws: 10 }), RangeError);
});

test('worked example 1: one answer at one gate', () => {
  for (const [p, low, middle, high] of [[0.5, 0.41675, 0.5, 0.58325], [0.1, 0.06428, 0.09517, 0.13581], [0.01, 0.004835, 0.008722, 0.015118]]) {
    const R = 0.20571825392998067, set = setBars([{ first: p, likeness: 0.8, R }], byOne([R]), { common: 0 });
    for (const [x, want] of [[-1, low], [0, middle], [1, high]]) near(pass(set, [R * x]).whole, want, 0.002, `share ${p}, answer ${x}`);
  }
});

test('worked example 2: overlapping answers are not counted twice', () => {
  const same = { cg: 0.84, gc: 0.84, ga: 0.05, ag: 0.05, ca: 0, ac: 0 }, overlap = (a, b) => same[a.id + b.id], cap = { withoutTest: 0.45, withTest: 0.65 };
  const w = weigh([{ id: 'c', r: 0.23, sd: 0.1 }, { id: 'g', r: 0.18, sd: 0.1 }, { id: 'a', r: 0.23, sd: 0.1, test: true }], overlap, cap);
  assert.deepEqual(w.dropped, ['g']); near(w.R, 0.32527, 0.0001, 'R without grit');
  near(normal((w.weights.c + w.weights.a * 0 - -inverse(0.6)) / Math.sqrt(1 - w.R ** 2)), 0.69537, 0.002, 'chance');
  const crede = weigh([{ id: 'c', r: 0.22, sd: 0.1 }, { id: 'g', r: 0.18, sd: 0.1 }], () => 0.84, cap); near(crede.R, 0.22, 0.005, 'the published regression (Crede 2017)'); assert.deepEqual(crede.dropped, ['g']);
  const strong = [{ id: 'x', r: 0.4, sd: 0.1 }, { id: 'y', r: 0.4, sd: 0.1 }], none = () => 0;
  near(weigh(strong, none, cap).R, 0.45, 1e-12, 'cap'); near(weigh([{ ...strong[0], test: true }, { ...strong[1], r: 0.6 }], none, cap).R, 0.65, 1e-12, 'cap with a test');
  assert.deepEqual(weigh([], none, cap), { weights: {}, R: 0, sd: 0, dropped: [] });
});

const LAWYER = [{ first: 0.4, likeness: 0.8, R: 0.3 }, { first: 0.76, again: 0.34, likeness: 0.8, R: 0.3 }, { first: 0.25, likeness: 0.8, R: 0.15 }];
test('worked example 3: three gates, a second try, a lever', () => {
  const { R, bars } = way(LAWYER, { common: 0.3 }), at = (x, o) => pass(bars, R.map((r) => r * x), o), one = at(1);
  near(one.whole, 0.12173, 0.002, 'whole, +1'); near(at(-1).whole, 0.04686, 0.002, 'whole, -1'); near(bars.bars[1].own, 0.4886, 0.002, 'lasting share of its own');
  [0.5195, 0.88929, 0.26349].forEach((want, g) => near(one.gates[g].end, want, 0.002, `gate ${g}`));
  const lifted = at(1, { shift: [0.25, 0.25, 0.15] }); near(lifted.whole, 0.17037, 0.002, 'with levers'); [0.6221, 0.9264, 0.2956].forEach((want, g) => near(lifted.gates[g].end, want, 0.002, `lever, gate ${g}`));
});

test('worked example 3: the ends of the range', () => {
  const { R, bars } = way(LAWYER, { common: 0.3 }), gates = LAWYER.map((g, i) => ({ ...g, sd: 0.1, own: i === 1 ? bars.bars[1].own : 0 }));
  const o = { common: [0.1, 0.5], reliability: 0.8, group: 100, draws: 200, points: 11 }, ends = (x, more) => range(gates, byOne(R), [x, x, x], { ...o, ...more }).whole;
  for (const [x, low, high] of [[1, 0.0781, 0.1678], [0, 0.0473, 0.111], [-1, 0.0229, 0.0745]]) { const e = ends(x); near(e.low, low, 0.01, `low end at ${x}`); near(e.high, high, 0.01, `high end at ${x}`); }
  const e = ends(1, { shift: [0.25, 0.25, 0.15] }); near(e.low, 0.1007, 0.01, 'low end with levers'); near(e.high, 0.2472, 0.01, 'high end with levers');
  assert.deepEqual(ends(1), ends(1), 'the same input gives the same range');
});

// [common, answer, [[share at the first try, link, share of repeaters], ...], chance of this person, chance of the crowd]
const MORE = [
  [0.5,1,[[0.564,0,0.292]],0.69132,0.69132],
  [0.15,-2,[[0.696,0.2,0.397]],0.68685,0.8167],
  [0,2,[[0.904,0.45],[0.544,0.2,0.261],[0.718,0.2],[0.348,0.45,0.294]],0.58013,0.23226],
  [0.3,1,[[0.625,0,0.524]],0.81499,0.81499],
  [0.15,1,[[0.775,0.2,0.368],[0.85,0.2,0.561],[0.579,0.45],[0.677,0.3]],0.47905,0.31411],
  [0,-2,[[0.756,0.3,0.416],[0.77,0.1],[0.363,0],[0.456,0.1,0.233]],0.08526,0.13968],
  [0,1,[[0.511,0.1,0.367],[0.929,0.2,0.42]],0.71223,0.66205],
  [0.3,2,[[0.895,0.1],[0.603,0.1],[0.521,0.1],[0.092,0.3]],0.07381,0.02587],
  [0,0,[[0.683,0.1],[0.635,0],[0.13,0.3]],0.05023,0.05638],
  [0,-1,[[0.698,0.2],[0.924,0.2,0.427]],0.58687,0.66761],
  [0.15,2,[[0.812,0],[0.478,0.2,0.351]],0.66038,0.53691],
  [0,0.5,[[0.421,0.45,0.24],[0.195,0.1,0.099],[0.37,0.45,0.235]],0.0998,0.07969],
  [0,0.5,[[0.388,0.1,0.286],[0.695,0.2]],0.42614,0.39131],
  [0,-1,[[0.257,0.2,0.124],[0.319,0.1,0.193],[0.946,0.1],[0.636,0,0.513]],0.08283,0.12241],
  [0.15,-2,[[0.111,0.3],[0.102,0.2,0.047],[0.949,0.3]],0.00155,0.01519],
  [0,0,[[0.813,0.2],[0.37,0],[0.144,0.1],[0.675,0.45]],0.02796,0.02924],
  [0,-2,[[0.179,0.45,0.094],[0.16,0.2,0.116]],0.00387,0.06595],
  [0.3,1,[[0.863,0.3,0.548],[0.569,0.2],[0.834,0.3,0.455]],0.59021,0.48548],
  [0,-1,[[0.216,0.1],[0.844,0.2,0.541]],0.16688,0.20054],
  [0.15,2,[[0.22,0.3,0.175],[0.861,0.3,0.479]],0.61271,0.33069],
  [0,-1,[[0.642,0.3],[0.685,0],[0.874,0.3,0.668]],0.33226,0.42138],
  [0.3,0.5,[[0.782,0.2]],0.81516,0.782],
  [0,-2,[[0.838,0],[0.728,0.1,0.403],[0.877,0],[0.702,0.3]],0.26808,0.43215],
  [0,1,[[0.847,0.2],[0.93,0.1,0.631]],0.87652,0.82513]
];
test('24 more ways from the Python original', () => {
  for (const [common, x, list, person, crowd] of MORE) {
    const { R, bars } = way(list.map(([first, r, again = null]) => ({ first, again, likeness: 0.8, own: again === null ? 0 : undefined, R: r })), { common });
    near(pass(bars, R.map((r) => r * x)).whole, person, 0.002, `${JSON.stringify(list)}, common ${common}, answer ${x}`);
    if (R.every((r) => r === 0)) near(person, crowd, 0.0001, 'nothing told: the crowd');
  }
});

test('the crowd at every gate passes at the published share, and later tries add up to the share in the end', () => {
  const gates = [{ first: 0.45, likeness: 0.3, R: 0.4 }, { first: 0.6, again: 0.4, end: 0.8, likeness: 0.8, R: 0.45 }, { first: 0.3, likeness: 0.3, R: 0.3 }];
  for (const common of [0, 0.3]) {
    const { R, bars } = way(gates, { common, points: 15 }); let sum = 0; const got = [0, 0, 0], here = [0, 0, 0];
    for (let i = 0; i < 400; i++) { const x = inverse((i + 0.5) / 400), me = pass(bars, R.map((r) => r * x)); let reach = 1; me.gates.forEach((g, k) => { here[k] += reach; reach *= g.end; got[k] += reach; }); sum += me.whole; }
    [0.45, 0.8, 0.3].forEach((want, k) => near(got[k] / here[k], want, 0.003, `gate ${k}, common ${common}`)); near(sum / 400, 0.108, 0.002, 'the whole way');
  }
});

test('a second try never lowers the chance and never beats two independent tries', () => {
  for (const first of [0.1, 0.4, 0.76, 0.95]) for (const part of [0.3, 0.6, 0.95]) for (const x of [-1, 0, 1]) {
    const gate = { first, likeness: 0.8, R: 0.3 }, once = pass(setBars([gate], [[0.09]], { common: 0 }), [0.3 * x]).whole, twice = pass(setBars([{ ...gate, again: first * part }], [[0.09]], { common: 0 }), [0.3 * x]).whole;
    assert.ok(twice >= once - 1e-9 && twice <= 1 - (1 - once) ** 2 + 1e-6, `${first}, ${part}, ${x}: ${once} then ${twice}`);
  }
});

test('a failed try lowers the chance of the next one; more of a helpful answer never lowers any', () => {
  const { bars } = way([{ first: 0.841, again: 0.34, end: 0.9215, likeness: 0.8, R: 0 }], { common: 0 });
  near(pass(bars, [0], { failed: [1] }).gates[0].first, 0.34, 0.005, 'the published share of repeaters');
  assert.ok(pass(bars, [0], { failed: [2] }).whole < pass(bars, [0], { failed: [1] }).whole);
  const long = way([{ first: 0.4, likeness: 0.3, R: 0.4 }, { first: 0.76, again: 0.34, likeness: 0.8, R: 0.3 }, { first: 0.25, likeness: 0.3, R: 0.1 }], { common: 0 }); let last = [0, 0, 0];
  for (let x = -3; x <= 3; x += 0.25) { const now = pass(long.bars, long.R.map((r) => r * x)).gates.map((g) => g.end); now.forEach((p, k) => assert.ok(p >= last[k] - 1e-12, `gate ${k} falls at ${x}`)); last = now; }
});
