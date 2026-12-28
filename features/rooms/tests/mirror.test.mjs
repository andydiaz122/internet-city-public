// The mirror as a page: the question on the table, an answer that is found, one that is not, one that is open, and that all of it goes when the evenings go.
// The invented person of the demo plays them: with a habit where the first question looks, and with none where the second does.
import test from 'node:test';
import assert from 'node:assert/strict';
import { blockOfDrawn, many } from '../../../sim/self/proof.js';
import { HOW_LONG, blockOf } from '../../../sim/self/mirror.js';
import { questionOf } from '../../../sim/self/questions.js';
import { onTable } from '../../../sim/self/steps.js';
import { library as town } from '../../../sim/content/library.js';
import { demo } from '../demo.mjs';
import { asPlayed, replayed } from '../keeping.js';
import { mirrorPage, putOnTable, roomAsked } from '../mirroring.js';
import { shelfOf } from '../shelf.js';
import { NOW, nodes, open } from './help.mjs';

const made = demo(NOW), of = (kind) => made.filter((one) => one.kind === kind);
const evenings = of('episode').slice().reverse(), blocks = of('question'), library = shelfOf(town, of('note'));
/** The page as it was while this question was still on the table. */
const during = (number, more = {}) => mirrorPage({ evenings, library, blocks: blocks.filter(({ value }) => value.number === number).map((one) => ({ ...one, value: { ...one.value, until: null } })), ...more });

test('three questions: one is found, one cannot be told, one has too few evenings', () => {
  assert.deepEqual([1, 2, 3].map((number) => during(number).answer.state), ['found', 'cannot-tell', 'too-few']);
  assert.match(during(1).answer.sentence, /^When somebody on this stage doubted you, you took it back or softened it in \d+ of \d+ moments\. /);
  assert.equal(during(2).answer.sentence, 'I cannot tell.');
});

test('one play or a hundred in one evening: without evenings on different days there is no sentence about anybody', () => {
  const { answer } = during(1, { evenings: evenings.slice(-3) });
  assert.equal(answer.state, 'too-few'); assert.equal(during(1, { evenings: [] }).answer.plays, 0);
});

test('the result of a run never becomes a sentence about the visitor', () => {
  const run = { id: 'run', value: { ...evenings[0].value, format: 'run/1' } };
  assert.throws(() => mirrorPage({ evenings: [run, ...evenings], blocks, library }), /run/);
});

test('while a question is on the table every room is played with its moment, and an evening finds its room again by itself', () => {
  const bar = Object.values(town.rooms)[0], asked = roomAsked(bar, blocks), question = questionOf(blocks.at(-1).value.question);
  assert.deepEqual(asked.moments.map(({ id }) => id), [question.moment]); assert.equal(roomAsked(bar, []), bar); assert.deepEqual(town.rooms[bar.id].moments, bar.moments, 'the room itself is not changed');
  for (const { value } of evenings) assert.ok(replayed(value, library), `${value.day} can be played again`);
  const [{ value }] = evenings; assert.notEqual(asPlayed(value, library).rooms[value.room], library.rooms[value.room]);
  const rewritten = { ...library, rooms: { ...library.rooms, [value.room]: { ...library.rooms[value.room], tempo: 'hasty', about: 'x', parts: [] } } };
  assert.equal(replayed(value, rewritten), null, 'not when the room is another one by now');
});

test('the odds are kept as they were given, and half an answer is none', () => {
  const next = { question: 'takes-back-when-doubted', expects: 'more', number: 4 }, put = (trigger, control) => putOnTable({ next, trigger, control, at: NOW }).own;
  assert.deepEqual(put('3', '1'), { trigger: 3, control: 1 }); assert.equal(put('3', ''), null); assert.equal(put('11', '1'), null); assert.equal(put('-1', '1'), null); assert.deepEqual(put('0', '10'), { trigger: 0, control: 10 });
});

