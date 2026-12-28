// A talk by appointment in the town, without a picture: who sits there when it is light again, what stands in the dark, what getting up means, and what is told of it.
// The people and their subjects are those of the engine's own tests; what they say is decided in sim/ and tested there.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three/webgpu';
import { library as town } from '../sim/content/library.js';
import { VISITOR } from '../sim/table.js';
import { FLOOR, SEATS, TABLES } from '../src/town/rooms/bar/plan.js';
import { createAppointment, hourOf, isHeldHere } from '../src/town/evening/appointment.js';
import * as small from './sim/smallRoom.mjs';

const STEP = 1 / 30, DARK = 3.4;
const room = (more) => ({ format: 'room/1', title: 'A talk', about: 'Two people.', invented: true, language: 'en', no: 'stands', you: { seated: true }, ...more });
const date = room({ id: 'a-date', place: { set: 'bar', hour: 20 }, people: ['nell'], cast: { 'the-evening': { other: 'nell' } }, parts: [{ webs: ['the-evening'], begins: 'the-evening', seconds: 60 }] });
const call = room({ id: 'a-call', place: { set: 'office', hour: 10.5 }, people: ['nell', 'arno'], cast: { 'the-clock': { owner: 'nell', hand: 'arno' }, 'the-stove': { boss: 'nell', hand: 'arno' } },
  parts: [{ webs: ['the-clock'], begins: 'the-clock', people: ['nell'], seconds: 40 }, { webs: ['the-stove'], begins: 'the-stove', people: ['arno'], seconds: 40, cut: { text: 'Four days later.', hour: 14.5, empty: true } }] });
const team = room({ id: 'a-team', place: { set: 'meeting', hour: 9 }, you: {}, people: ['nell', 'arno'], cast: { 'the-stove': { boss: 'nell', hand: 'arno' } }, parts: [{ webs: ['the-stove'], begins: 'the-stove', seconds: 60 }] });
const library = { ...town, lives: { ...town.lives, ...small.library.lives }, webs: { ...town.webs, ...small.library.webs }, rooms: { 'a-date': date, 'a-call': call, 'a-team': team } };

const chair = (id, x, z, table) => ({ id, table, kind: 'chair', x, y: 0, z, ry: 0 });
const ROOMS = {
  bar: { seats: SEATS, tables: TABLES }, office: { seats: [chair('you', 0, 1, 'desk'), chair('host', 0, -1, 'desk'), chair('third', 1, -1, 'desk')], tables: [{ id: 'desk', x: 0, z: 0 }] },
  meeting: { seats: [chair('you', 0, 1, 'table'), chair('across', 0, -1, 'table'), chair('across-left', -1, -1, 'table')], tables: [{ id: 'table', x: 0, z: 0 }] },
};

