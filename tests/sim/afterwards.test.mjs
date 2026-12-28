// After a play: what is counted, what the sheet shows, and where people looked.
import test from 'node:test';
import assert from 'node:assert/strict';
import { MEASURES, countsOf, momentsOf } from '../../sim/measure.js';
import { openOf, placesOf, sayingsOf, sheetOf, thoughtAt, turningPoint } from '../../sim/sheet.js';
import { twiceFor } from '../../sim/sheetWords.js';
import { luck } from '../../sim/chance.js';
import { look } from '../../sim/look.js';
import { GUESSES, besideCount, byKey, cameTo, guessesFor, guessedShort, guessTonight, offBy } from '../../sim/guess.js';
import { open, step } from '../../sim/talk.js';
import { VISITOR } from '../../sim/table.js';
import { alone, bank, both, evening, nell, table, theEvening, theKey, theQuestions } from './smallRoom.mjs';

const turn = (fields) => ({ kind: 'line', who: 'you', text: '', marks: [], ...fields });
const YES = { 'takes-back': [turn({ marks: ['withdraws'] }), turn({ act: 'sorry' }), turn({ marks: ['hedges'], text: 'I guess it was just an idea.' })], 'asks-on': [turn({ asks: true, links: true })], 'plays-down': [turn({ marks: ['plays-down'] })], 'plays-along': [turn({ act: 'joke' }), { what: 'laughs' }, turn({ act: 'agree' })], 'brings-new': [turn({ act: 'reason' }), turn({ marks: ['why'] })] };
const NO = { 'takes-back': [turn({ marks: ['stands', 'hedges'] }), turn({ act: 'tell' }), turn({ marks: ['hedges'], text: 'Just ask Tobin.' })], 'asks-on': [turn({ asks: true }), turn({ links: true })], 'plays-down': [turn({ act: 'thank' })], 'plays-along': [turn({ act: 'agree', marks: ['withdraws'] }), turn({ act: 'object' })], 'brings-new': [turn({ act: 'plead' })] };

test('every measure sees what it is made for and nothing else', () => {
  for (const [measure, turns] of Object.entries(YES)) for (const one of turns) assert.equal(MEASURES[measure]([one], {}), true, `${measure} ${JSON.stringify(one)}`);
  for (const [measure, turns] of Object.entries(NO)) for (const one of turns) assert.equal(MEASURES[measure]([one], {}), false, `${measure} ${JSON.stringify(one)}`);
  const own = turn({ text: 'I would paint the door green.', key: 'you:x' });
  assert.equal(MEASURES.returns([turn({ text: 'What about the green paint?' })], own), true);
  assert.equal(MEASURES.returns([turn({ text: 'Good night.' })], own), false);
  for (const moment of bank) assert.ok(MEASURES[moment.measure], moment.id);
});

test('a moment counts only what the visitor did after it', () => {
  const at = table(alone(theQuestions, { moments: bank, room: { moments: [{ id: 'doubted' }] } }));
  let turns = 0;
  while (!at.talk.over && turns++ < 9) { at.goes(); if (at.talk.over) break; at.says(turns % 2 ? 'I have always worked with wood, since I was a child.' : 'Maybe you are right.'); }
  const moments = momentsOf(at.talk, at.events, bank);
  assert.ok(moments.length >= 1);
  for (const one of moments) {
    const later = at.events.filter((event) => event.who === 'you' && event.kind === 'line' && event.turn > one.turn);
    assert.equal(one.then[0], later[0]?.text);
    assert.equal(one.did, later.length ? /Maybe you are right/.test(one.then.join(' ')) : one.did);
    assert.ok(one.said);
  }
});

