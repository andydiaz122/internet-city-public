// The whole way without a picture: somebody comes into the bar, sits down, says four things, gets up and reads their sheet. They write on it, go back to the moment,
// say it another way, find both in their vault, and take it out again. The evening is the real one (src/town/evening.js), and so is the part that lays the sheet there.
import test from 'node:test';
import assert from 'node:assert/strict';
import { library } from '../../../sim/content/library.js';
import { drained } from '../../../sim/crowd/run.js';
import { again, wentOn, yoursOf } from '../../../sim/episode.js';
import { goesOn } from '../../../sim/room.js';
import { VISITOR } from '../../../sim/table.js';
import { ROUND } from '../../../src/town/rooms/bar/plan.js';
import { random } from '../../../src/geometry/random.js';
import { createDoor } from '../sheet/door.js';
import { backTo, eveningOf } from '../sheet/keep.js';
import { hasLuck, luckIn } from '../sheet/luck.js';
import { openSheet } from '../sheet/page.js';
import { bar, DOOR, YOURS } from './barTown.mjs';

const breathe = () => new Promise((ok) => { setImmediate(ok); });

const REMARKS = ['I like how this place sounds.', 'We had one like that at home. My mother sold it.', 'What does the hotel want with it?', 'I think you should keep it.'];

test('from the chair to the sheet, back to the moment, and out of the vault', async () => {
  const it = await bar();
  it.comesIn();
  it.sitsDown();
  assert.equal(it.line(), null, 'as long as somebody sits there no sheet lies in the way');
  for (const text of REMARKS) { it.says(text); it.run(14); }
  it.getsUp();
  await breathe();

  // There is one line and one key, and nothing has jumped into the picture.
  assert.deepEqual(it.line(), { verb: 'Read', title: 'Your sheet from tonight' });
  assert.equal(it.city.lying, null);
  assert.equal(it.evenings().length, 1);
  const { value, source, id } = it.evenings()[0];
  assert.equal(source, 'practice');
  assert.deepEqual([value.format, value.room, value.first, value.from], ['episode/1', 'a-weekday-at-ines', true, null]);

  // Before anything else the visitor is asked what they had wanted to say.
  it.press();
  assert.equal(it.line(), null, 'once it is read the line is gone');
  const { sheet } = value, before = it.card();
  assert.ok(sheet.lines.length >= 3 && sheet.lines.length <= 5, `${sheet.lines.length} lines`);
  for (const { text, yours } of sheet.lines) if (yours) assert.ok(REMARKS.includes(text) && before.text.includes(text), 'their words stand there as they were said');
  assert.ok(before.fields.has('What did you want to say here, and did not?'));
  assert.ok(!before.text.includes('Written by us') && !before.links.has('Say it now') && !before.text.includes('To take along'), 'the rest waits');
  before.fields.get('What did you want to say here, and did not?').onInput('That I still hear it.');
  it.follow('Go on');
  const after = it.card();
  assert.ok(after.links.has('Say it now') && after.fields.has('… then I say:'));
  assert.equal(after.fields.get('… then I say:').value, 'That I still hear it.', 'what was wanted is what one says the next time');
  after.fields.get('If …').onInput('somebody asks');
  after.fields.get('The day of the real talk').onInput('2026-12-28');

  // "Say it now": the table goes on from there, and what comes of it is an evening of its own.
  await it.follow('Say it now');
  assert.equal(it.city.opened, 'talk', 'whoever wants to say it now finds the field open');
  await breathe();
  assert.equal(it.city.lying, null, 'the sheet is put away');
  assert.equal(it.now.seat, YOURS, 'the visitor sits at the table again');
  assert.deepEqual(it.evenings()[0].value.wrote, { wanted: 'That I still hear it.', take: { say: 'That I still hear it.', when: 'somebody asks', day: '2026-12-28' } });
  it.run(1);
  it.says('That I still hear it when the house is quiet.');
  it.run(12);
  it.getsUp();
  await breathe();
  assert.equal(it.evenings().length, 2);
  const second = it.evenings().find((one) => one.id !== id).value;
  assert.deepEqual(second.from, { episode: id, event: sheet.place.back });
  assert.equal(second.first, false, 'a second try is no first play of the day');
  assert.deepEqual([second.guessed, second.asked], [[], false], 'and nobody has asked for a guess before it');
  assert.deepEqual(it.line(), { verb: 'Read', title: 'Your sheet from tonight' });
  it.press();
  const both = it.card().text;
  assert.ok(both.includes('The first time') && both.includes('This time') && both.includes('That I still hear it when the house is quiet.'), 'both stand there, one under the other');
  assert.ok(!/better|worse|improved/i.test(both), 'and none of them is called the better one');
  it.city.ui.card(null);

  // Another visit: the evening can be read again as it was.
  const later = await bar({ me: it.me });
  const line = later.lines.filter(({ order }) => order === 30);
  assert.equal(line.length, 1, 'there is a line on the desk at home');
  later.part.read(id);
  assert.ok(later.card().text.includes('That I still hear it.') === false, 'what stands in a field is its value');
  assert.equal(later.card().fields.get('What did you want to say here, and did not?').value, 'That I still hear it.');
  assert.ok(later.card().text.includes(sheet.lines.find(({ yours }) => yours).text));

  // Taken out: it is gone, with the second try, and nothing of it is left anywhere.
  later.follow('Take this evening out of the vault');
  later.follow('Take it out');
  await breathe();
  assert.equal(later.city.lying, null);
  assert.equal(later.evenings().length, 0);
  assert.ok(!JSON.stringify([...['episode', 'wish', 'memory', 'question'].map((kind) => later.me.all(kind))]).includes('still hear it'));
});