/** The town in numbers. People only write down what they are told, and the visitor sits where the test says. @param {object} [o]  whatever `createAppointment` takes besides; comes: does the visitor get as far as the chair? */
function visit({ comes = true, fails = false, ...more } = {}) {
  const now = { t: 0, seat: null, here: null }, said = [], ends = [], told = [], darks = [], stories = [], kept = [], asked = [], sat = [], empty = { times: 0 }, walker = { position: new Vector3(9, 0, 9), speed: 0, busy: false };
  const chairOf = (id) => now.here.seats.find((one) => one.id === id), sits = (id) => { now.seat = id; const { x, z } = chairOf(id); walker.position.set(x, FLOOR, z + 0.7); };
  const places = {
    get seat() { return now.seat && { to: chairOf(now.seat), room: now.here }; }, expect: async (people) => { asked.push(people.map(({ id }) => id)); },
    async enter({ set, people, beside }) {
      assert.ok(beside && !people.length, 'whoever sits at another table stays there, and the chairs are empty when the visitor comes');
      now.here = ROOMS[set];
      const place = {
        house: set === 'bar' ? 'bar' : 'set', room: now.here, seats: now.here.seats, people: new Map(), gone: false, hear() {},
        async change(others) {
          assert.equal(now.dark, true, 'nobody comes or goes while it is light');
          await null;
          if (fails) throw new Error('There is no chair left.');
          place.people = new Map(others.map((one) => [one.id, { ...one, mouth: 0, on: null, head: () => new Vector3(), speak(v) { this.mouth = v === true ? 1 : v; }, look(on) { this.on = on; }, show() {}, play() {} }]));
          sat.push(others.map(({ id, seat }) => `${id} on ${seat}`).join(', '));
        },
        you: { async sit() { if (comes) sits(mine.it.plan.where.yours); return comes; } }, leave() { place.gone = true; },
      };
      return (mine.place = place);
    },
  };
  const slips = { say: (line) => said.push({ ...line, t: now.t }), clear() {}, update(_dt, people) { mine.shown = people; } };
  const mine = { now, said, ends, told, darks, stories, kept, asked, sat, empty, walker, places };
  mine.it = createAppointment({
    places, looks: { nell: { top: '#55211e' }, 'somebody-35': { top: '#222222' } }, slips, walker, house: () => (now.away ? null : mine.place.house), reads: () => true, seed: 'test', ended: (sign) => ends.push(sign), listeners: (who) => told.push(who),
    finished: (o) => kept.push(o), dark: (text, story) => { now.dark = Boolean(text); darks.push(text); if (story) stories.push(story); }, empty: () => { assert.ok(now.dark); empty.times++; }, ...more,
  });
  return Object.assign(mine, {
    /** Time goes by, and whatever takes a moment has it. */
    async run(seconds, each) { for (const end = now.t + seconds; now.t < end;) { now.t += STEP; mine.it.update(STEP); await null; await null; await null; await null; await null; if (each?.() === true) return true; } return false; },
    until: (ask, most = 200) => mine.run(most, ask),
    sits, getsUp() { now.seat = null; }, goes() { now.seat = null; walker.position.set(20, 0, 20); },
    lines: () => said.filter(({ words }) => words).map(({ text }) => text),
  });
}

test('the visitor sits down, it gets dark with the hour, and when it is light again somebody sits there and begins', async () => {
  const bar = visit();
  assert.equal(await bar.it.make({ room: date, library }), true);
  assert.deepEqual([bar.asked, bar.sat, bar.it.isHeld], [[['nell']], [], false], 'she is asked for early, and nobody sits there yet');
  assert.equal(bar.it.awaits(ROOMS.bar, 'two-1'), 'with Nell');
  assert.deepEqual([bar.it.awaits(ROOMS.bar, 'two-2'), bar.it.keeps(ROOMS.bar, 'two-2'), bar.it.keeps(ROOMS.bar, 'round-1')], [null, true, false], 'her own chair is kept for her');
  await bar.run(1);
  assert.deepEqual([bar.darks, bar.sat, bar.it.runs], [['Eight o’clock in the evening.'], ['nell on two-2'], true]);
  await bar.run(DARK - 0.9);
  assert.equal(bar.now.dark, false);
  assert.equal(bar.lines().length, 0, 'one looks at somebody before one listens to them');
  await bar.run(2);
  assert.deepEqual(bar.lines(), ['I am always early. It is a disease.']);
  assert.deepEqual([bar.said[0].name, bar.said[0].cloth], ['Nell', '#55211e']);
  assert.deepEqual(bar.told, [{ to: '' }], 'and the field to write in is there');
});

