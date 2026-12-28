// Talks by appointment, from the desk at home to the sheet afterwards: who is asked in, where the visitor is taken, what is kept of it, and what the four at the round table do meanwhile.
// Without a picture, in the town of barTown.mjs. How such a talk goes by itself is tested in tests/appointment.test.mjs.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { looseMe } from '../../../src/app/me/loose.js';
import * as small from '../../../tests/sim/smallRoom.mjs';
import { WRITTEN } from '../shelf.js';
import { bar } from './barTown.mjs';
import { calm, kit, nodes, words } from './help.mjs';
import { aKey } from './rooms.mjs';

const DARK = 3.4, FAR = 3; // seconds that it is dark; metres after which somebody has left a table
const aDate = { ...aKey, id: 'a-date', title: 'A date with Nell', place: { set: 'bar', hour: 20 }, you: { seated: true, task: 'Ask her for a key.' }, parts: [{ webs: ['the-key'], begins: 'the-key', seconds: 200 }] };
const aCall = { ...aDate, id: 'a-call', title: 'A call with Nell', place: { set: 'office', hour: 10 } };

/** The town with these rooms, which somebody has written for themselves. @param {object[]} rooms  care: written for something that hurt */
async function town(rooms, { me = null, seed = 'visit-1' } = {}) {
  const mine = me ?? await looseMe();
  for (const { care, ...room } of rooms) mine.put('note', { room, webs: [small.theKey], lives: [small.nell], ...(care ? { care } : {}) }, { source: 'you', id: `${WRITTEN}${room.id}` });
  const it = await bar({ me: mine, seed });
  await calm();
  const desk = it.part.pages.pages.get('rooms'), drawn = () => desk.draw(kit());
  return Object.assign(it, {
    desk, text: () => words(drawn()), links: () => nodes(drawn(), 'link').map(({ args }) => args[0]), click: (text) => nodes(drawn(), 'link').find(({ args }) => args[0] === text).args[1](),
    /** Walks away from the table. */
    async leaves() { it.getsUp(); it.walker.position.x += FAR; await it.passes(3); },
    names: () => [...new Set(it.said.map(({ name }) => name))],
  });
}

test('what is chosen at the desk is played at the small table; the four talk on without a word that one hears, and afterwards the sheet lies there', async () => {
  const it = await town([aDate]);
  it.desk.act.choose('a-date');
  assert.deepEqual(it.links().filter((text) => /^Begin/.test(text)), ['Begin in the town', 'Begin as text']);
  assert.equal(await it.click('Begin in the town'), true);
  assert.deepEqual([it.now.house, it.now.seat, it.tables.appointment.isHeld], ['bar', 'two-1', false]);
  await it.passes(DARK + 6);
  assert.deepEqual([it.darks, it.names(), it.tables.runs, it.evening.runs], [['Eight o’clock in the evening.', null], ['Nell'], true, false]);
  assert.equal(it.says('I would like a key of my own.').ok, true);
  await it.passes(12);
  assert.ok(it.said.length > 1 && it.names().every((name) => name === 'Nell'), `she answers, and nobody else is heard: ${JSON.stringify(it.said)}`);
  assert.equal(it.line(), null, 'nobody lays a sheet between people who talk');
  await it.leaves();
  assert.deepEqual([it.line()?.title, it.tables.appointment.active], ['Your sheet from this talk', false]);
  const [{ value }] = it.evenings();
  assert.deepEqual([value.room, value.table ?? null, value.from], ['a-date', null, null]);
  it.press();
  assert.match(it.card().text, /I would like a key of my own/);
});

test('from the sheet the visitor goes back to a moment of it: she sits there again, and it is a second try at the same evening', async () => {
  const it = await town([aDate]);
  it.desk.act.choose('a-date'); await it.click('Begin in the town'); await it.passes(DARK + 6);
  it.says('I would like a key of my own.'); await it.passes(12); it.says('Because I come at six, and nobody is there.'); await it.passes(12); await it.leaves();
  const [first] = it.evenings();
  it.now.house = null; it.walker.position.set(0, 0, 5); await it.passes(1);
  it.part.read(first.id); it.follow('Go on');
  it.follow('Say it now');
  await it.passes(DARK + 3);
  assert.deepEqual([it.now.seat, it.darks.slice(-2), it.city.opened, it.tables.runs], ['two-1', ['Once more.', null], 'talk', true], 'whoever wants to say it now finds the field open');
  it.says('I have asked three times.'); await it.passes(10); await it.leaves();
  const second = it.evenings().find(({ id }) => id !== first.id);
  assert.equal(second?.value.from.episode, first.id);
});

test('what was guessed on the page is kept with the talk, and beside the chair nothing is asked again', async () => {
  const it = await town([{ ...aDate, guess: [{ count: 'questions', ask: 'How many questions will you ask her?' }] }]);
  it.desk.act.choose('a-date'); assert.match(it.text(), /How many questions will you ask her/);
  it.desk.act.guess('4'); await it.click('Begin in the town'); await it.passes(DARK + 6); it.says('Is it far? Who has the other one?'); await it.passes(10); await it.leaves();
  const [{ value }] = it.evenings();
  assert.deepEqual([value.guessed.map(({ count, said }) => [count, said]), value.asked], [[['questions', 4]], true]);
});