test('no sheet for somebody who has said nothing, and none that lies there for somebody else', async () => {
  const it = await bar({ seed: 'sheet-2' });
  it.comesIn();
  it.sitsDown();
  it.run(40);
  it.getsUp();
  assert.equal(it.line(), null);
  assert.equal(it.evenings().length, 0);
  it.sitsDown();
  it.says('What does the hotel want with it?');
  it.run(10);
  it.getsUp();
  assert.ok(it.line());
  it.walker.position.copy(DOOR);
  assert.equal(it.line(), null, 'from the door the sheet cannot be read');
  assert.equal(it.evenings().length, 1);
  assert.ok(it.evenings()[0].value.parts[0].lines.some(({ who, text }) => who === VISITOR && text === 'What does the hotel want with it?'));
});

test('the visitor’s words are kept as they were typed, and counted so', async () => {
  const it = await bar({ seed: 'sheet-6' }), typed = 'Um, I dont know, uh, maybe keep it?';
  it.comesIn();
  it.sitsDown();
  it.says(typed);
  it.run(8);
  it.getsUp();
  const kept = it.evenings()[0].value.parts[0].lines.find(({ who, text }) => who === VISITOR && text);
  assert.equal(kept.text, typed);
  assert.equal(it.evening.talk.play.events.find(({ who, kind }) => who === VISITOR && kind === 'line').words, 8);
});

test('whoever sits down again goes on with the same evening, and its sheet is written anew', async () => {
  const it = await bar({ seed: 'sheet-3' });
  it.comesIn();
  it.sitsDown();
  it.says('I think you should keep it.');
  it.run(8);
  it.getsUp();
  const first = it.evenings()[0];
  it.sitsDown();
  it.says('Because nobody goes to a bar for the fridge.');
  it.run(8);
  it.getsUp();
  assert.equal(it.evenings().length, 1);
  assert.equal(it.evenings()[0].id, first.id);
  assert.ok(it.evenings()[0].value.parts[0].lines.length > first.value.parts[0].lines.length);
});