test('whoever has read nothing about the talk finds it in the dark: there is time to read it, and whoever has read it begins at once', async () => {
  const story = 'A small flat beside the station. Nell has had the key to it for nine years, and you have come to ask her for one of your own.', bar = visit();
  await bar.it.make({ room: date, library, story });
  await bar.run(1);
  assert.deepEqual([bar.darks, bar.stories, bar.sat, bar.it.introduces], [['Eight o’clock in the evening.'], [story], ['nell on two-2'], true]);
  await bar.run(DARK);
  assert.equal(bar.now.dark, true, 'so many words take longer than the hour');
  assert.ok(await bar.until(() => !bar.now.dark, 8));
  assert.ok(bar.now.t > 9 && !bar.it.introduces, 'nobody is hurried');
  await bar.run(3);
  assert.equal(bar.lines().length, 1);
  bar.goes(); await bar.run(4);
  assert.ok(bar.kept.length && bar.kept.every((one) => !('story' in one)), 'on their sheet stands what was said');

  const quick = visit();
  await quick.it.make({ room: date, library, story });
  await quick.run(STEP * 3);
  assert.deepEqual([quick.sat, quick.it.goOn(), quick.it.introduces], [[], true, false]);
  await quick.run(1);
  assert.deepEqual([quick.sat, quick.now.dark], [['nell on two-2'], false], 'also when nobody had come yet');
  const plain = visit();
  await plain.it.make({ room: date, library });
  await plain.run(1);
  assert.deepEqual([plain.it.introduces, plain.it.goOn(), plain.stories], [false, false, []]);
  await plain.run(1);
  assert.equal(plain.now.dark, true, 'without anything to read it is dark as long as ever');
});

test('what the visitor says is answered, and after the last words it gets dark once more: then they sit there alone, and what was said is told', async () => {
  const bar = visit();
  await bar.it.make({ room: date, library, card: { name: 'You' }, guessed: ['nine'] });
  await bar.run(12);
  bar.it.writes(true);
  assert.deepEqual([bar.it.say('Hello. Have you been here before?').ok, bar.it.say('It is a nice evening.').ok], [true, true]);
  assert.ok(await bar.until(() => bar.it.spent), 'it comes to an end by itself');
  assert.deepEqual([bar.darks.at(-1), bar.sat.at(-1)], ['A while later.', '']);
  await bar.run(DARK);
  assert.deepEqual([bar.darks.at(-1), bar.it.runs, bar.it.stopped, bar.told.at(-1), bar.place.people.size], [null, false, false, null, 0]);
  const [last] = bar.kept;
  assert.deepEqual([bar.kept.length, last.follows, last.table, last.room, last.library === library, last.card.name, last.guessed[0]], [1, false, null, date, true, 'You', 'nine'], 'whatever was said about it at the door comes back with it');
  assert.equal(last.play.events.filter(({ who, kind }) => who === VISITOR && kind === 'line').length, 2);
  assert.equal(bar.it.say('Hello?').ok, false, 'nobody is there to hear it');
  bar.getsUp();
  await bar.run(0.1);
  assert.deepEqual([bar.it.active, bar.place.gone, bar.kept.length], [false, true, 1]);
});

test('between two parts it is dark with the words of the room, somebody else comes in, the other tables go home, and the second part knows what the first one was', async () => {
  const set = visit();
  await set.it.make({ room: call, library });
  await set.run(DARK + 1);
  assert.deepEqual([set.darks[0], set.sat], ['Half past ten in the morning.', ['nell on host']]);
  assert.ok(await set.until(() => set.it.part === 1));
  assert.deepEqual([set.darks.at(-1), set.sat.at(-1), set.empty.times], ['Four days later.', 'arno on host', 1], 'whoever comes later may have the same chair');
  assert.deepEqual([set.kept.length, set.kept[0].follows], [1, true]);
  await set.run(DARK + 6);
  assert.equal(set.said.at(-1).name, 'Arno');
  assert.equal(set.said.at(-1).cloth, '#222222', 'whoever has no face in the town borrows one');
  set.it.say('Why not open a window?');
  assert.ok(await set.until(() => set.it.spent));
  assert.deepEqual([set.kept.length, set.kept[1].follows, set.kept[1].earlier.length, set.kept[1].earlier[0].play === set.kept[0].play], [2, false, 1, true]);
});

