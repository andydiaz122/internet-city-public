import test from 'node:test';
import assert from 'node:assert/strict';
import { answersWith, brier, newGoal, readGoal, recordOf, withAnswer, withFirst, withLever, withNext, withTry, withoutTry } from '../said.js';
import { compared, inOrder, piles, places } from '../rows.js';
import { between, costs, counted, facts, fateOf, gain, lasts, listed, noun, offer, outcome } from '../words.js';
import { ladder } from '../ladder.js';
import { TALKS, talkFor } from '../talks.js';
import { linesOf } from '../sign.js';
import { createChances, hundred } from '../chances.js';
import { FILES, read } from './small.mjs';

const freeze = (x) => { if (x && typeof x === 'object') { Object.values(x).forEach(freeze); Object.freeze(x); } return x; };
const said = freeze(newGoal('I want  to be\na lawyer', 'lawyer', 5));

test('what a visitor says about a goal is kept as something new every time, never written over', () => {
  assert.deepEqual(said, { words: 'I want to be a lawyer', goal: 'lawyer', first: {}, answers: {}, levers: [], own: {}, next: null, since: 5 });
  assert.deepEqual(withFirst(withFirst(said, 'start', 'bar'), 'bar', 'abroad').first, { start: 'bar', bar: 'abroad' });
  assert.deepEqual(withFirst(withFirst(said, 'bar', 'abroad'), 'bar', null).first, {}, 'none of these');
  assert.deepEqual(withAnswer(said, 'g', null).answers, { g: null }, 'left out is something else than never asked');
  const both = withLever(withLever(withLever(said, 'a', true), 'b', true), 'a', true);
  assert.deepEqual(both.levers, ['b', 'a'], 'counted in twice is counted in once');
  assert.deepEqual(withLever(both, 'b', false).levers, ['a']);
  assert.deepEqual(withNext(said, ' Monday  evening ', 'read\none case').next, { when: 'Monday evening', then: 'read one case' });
  assert.equal(withNext(said, 'Monday evening', '   ').next, null);
  assert.equal(withNext(said, '', 'x'.repeat(5000)).next.then.length, 240);
});

test('a try is counted, and the last one can be taken back', () => {
  const once = freeze(withTry(said, 'bar', false)), twice = freeze(withTry(once, 'bar', true));
  assert.deepEqual([once.own, twice.own], [{ bar: { tries: 1, passed: 0 } }, { bar: { tries: 2, passed: 1 } }]);
  assert.deepEqual(withoutTry(twice, 'bar', true).own, once.own);
  assert.deepEqual(withoutTry(once, 'bar', false).own, {});
});

test('nonsense in the vault is no goal, and half of one is filled up', () => {
  for (const bad of [null, undefined, 5, 'nurse', [], {}, { words: 7 }]) assert.equal(readGoal(bad), null, JSON.stringify(bad));
  assert.deepEqual(readGoal({ words: 'nurse', goal: 3, first: [1], answers: 'x', levers: [1, 'a', null], own: null, next: { when: 'now' }, since: 'x' }), { words: 'nurse', goal: null, first: {}, answers: {}, levers: ['a'], own: {}, next: null, since: 0 });
});

test('answers at home fill in what was not said here, and never what was left out on purpose', () => {
  const proposed = freeze({ a: { value: 0.82, from: ['Self-discipline'] }, b: { value: -9, from: ['x'] }, c: { value: 0.1, from: ['y'] }, d: { value: 1, from: ['z'] } });
  const { answers, from } = answersWith({ answers: { c: null, e: 1.5 } }, proposed, ['a', 'b', 'c']);
  assert.deepEqual(answers, { c: null, e: 1.5, a: 0.7, b: -1.5 }, 'the nearest of the five words; d is not asked here');
  assert.deepEqual(from, { a: ['Self-discipline'], b: ['x'] });
});