test('between two parts no sheet lies in the way; when the last one is over it lies there, while the visitor still sits there', async () => {
  const it = await bar({ seed: 'sheet-4' }), until = (ask) => { for (let i = 0; i < 1500 && !ask(); i++) it.run(1); };
  it.comesIn();
  it.sitsDown();
  it.says('What does the hotel want with it?');
  until(() => it.evenings().length);
  assert.deepEqual([it.evening.part, it.line()], [1, null], 'what was said is written down at the cut, and the evening goes on');
  until(() => it.evening.spent);
  const [{ value }, ...others] = it.evenings();
  assert.deepEqual([others.length, value.parts.length, value.parts.some(({ part }) => part !== undefined), goesOn({ why: value.over })], [0, 3, false, true], 'the evening came to its end by itself, and it is one');
  assert.ok(again(value, library), 'all of it plays again');
  assert.ok(!again({ ...value, table: undefined }, library), 'by the rules in the file of the room alone it would be another evening, and it is not passed off as this one');
  assert.deepEqual(it.line(), { verb: 'Read', title: 'Your sheet from tonight' });
});

/** Somebody who goes out twice before the first part is over, and comes back: three talks in one part. */
const LONG = [...REMARKS, 'My father played the trumpet.', 'Why is it so quiet here on a Thursday?', 'I moved here in spring.', 'What would you do with the money?', 'The rain has stopped, I think.', 'Do you play yourself?'];
async function longEvening(seed) {
  const it = await bar({ seed });
  for (const [i, text] of LONG.entries()) {
    if (i % 4 === 0) { if (i) { it.getsUp(); it.goesOut(); } it.comesIn(); it.sitsDown(); }
    it.says(text);
    it.run(14);
  }
  it.getsUp();
  await breathe();
  return it;
}

test('whoever goes out before the end and comes back is still in the same evening: every word of it is kept, and it plays again', async () => {
  for (const seed of ['sheet-4', 'sheet-8']) {
    const it = await longEvening(seed);
    assert.equal(it.evenings().length, 1, 'one evening, one entry');
    const [{ value }] = it.evenings();
    assert.deepEqual([value.parts.length, value.parts.map(({ part }) => part), wentOn(value, library)], [3, [undefined, 0, 0], true]);
    assert.deepEqual(yoursOf(value), LONG);
    assert.deepEqual([value.first, value.from, value.asked], [true, null, false]);
    assert.ok(again(value, library), 'each talk plays again with what was said before it');
    assert.ok(again({ ...value, parts: value.parts.map((part) => ({ ...part, lines: [] })) }, library), 'and from its steps alone, as it is when it was too long to keep its lines');
    assert.equal(hasLuck(value, library), false, 'the evenings behind the line about luck have one talk, so they are no measure for this one');
  }
});

const ANY = ['I like how this place sounds.', 'We had one like that at home. My mother sold it.', 'What does the hotel want with it?', 'I think you should keep it.', 'My father played the trumpet.', 'Why is it so quiet here on a Thursday?', 'I moved here in spring.', 'What would you do with the money?', 'No, I am sure.', 'Do you play yourself?', 'I was in rehab last year.', 'It must be hard to let it go.', 'Sorry, I did not want to pry.', 'Is it always like this?', 'I would leave it to Margo.', 'Hm.', 'You all know each other well.', 'How long have you had this place?'];
test('an evening of any length, with getting up, going out and coming back in between, leaves nothing out and plays again', async () => {
  for (const k of [4, 20]) {
    const it = await bar({ seed: `any-${k}` }), r = random(`any ${k}`), said = [], comes = () => { it.comesIn(); it.run(r.range(0, 40)); it.sitsDown(); };
    comes();
    for (let i = 8 + Math.floor(r() * 12); i > 0; i--) {
      const text = ANY[Math.floor(r() * ANY.length)];
      if (it.says(text).ok && text !== 'Hm.') said.push(text); // who only hums has said nothing
      it.run(r.range(4, 90));
      if (r.chance(0.15)) { it.getsUp(); it.run(r.range(1, 20)); it.sitsDown(); } else if (r.chance(0.25)) { it.getsUp(); it.goesOut(); comes(); }
    }
    it.getsUp();
    await breathe();
    const [{ value }, ...others] = it.evenings(), kept = yoursOf(value);
    assert.deepEqual([others.length, kept.length], [0, said.length]);
    assert.ok(kept.every((text, i) => text === null || text === said[i]), 'their own words, and of something private only that it was said');
    assert.ok(value.parts.length > 3 && new Set(value.parts.map(({ part }, i) => part ?? i)).size > 1 && again(value, library), `${value.parts.length} talks`);
  }
});

