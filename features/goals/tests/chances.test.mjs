// Calculation tests include synthetic rates from the test fixtures.
import { FILES } from './small.mjs';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { createChances, hundred, people } from '../chances.js';
import { weigh } from '../gates.js';

const file = (name) => JSON.parse(readFileSync(new URL(name, import.meta.url), 'utf8'));
const freeze = (o) => { if (o && typeof o === 'object' && !Object.isFrozen(o)) { Object.freeze(o); Object.values(o).forEach(freeze); } return o; };
const careers = freeze(FILES.careers), evidence = freeze(file('../data/evidence.json')), desk = createChances({ careers, evidence }), quick = { withRange: false };
const near = (a, b, off, what) => assert.ok(Math.abs(a - b) <= off, `${what}: ${a} instead of ${b}`);
const all = desk.goals().map((g) => g.id), step = (walk, id) => walk.steps.find((s) => s.id === id), plain = (id) => careers.careers.find((c) => c.id === id);
const answersOf = (id, z) => Object.fromEntries(desk.ask(id).inputs.map((q) => [q.id, z]));

test('goals: every career and goal of the file', () => {
  assert.equal(all.length, 43); assert.equal(new Set(all).size, 43);
  for (const g of desk.goals()) assert.ok(g.id && g.name && g.kind && g.oneLine, `${g.id} is not complete`);
});

test('no answers: exactly the published shares, step by step and multiplied', () => {
  for (const id of all) {
    const walk = desk.walk(id);
    for (const s of plain(id).steps) if (s.share != null) assert.equal(step(walk, s.id).chance.middle, s.share, `${id}, ${s.id}`);
    if (walk.whole) { assert.equal(walk.whole.middle, walk.chain.reduce((p, k) => p * step(walk, k).crowd, 1), id); assert.equal(walk.whole.middle, walk.crowd); }
    assert.deepEqual([walk.used, walk.left], [[], []]);
  }
  near(desk.walk('lawyer').whole.middle, 0.6 * 0.9 * 0.8, 1e-12, 'lawyer');
});

test('worked example 3 through the whole desk, with the setting of the study', () => {
  const s = (id, more) => ({ id, name: id, kind: 'gate', words: '', per: 'person', gate: 'g', confidence: 'high', src: [], ...more }), row = (gate, rUse) => ({ gate, predictors: [{ row: 'grade', kind: 'test', rUse, sdUse: 0.1 }] });
  const small = { careers: [{ id: 'law', name: 'law', kind: 'career', steps: [s('a', { share: 0.4 }), s('b', { first: 0.76, again: 0.34, share: 0.8415999999 }), s('c', { share: 0.25, gate: 'h' })] }], sources: [] };
  const facts = { ...evidence, gateMap: [row('g', 0.3), row('h', 0.15)], effects: [{ id: 'grade', predictor: 'Grade' }], levers: [], leverRule: {} };
  const c = createChances({ careers: small, evidence: facts, tuning: { common: 0.3, commonRange: [0.1, 0.5] } }), at = (z) => c.walk('law', { answers: { grade: z } });
  near(at(1).whole.middle, 0.12173, 0.002, 'middle at +1'); near(at(-1).whole.middle, 0.04686, 0.002, 'middle at -1'); near(at(1).whole.low, 0.0781, 0.01, 'low end'); near(at(1).whole.high, 0.1678, 0.01, 'high end');
  [0.5195, 0.88929, 0.26349].forEach((want, i) => near(at(1).steps[i].chance.middle, want, 0.0025, `step ${i}`)); // the file has the share in the end, the example has two tries: not quite the same
});

test('more of a helpful answer never lowers a chance, at any step of any goal', () => {
  let looked = 0;
  for (const id of all) for (const q of desk.ask(id).inputs) {
    let last = null;
    for (const z of [-3, -1.5, -0.5, 0, 0.5, 1.5, 3]) {
      const walk = desk.walk(id, { answers: { [q.id]: z } }, quick);
      if (last) { walk.steps.forEach((s, i) => { if (!s.chance) return; looked++; assert.ok(s.chance.middle >= last.steps[i].chance.middle - 1e-12, `${id}, ${s.id} falls with ${q.id} at ${z}`); }); if (walk.whole) assert.ok(walk.whole.middle >= last.whole.middle, `${id} falls`); }
      last = walk;
    }
  }
  assert.ok(looked > 1000, `only ${looked} looked at`);
  for (const id of ['physician', 'air-traffic-controller', 'veterinarian']) for (const q of desk.ask(id).inputs) { // the ends of the range neither
    let last = null;
    for (const z of [-3, -1, 0, 1, 3]) { const walk = desk.walk(id, { answers: { [q.id]: z } }); if (last) walk.steps.forEach((s, i) => { for (const end of ['low', 'high']) if (s.chance) assert.ok(s.chance[end] >= last.steps[i].chance[end] - 1e-12, `${id}, ${s.id}: the ${end} end falls with ${q.id} at ${z}`); }); last = walk; }
  }
});