test('on the page: how long it takes stands there before anybody begins, and "I cannot tell" is set like any other answer', async () => {
  const o = await open(); await o.go('mirror');
  assert.match(o.text(), /Before ten evenings nothing is said about you/); assert.match(o.text(), /Put it on the table/);
  const before = o.text();
  await o.click('Another question'); assert.notEqual(o.text(), before);
  const [{ args: [{ label }] }] = nodes(o.draw(), 'field');
  await o.write(label, '3'); await o.click('Put it on the table');
  const [{ value }] = o.the.me.all('question'); assert.equal(value.own, null); assert.equal(value.until, null); assert.match(o.text(), /On the table since today\. 0 evenings so far\./);
  await o.click('Take it off the table'); await o.click('Take it off the table'); assert.ok(o.the.me.all('question')[0].value.until); assert.match(o.text(), /Everything that was ever asked/);
});

test('what the page says about how long it takes is what the proof of the mirror finds with four hundred invented people', () => {
  const found = {};
  for (const who of many(400, { trigger: 0.6, control: 0.3 }, 'page')) for (const { evenings: after, state } of blockOfDrawn([who], { plays: 40, every: false })) if (state === 'found') found[after] = (found[after] ?? 0) + 1 / 4;
  const clear = HOW_LONG.habits.find(({ trigger, control }) => trigger === 60 && control === 30);
  for (const [i, after] of HOW_LONG.evenings.entries()) assert.ok(Math.abs((found[after] ?? 0) - clear.found[i]) < 8, `after ${after} evenings it is ${found[after]} of 100, the page says ${clear.found[i]}`);
  for (const [i, after] of HOW_LONG.evenings.entries()) if (clear.found[i]) assert.ok(HOW_LONG.sentence.includes(` ${clear.found[i]} `), `the sentence names ${clear.found[i]} for ${after}`);
  assert.equal(found[5], undefined, 'nobody gets an answer after five');
});

test('what was found stands there with the words that show it, and goes when the evenings go', async () => {
  const o = await open({ entries: made }); await o.go('mirror');
  assert.match(o.text(), /When somebody on this stage doubted you/);
  await o.click('What was counted?'); assert.match(o.text(), /At most 5 of 100|at most 5 of 100|at most 5 in 100/i);
  for (const { id } of [...o.the.me.all('episode')]) o.shared.takeOut(id);
  assert.doesNotMatch(o.text(), /When somebody on this stage doubted you, you/); assert.doesNotMatch(JSON.stringify(o.the.me.all('question')), /\d+ of \d+/, 'no conclusion lies in the vault');
});

const SAID = ['Who played it before you?', 'I moved here in the spring.', 'I think it was the best one.', 'We had one at home.', 'I like it here.', 'My sister plays the violin.', 'It was cold today.', 'I work near the harbour.'];
test('an evening that goes leaves a number in the question it was played for, and nothing else', async () => {
  const table = { kind: 'question', id: 'block-1', at: NOW - 1000, source: 'practice', value: blockOf({ question: 'takes-back-when-doubted', at: NOW - 1000 }) };
  const o = await open({ entries: [table] }), thrown = () => o.the.me.all('question')[0].value.thrown;
  const talks = async (said) => { await o.go('rooms'); await o.click('A weekday evening'); await o.click('Begin'); o.wait(12); await o.click('Sit down'); for (const text of said) { await o.write('You say', text); await o.click('Say it'); o.wait(6); } };
  await talks(SAID.slice(0, 1)); await o.click('Stop'); assert.match(o.text(), /The mirror only counts that an evening went/); await o.click('Leave it');
  assert.equal(thrown(), 0, 'no moment had come');
  await talks(SAID); await o.click('Stop'); await o.click('Leave it');
  assert.equal(thrown(), 1); assert.equal(o.the.me.all('episode').length, 0);
  await talks(SAID); await talks(SAID.slice(0, 1)); assert.equal(thrown(), 2, 'another talk took its place'); await o.click('Stop'); await o.click('Leave it');
  await talks(SAID); await o.click('Get up'); await o.click('That is enough');
  assert.equal(o.the.me.all('episode').length, 1); assert.equal(thrown(), 2);
  await o.go('evenings'); await o.click('Take it out'); assert.match(o.text(), /It only counts that an evening went/); await o.click('Take it out');
  assert.equal(o.the.me.all('episode').length, 0); assert.equal(thrown(), 3);
  await talks(SAID); await o.click('Get up'); await o.click('That is enough');
  await o.click('Go on'); await o.click('Take this evening out'); await o.click('Take it out'); assert.equal(o.the.me.all('episode').length, 0); assert.equal(thrown(), 4, 'taken out on its own sheet it is counted as well');
  assert.doesNotMatch(JSON.stringify(o.the.me.all('question')), /harbour|sister|violin/);
});