test('at their table no other chair is offered, and whoever still sits there is taken nowhere to go back to a moment', async () => {
  const set = visit();
  await set.it.make({ room: call, library });
  assert.deepEqual(['you', 'host', 'third'].map((id) => set.it.keeps(ROOMS.office, id)), [false, true, true]);
  assert.ok(await set.until(() => set.it.spent));
  assert.deepEqual(['you', 'host', 'third'].map((id) => set.it.keeps(ROOMS.office, id)), [false, false, false], 'once they have gone every chair is free');
  const [{ play, opening, earlier }] = set.kept.slice(-1), back = set.it.again({ opening, from: play.record().inputs.slice(0, 3), earlier, cast: { room: call, library } }, () => assert.fail('the visitor sits there already'));
  await set.run(DARK + 0.5);
  assert.equal(await back, true);
});

test('two people have two chairs, and the visitor is not asked anything before they sit there', async () => {
  const set = visit();
  await set.it.make({ room: team, library });
  assert.equal(set.it.awaits(ROOMS.meeting, 'you'), 'with Nell and Arno');
  await set.run(DARK + 12);
  assert.deepEqual(set.sat, ['nell on across, arno on across-left']);
  assert.ok(set.lines().length > 1 && set.it.talk.here);
});

test('whoever gets up beside their chair may sit down again; whoever walks away has left, and their sheet lies there', async () => {
  const bar = visit();
  await bar.it.make({ room: date, library });
  await bar.run(12);
  bar.it.say('Hello.');
  await bar.run(6);
  bar.getsUp();
  await bar.run(3);
  assert.deepEqual([bar.kept.length, bar.kept[0].follows, bar.it.active, bar.it.isHeld, bar.told.at(-1)], [1, true, true, true, null], 'a sheet between two people who still talk would be in the way');
  assert.equal(bar.it.awaits(ROOMS.bar, 'two-1'), 'with Nell');
  bar.sits('two-1');
  await bar.run(1);
  assert.deepEqual([bar.it.runs, bar.told.at(-1)], [true, { to: '' }]);
  bar.goes();
  await bar.run(0.1);
  assert.deepEqual([bar.kept.at(-1).follows, bar.kept.at(-1).play.talk.you.at], [false, 'away']);
  assert.ok(await bar.until(() => !bar.it.active, 30), 'and after a while nobody waits for them any more');
  assert.equal(bar.place.gone, true);
});

test('stop ends it at once, “Go on” lets them speak again; whoever walks away then has left', async () => {
  const bar = visit();
  await bar.it.make({ room: date, library });
  await bar.run(12);
  bar.it.say('Hello.');
  await bar.run(1);
  assert.deepEqual([bar.it.say('Please stop.').text, bar.ends, bar.it.stopped, bar.it.runs], ['', ['stop'], true, false]);
  const lines = bar.lines().length;
  await bar.run(20);
  assert.equal(bar.lines().length, lines, 'nobody says another word');
  assert.equal(bar.it.say('Hello?').ok, false);
  assert.equal(bar.it.goOn(), true);
  await bar.run(0.1);
  assert.deepEqual([bar.it.stopped, bar.told.at(-1)], [false, { to: '' }]);
  assert.ok(await bar.until(() => bar.lines().length > lines, 40));
  bar.it.say('Please stop.');
  bar.goes();
  await bar.run(0.1);
  assert.deepEqual([bar.it.active, bar.place.gone, bar.kept.at(-1).follows], [false, true, false]);
  assert.ok(bar.kept.at(-1).play.events.every(({ text }) => text !== 'Please stop.'), 'what was said to nobody there stands nowhere');
});

test('a sign of danger ends it for good: the numbers once more, and nothing of it is told', async () => {
  const bar = visit();
  await bar.it.make({ room: date, library });
  await bar.run(12);
  assert.equal(bar.it.say('I want to kill myself.').text, '');
  bar.it.say('Hello?');
  await bar.run(10);
  assert.deepEqual([bar.ends, bar.kept, bar.it.stopped, bar.it.goOn()], [['danger', 'danger'], [], false, false]);
  bar.it.keep(); bar.getsUp(); await bar.run(1); bar.goes(); await bar.run(1);
  assert.deepEqual([bar.kept, bar.it.active], [[], false]);
});