test('what the city had said is compared with what came of it, but not before there are ten', () => {
  const one = (chance, passed) => recordOf({ goal: 'lawyer', step: 'bar', name: 'Pass the bar exam', chance, passed, now: 9 });
  assert.deepEqual(one(0.62454321, true), { what: 'Pass the bar exam', tried: 1, through: 1, since: 9, goal: 'lawyer', step: 'bar', said: 0.6245 });
  assert.ok(!('said' in one(null, true)), 'where nobody has counted the city had said nothing');
  const nine = Array.from({ length: 9 }, () => one(0.8, true));
  assert.deepEqual(brier(nine), { many: 9, score: null });
  const ten = brier([...nine, one(0.8, false)]);
  assert.equal(ten.many, 10);
  assert.ok(Math.abs(ten.score - (9 * 0.04 + 0.64) / 10) < 1e-12, `${ten.score}`);
  assert.deepEqual(brier([...nine, one(null, true), { what: 'by hand', tried: 20, through: 11, said: 0.5 }, { said: 7, tried: 1, through: 1 }, null, 'x']), { many: 9, score: null });
});

// ---- the hundred ----
const chances = createChances(FILES), CHAINED = chances.goals().map((g) => g.id).filter((id) => chances.walk(id, {}, { withRange: false }).chain.length);
test('for every goal the figures, the sentence and the lines under it say the same numbers', () => {
  assert.equal(CHAINED.length, 13, 'of 43 goals so many begin with a step somebody has counted');
  for (const id of CHAINED) {
    const walk = chances.walk(id), share = walk.whole?.middle ?? walk.upTo, of = share < 0.01 ? 1000 : 100, figures = inOrder(hundred(walk, { of }), walk.chain), list = piles(figures, walk.chain);
    assert.equal(list.reduce((sum, p) => sum + p.many, 0), of, id);
    const { main, more } = outcome(walk, false), arrived = list.find((p) => p.fate === (walk.whole ? 'through' : 'unknown'))?.many ?? 0;
    const said = main.match(/(?:about|at most) ([\d,]+|fewer than 1)|(fewer than 1)/), n = said?.[1] === undefined || /fewer/.test(said[1]) ? 0 : Number(said[1].replace(/,/g, ''));
    if (counted(share).of === of) assert.equal(arrived, n, `${id}: ${main}`);
    const came = figures.map((f) => (f.at === null || f.fate === 'unknown' ? 99 : walk.chain.indexOf(f.at)));
    assert.deepEqual(came, [...came].sort((a, b) => b - a), `${id}: whoever came farthest stands first`);
    assert.ok(walk.whole ? !/at most/.test(main) : /at most/.test(main) && !/The rest is unknown to us/.test(more.join()), `${id}: ${main}`);
    assert.equal(walk.per !== 'person' && walk.per !== null, more.some((m) => /not people/.test(m)), `${id} counts ${walk.per}`);
    for (const p of list) assert.doesNotMatch(fateOf(p, walk), /undefined|“”/, id);
  }
});
test('after a change only those are marked whose way is another one', () => {
  const plain = hundred(chances.walk('lawyer')), more = chances.walk('lawyer', { levers: ['practice_testing_class'] }), after = compared(plain, hundred(more));
  const through = (list) => list.filter((f) => f.fate === 'through').length, marked = after.filter((f) => f.changed);
  assert.ok(through(after) > through(plain));
  assert.equal(marked.filter((f) => f.fate === 'through').length, through(after) - through(plain));
  assert.equal(compared(plain, plain).filter((f) => f.changed).length, 0);
  assert.deepEqual(compared(plain, hundred(more)), after, 'no dice');
});
test('figures stand in rows of ten, two blocks side by side, a thousand in the same way', () => {
  const at = places(100);
  assert.equal(new Set(at.map((p) => `${p.x} ${p.y}`)).size, 100);
  assert.ok(places(1000).length === 1000 && new Set(places(1000).map((p) => `${p.x} ${p.y}`)).size === 1000);
  assert.equal(at.filter((p) => p.y === at[0].y).length % 10, 0);
});