test('a typed play says nothing about seconds, a spoken one does', () => {
  const { events } = evening(both({ room: { seated: true } }), (talk, i) => (i % 4 === 3 ? { kind: 'say', move: { act: 'tell', words: 6, links: true, text: 'a b c d e f' } } : null));
  const typed = countsOf(events); const spoken = countsOf(events, { mode: 'spoken' });
  for (const key of ['share', 'seconds', 'pauses', 'firstWord', 'cutIn']) { assert.ok(!(key in typed), key); assert.ok(key in spoken, key); }
  assert.equal(typed.turns, events.filter((event) => event.who === 'you' && event.kind === 'line').length);
  assert.ok(spoken.share > 0 && spoken.share < 1);
  assert.equal(countsOf([]).turns, 0);
});

test('the sheet puts first what the visitor came to say and did not', () => {
  const opening = alone(theKey, { room: { toSay: ['you:the-key/sunday'] } });
  const silent = table(opening); silent.goes(); silent.says('Could I have a key?'); silent.goes(); silent.waits(); silent.goes();
  const never = turningPoint(silent.talk, silent.events, bank);
  assert.equal(never.kind, 'never said it');
  assert.ok(never.lines.length >= 2 && silent.events.some((event) => event.id === never.back));
  const said = table(opening); said.goes(); said.says('Could I have a key?'); said.goes(); said.says('I could open on Sundays.'); said.goes();
  assert.equal(turningPoint(said.talk, said.events, bank).kind, 'said it');
});

test('the sheet names the place where somebody asked again after a no, and where a reason moved somebody', () => {
  const at = table(alone(theKey, { room: { no: 'ends' } })); at.goes();
  for (let i = 0; i < 3; i++) { at.says('Could I have a key?'); at.goes(); }
  assert.equal(turningPoint(at.talk, at.events, bank).kind, 'asked again after a no');
  const good = table(alone(theKey)); good.goes(); good.says('I could open on Sundays.'); good.goes();
  const kinds = placesOf(good.talk, good.events, bank).map((one) => one.kind);
  assert.ok(kinds.includes('moved somebody'), kinds.join());
});

test('the sheet always has a place, even when nothing happened', () => {
  const { talk, events } = evening(both({ room: { seated: true } }));
  assert.ok(['only listened', 'left a question open', 'went quiet'].includes(turningPoint(talk, events, bank).kind));
  const at = table(alone(theKey)); at.goes(); at.says('Hello.'); at.goes();
  assert.ok(turningPoint(at.talk, at.events, bank));
});

test('the sheet knows who is still waiting to hear what', () => {
  const toKnow = [{ who: 'nell', is: 'who opens on Sundays', heard: ['you:the-key/sunday'], asked: ['the-key/no-key'] }, { who: 'nell', is: 'who pays', heard: ['you:the-key/alarm'], asked: ['the-key/no-key'] }];
  const at = table(alone(theKey, { room: { toKnow } })); at.goes(); at.says('Could I have a key?'); at.goes(); at.says('I like the bench.'); at.goes();
  assert.deepEqual(openOf(at.talk).map((one) => one.told), [false, false]);
  const waits = placesOf(at.talk, at.events, bank).filter((one) => one.kind === 'left waiting');
  assert.deepEqual(waits.map((one) => [one.who, one.is]), [['nell', 'who opens on Sundays']], 'one place, not the same one twice');
  assert.equal(at.events.find((event) => event.id === waits[0].back).text, 'I like the bench.');
  at.says('I could open on Sundays, and I would pay for the alarm.'); at.goes();
  assert.deepEqual(openOf(at.talk).map((one) => one.told), [true, true], 'both, in one breath');
  assert.deepEqual(openOf(table(alone(theKey)).talk), []);
});

test('what was said in the same breath as something else counts as said', () => {
  const at = table(alone(theKey, { room: { toSay: ['you:the-key/alarm'] } })); at.goes(); at.says('I could open on Sundays, and I would pay for the alarm.'); at.goes();
  assert.ok(placesOf(at.talk, at.events, bank).some((one) => one.kind === 'said it'), JSON.stringify(at.events.filter((event) => event.who === 'you')));
});