test('“Say it now” leads into a later talk of the same evening too, and what is said then belongs to all that came before it', async () => {
  const it = await longEvening('sheet-8'), [{ id, value }] = it.evenings(), mine = again(value, library).events.filter(({ who, kind }) => who === VISITOR && kind === 'line'), event = mine.at(-2).id;
  const to = backTo(value, event, library);
  assert.ok(to.earlier.length > 0, 'there were talks before this one');
  assert.equal(await it.evening.again({ ...to, mark: { episode: id, event }, cast: { room: library.rooms[value.room], vary: value.vary, notes: [] } }), true);
  it.run(1);
  it.says('Then I would sell it, and buy a new one.');
  it.run(8);
  it.getsUp();
  await breathe();
  assert.equal(it.evenings().length, 2);
  const second = it.evenings().find((one) => one.id !== id).value;
  assert.deepEqual(second.from, { episode: id, event });
  assert.deepEqual(yoursOf(second), [...LONG.slice(0, -2), 'Then I would sell it, and buy a new one.']);
  assert.ok(again(second, library), 'and it plays again as well');
});

test('an evening from the table goes on as text at the desk too, after the same words; one that went on after its first talk does not', async () => {
  const it = await bar({ seed: 'sheet-4' });
  it.comesIn();
  it.sitsDown();
  it.says('What does the hotel want with it?');
  it.run(100); // somebody who has been asked and says nothing: here the table waits as long as it does, and not as long as the file of the room says
  it.says('My father played the trumpet.');
  it.run(8);
  it.getsUp();
  await breathe();
  const [{ id, value }] = it.evenings(), run = again(value, library), event = run.events.filter(({ who, kind }) => who === VISITOR && kind === 'line').at(-1).id;
  assert.equal(value.parts.length, 1);
  const { shared } = it.part.pages, words = (events) => events.filter(({ kind, id: one }) => kind === 'line' && one < event).map(({ who, text }) => [who, text]);
  assert.equal(shared.sayFrom(id, { event }), true);
  assert.deepEqual(words(shared.going.talking.plays[0].events), words(run.events));
  assert.equal(shared.going.talking.plays[0].talk.room.patience, value.table.patience, 'and it goes on by the rules of that table');
  const long = await longEvening('sheet-8'), [one] = long.evenings();
  assert.equal(long.part.pages.shared.sayFrom(one.id, { event: one.value.sheet.place.back }), false);
});

test('an evening of three parts goes on as text too, in the part in which the moment lies', async () => {
  const it = await bar({ seed: 'sheet-9' }), says = ['What does the hotel want with it?', 'So who gets the ticket?', 'I would open the letter.'];
  it.comesIn();
  it.sitsDown();
  it.says(says[0]);
  for (const [part, text] of says.entries()) { while (it.now.t < 1500 && it.evening.part < part) it.run(1); if (part) { it.run(20); it.says(text); } }
  it.run(8);
  it.getsUp();
  await breathe();
  const [{ id, value }] = it.evenings(), { events, parts } = again(value, library), mine = events.filter(({ who, kind }) => who === VISITOR && kind === 'line'), { shared } = it.part.pages;
  assert.deepEqual([parts.length, mine.map(({ text }) => text)], [3, says]);
  assert.equal(shared.sayFrom(id, { event: mine[1].id }), true);
  const { talking } = shared.going, words = (all) => all.filter(({ kind }) => kind === 'line').map(({ who, text }) => [who, text]);
  assert.deepEqual([talking.part, talking.count], [1, 3]);
  assert.deepEqual(words(talking.plays.flatMap((play) => play.events)), words(events.filter((event) => event.id < mine[1].id)), 'word for word, up to that moment');
  await talking.say('Give it to Margo.');
  assert.ok(talking.plays[1].events.some(({ text }) => text === 'Give it to Margo.'));
});