// method.md, section 3: what one gate can give at best [questionnaires only, everything]
const BEST = { 'course: grades': [0.23, 0.3], 'course: staying': [0.27, 0.27], examination: [0.15, 0.61], 'training at work': [0.22, 0.22], hiring: [0.1, 0.27], 'doing the job': [0.19, 0.35], 'staying in the occupation': [0.15, 0.15], promotion: [0.18, 0.18], 'own business': [0.2, 0.21], 'art and invention': [0, 0.41] };
test('no mix of answers passes the caps or counts against its own evidence; every row was opened at its source', () => {
  const { combining: c } = evidence, same = new Map(c.known.flatMap((k) => [[k.a + k.b, k.r], [k.b + k.a, k.r]])), overlap = (a, b) => same.get(a.id + b.id) ?? c.unknownOverlap[a.kind === b.kind ? 'same' : 'different'];
  for (const { gate, predictors } of evidence.gateMap) {
    const all = predictors.map((p) => ({ id: p.row, kind: p.kind, test: p.kind === 'test', r: p.rUse, sd: p.sdUse })), R = (list) => weigh(list, overlap, c.capOnR).R;
    for (let mix = 1; mix < 2 ** all.length; mix++) { const some = all.filter((_, i) => mix & (1 << i)), w = weigh(some, overlap, c.capOnR); assert.ok(w.R <= (some.some((q) => q.test) ? 0.65 : 0.45) + 1e-12, gate); for (const [id, x] of Object.entries(w.weights)) assert.ok(x * some.find((q) => q.id === id).r >= 0, `${gate}, ${id}`); }
    near(R(all.filter((q) => q.kind === 'self')), BEST[gate][0], 0.0055, `${gate}, questionnaires`); near(R(all), BEST[gate][1], 0.0055, `${gate}, everything`);
    for (const p of predictors) { const row = evidence.effects.find((e) => e.id === p.row); assert.ok(row.opened && row.use !== 'show' && row.url, p.row); }
  }
});

test('the average over 1,000 visitors is the published share', () => {
  const halton = (i, b) => { let f = 1, r = 0; for (; i > 0; i = Math.floor(i / b)) { f /= b; r += f * (i % b); } return r; }, bell = (u) => { let a = -8, b = 8; for (let k = 0; k < 40; k++) { const m = (a + b) / 2, t = 1 / (1 + 0.2316419 * Math.abs(m)), q = Math.exp(-m * m / 2) / 2.5066282746 * t * (0.31938153 + t * (-0.356563782 + t * (1.781477937 + t * (-1.821255978 + t * 1.330274429)))); if ((m > 0 ? 1 - q : q) < u) a = m; else b = m; } return (a + b) / 2; };
  for (const [id, one, two] of [['software-engineer', 'goals_retention', 'job_knowledge'], ['lawyer', 'perseverance_academic', 'mcat_step1'], ['public-school-teacher', 'goals_retention', 'work_sample']]) {
    let sum = 0; const crowd = desk.walk(id).crowd;
    for (let i = 1; i <= 1000; i++) { const a = bell(halton(i, 2)), b = 0.1 * a + Math.sqrt(0.99) * bell(halton(i, 3)); sum += desk.walk(id, { answers: { [one]: a, [two]: b } }, quick).whole.middle; }
    near(sum / 1000, crowd, 0.01, id);
  }
});

test('an answer taken out and put in again gives the same number; what other answers contain adds nothing', () => {
  const answers = { perseverance_academic: 1, g_academic: 0.5 }, { g_academic: _, ...less } = answers, a = desk.walk('lawyer', { answers }), b = desk.walk('lawyer', { answers: less }), again = desk.walk('lawyer', { answers: { ...less, g_academic: 0.5 } });
  assert.deepEqual(again.whole, a.whole); assert.notEqual(a.whole.middle, b.whole.middle); assert.ok(!b.used.some((u) => u.id === 'g_academic'));
  assert.deepEqual(desk.walk('lawyer', { answers: { ...answers, grit_academic: 2 } }).whole, a.whole);
});