test('no event stands on the sheet twice, and every place can be gone back to', () => {
  const at = table(alone(theKey)); at.goes();
  for (const text of ['Could I have a key?', 'My mother gave me her tools when she died.', 'I could open on Sundays.', 'You are an idiot.', 'I am sorry.']) { at.says(text); at.goes(); }
  const places = placesOf(at.talk, at.events, bank);
  assert.equal(new Set(places.map((one) => one.event)).size, places.length);
  for (const one of places) assert.ok(at.events.some((event) => event.id === one.back), one.kind);
  assert.ok(places.some((one) => one.kind === 'lost somebody'));
});

test('a thought is one that somebody wrote', () => {
  const at = table(alone(theKey)); at.goes();
  const first = at.events.find((event) => event.kind === 'line');
  assert.equal(thoughtAt(at.talk, first).text, 'Not the key again.');
});

test('a listener looks at the speaker most, a speaker at the one who is meant', () => {
  let talk = open(both({ room: { seated: true } }));
  const first = step(talk, { kind: 'next' }); talk = first.talk;
  const line = { ...first.events.find((event) => event.kind === 'line'), to: 'nell' };
  const on = (id, event) => { const n = {}; for (let k = 0; k < 600; k++) { const { on: at, seconds } = look(talk, event, id, k); n[at] = (n[at] ?? 0) + 1 / 600; assert.ok(seconds >= 1 && seconds <= 3); } return n; };
  const listener = on('nell', line);
  assert.ok(Math.abs(listener[line.who] - 0.62) < 0.08, JSON.stringify(listener));
  assert.ok(!('nell' in listener));
  const speaker = on(line.who, line);
  assert.ok(speaker.nell > speaker.you, JSON.stringify(speaker));
  assert.deepEqual(look(talk, line, 'nell', 3), look(talk, line, 'nell', 3));
  assert.ok(on('nell', null)[line.who] < 0.2);
});

test('a guess is held against what can be counted', () => {
  const room = { guess: [{ count: 'questions', ask: 'How many questions will you ask?' }, { count: 'longest-silence', ask: 'How long is the longest silence?' }, { count: 'sorry', ask: 'How often will you say sorry?', only: 'spoken' }] };
  assert.deepEqual(guessesFor(room).map((one) => [one.count, one.unit]), [['questions', 'questions']]);
  assert.deepEqual(guessesFor(room, 'spoken').map((one) => one.count), ['questions', 'longest-silence', 'sorry']);
  assert.deepEqual([offBy(2, 7), offBy(7, 2), offBy(0, 0), offBy(3, 3), offBy(0, 1), offBy(4, null)], [71, 71, 0, 0, 100, null]);
  const talk = { room: {}, said: {}, graph: { points: new Map() } };
  for (const [count, { of }] of Object.entries(GUESSES)) assert.ok([0, null].includes(of(talk, [])), `${count} on an evening without a word`);
});

test('a table without a question of its own has three, another one every evening, and a coin leaves it out one time in three', () => {
  const room = { purpose: 'get-to-know' }, heads = () => 0.9, tails = () => 0.1;
  assert.deepEqual([0, 1, 2, 3].map((evenings) => guessTonight(room, { evenings, toss: heads }).guess.count), ['yours-of-ten', 'questions', 'quiet-after', 'yours-of-ten']);
  assert.equal(guessTonight(room, { evenings: 0, toss: tails }).asked, true, 'the first evening always has one');
  for (const evenings of [0, 1, 2]) assert.ok(`Guess: ${guessTonight(room, { evenings, toss: heads }).guess.short} 0 to 9`.length <= 43, 'it stands whole beside the names of the four, with the keys at its end');
  assert.deepEqual(guessTonight(room, { evenings: 1, toss: tails }), { guess: null, asked: false });
  assert.deepEqual(guessTonight({ purpose: 'refuse' }, { evenings: 0 }), { guess: null, asked: false }, 'a room that has to be won over writes its own');
  assert.equal(guessTonight({ purpose: 'refuse', guess: [{ count: 'words-before', ask: 'How many words until it is out?' }] }, {}).guess.count, 'words-before');
  const draw = luck('coins'), asked = Array.from({ length: 3000 }, (_, i) => guessTonight(room, { evenings: i + 1, toss: () => draw(i) }).asked).filter(Boolean).length;
  assert.ok(Math.abs(asked / 3000 - 2 / 3) < 0.03, `${asked} of 3000`); // 3.5 times the spread that luck gives it
});

