// Which evening it is at a table where somebody sits down again, what is remembered of what they heard there, and that no word of theirs is in it.
import test from 'node:test';
import assert from 'node:assert/strict';
import { looseMe } from '../../../src/app/me/loose.js';
import { HEARD, createNights, heardOn, nightOf, tonightAt } from '../nights.js';
import { bar as town } from './barTown.mjs';

const room = { id: 'a-table', vary: [{ id: 'loud', title: 'A full house' }, { id: 'other', title: 'Another evening. They have other things to talk about', evening: true }, { id: 'third', title: 'A third one', evening: true }] };
const one = { id: 'one-evening', vary: [{ id: 'loud', title: 'A full house' }] };
let clock = 0;
const heard = (night, more = {}) => ({ at: ++clock, night, far: true, notes: [], lines: [`something on ${night ?? 'the first'}`], ...more });

test('whoever comes back finds the evening they do not know yet, and when they know all of them the one that is longest ago', () => {
  const first = tonightAt(room), second = tonightAt(room, [heard(null)]), third = tonightAt(room, [heard('other'), heard(null)]);
  assert.deepEqual([first.night, first.vary, first.known, first.line], [null, [], [], ''], 'nobody is told on the first evening that it is one of several');
  assert.deepEqual([second.night, second.vary, second.known, second.line], ['other', ['other'], ['something on the first'], 'Another evening than last time.']);
  assert.equal(third.night, 'third');
  const all = [heard('third'), heard('other'), heard(null)];
  assert.deepEqual([tonightAt(room, all).night, tonightAt(room, all).line], [null, 'You know this evening. They do not.']);
  assert.equal(tonightAt(room, [heard(null), ...all]).night, 'other');
  assert.deepEqual([tonightAt(one, [heard(null)]).night, tonightAt(one, [heard(null)]).line], [null, 'You know this evening. They do not.'], 'a room with one evening has only that');
  for (const { line } of [second, tonightAt(room, all), tonightAt(room, [heard(null, { far: false })])]) assert.ok(line.length <= 43, `“${line}” stands whole beside the chair`);
});

test('an evening that was left early comes again from its beginning, as often as it takes', () => {
  const left = heard(null, { far: false });
  assert.deepEqual([tonightAt(room, [left]).night, tonightAt(room, [left]).line], [null, 'You left early last time. It begins again.']);
  assert.equal(tonightAt(room, [heard('other', { far: false }), heard(null)]).night, 'other');
  assert.deepEqual(tonightAt(room, [left]).known, ['something on the first'], 'but in other words, where there are some');
});

test('what came out is known on the evenings after the first one, until the first one comes again', () => {
  const told = heard(null, { notes: ['star-is-out'] }), then = heard('other', { notes: ['dog-is-out'] });
  assert.deepEqual(tonightAt(room, [told]).notes, ['star-is-out']);
  assert.deepEqual(tonightAt(room, [then, told]).notes, ['dog-is-out', 'star-is-out']);
  assert.deepEqual(tonightAt(room, [heard('third'), then, told]).notes, [], 'whoever hears the first evening again meets people to whom nothing has happened yet');
  assert.deepEqual(tonightAt(room, [heard('third'), heard('other', { far: false, notes: ['half-a-dog'] }), told]).notes, ['star-is-out'], 'and an evening that begins again knows nothing of its own first half');
  assert.deepEqual(tonightAt(room, [heard('other', { notes: ['dog-is-out'] })]).notes, [], 'as long as the first one was never heard there is nothing to know');
});

test('which of its evenings was played says the room, whatever else was different', () => {
  assert.deepEqual([nightOf(room, ['loud']), nightOf(room, ['loud', 'other']), nightOf(room), nightOf(one, ['loud'])], [null, 'other', null, null]);
});