test('a step that nobody counted ends the chain, and the steps after it are still listed', () => {
  const walk = desk.walk('physician', { answers: { g_academic: 1 } });
  assert.equal(walk.whole, null); assert.equal(walk.crowd, null); assert.equal(walk.atMost, true); assert.equal(walk.years, null); assert.ok(walk.unknown.includes('send-application'));
  assert.equal(step(walk, 'send-application').chance, null); assert.ok(step(walk, 'md-admission').chance.middle > 0.5); assert.equal(walk.steps.length, plain('physician').steps.length);
  near(walk.upTo, step(walk, 'premed-courses').chance.middle, 1e-12, 'as far as the figures go');
  for (const id of all) { const w = desk.walk(id, {}, quick); assert.equal(w.whole === null, w.unknown.length > 0, id); assert.equal(w.atMost, w.whole === null, id); }
});

test('a figure per application or per try is never multiplied with a figure per person', () => {
  for (const id of all) { const walk = desk.walk(id, {}, quick), units = new Set(walk.chain.map((k) => step(walk, k).per)); assert.ok(units.size <= 1, `${id}: ${[...units]}`); }
  assert.equal(desk.walk('small-business-owner').whole, null); assert.equal(desk.walk('vc-founder', { first: { start: 'investor-meeting' } }).whole, null);
  const nurse = desk.walk('registered-nurse'); assert.equal(nurse.whole, null); assert.ok(nurse.unknown.includes('nursing-admission')); assert.equal(step(nurse, 'nursing-admission').chance, null); near(step(nurse, 'nursing-admission').tries, 0.3, 1e-9, 'one application');
  for (const s of desk.walk('physician').steps.filter((x) => x.side)) assert.ok(!desk.walk('physician').chain.includes(s.id));
});

test('what the city never uses is refused; what is only shown is left aside', () => {
  for (const id of ['age', 'sex', 'race', 'gender_identity', 'faceVideo', 'voice', 'postcode', 'name', 'religion', 'nationality', 'mental_health', 'accent', 'photo'])
    for (const goal of ['lawyer', 'form-habit']) assert.throws(() => desk.walk(goal, { answers: { [id]: 1 } }), { code: 'never' }, id);
  assert.throws(() => desk.walk('lawyer', { first: { age: 'young' } }), { code: 'never' });
  assert.deepEqual(desk.walk('lawyer', { answers: { family_income: -2 } }).whole, desk.walk('lawyer').whole); assert.equal(desk.walk('lawyer', { answers: { family_income: -2 } }).left[0].id, 'family_income');
  for (const id of all) for (const q of desk.ask(id).inputs) assert.doesNotThrow(() => desk.walk(id, { answers: { [q.id]: 0.3 } }, quick));
});

test('levers: the largest of each family, families added, never above half a standard deviation, only where they act', () => {
  const at = (levers, goal = 'lawyer', id = 'bar-exam') => step(desk.walk(goal, { levers }, quick), id).chance.middle, bar = at([]);
  assert.ok(at(['tutoring']) > bar); assert.equal(at(['practice_testing_class', 'tutoring', 'interleaving']), at(['practice_testing_class']), 'one family counts once');
  assert.ok(at(['practice_testing_class', 'monitoring']) > at(['practice_testing_class'])); assert.equal(at(['growth_mindset']), bar, 'no effect was found');
  const walk = desk.walk('lawyer', { levers: ['practice_testing_class', 'tutoring', 'growth_mindset', 'mentor_career'] }); assert.deepEqual(walk.used.map((u) => u.id), ['practice_testing_class']); assert.deepEqual(walk.left.map((l) => l.why.split(' ')[0]), ['Something', 'The', 'It']);
  assert.equal(step(walk, 'law-school').chance.middle, 0.9, 'no lever acts there');
  assert.throws(() => desk.walk('lawyer', { levers: ['luck'] }), { code: 'lever' });
});