test('after an answer one sentence to try, which the visitor ends; a coin says on which evenings it lies on the table', async () => {
  const first = blocks.find(({ value }) => value.number === 1), entries = [...of('episode'), ...of('note'), { ...first, value: { ...first.value, until: null } }];
  let n = 0.01, fixed = null; const o = await open({ entries, toss: () => fixed ?? (n = (n * 7.3 + 0.137) % 1) });
  await o.go('mirror'); assert.match(o.text(), /One sentence to try/); assert.doesNotMatch(o.text(), /The next question/, 'one thing at a time');
  await o.click('Rather the next question'); assert.match(o.text(), /The next question/); assert.ok(!o.links().includes('Try it')); assert.equal(o.keyboard().length, 1);
  await o.go('evenings'); await o.go('mirror'); assert.ok(o.links().includes('Try it'), 'nothing is lost by looking');
  await o.click('Try it'); assert.equal(o.the.me.all('question')[0].value.step, undefined, 'without an end there is no sentence');
  await o.write('If somebody doubts me, I first …', 'say it <b>once</b> more.'); await o.click('Try it');
  const { step } = o.the.me.all('question')[0].value; assert.equal(step.says, 'If somebody doubts me, I first say it <b>once</b> more.');
  assert.match(o.text(), /Whether the sentence brings anything, I cannot tell yet\./); assert.doesNotMatch(o.text(), /The next question/, 'one thing at a time');
  const seen = [];
  for (let i = 0; i < 8; i++) {
    o.the.now += 864e5;
    await o.go('rooms'); await o.click('A weekday evening'); await o.click('Begin'); o.wait(6); await o.click('Sit down');
    const shown = o.text().includes(`On the table tonight: “${step.says}”`);
    await o.write('You say', 'Who played it before you?'); await o.click('Say it'); o.wait(4); await o.click('Get up'); await o.click('That is enough');
    const { value } = o.the.me.all('episode')[0]; assert.equal(shown, onTable(step, value.seed ?? value.parts[0].seed), `evening ${i}: the page and the proof mean the same evenings`); seen.push(shown);
  }
  assert.equal(new Set(seen).size, 2, 'on some evenings, and not on others');
  const { id, value } = o.the.me.all('episode')[seen.length - 1 - seen.lastIndexOf(true)], seed = value.seed ?? value.parts[0].seed, lies = () => o.text().includes('On the table tonight');
  fixed = (Number.parseInt(seed, 36) + 0.5) / 36 ** 6; // the coin of that evening once more
  o.shared.going.begin({ room: 'a-weekday-at-ines' }); await o.go('rooms/talk'); assert.ok(lies());
  o.shared.going.begin({ room: 'a-weekday-at-ines', care: true }); assert.ok(!lies(), 'not where something that hurt is told');
  assert.equal(o.shared.sayFrom(id, { event: value.parts[0].lines.find(({ who }) => who === 'you').id }), true); await o.the.going; assert.match(o.text(), /You are back where you were/); assert.ok(!lies(), 'and not while a moment is said again');
});

test('an evening about something that hurt is no evidence for anything', async () => {
  const plain = await open({ entries: made }); await plain.go('mirror'); assert.match(plain.text(), /4 evenings so far/);
  const o = await open({ entries: made.map((one) => (one.kind === 'episode' ? { ...one, value: { ...one.value, wrote: { ...one.value.wrote, care: true } } } : one)) }); await o.go('mirror');
  assert.match(o.text(), /0 evenings so far/); assert.doesNotMatch(o.text(), /you took it back or softened it in/);
});