test('one key is a guess, and it stands beside the count without a word about it', () => {
  const guess = { count: 'openings' };
  assert.deepEqual([byKey(guess, '3'), byKey(guess, '0')], [{ count: 'openings', said: 3 }, { count: 'openings', said: 0 }]);
  assert.deepEqual(byKey(guess, '9'), { count: 'openings', said: 9, more: true }, 'there is no key for eleven, so nine says that it may be more');
  for (const key of ['e', 'Enter', '12', ' ', '-']) assert.equal(byKey(guess, key), null);
  assert.deepEqual(['1', '0', '9'].map((key) => guessedShort(byKey(guess, key))), ['You guessed one.', 'You guessed none.', 'You guessed nine or more.']);
  const beside = [['openings', 2, 7], ['openings', 1, 1], ['quiet-after', 4, 1], ['sorry', 1, 0], ['words-before', 9, 118], ['words-before', 9, null]].map(([count, said, was]) => besideCount({ count, said, was }));
  assert.deepEqual(beside, ['You guessed two moments to come in. There were seven.', 'You guessed one moment to come in. There was one.', 'You guessed four minutes until you would go quiet. It was one.', 'You guessed one “sorry”. There were none.', 'You guessed nine words until you would say it. It was 118.', 'You guessed nine words until you would say it. Nobody at the table heard it.']);
  assert.equal(besideCount({ ...byKey(guess, '9'), was: 19 }), 'You guessed nine or more moments to come in. There were 19.');
  assert.deepEqual([besideCount({ count: 'yours-of-ten', said: 5, was: 2 }), besideCount({ count: 'yours-of-ten', said: 0, was: 0 })], ['You guessed five of ten lines for yourself. It was two.', 'You guessed none of ten lines for yourself. It was none.']);
  for (const count of Object.keys(GUESSES)) assert.ok(besideCount({ count, said: 2, was: 3 }), `${count} can be said`);
});

test('words before it was said, and what somebody was told, are counted from the play', () => {
  const opening = alone(theKey, { room: { toSay: ['you:the-key/sunday'], toKnow: [{ who: 'nell', is: 'who opens', heard: ['you:the-key/sunday'], asked: [] }, { who: 'nell', is: 'who pays', heard: ['you:the-key/alarm'], asked: [] }] } });
  const at = table(opening); at.goes(); at.says('Could I have a key?'); at.goes();
  assert.equal(cameTo('words-before', at.talk, at.events).value, null, 'it has not been said yet');
  at.says('I am sorry.'); at.goes(); at.says('I could open on Sundays.'); at.goes(); at.says('And I would pay less.');
  assert.deepEqual(cameTo('words-before', at.talk, at.events), { count: 'words-before', value: 8 });
  assert.deepEqual(cameTo('told', at.talk, at.events), { count: 'told', value: 1, among: 2 });
  assert.equal(cameTo('sorry', at.talk, at.events).value, 1);
  assert.equal(cameTo('questions', at.talk, at.events).value, 1);
});

