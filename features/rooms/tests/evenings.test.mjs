// What the list says about an evening, two evenings side by side, the question of the day after, and the other chair.
import test from 'node:test';
import assert from 'node:assert/strict';
import { further, goesBy, kept, marked, ownLines, sitDown } from '../chairing.js';
import { chairOf } from '../others.js';
import { askedAbout, beside, dayAfter, dayInWords, dayNear, earlierOf, eveningsIn, lineOf, whenInWords } from '../evenings.js';

const TODAY = '2026-12-24';
const evening = (id, day, more = {}) => ({ id, value: { format: 'episode/1', room: 'bar', title: 'The bar', day, at: new Date(`${day}T20:00:00`).getTime(), parts: [{ seed: 'a', inputs: [], lines: [] }], counts: { turns: 4, questions: 1, asked: 2, answered: 1 }, wrote: {}, ...more } });

test('a day is said as one would say it', () => {
  assert.deepEqual([TODAY, '2026-12-23', '2026-12-21', '2026-12-17', '2025-12-24', '2026-12-26'].map((day) => whenInWords(day, TODAY)), ['today', 'yesterday', 'on Monday', 'on 17 December', 'on 24 December 2025', 'on 26 December']);
  assert.equal(dayInWords('2026-12-21', TODAY), 'Monday'); assert.equal(dayInWords(TODAY, TODAY), 'Today');
  assert.equal(whenInWords('2026-03-29', '2026-03-30'), 'yesterday', 'also over the night in which the clock jumps');
});

test('one line of what happened: figures, and no word about what somebody is like', () => {
  const says = (counts) => lineOf({ counts });
  assert.equal(says({ turns: 1, questions: 1, asked: 1, answered: 1 }), 'You said one thing, a question. You were asked once and answered at once.');
  assert.equal(says({ turns: 3, questions: 3 }), 'You said 3 things, all of them questions.');
  assert.equal(says({ turns: 20, questions: 4, asked: 10, answered: 8 }), 'You said 20 things, 4 of them questions. You were asked 10 times and answered 8 times.');
  assert.equal(says({ turns: 5, questions: 0, asked: 2, answered: 0 }), 'You said 5 things. You were asked twice and did not answer at once.');
  assert.equal(says({ turns: 0 }), 'You listened and said nothing.'); assert.equal(lineOf({}), 'You listened and said nothing.');
});

test('the result of a run is no evening, whatever else it holds', () => {
  assert.equal(eveningsIn([evening('a', TODAY), { id: 'run', value: { format: 'run/1', room: 'bar', day: TODAY, at: 1, parts: [] } }, { id: 'odd', value: null }]).length, 1);
});

test('side by side stands what was different, and what was the same is only named', () => {
  const list = [evening('c', TODAY, { counts: { turns: 6, questions: 1, longest: 9, asked: 0, answered: 0 }, guessed: [{ count: 'questions', said: 3, was: 1 }] }), evening('o', '2026-12-23', { room: 'office' }), evening('b', '2026-12-22', { counts: { turns: 4, questions: 1, longest: 30, asked: 0, answered: 0 }, guessed: [{ count: 'questions', said: 5, was: 1 }] }), evening('a', '2026-12-20')];
  assert.deepEqual(earlierOf(list, 'c').map(({ id }) => id), ['b', 'a']); assert.deepEqual(earlierOf(list, 'a'), []);
  const { other, same } = beside(list[2].value, list[0].value);
  assert.deepEqual(other, [['Things you said', '4', '6'], ['Words in your longest remark', '30', '9'], ['Your guess, and what it was', '5, was 1', '3, was 1']]);
  assert.deepEqual(same, [['Questions among them', '1']], 'and 0 of 0 is not a figure');
});