test('a note for each room, of three evenings at most; told twice it is kept once, and it can be taken out', async () => {
  const me = await looseMe(), nights = createNights(me), names = () => me.all('note').map(({ id }) => id), days = () => nights.of(room.id).map(({ at }) => at);
  assert.deepEqual([nights.of(room.id), nights.tonight(room).night], [[], null]);
  for (const at of [10, 20, 30, 40]) nights.keep(room, { ...heard(null), at });
  assert.deepEqual(days(), [40, 30, 20]);
  nights.keep(room, { ...heard('other'), at: 40, lines: ['a', 'b'] });
  assert.deepEqual([days(), nights.of(room.id)[0].lines], [[40, 30, 20], ['a', 'b']], 'the last telling counts');
  nights.keep(one, heard(null, { lines: [] }));
  assert.deepEqual(names(), [`${HEARD}a-table`], 'where nobody has said anything there is nothing to remember');
  nights.keep(one, { ...heard(null), at: 5 });
  nights.forget(room.id, 30); nights.forget(room.id, 999);
  assert.deepEqual(days(), [40, 20]);
  nights.forget(one.id, 5);
  assert.deepEqual(names(), [`${HEARD}a-table`], 'the note goes with its last evening');
  me.put('note', { text: 'stays' }, { source: 'you', id: 'somebody-elses' });
  nights.clear();
  assert.deepEqual(names(), ['somebody-elses']);
  me.put('note', { evenings: 'nonsense' }, { source: 'practice', id: `${HEARD}a-table` });
  assert.deepEqual([nights.of(room.id), nights.tonight(room).line], [[], ''], 'a note that is none is an empty one');
});

test('at the round table: the first evening, left early and again; then another one, on which little is said that was heard before', async () => {
  const me = await looseMe(), words = 'We had one like that at home. My mother sold it.', line = (it) => it.city.uses.asks(it.evening.talk?.play)?.line ?? null;
  const visit = async (seed, until) => { const it = await town({ me, seed }); it.comesIn(); const says = line(it), { vary } = it.evening.tonight; it.sitsDown(); it.says(words); until(it); it.getsUp(); it.goesOut(); return { it, says, vary, lines: it.said.map(({ text }) => text) }; };
  const early = await visit('night-1', (it) => it.run(60)), whole = (it) => { while (it.now.t < 1500 && !it.evening.spent) it.run(1); };
  const first = await visit('night-2', whole), second = await visit('night-3', whole);
  assert.deepEqual([early.vary, first.vary, second.vary], [[], [], ['another-evening']]);
  assert.ok([first, second].every(({ says }) => says === null || /^Guess: /.test(says) || /again\.$|than last time\.$/.test(says)), `${first.says} | ${second.says}`);
  const known = new Set([...early.lines, ...first.lines]), twice = second.lines.filter((text) => text.split(' ').length > 3 && known.has(text));
  assert.ok(second.lines.length > 90 && twice.length < second.lines.length / 5, `${twice.length} of ${second.lines.length} lines were heard before`);
  const note = me.all('note').find(({ id }) => id.startsWith(HEARD)).value;
  assert.deepEqual(note.evenings.map(({ night, far }) => [night, far]), [['another-evening', true], [null, true], [null, false]]);
  assert.ok(!JSON.stringify(note).includes('My mother'), 'there is no word of the visitor in it');
  assert.ok(note.evenings[1].notes.length > 0 && note.evenings[1].notes.every((id) => second.it.evening.tonight.notes.includes(id)), 'and what came out on the first evening is known on the second');
});

test('what is remembered of an evening is what the others said, as it stands in the files, and what came out there', async () => {
  const it = await town({ seed: 'night-4' });
  it.comesIn(); it.sitsDown(); it.says('I like how this place sounds.'); it.run(30);
  const of = (more) => heardOn({ at: 1, room: { id: 'x', vary: [] }, talks: [{ play: it.evening.talk.play }], ...more }), { lines, far, notes } = of();
  assert.ok(lines.length > 3 && !lines.includes('I like how this place sounds.') && new Set(lines).size === lines.length);
  assert.deepEqual([far, notes], [false, []], 'nobody has got far after half a minute');
});