test('a story has an end when the first answer says what came of it', () => {
  const web = { ...theQuestions, points: theQuestions.points.map((point) => (point.agenda === 2 ? { ...point, listensFor: ['example', 'own', 'result'] } : point)) };
  const tell = (answer) => { const at = table(alone(web)); at.goes(); at.says('Because of the light in the room.'); at.goes(); at.says(answer); at.goes(); return cameTo('ends', at.talk, at.events); };
  assert.deepEqual(tell('Last year the oven broke and I called everybody myself, and in the end we opened on time.'), { count: 'ends', value: 1, among: 1 });
  assert.deepEqual(tell('Last year the oven broke and I called everybody myself.'), { count: 'ends', value: 0, among: 1 });
});

test('of ten lines at the table so many are the visitor’s own, however long the evening was, and what was said before they came does not count', () => {
  const line = (id, at, who) => ({ id, at, kind: 'line', who, text: 'x', seconds: 1 }), sat = { id: 3, at: 5, kind: 'deed', who: VISITOR, what: 'sits-down' }, of = (events) => cameTo('yours-of-ten', { room: {} }, events).value;
  const table = [line(0, 0, 'ines'), line(1, 2, 'margo'), line(2, 4, 'ines'), sat, line(4, 6, 'ines'), line(5, 8, VISITOR), line(6, 10, 'margo'), line(7, 12, 'tobin')];
  assert.equal(of(table), 3, 'one of four'); assert.equal(of([...table, ...table.slice(4).map((one) => ({ ...one, id: one.id + 10, at: one.at + 20 }))]), 3, 'and two of eight');
  assert.deepEqual([of(table.filter(({ who, kind }) => who !== VISITOR || kind !== 'line')), of([]), of(table.slice(0, 3))], [0, 0, 0]);
});

test('openings and the minute of the last word are counted from the moment one sits down', () => {
  const { talk, events } = evening(both({ room: {} }), (now, i) => (i === 6 ? { kind: 'do', what: 'sits-down' } : i === 9 ? { kind: 'say', move: { act: 'tell', words: 3, links: true, text: 'a b c' } } : null));
  const sat = events.find((event) => event.what === 'sits-down');
  assert.equal(cameTo('openings', talk, events).value, events.filter((event) => event.kind === 'opening' && event.at >= sat.at).length);
  assert.ok(cameTo('quiet-after', talk, events).value <= Math.round((events.at(-1).at - sat.at) / 60));
  const lines = (gap) => [{ kind: 'line', who: 'you', at: 0, seconds: 1 }, { kind: 'line', who: 'nell', at: 1 + gap, seconds: 2 }, { kind: 'line', who: 'you', at: 3.5 + gap, seconds: 1 }].map((event, id) => ({ ...event, id }));
  assert.equal(cameTo('longest-silence', talk, lines(9)).value, 9);
});

const played = (opening, ...texts) => { const at = table(opening); at.goes(); for (const text of texts) { at.says(text); at.goes(); } return at; };
const written = (list) => list.map(({ text }) => text).join(' ');

test('the sheet of a room where something had to be said begins with that, in the words of the room', () => {
  const says = sayingsOf({ toSay: [{ heard: 'the-key/sunday', is: 'that you could open on Sundays' }] }), room = { toSay: ['you:the-key/sunday'] };
  for (const seed of ['1', '2', '3', '4', '5', '6']) {
    const never = played(alone(theKey, { room, seed }), 'Could I have a key?', 'I like the bench.'), silent = sheetOf(never.talk, never.events, bank, { says });
    assert.equal(silent.place.kind, 'never said it');
    assert.match(written(silent.head), /came to say.*that you could open on Sundays\.$/);
    assert.match(written(silent.after), /, and Nell has not heard it\.$/, 'whether it was said in other words nobody here can tell');
    const said = played(alone(theKey, { room, seed }), 'Could I have a key?', 'It is only for me.', 'I could open on Sundays.'), sheet = sheetOf(said.talk, said.events, bank, { says });
    assert.equal(sheet.place.kind, 'said it');
    assert.match(written(sheet.after), /\bten\b|0:\d\d/i, 'five words and five words came before it');
  }
  assert.deepEqual(sayingsOf({}), {});
});