test('the first questions choose the published group, and a score replaces the answers it contains', () => {
  const { first } = desk.ask('physician'), scores = first.find((q) => q.id === 'md-admission').choices, best = scores.reduce((a, b) => (b.share > a.share ? b : a)), worst = scores.reduce((a, b) => (b.share < a.share ? b : a));
  const with1 = (choice, answers) => desk.walk('physician', { first: { start: 'md-admission', 'md-admission': choice.id }, answers }), top = with1(best);
  assert.equal(first[0].id, 'start'); near(step(top, 'md-admission').tries, best.share, 1e-9, 'share of the group in one year'); assert.ok(step(top, 'md-admission').chance.middle > step(with1(worst), 'md-admission').chance.middle);
  assert.ok(!step(top, 'premed-courses') && top.done.includes('premed-courses'));
  const told = with1(best, { g_academic: 2 }); assert.equal(step(told, 'md-admission').chance.middle, step(top, 'md-admission').chance.middle); assert.match(told.left[0].why, /score/);
  for (const id of all) for (const q of desk.ask(id).first) assert.ok(q.choices.length && !q.choices.some((c) => /^(man|woman)\b|citizen|Labour/i.test(c.name)), `${id}, ${q.id}`);
  assert.throws(() => desk.walk('physician', { first: { 'md-admission': 'a-friend-helps' } }), { code: 'first' }); assert.throws(() => desk.walk('lawyer', { first: { 'law-school': 'harvard' } }), { code: 'first' });
});

test('own tries: a pass closes the step, a failure counts', () => {
  const one = desk.walk('lawyer', { own: { 'bar-exam': { tries: 1, passed: 0 } } }), exam = step(one, 'bar-exam');
  near(exam.tries, 0.5, 0.01, 'share of repeaters'); assert.ok(exam.chance.middle < 0.8); assert.ok(one.whole.middle < desk.walk('lawyer').whole.middle);
  const passed = desk.walk('lawyer', { own: { 'law-admission': { tries: 2, passed: 1 } } }); near(passed.whole.middle, 0.9 * 0.8, 1e-12, 'what is still ahead');
  const there = desk.walk('lawyer', { own: Object.fromEntries(['law-admission', 'law-school', 'bar-exam'].map((id) => [id, { tries: 1, passed: 1 }])) }); assert.equal(there.whole.middle, 1); assert.ok(hundred(there).every((f) => f.fate === 'through'));
  assert.throws(() => desk.walk('lawyer', { own: { 'bar-exam': { tries: 1, passed: 2 } } }), { code: 'own' });
});

test('the hundred: 100 figures in the published proportions, the same every time', () => {
  for (const id of all) for (const z of [0, 1]) {
    const walk = desk.walk(id, z ? { answers: answersOf(id, z) } : {}, quick), figures = hundred(walk), n = (fate) => figures.filter((f) => f.fate === fate).length;
    assert.equal(figures.length, 100, id); assert.deepEqual(figures, hundred(walk));
    if (walk.whole) near(n('through'), 100 * walk.whole.middle, 1, id); else { near(n('unknown'), 100 * (walk.upTo ?? 1), 1, id); assert.equal(n('through'), 0); }
    for (const f of figures) if (f.at !== null) assert.ok(step(walk, f.at), f.at);
  }
  const pharmacist = hundred(desk.walk('pharmacist')); assert.ok(pharmacist.some((f) => f.again.includes('naplex')) && pharmacist.every((f) => !(f.fate === 'stopped' && f.again.includes(f.at))));
  assert.throws(() => hundred({}), { code: 'walk' });
});

test('the hundred and the words beside them say the same number', () => {
  let compared = 0;
  for (const id of all) for (const z of [0, -2, -0.7, 0.4, 1.3, 2.6]) {
    const walk = desk.walk(id, z ? { answers: answersOf(id, z) } : {}, quick); if (!walk.whole) continue;
    const share = walk.whole.middle, through = (of) => hundred(walk, { of }).filter((f) => f.fate === 'through').length, [n, , of] = people(share).replace(/,/g, '').split(' ');
    if (of === '100') assert.equal(through(100), Number(n), `${id} ${z}`); if (of === '1000') assert.equal(through(1000), Number(n), `${id} ${z}`);
    assert.equal(hundred(walk, { of: 1000 }).length, 1000); compared += 1;
  }
  assert.ok(compared === all.filter((id) => desk.walk(id).whole).length * 6 && compared > 0, `${compared}`);
});

test('years: rising, up to the whole, or null where a time is missing', () => {
  const teacher = desk.walk('public-school-teacher'); assert.equal(teacher.years[0], 0); teacher.years.forEach((n, i, list) => assert.ok(!i || n >= list[i - 1])); assert.equal(teacher.years.at(-1), Math.round(100 * teacher.whole.middle));
  assert.equal(desk.walk('lawyer').years, null, 'nobody published how long the bar examination takes'); assert.deepEqual(desk.walk('lawyer').untimed, ['bar-exam']);
});