// ---- words ----
const step = (o) => ({ id: 'a', name: 'A step', ...o }), walkOf = (o) => ({ steps: [step(), step({ id: 'b', name: 'Another' })], chain: ['a'], unknown: [], whole: null, upTo: null, upToRange: null, per: 'person', crowd: null, ...o });
test('the sentence says what was counted, for whom, and never a number where there is none', () => {
  const whole = { low: 0.08, middle: 0.12, high: 0.17 };
  assert.deepEqual(outcome(walkOf({ whole, crowd: 0.08 }), true), { main: 'Of 100 people who start with your answers, about 12 get through (honest range 8 to 17).', more: ['Of 100 average starters: 8.', 'The rest is unknown to us.'], range: whole });
  assert.equal(outcome(walkOf({ whole: { low: 0.002, middle: 0.004, high: 0.02 }, crowd: 0.004 }), false).main, 'Of 1,000 people who start here, about 4 get through (honest range 2 of 1,000 to 2 of 100).');
  assert.match(outcome(walkOf({ whole: { low: 0.01, middle: 0.0104, high: 0.02 }, crowd: 0.01 }), false).main, /about 1 gets through/);
  const cut = outcome(walkOf({ upTo: 0.17, upToRange: { low: 0.12, middle: 0.17, high: 0.22 }, unknown: ['b'] }), false);
  assert.deepEqual([cut.main, cut.more[0]], ['Of 100 people who start here, at most 17 get through.', 'So many come past “A step” (honest range 12 to 22). There is no rate here for the step after it, “Another”.']);
  const none = outcome(walkOf({ chain: [], unknown: ['a'] }), true);
  assert.equal(none.main, 'There is no rate here for the next step, “A step”.');
  assert.doesNotMatch(none.main + none.more, /\d/);
  assert.equal(outcome(walkOf({ steps: [], chain: [], whole: { low: 1, middle: 1, high: 1 } }), true).main, 'Every step the city knows is behind you.');
  assert.match(outcome(walkOf({ whole, crowd: 0.1, per: 'application' }), false).more.join(' '), /These are applications, not people\./);
});
test('small words', () => {
  assert.deepEqual([noun('person'), noun('person', 1), noun('application'), noun(undefined)], ['people', 'person', 'applications', 'people']);
  assert.deepEqual([counted(0.55), counted(0.0004).of, counted(0.000001).n], [{ n: 55, of: 100 }, 3000, 0]);
  assert.deepEqual([between({ low: 0.48, high: 0.59 }), between({ low: 0.5, high: 0.501 })], ['48 to 59', '50']);
  assert.deepEqual([lasts([12, 36, 48]), lasts([null, 12, null]), lasts([1, null, 1]), lasts([6, 18]), lasts(null), lasts([null])], ['1 to 4 years', 'about 1 year', 'about 1 month', '6 to 18 months', null, null]);
  assert.deepEqual([costs(null), costs({ low: 100, high: 250, what: 'fee', year: 2024 }), costs({ low: null, high: 90, what: 'fee of 2024', year: 2024 }), costs({ low: 5, high: 5 })], [null, '$100 to $250 (fee, 2024)', 'up to $90 (fee of 2024)', '$5 ()']);
  assert.equal(listed(['a', 'b', 'c']), 'a, b and c');
  assert.match(facts({ months: null, cost: null, again: 0.34 }).missing, /^Not found: how long it takes and what it costs\.$/);
  assert.match(offer({ id: 'something_new', do: 'Do it', cost: 'an hour', design: 'who knows' }).rests, /not known/);
});
test('who does not get past a step is not said to have been refused: nobody counted why', () => {
  const walk = { steps: [{ id: 'a', name: 'Finish the courses' }] }, says = (fate, many, again = 0) => fateOf({ fate, at: 'a', many, again }, walk);
  assert.deepEqual([says('stopped', 83), says('elsewhere', 83), says('stopped', 1)], ['do not get past “Finish the courses”', 'do not get past “Finish the courses”', 'does not get past “Finish the courses”']);
  assert.deepEqual([says('through', 1), says('unknown', 1)], ['gets through', 'stands before “Finish the courses”, where the estimate ends']);
  assert.deepEqual([says('through', 5, 2), says('unknown', 5)], ['get through; 2 of them needed another try', 'stand before “Finish the courses”, where the estimate ends']);
});
test('more people come as far as somebody has counted, and never through what nobody has', () => {
  const steps = [{ id: 'a', name: 'Finish the courses' }, { id: 'b', name: 'Apply at all' }], open = { steps, chain: ['a'], whole: null }, whole = { steps, chain: ['a', 'b'], whole: { middle: 0.2 } };
  assert.deepEqual([gain(6, 100, open), gain(1, 100, open), gain(0, 100, open)], ['6 more of 100 come past “Finish the courses”', '1 more of 100 comes past “Finish the courses”', 'Fewer than one more of 100 comes past “Finish the courses”']);
  assert.deepEqual([gain(6, 1000, whole), gain(1, 100, whole)], ['6 more of 1,000 get through', '1 more of 100 gets through']);
});
test('every way to improve that is ever offered is said in plain words, with what it costs and what it rests on', () => {
  const offered = FILES.evidence.levers.filter((l) => l.odds || l.shiftInSD > 0);
  assert.ok(offered.length >= 9, `${offered.length}`);
  for (const l of offered) { const o = offer({ id: l.row, do: l.do, cost: l.costForVisitor, design: l.design }); assert.ok(o.text.length < 60 && !/undefined|not known/.test(`${o.text}${o.cost}${o.rests}`), `${l.row}: ${JSON.stringify(o)}`); }
});
test('a goal that is not in the file still gets the order of its steps, and never a rate as if it were known', () => {
  const type = (text) => ladder(text).type;
  assert.deepEqual(['learn to play the piano', 'stop biting my nails', 'climb Mont Blanc', 'win a scholarship', 'open a museum', 'go for a walk every day', 'become a lighthouse keeper', 'be happy', ''].map(type), ['level', 'stop', 'mark', 'gate', 'own', 'habit', 'work', null, null]);
  for (const text of ['learn Finnish', 'become a lighthouse keeper']) { const l = ladder(text); assert.ok(l.steps.length >= 3 && l.once && l.name, text); }
});
test('the board breaks a long goal where both lines come out largest', () => {
  assert.deepEqual([linesOf('lawyer'), linesOf('registered nurse'), linesOf('run a marathon under four hours'), linesOf('x'.repeat(60)), linesOf('')], [['LAWYER'], ['REGISTERED NURSE'], ['RUN A MARATHON', 'UNDER FOUR HOURS'], ['X'.repeat(60)], ['']]);
});
test('every talk that can be rehearsed for a step exists on the stage', () => {
  const { scenes } = read('features/stage/data/scenes.json');
  const known = read('features/goals/data/careers.json').careers.flatMap((c) => c.steps.map((s) => s.id));
  for (const talk of TALKS) {
    assert.ok(scenes.find((s) => s.id === talk.scene)?.goalSteps.includes(talk.for), JSON.stringify(talk));
    for (const step of talk.steps) assert.ok(known.includes(step), `There is no step “${step}”`);
  }
  assert.equal(talkFor('lawyer-job').scene, 'interview-new-field');
  assert.deepEqual(['naplex', 'bar-exam', 'ten-years', 'no such step', undefined].map(talkFor), [null, null, null, null, null], 'an examination on paper is no talk');
});
test('a talk names a room of the town as soon as there is one, and the desk begins with a sentence the visitor can change', () => {
  assert.deepEqual([talkFor('lawyer-job', {}).room, talkFor('lawyer-job', {}).part], [null, null], 'nobody is sent into a room that does not exist');
  const { room, part, wish } = talkFor('lawyer-job', { 'one-company': {} });
  assert.deepEqual([room, part, wish.format, wish.room, wish.wants], ['one-company', 0, 'wish/1', 'one-company', 'be-examined']);
  for (const { steps, for: goal } of TALKS) { const talk = talkFor(steps[0]); assert.ok(talk.for === goal && talk.wish.wants && talk.wish.said.length > 10 && talk.wish.fears === '', goal); }
});