test('after the day of the real talk it is asked once, however often that day was practised for', () => {
  const day = '2026-12-23', two = [evening('b', '2026-12-22', { wrote: { take: { day, say: 'x' } } }), evening('a', '2026-12-20', { wrote: { take: { day, say: 'y' } } })];
  assert.deepEqual(dayAfter(two, TODAY), { id: 'b', day, title: 'The bar', ask: 'It was yesterday. What did they ask first?' });
  assert.equal(dayAfter(two, day), null, 'not on the day itself');
  const heard = [{ ...two[0], value: { ...two[0].value, wrote: { ...two[0].value.wrote, heard: '' } } }, two[1]];
  assert.equal(dayAfter(heard, TODAY), null, '"Rather not" is an answer, and it holds for the other evening too');
  assert.equal(dayAfter([evening('c', '2026-12-20', { wrote: { take: { day: 'soon' } } })], TODAY), null);
  assert.match(dayAfter([evening('c', '2026-12-01', { wrote: { take: { day: '2026-12-02' } } })], TODAY).ask, /^It was on 2 December\./);
});

test('at the round table they may ask about that day twice: once before it and once after it, and not for ever', () => {
  const on = (day, wrote = {}, more = {}) => evening(`for ${day}`, '2026-12-01', { room: 'office', wrote: { take: { day, say: 'x' }, ...wrote }, ...more }), near = (...some) => dayNear(some, TODAY);
  assert.deepEqual(near(on('2026-12-23')), { id: 'for 2026-12-23', room: 'office', day: '2026-12-23', when: 'after' });
  assert.deepEqual(['2026-12-24', '2026-12-31', '2027-01-01', '2026-12-10', '2026-12-09'].map((day) => near(on(day))?.when ?? null), ['ahead', 'ahead', null, 'after', null], 'a week before it, and two weeks after it');
  assert.equal(near(on('2026-12-26'), on('2026-12-22')).when, 'after', 'what is over comes first');
  assert.equal(near(on('2026-12-23', { asked: { ahead: true } })).when, 'after', 'whoever was asked before the day is asked once more after it');
  for (const wrote of [{ asked: { after: true } }, { heard: '' }, { heard: 'Sit down.' }]) assert.equal(near(on('2026-12-23', wrote), on('2026-12-23')), null, `never twice, however often that day was practised for: ${JSON.stringify(wrote)}`);
  assert.equal(near(on('2026-12-23', { care: true })), null, 'nobody at a table where people laugh asks about something that hurt');
  assert.equal(near(on('soon'), on(undefined)), null);
});

test('what came of their question: the words that were said to the visitor, or that they would rather not say', () => {
  let id = 0;
  const says = (who, text, more = {}) => ({ id: id++, kind: 'line', who, text, ...more }), web = (point) => ({ point: `how-it-went/${point}` }), you = (text, more) => says('you', text, more);
  const how = says('ines', 'You had something on. How was it?', web('and-how-was-it')), words = says('margo', 'What did they say first, love? The very first words.', web('very-first-words')), soon = says('margo', 'Is it soon, love?', web('is-it-soon'));
  assert.equal(askedAbout([says('ines', 'Why now?'), you('It went well.')], 'after'), null, 'nobody has asked');
  assert.deepEqual(askedAbout([how, you('It went well.')], 'after'), { heard: undefined }, 'asked, and not for the words');
  assert.deepEqual(askedAbout([how, you('It went well.'), words, says('tobin', 'Go on.'), you('Sit where you like.')], 'after'), { heard: 'Sit where you like.' });
  assert.deepEqual(askedAbout([how, you('Well.'), words, you('Why do you want to know?', { asks: true })], 'after'), { heard: undefined }, 'a question back is no answer');
  assert.deepEqual(askedAbout([how, you('Well.'), words], 'after'), { heard: undefined }, 'and neither is saying nothing');
  for (const key of ['you:common/rather-not', 'you:how-it-went/cant-remember']) assert.deepEqual(askedAbout([how, you('Well.'), words, you('…', { key })], 'after'), { heard: '' }, key);
  assert.deepEqual(askedAbout([how, you('Not tonight.', { key: 'you:how-it-went/another-day' })], 'after'), { heard: undefined }, '“not tonight” is no “no”: the question waits on the page of the evenings');
  assert.deepEqual(askedAbout([how, you(undefined, { private: true }), words, you('x')], 'after'), { heard: '' }, 'what is nobody’s business is not kept, and not asked for again');
  assert.deepEqual([askedAbout([soon, you('Tomorrow at ten.')], 'ahead'), askedAbout([soon, you('Tomorrow at ten.')], 'after')], [{ heard: undefined }, null]);
});