test('the range holds the middle, is wider with weak evidence and never touches the arguments', () => {
  const given = freeze({ first: { start: 'law-school' }, answers: { goals_retention: 1, mcat_step1: -0.5 }, levers: ['monitoring'], own: { 'bar-exam': { tries: 1, passed: 0 } } }), before = JSON.stringify(given), walk = desk.walk('lawyer', given);
  assert.equal(JSON.stringify(given), before);
  for (const id of all) { const w = desk.walk(id, { answers: answersOf(id, 1) }); for (const c of [w.whole, ...w.steps.map((s) => s.chance)]) if (c) assert.ok(c.low <= c.middle && c.middle <= c.high && c.low >= 0 && c.high <= 1, id); }
  for (const id of all) { const w = desk.walk(id); for (const c of [w.whole, ...w.steps.map((s) => s.chance)]) if (c && c.middle >= 0.1 && c.middle <= 0.9) assert.ok(c.high - c.low >= 0.05, `${id}: the range is narrower than 5 of 100`); }
});

test('wrong input is refused with a reason', () => {
  assert.throws(() => desk.walk('wizard'), { code: 'goal' });
  for (const value of ['1', NaN, Infinity, {}]) assert.throws(() => desk.walk('lawyer', { answers: { g_academic: value } }), { code: 'input' });
  assert.throws(() => desk.walk('lawyer', { answers: { charm: 1 } }), { code: 'input' }); assert.throws(() => createChances({ careers }), { code: 'data' }); assert.throws(() => createChances(), { code: 'data' }); assert.throws(() => createChances({ careers, evidence, tuning: { comon: 0.3 } }), { code: 'tuning' });
  assert.deepEqual(desk.walk('lawyer', { answers: { g_academic: 5 } }).whole, desk.walk('lawyer', { answers: { g_academic: 3 } }).whole);
  for (const value of [70, -12]) assert.throws(() => desk.walk('lawyer', { answers: { g_academic: value } }), { code: 'input' }, 'per cent instead of standard deviations');
  for (const given of [{ answer: { g_academic: 1 } }, null, [], 'yes']) assert.throws(() => desk.walk('lawyer', given), { code: 'input' }, 'a slip of the pen must not show the published share as the visitor\'s own');
});

test('questions: only with evidence for a step of the goal, strongest first; words plain', () => {
  const { inputs } = desk.ask('lawyer'); assert.ok(inputs.length >= 5); inputs.forEach((q, i) => assert.ok(q.moves > 0 && (!i || q.moves <= inputs[i - 1].moves) && q.ask.endsWith('?') && q.how));
  assert.deepEqual(desk.ask('speak-japanese').inputs, []); assert.ok(desk.walk('lawyer', { answers: { g_academic: 1 }, levers: ['monitoring'] }).used.every((u) => /^https?:/.test(u.source))); assert.ok(!desk.ask('film-director').inputs.some((q) => q.id === 'practice_music'));
  const words = JSON.stringify(all.map((id) => [desk.ask(id), desk.walk(id, { answers: answersOf(id, 1), levers: ['tutoring'] })])); assert.ok(!/\u2014|[a-z]!/.test(words)); assert.ok(!/"medium"/.test(JSON.stringify(careers)));
  assert.deepEqual([0.5455, 0.0212, 0.0011, 0.00007, 0.999, 1e-20].map(people), ['55 of 100', '2 of 100', '1 of 1,000', '1 in 10,000', '99 of 100', 'fewer than 1 in 100,000']); assert.equal(people(1), '100 of 100', 'only when nothing lies ahead');
});

test('the file of careers: every step has a source that exists, one word for confidence', () => {
  for (const c of careers.careers) for (const s of c.steps) { assert.ok((s.src ?? []).every((i) => careers.sources[i]?.[1].startsWith('http')), `${c.id}, ${s.id}`); if (s.share != null) assert.ok(s.src?.length && s.per && s.share > 0 && s.share < 1, `${c.id}, ${s.id}`); if (s.confidence) assert.match(s.confidence, /^(high|moderate|low)$/); }
});

test('fast enough for a slider, and no clock, dice or page inside', () => {
  const answers = answersOf('air-traffic-controller', 1), time = (o) => { const t0 = performance.now(); for (let i = 0; i < 5; i++) desk.walk('air-traffic-controller', { answers }, o); return (performance.now() - t0) / 5; };
  time(quick); assert.ok(time(quick) < 30, 'middle'); assert.ok(time() < 250, 'with the range');
  for (const name of ['../chances.js', '../gates.js']) { const text = readFileSync(new URL(name, import.meta.url), 'utf8'); assert.ok(!/Date\.now|Math\.random|new Date|document\.|window\.|from '(?!\.\/)/.test(text), name); }
});