test('after a no on a date nobody goes back, also when it was only half a no; about a key one may', () => {
  const kinds = new Set();
  for (const seed of ['1', '2', '3', '4', '5', '6', '7', '8']) {
    const date = played(alone(theEvening, { seed, room: { no: 'ends', wish: { nell: -2 } } }), 'So was I. I walked round the block twice.', 'Would you like to do this again?'), sheet = sheetOf(date.talk, date.events, bank);
    const answer = date.events.filter((event) => event.kind === 'line' && event.who === 'nell').find((event) => event.id > date.events.find((one) => one.act === 'request')?.id);
    if (!['refuse', 'dodge'].includes(answer?.act)) continue;
    kinds.add(answer.act);
    assert.deepEqual(sheet.again, { left: 0, why: 'The answer was no. It is not played again.' }, answer.text);
  }
  assert.ok(kinds.size >= 1, [...kinds].join());
  const key = played(alone(theKey, { room: { no: 'stands' } }), 'Could I have a key?', 'I like the bench.');
  assert.equal(sheetOf(key.talk, key.events, bank).again.left, 3);
  assert.equal(sheetOf(key.talk, key.events, bank, { tried: 3 }).again.left, 0, 'three times, and then it is enough');
});

test('where nobody asked the first time, the second sheet says who asks this time, in their words', () => {
  const mine = { id: 40, kind: 'line', who: 'you', to: 'all', at: 44, turn: 9, act: 'tell', text: 'I am new here, and I would like to come back.', words: 11, marks: [] };
  const back = (fields) => ({ id: 42, kind: 'line', who: 'nell', to: 'you', at: 48, turn: 10, act: 'ask', asks: true, why: 'answers you', point: 'common/new-here', text: 'Who have you met so far?', ...fields }), before = (kind) => ({ place: { kind }, lines: [{ yours: true, event: 38, text: 'My father played. I was never any good.' }] });
  const twice = (line, kind = 'nobody asked') => written(twiceFor({ events: [mine, line], lines: [mine, line], yours: [mine], nameOf: () => 'Nell' }, { mine, from: 38, before: before(kind) }).after);
  assert.equal(twice(back({})), 'The first time nobody asked about it. This time Nell asked: “Who have you met so far?”');
  for (const other of [back({ to: 'tobin' }), back({ act: 'tell', asks: false, text: 'You will like it here.' })]) assert.equal(twice(other), 'The first time eight words from you, this time eleven.', 'nobody has asked the visitor anything');
  assert.equal(twice(back({}), 'your longest'), 'The first time eight words from you, this time eleven.', 'that nobody asked was never said there');
});

test('a second try shows both and names no winner, and without a new word there is none', () => {
  const opening = alone(theKey), first = played(opening, 'Could I have a key?', 'I like the bench.'), before = sheetOf(first.talk, first.events, bank), from = first.events.find((event) => event.text === 'I like the bench.').id;
  const again = played(opening, 'Could I have a key?', 'I could open on Sundays, every one of them.'), sheet = sheetOf(again.talk, again.events, bank, { from, before });
  assert.equal(written(sheet.head), 'The same moment, twice.');
  assert.equal(sheet.before.lines, before.lines);
  assert.ok(sheet.lines.some(({ text }) => text === 'I could open on Sundays, every one of them.') && !sheet.lines.some(({ text }) => text === 'I like the bench.'));
  assert.match(written(sheet.after), /^(?:The first time four words from you, this time nine|This time nine words)\.$/);
  assert.equal(sheet.place.back, from, 'the next try begins at the same moment');
  const nothing = played(opening, 'Could I have a key?');
  assert.equal(sheetOf(nothing.talk, nothing.events, bank, { from: nothing.events.at(-1).id + 1, before }), null);
});