const LINES = [{ id: 3, text: 'I moved here in the spring.', to: 'all', pause: 4 }, { id: 9, text: 'Yes.', to: 'Ines', pause: 1 }, { id: 12, text: 'No.', to: 'Ines', pause: 60 }];
const wait = (sitting, seconds) => { for (let gone = 0; gone < seconds; gone += 0.1) sitting = goesBy(sitting, 0.1); return sitting; };
test('from the other chair every line comes after the pause it had, and nobody has to sit through one', () => {
  let sitting = sitDown(LINES, 'too fast');
  assert.equal(wait(sitting, 3.8).at, -1, 'before the first pause is over there is nothing to hear'); assert.equal(wait(sitting, 4.3).at, 0);
  sitting = wait(sitting, 9); assert.equal(sitting.at, 1); assert.equal(wait(sitting, 50).at, 1); assert.equal(further(sitting).at, 2);
  assert.equal(wait(further(sitting), 3).over, true);
});

test('a mark belongs to the line that was heard last, the same key takes it away, and only marks and expectation are kept', () => {
  const heard = further(further(sitDown(LINES, 'too fast'))), once = marked(heard, 'stopped');
  assert.deepEqual(kept(once), { expected: 'too fast', marks: [{ event: 9, mark: 'stopped' }] }); assert.deepEqual(kept(marked(once, 'more')).marks, [{ event: 9, mark: 'more' }]);
  assert.deepEqual(kept(marked(once, 'stopped')).marks, []); assert.equal(marked(sitDown(LINES), 'more').marks[3], undefined, 'before the first line there is nothing to mark'); assert.equal(marked(heard, 'great'), heard);
  assert.ok(!JSON.stringify(kept(once)).includes('Yes.'), 'the words themselves stand in the evening');
});

test('of an evening the chair gives the lines and the silences; a silence that ended with a line is the pause of that line', () => {
  const said = (id, at, who, text, more) => ({ id, at, kind: 'line', who, to: who === 'you' ? 'nell' : 'you', text, seconds: 1, ...more });
  const events = [said(0, 0, 'nell', 'Do you play?', { asks: true }), { id: 1, at: 3, kind: 'silence', why: 'asked', seconds: 6 }, said(2, 9, 'you', 'I did, once.'), said(3, 11, 'nell', 'And then?', { asks: true }), { id: 4, at: 14, kind: 'silence', why: 'asked', seconds: 7 },
    said(5, 21, 'nell', 'Never mind.'), said(6, 23, 'you', null, { private: true, text: 'secret' }), said(7, 25, 'you', 'It is loud here.', { unheard: true })];
  const lines = ownLines(chairOf(events, { graph: { lives: { nell: { name: 'Nell' } } } }), events);
  assert.deepEqual(lines.map(({ id, silent }) => [id, silent]), [[2, false], [4, true], [6, false], [7, false]]);
  assert.deepEqual(lines[0], { id: 2, silent: false, text: 'I did, once.', to: 'Nell', pause: 8 }, 'the whole pause stands before the line, and once');
  assert.equal(lines[1].text, 'You said nothing for 7 seconds.'); assert.equal(lines[2].text, 'Something private. Its words were not kept.'); assert.match(lines[3].text, /Nobody understood it/);
});