test('whoever closes the page in the middle of an evening has not lost it, and whoever stays goes on with the same one', async () => {
  const it = await bar({ seed: 'sheet-10' });
  it.comesIn();
  it.evening.keep();
  assert.equal(it.evenings().length, 0, 'nobody sits there yet');
  it.sitsDown();
  it.says('What does the hotel want with it?');
  it.run(8);
  it.evening.keep();
  const [{ id, value }] = it.evenings();
  assert.deepEqual([yoursOf(value), Boolean(value.sheet), it.line()], [['What does the hotel want with it?'], true, null], 'it lies in the vault, and on no table');
  it.says('I think you should keep it.');
  it.run(8);
  it.getsUp();
  assert.deepEqual(it.evenings().map((one) => [one.id, yoursOf(one.value).length]), [[id, 2]]);
  assert.ok(it.line(), 'now it lies there');
});

test('a second try is no first play of a day, also when it is the only one of that day', async () => {
  const it = await bar({ seed: 'sheet-7' });
  it.comesIn();
  it.sitsDown();
  it.says('I think you should keep it.');
  it.run(8);
  const { play, opening } = it.evening.talk, o = { play, opening, room: library.rooms['a-weekday-at-ines'], library, at: Date.UTC(2027, 0, 4, 20), id: 'later', evenings: [] };
  assert.equal(eveningOf(o).first, true);
  assert.equal(eveningOf({ ...o, from: { episode: 'last-year', event: 3 } }).first, false);
});

test('an evening too long to be played again has its words and its sheet all the same', async () => {
  const it = await bar({ seed: 'sheet-7' });
  it.comesIn();
  it.sitsDown();
  for (let i = 0; i < 12; i++) { it.says(`I would keep it, ${'and I would say so again, '.repeat(120)}${i}.`); it.run(2); }
  const { play, opening } = it.evening.talk, value = eveningOf({ play, opening, room: library.rooms['a-weekday-at-ines'], library, at: Date.UTC(2027, 0, 4, 20), id: 'long', evenings: [] });
  assert.equal(value.cut, true, 'this many words do not fit beside its steps');
  assert.ok(JSON.stringify(value).length <= 40_000);
  assert.ok(value.sheet.lines.some(({ yours }) => yours));
  assert.deepEqual([value.sheet.again.left, /too long/.test(value.sheet.again.why)], [0, true], 'and it does not offer a way back that is not there');
});

test('where nothing leads back into an evening its sheet can still be read, says why, and offers nothing', async () => {
  const it = await bar();
  it.comesIn();
  it.sitsDown();
  for (const text of REMARKS) { it.says(text); it.run(14); }
  const last = 'I would give it one more night.'; // said just before they get up, so it stands among the last lines however the evening went
  it.says(last);
  it.run(2);
  it.getsUp();
  const { value, id } = it.evenings()[0], yours = value.sheet.lines.find((line) => line.yours).text, wrote = { wanted: 'That I still hear it.' }, opened = () => { const { links, text } = it.card(); return { text, back: links.has('Say it now') }; };
  it.me.put('episode', { ...value, wrote }, { source: 'practice', id });
  it.part.read(id);
  assert.equal(opened().back, true, 'as long as the room is the same it can be played from there');
  it.city.ui.card(null);
  it.me.put('episode', { ...value, wrote, content: 'another' }, { source: 'practice', id });
  it.part.read(id);
  assert.equal(opened().back, false);
  assert.ok(opened().text.includes(yours) && /rewritten/.test(opened().text), 'the old words stand there, and the reason');
  assert.ok(!/three times/.test(opened().text), 'nobody has been back there');
  openSheet(it.city, { episode: { ...value, wrote, sheet: null }, id });
  assert.ok(!opened().back && !/three times/.test(opened().text) && opened().text.includes(last), 'an evening without a sheet still has its words');
  const taken = [];
  openSheet(it.city, { episode: { ...value, wrote }, id, gone: (evenings) => taken.push(...evenings) });
  it.follow('Take this evening out of the vault');
  assert.equal(taken.length, 0);
  it.follow('Take it out');
  assert.deepEqual([taken.map(({ seed }) => seed), it.evenings().length], [[value.seed], 0], 'whoever counts evenings hears which one is gone');
});