test('a room for something that hurt keeps its care: nothing is guessed, and the evening says so', async () => {
  const it = await town([{ ...aDate, care: true }]);
  it.desk.act.choose('a-date'); await it.click('Begin in the town');
  assert.deepEqual(it.tables.appointment.plan.room.moments, []);
  await it.passes(DARK + 6); it.says('I would like a key of my own.'); await it.passes(10); await it.leaves();
  const [{ value }] = it.evenings();
  assert.deepEqual([value.wrote.care, value.guessed, value.asked], [true, [], false]);
});

test('nobody is offered the second talk before the first: what follows another room comes after it, until the visitor has been there', async () => {
  const second = { ...aCall, id: 'a-call-later', title: 'The one after it' }, first = { ...aCall, id: 'b-call', title: 'The one before it', after: { room: 'a-call-later', says: 'Four days later' } };
  const it = await town([first, second]), offered = () => it.city.uses.talks('set').map(({ id }) => id).filter((id) => /call/.test(id));
  assert.deepEqual(offered(), ['b-call', 'a-call-later']);
  assert.equal(await it.city.uses.meets('b-call'), true);
  await it.passes(DARK + 6); it.says('Good morning.'); await it.passes(8); await it.leaves();
  assert.deepEqual(offered(), ['a-call-later', 'b-call']);
});

test('the talks that the town has written stand there too: two dates at the small table, and on the slate the first call before the new team, and the new team before more money', async () => {
  const it = await town([]), of = (house) => it.city.uses.talks(house).map(({ id }) => id), slate = of('set');
  assert.deepEqual(of('bar').toSorted(), ['a-first-date', 'a-first-date-with-ruben', 'a-weekday-at-ines'], 'which of them are for two the table itself knows (src/town/main.js)');
  assert.deepEqual([...slate].sort(), ['a-new-team', 'more-money', 'one-company', 'something-to-tell', 'who-opens-on-saturday']);
  assert.deepEqual(slate.filter((id) => ['a-new-team', 'more-money', 'one-company'].includes(id)), ['one-company', 'a-new-team', 'more-money']);
});
test('beside a table for two and on the slate stand the talks that can be had there, the one that was played least first; nothing about the visitor goes in', async () => {
  const it = await town([{ ...aDate, id: 'another-date', title: 'Another date' }, aDate, aCall]), own = ['a-date', 'another-date', 'a-call'], of = (house) => it.city.uses.talks(house).map(({ id }) => id).filter((id) => own.includes(id)), dates = () => of('bar').filter((id) => /date/.test(id));
  assert.deepEqual([dates(), of('set')], [['a-date', 'another-date'], ['a-call']]);
  assert.equal(await it.city.uses.meets('a-date'), true);
  const { card, guessed, asked, care } = it.tables.appointment.plan;
  assert.deepEqual([{ ...card }, [...guessed], asked, care], [{}, [], false, false]);
  assert.equal(it.tables.appointment.plan.story, aDate.about, 'what they would have read at the desk stands in the dark');
  await it.passes(1); assert.equal(it.tables.introduces, true); assert.equal(it.tables.goOn(), true);
  await it.passes(DARK + 6); it.says('I would like a key of my own.'); await it.passes(10); await it.leaves();
  assert.deepEqual(dates(), ['another-date', 'a-date']);
  assert.equal(await it.city.uses.meets('a-call'), true);
  assert.deepEqual([it.now.house, it.now.seat], ['set', 'you'], 'whoever has an office is seen in the set house');
  await it.passes(DARK + 6);
  assert.equal(it.darks.at(-2), 'Ten o’clock in the morning.');
});

test('the evening at the round table can be chosen at the desk as well: it begins anew as it was chosen', async () => {
  const it = await town([]);
  it.comesIn(); it.sitsDown(); it.run(20); it.says('I like the rain.'); it.run(10); it.goesOut();
  const round = { room: it.tables.evening.place.room }, seat = round.room.seats.find(({ id }) => id === 'round-5');
  assert.ok(it.tables.company(round.room, seat).asks, 'at the door something may be asked');
  it.desk.act.choose('a-weekday-at-ines'); it.desk.act.different('late');
  const before = it.evening.first;
  assert.equal(await it.click('Begin in the town'), true);
  await it.passes(4);
  assert.deepEqual([it.now.seat, it.evening.tonight.vary, it.evening.first !== before], ['round-5', ['late'], true]);
  assert.equal(it.tables.company(round.room, seat).asks, null, 'and here it has been asked already');
});

test('one table at a time has the visitor: a stop at the small one stops nobody else, and after a sign of danger it is quiet at both', async () => {
  const it = await town([aDate]);
  it.comesIn(); it.sitsDown(); it.run(12);
  assert.equal(await it.city.uses.meets('a-date'), true);
  await it.passes(DARK + 6);
  it.says('Please stop.');
  assert.deepEqual([it.tables.stopped, it.evening.stopped, it.told], [true, false, ['stop']]);
  assert.equal(it.tables.goOn(), true); await it.passes(6);
  it.says('I want to kill myself.'); await it.passes(1);
  assert.deepEqual(it.told, ['stop', 'danger']);
  const { length } = it.said;
  await it.leaves(); it.sitsDown(); await it.passes(20);
  assert.equal(it.said.length, length, 'nobody goes on as if nothing had happened');
  // The other way round: whoever waits at the small table waits no longer.
  const other = await town([aDate], { seed: 'visit-2' });
  await other.city.uses.meets('a-date'); other.now.seat = null; other.sitsDown(); await other.passes(8);
  assert.deepEqual([other.tables.appointment.active, other.tables.appointment.isHeld], [true, false]);
  other.says('I want to kill myself.');
  assert.deepEqual([other.told.at(-1), other.tables.appointment.active], ['danger', false]);
});