test('whoever stops on the way finds the free chair waiting, and meanwhile nothing else is held up', async () => {
  const bar = visit({ comes: false });
  assert.equal(await bar.it.make({ room: date, library }), false);
  await bar.run(5);
  assert.deepEqual([bar.it.active, bar.it.isHeld, bar.darks, bar.shown], [true, false, [], undefined], 'the slips are left to the round table');
  bar.sits('two-1');
  await bar.run(DARK + 3);
  assert.deepEqual([bar.sat, bar.lines().length], [['nell on two-2'], 1]);
  const other = visit();
  assert.equal(await other.it.make({ room: date, library }, async () => false), false, 'whoever has gone somewhere else before they came to the house is not led there');
  assert.equal(other.now.seat, null);
});

test('when somebody else asks for the chairs nothing more is said; when nobody can come the visitor hears of it and it is light', async () => {
  const bar = visit();
  await bar.it.make({ room: date, library });
  await bar.run(12);
  bar.place.gone = true;
  await bar.run(0.1);
  assert.deepEqual([bar.it.active, bar.told.at(-1)], [false, null]);
  const none = visit({ fails: true }), { warn } = console;
  console.warn = () => {};
  try { await none.it.make({ room: date, library }); await none.run(DARK + 1); } finally { console.warn = warn; }
  assert.deepEqual([none.ends, none.it.active, none.now.dark], [['nobody'], false, false]);
});

test('a talk can be told as far as it is while it goes on', async () => {
  const bar = visit();
  bar.it.keep();
  await bar.it.make({ room: date, library });
  bar.it.keep();
  assert.deepEqual(bar.kept, []);
  await bar.run(12);
  bar.it.keep();
  assert.deepEqual([bar.kept.length, bar.kept[0].follows, bar.it.runs], [1, true, true]);
});

test('back to an earlier moment: once the visitor sits there it gets dark, the last words are said once more, and the evening goes on from there with its mark', async () => {
  const set = visit();
  await set.it.make({ room: call, library });
  assert.ok(await set.until(() => set.it.part === 1));
  await set.run(DARK + 8);
  set.it.say('Why not open a window?');
  assert.ok(await set.until(() => set.it.spent));
  const [{ play, opening, earlier }] = set.kept.slice(-1), from = play.record().inputs.slice(0, 3);
  set.goes();
  await set.run(1);
  assert.equal(set.it.active, false);
  const back = set.it.again({ opening, from, mark: 'here', earlier, cast: { room: call, library, vary: [] } });
  await set.run(DARK + 0.5);
  assert.equal(await back, true);
  assert.deepEqual([set.darks.slice(-2), set.sat.at(-1), set.it.part, set.it.talk.mark], [['Once more.', null], 'arno on host', 1, 'here']);
  assert.ok(set.lines().at(-1), 'there is something to answer to');
  set.it.say('Nothing.');
  assert.ok(await set.until(() => set.it.spent));
  assert.deepEqual([set.kept.at(-1).mark, set.kept.at(-1).earlier.length], ['here', 1]);
});

test('which rooms the town can hold, and what stands in the dark before the first word', () => {
  assert.deepEqual([isHeldHere(date, library), isHeldHere(team, library), isHeldHere({ ...date, place: { set: 'station' } }, library), isHeldHere({ ...date, people: ['nell', 'arno'] }, library)], [true, true, false, false], 'the small table in the bar has two chairs');
  assert.equal(isHeldHere({ ...date, vary: [{ id: 'elsewhere', set: { 'place.set': 'station' } }] }, library, ['elsewhere']), false);
  assert.deepEqual([20, 20.5, 10.25, 14.8, 12, 0.02, 23.99, 18].map(hourOf), ['Eight o’clock in the evening.', 'Half past eight in the evening.', 'A quarter past ten in the morning.', 'A quarter to three in the afternoon.', 'Twelve o’clock in the afternoon.', 'Twelve o’clock in the morning.', 'Twelve o’clock in the morning.', 'Six o’clock in the evening.']);
});