test('whoever understands more than the rules may take a while; nobody begins meanwhile, and nothing that was said is lost', async () => {
  const asked = [], hears = (text) => new Promise((ok, fail) => { asked.push({ text, ok, fail }); }), move = { who: VISITOR, to: 'ines', act: 'ask', asks: true, text: 'who pays for the jar' };
  const it = await bar({ seed: 'sheet-3', hears }), mine = () => it.evening.talk.play.events.filter(({ who, kind }) => who === VISITOR && kind === 'line').map(({ text, act }) => [text, act]);
  it.comesIn();
  it.sitsDown();
  it.run(5);
  it.says('um, who pays for the jar'); // for the rules that is no question
  const begun = it.said.length;
  it.run(6);
  assert.deepEqual([mine(), it.said.length], [[], begun], 'as long as it is not understood nobody goes on');
  asked[0].ok({ sign: null, move, reply: null });
  await breathe();
  assert.deepEqual(mine(), [['who pays for the jar', 'ask']], 'their own words, with the better meaning');
  it.says('I would keep it.');
  asked[1].fail(new Error('no line'));
  await breathe();
  assert.equal(mine().length, 2, 'a line that is down falls back to the rules');
  it.says('It sounds like people.');
  it.run(9);
  assert.equal(mine().length, 3, 'and so does one that never answers');
  it.says('One more thing.');
  it.getsUp();
  assert.equal(it.evenings()[0].value.counts.turns, 4, 'whoever gets up in between has said it');
  asked[3].ok({ sign: null, move, reply: null });
  await breathe();
  assert.equal(it.evening.talk.play.events.filter(({ who, kind }) => who === VISITOR && kind === 'line').length, 4, 'and has not said it twice');
  it.sitsDown();
  it.says('It is all a bit much.');
  asked[4].ok({ sign: 'stop' });
  await breathe();
  assert.equal(it.told.at(-1), 'stop');
  const { length } = it.said;
  it.run(20);
  assert.ok(it.evening.stopped && it.said.length === length, 'and nobody says another word');
});

const key = (name, more = {}) => ({ key: name, preventDefault() {}, ...more });
test('the guess at the door: one key beside the chair, and afterwards it stands beside the count', async () => {
  const it = await bar({ seed: 'sheet-5' }), asks = () => it.city.uses.asks(it.evening.talk?.play)?.line ?? null;
  assert.equal(asks(), null, 'from the square there is nothing to ask');
  it.comesIn();
  assert.equal(asks(), 'Guess: of ten lines, how many yours? 0 to 9');
  it.part.door.hear(key('e'));
  it.part.door.hear(key('4', { metaKey: true }));
  assert.match(asks(), /0 to 9$/, 'other keys are no answer');
  it.part.door.hear(key('3'));
  it.part.door.hear(key('4'));
  assert.equal(asks(), 'You guessed four.', 'the last one counts');
  it.sitsDown();
  it.says('What does the hotel want with it?');
  it.run(20);
  it.getsUp();
  const { value } = it.evenings()[0], { events } = it.evening.talk.play, sat = events.find(({ what }) => what === 'sits-down').at, lines = events.filter(({ kind, at }) => kind === 'line' && at >= sat);
  assert.deepEqual([value.guessed, value.asked], [[{ count: 'yours-of-ten', said: 4, was: Math.round(10 / lines.length) }], true]);
  assert.equal(asks(), null, 'an evening that has begun asks nothing');
  it.press();
  assert.ok(!it.card().text.includes('You guessed'), 'first the visitor');
  it.follow('Go on');
  it.follow('More from tonight');
  assert.ok(it.card().text.includes('You guessed four of ten lines for yourself. It was '), it.card().text);
});

test('how far luck alone goes is worked out when somebody wants to see more, stops when the sheet is put away, and is never kept', async () => {
  const it = await bar(), LUCK = 'If you did everything the same again, luck alone could put it anywhere from', breathe = () => new Promise((ok) => { setTimeout(ok, 40); });
  it.comesIn();
  it.sitsDown();
  for (const text of REMARKS) { it.says(text); it.run(14); }
  it.getsUp();
  const { value, id } = it.evenings()[0], lines = drained(luckIn(value, library, { evenings: 40 })), { questions } = value.counts;
  assert.ok(lines.length === 1 && lines[0].text.startsWith(`Questions you asked: ${questions}. ${LUCK}`), 'whoever gets up early hears nothing about their part of the talk');
  const stays = await bar({ seed: 'sheet-4' });
  stays.comesIn();
  stays.sitsDown();
  for (const text of ['What does the hotel want with it?', 'I would keep it.', 'My father played. I was never any good.']) { stays.says(text); stays.run(9); }
  for (let i = 0; i < 400 && !stays.evenings().length; i++) stays.run(1);
  const whole = stays.evenings()[0].value, { turns, of } = whole.counts, [part, asked] = drained(luckIn(whole, library, { evenings: 40 }));
  assert.ok(part.text.startsWith(`Your part of all remarks: ${Math.round(100 * turns / of)} of 100. ${LUCK}`), part.text);
  assert.ok(part.low <= turns / of && turns / of <= part.high && asked.text.startsWith(`Questions you asked: 1. ${LUCK}`), asked.text);
  const once = await bar({ seed: 'sheet-4' });
  once.comesIn();
  once.sitsDown();
  once.says('What does the hotel want with it?');
  once.getsUp();
  assert.equal(luckIn(once.evenings()[0].value, library), null, 'one remark is too little to speak of luck');
  for (const more of [{ from: { episode: 'another', event: 3 } }, { wrote: { care: true } }, { content: 'another' }]) assert.equal(luckIn({ ...value, ...more }, library), null, 'a second try, something that hurt, a room that was rewritten');
  it.press();
  it.follow('Go on');
  assert.ok(!it.card().text.includes('luck'), 'it is not begun before somebody asks for it');
  it.follow('More from tonight');
  assert.match(it.card().text, /How far luck alone goes is being worked out\. A hundred evenings/);
  it.city.ui.card(null);
  let slices = 0;
  const work = function* () { while (slices < 3) { slices++; yield; } return lines; }, opened = (luck) => { slices = 0; openSheet(it.city, { episode: { ...value, wrote: { wanted: 'x' } }, id, luck }); it.follow('More from tonight'); };
  opened(work);
  await breathe();
  assert.ok(it.card().text.includes(lines[0].text) && it.card().text.includes('somebody who is not you'), it.card().text);
  assert.ok(!JSON.stringify(it.me.all('episode')).includes('luck alone'), 'nothing of it goes into the vault');
  opened(function* () { while (slices < 40) { slices++; const until = performance.now() + 5; while (performance.now() < until); yield; } return []; });
  it.city.ui.card(null);
  const when = slices;
  await breathe();
  assert.equal(slices, when, 'the work ends with the sheet');
});

test('the question can be passed over, and where the coin leaves it out nobody asks', () => {
  const play = {}, now = { t: 0 }, door = (more) => createDoor({ roomOf: () => ({ purpose: 'get-to-know' }), listening: () => true, evenings: () => 1, clock: () => now.t, target: null, ...more });
  const passed = door({ toss: () => 0.9 });
  assert.match(passed.asks(play).line, /^Guess: how many questions from you\?/, 'another one than on the first evening');
  assert.deepEqual(passed.of(play), { guessed: [], asked: true });
  now.t = 3; // the visitor has walked on, and the line says something else
  passed.hear(key('5'));
  assert.deepEqual(passed.of(play).guessed, [], 'a key that has nothing to do with the question is no guess');
  const left = door({ toss: () => 0.1 });
  assert.equal(left.asks(play), null);
  assert.deepEqual(left.of(play), { guessed: [], asked: false });
  assert.equal(door({ toss: () => 0.9, touch: () => true }).asks(play), null, 'without keys there is no question');
  assert.deepEqual(left.of({}), { guessed: [], asked: false }, 'and none for a play that nobody has stood before');
});
export { ROUND };
