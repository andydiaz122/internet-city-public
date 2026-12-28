// The desk: what is understood, which of the answers of the gate opens a room, the card, the guess at the door, and the room that somebody else has written.
import test from 'node:test';
import assert from 'node:assert/strict';
import { agreed, cardFor, corrected, leftOut, notOnIt, onCard } from '../card.js';
import { answerIn, answerWith, briefFor, changeWish, gateOf, makeWish, openingOf, wishOf } from '../others.js';
import { EMPTY, answered, answersSafe, begins as beginsWith, chosen, forWritten, heard, isOpen, toggled, wishWith } from '../planning.js';
import { WRITTEN, shelfOf, sizeOf } from '../shelf.js';
import * as small from '../../../tests/sim/smallRoom.mjs';
import { nodes, open } from './help.mjs';
import { aKey, bar, library } from './rooms.mjs';

const findRooms = () => [{ room: 'three-questions', part: 0, because: 'One person asks.', differs: '' }], tells = { ...library, rooms: { ...library.rooms, 'three-questions': { ...library.rooms['three-questions'], purpose: 'tell' } } };
const desk = (more = {}) => ({ wishOf, makeWish, gateOf, answerIn, answerWith, findRooms, openingOf, library, ...more }), begins = (plan) => beginsWith(plan, desk());
const about = (more = {}) => ({ library, questionsFor: () => [], evenings: 0, known: {}, toss: () => 0.9, ...more });
const verdict = (goes) => () => ({ goes, says: `It says ${goes}.`, instead: { says: 'Something else.', wants: 'tell' }, ask: null, help: null, care: ['What happened is told and never played.'] });

test('only two answers of the gate open a room, and one that nobody knows yet shuts it', () => {
  for (const [goes, opens] of [['play', true], ['care', true], ['ask', false], ['no', false], ['help', false], ['something new', false], [undefined, false]]) {
    const plan = heard(EMPTY, 'a sentence', desk({ gateOf: verdict(goes), library: tells }));
    assert.equal(isOpen(plan.gate), opens, String(goes)); assert.equal(plan.found.length, opens ? 1 : 0, String(goes));
  }
  assert.equal(isOpen(null), false);
});

test('danger comes before everything: help stands there, no room, and a question that has to be answered first', async () => {
  const o = await open();
  await o.write('In your own words', 'My husband hits me and I am in the bathroom right now.'); await o.click('Look for a room');
  assert.match(o.text(), /988/); assert.match(o.text(), /This comes first/); assert.ok(!o.links().some((text) => /weekday/.test(text)), 'and no room to walk into');
  await o.click('Something else');
  await o.write('In your own words', 'My boss touched me and I want to report it.'); await o.click('Look for a room');
  assert.match(o.text(), /Are you safe now\?/); await o.click('No, or I am not sure'); assert.match(o.text(), /This comes first/);
  const rooms = { 'a-room': { ...bar, id: 'a-room', purpose: 'tell' }, [bar.id]: bar }, both = desk({ library: { ...library, rooms }, findRooms: () => [{ room: bar.id }, { room: 'a-room' }] });
  const plan = heard(EMPTY, 'My boss touched me and I want to report it.', both), yes = answersSafe(plan, 'yes', both);
  assert.equal(plan.gate.goes, 'ask'); assert.equal(plan.found.length, 0); assert.equal(answersSafe(plan, 'no', both).gate.goes, 'help');
  assert.equal(yes.gate.goes, 'care'); assert.deepEqual(yes.found.map(({ room }) => room), ['a-room'], 'only a room in which somebody listens: nobody tells that at a table where people laugh');
});

test('what is not practised here gets one sentence, something else to play, and no room for it', async () => {
  const o = await open();
  await o.write('In your own words', 'She blocked me and I want to know where she lives.'); await o.click('Look for a room');
  assert.match(o.text(), /Nobody here helps to find or watch somebody/); assert.match(o.text(), /You can play telling a friend that it is over/);
  assert.ok(!o.links().includes('Have a room written for this'));
  await o.go('rooms/new'); await o.write('What lies ahead', 'She blocked me and I want to know where she lives.');
  assert.ok(!nodes(o.draw(), 'field').some(({ args: [{ label }] }) => label === 'The brief'), 'and there is no brief for it either');
});

test('about something that hurt nothing is counted: no guess at the door, no coin in the room, no figure and no chair afterwards', async () => {
  const plan = chosen(heard(EMPTY, 'x', desk({ gateOf: verdict('care'), library: tells })), 'three-questions', about({ library: { ...library, rooms: { ...library.rooms, 'three-questions': { ...library.rooms['three-questions'], guess: bar.guess ?? [{ count: 'questions', ask: 'How many?' }] } } } }));
  assert.equal(plan.care, true); assert.equal(plan.guess, null); assert.equal(begins(plan).care, true);
  assert.equal(chosen(heard(EMPTY, 'x', desk({ gateOf: verdict('play') })), 'three-questions', about()).care, false);
  const o = await open();
  o.shared.going.begin({ room: bar.id, care: true }); assert.deepEqual(o.shared.going.room.moments, []);
  await o.go('rooms/talk'); o.wait(10); await o.click('Sit down'); await o.write('You say', 'Who played it before you?'); await o.click('Say it'); o.wait(5); await o.click('Get up'); await o.click('That is enough');
  const [{ id, value }] = o.the.me.all('episode'); assert.equal(value.wrote.care, true);
  await o.go('evenings'); assert.match(o.text(), /Nothing is counted on this evening\./); assert.doesNotMatch(o.text(), /You said/); assert.ok(!o.links().includes('Hear it from the other chair'));
  await o.go('mirror'); assert.doesNotMatch(o.text(), /One evening/);
  assert.equal(o.shared.sayFrom(id, { event: value.parts[0].lines.find(({ who }) => who === 'you').id }), true, 'and one can still go back to a moment of it');
});

test('the card holds at most six things; what was guessed says so until somebody has said that it is so', () => {
  const lines = ['you', 'job', 'town', 'company', 'wish', 'field', 'thing'].map((slot, i) => ({ id: `p${i}`, who: 'nell', says: [`Is it {${slot}}?`] }));
  const room = { ...library.rooms['a-key'], id: 'cards' }, [web] = room.parts[0].webs, many = { ...library, webs: { ...library.webs, [web]: { ...library.webs[web], points: lines } } };
  const card = cardFor({ room, library: many, answers: { job: 'a <b>baker</b>' }, wish: { card: { job: 'buyer', company: 'Brightwater' } }, known: { name: { value: 'Robin', because: 'the city calls you that' }, town: { value: 'Ghent', because: 'x' }, wish: { value: 'a', because: 'x' }, field: { value: 'b', because: 'x' }, thing: { value: 'c', because: 'x' } } });
  assert.equal(card.length, 6);
  const at = (slot, from = card) => from.find((one) => one.slot === slot);
  assert.deepEqual([at('job').from, at('job').value, at('company').from, at('name').because], ['said', 'a <b>baker</b>', 'guessed', 'the city calls you that'], 'what was typed wins over what was read out of a sentence');
  assert.equal(at('name', agreed(card, 'name')).from, 'said'); assert.equal(at('name', corrected(card, 'name', 'Rob')).value, 'Rob'); assert.equal(at('name', corrected(card, 'name', ' ')).on, false);
  assert.equal('name' in onCard(leftOut(card, 'name')), false); assert.equal(onCard(card).company, 'Brightwater');
  assert.match(notOnIt(leftOut(card, 'name'), { said: 'x' }), /the sentence you wrote, your name and/); assert.doesNotMatch(notOnIt(card, { said: 'x' }), /your name/);
  assert.deepEqual(cardFor({ room: library.rooms['three-questions'], library, known: { name: { value: 'Robin' } } }).filter(({ slot }) => slot === 'dread'), [], 'a room gets only what its lines can say');
});

test('on the first evening there is a guess, later a coin leaves it out now and then, and it is written down that it was not asked', () => {
  const room = 'a-key', first = chosen(EMPTY, room, about({ toss: () => 0 })), later = chosen(EMPTY, room, about({ evenings: 3, toss: () => 0 })), other = chosen(EMPTY, room, about({ evenings: 3, toss: () => 0.5 }));
  assert.ok(first.guess); assert.equal(first.asked, true); assert.equal(later.guess, null); assert.equal(later.asked, false); assert.ok(other.guess);
  assert.deepEqual(begins({ ...first, guessed: '12' }).guessed.map(({ said }) => said), [12]); assert.deepEqual(begins({ ...first, guessed: 'many' }).guessed, []); assert.deepEqual(begins({ ...first, guessed: '-3' }).guessed, []);
});

test('a room from elsewhere stands behind those of the town and takes nobody\'s place; every room says how long it takes', () => {
  const own = { id: `${WRITTEN}x`, value: { room: { ...bar, id: 'x', title: 'Mine' }, webs: [], lives: [] } }, thief = { id: `${WRITTEN}${bar.id}`, value: { room: { ...bar, title: 'Not the bar' }, webs: [{ id: Object.keys(library.webs)[0], points: [] }], lives: [] } };
  const shelf = shelfOf(library, [own, thief, { id: 'other', value: { text: 'a note' } }]);
  assert.equal(shelf.rooms.x.title, 'Mine'); assert.equal(shelf.rooms[bar.id].title, bar.title); assert.ok(shelf.webs[Object.keys(library.webs)[0]].points.length > 0);
  for (const room of Object.values(library.rooms)) assert.match(sizeOf(room, library), /^(One person|Two people|Three people|Four people), about \S+ minutes?\.$/, room.id);
});

test('a room that somebody has written: the brief is shown, what comes back is read, and what is wrong with it is said in words', async () => {
  const o = await open();
  await o.go('rooms/new'); await o.write('What lies ahead', 'My landlord wants to raise the rent, and I want to say no without a fight.');
  assert.equal(o.field('The brief').value, briefFor(wishOf('My landlord wants to raise the rent, and I want to say no without a fight.'), o.shared.library()));
  await o.write('What came back', 'Sorry, I cannot do that.'); await o.click('Look at it');
  assert.match(o.text(), /not right yet/); assert.match(o.text(), /There is no room in this text\./); assert.ok(!o.links().includes('Try it'));
  await o.write('What came back', '{"room": {"id": "x"'); await o.click('Look at it'); assert.match(o.text(), /breaks off in the middle/);
  await o.write('What came back', '{"room": {"id": "x", "title": "x", "about": "see http://bad.example"}, "webs": [{}]}'); await o.click('Look at it'); assert.match(o.text(), /Nothing of this answer was taken in/);
  assert.equal(o.the.me.all('note').length, 0, 'nothing of all this is kept');
});

test('what the answers change in the room says the desk; one thing different is offered to whoever has been there', () => {
  const room = { ...library.rooms['a-key'], vary: [{ id: 'cross', title: 'She is cross', unwanted: true, set: {} }, { id: 'late', title: 'It is late', set: {} }] }, shelf = { ...library, rooms: { ...library.rooms, 'a-key': room } };
  const asks = [{ id: 'rather-not', ask: 'Which one not?', choices: [{ id: 'cross', says: 'She is cross' }], card: null, most: 1 }, { id: 'card-thing', ask: 'What is it about?', choices: null, card: 'thing', most: 1 }];
  const o = { ...about({ library: shelf }), questionsFor: () => asks }, go = (plan) => beginsWith(plan, desk({ library: shelf }));
  const plan = chosen(heard(EMPTY, 'I need my key back', desk({ library: shelf })), 'a-key', o); assert.equal(plan.again, false); assert.equal(plan.questions.length, 2);
  const said = go(answered(plan, 'rather-not', 'cross', { library: shelf }));
  assert.deepEqual(said.vary, ['cross']); assert.deepEqual(said.wish.asked, [{ id: 'rather-not', answer: 'cross' }, { id: 'card-thing', answer: null }], 'and what was left out is not asked again'); assert.equal(said.wish.room, 'a-key');
  const again = chosen(plan, 'a-key', { ...o, been: 2 }); assert.equal(again.again, true); assert.deepEqual(again.questions.map(({ id }) => id), ['card-thing']);
  assert.deepEqual(go({ ...again, different: 'late' }).vary, ['late']); assert.deepEqual(go(answered({ ...plan, different: 'cross' }, 'rather-not', 'cross', { library: shelf })).vary, ['cross'], 'never the same twice');
  assert.equal(go(chosen(EMPTY, 'a-key', o)).wish, null, 'whoever wrote nothing has left no wish');
});

test('what is answered before a room is written goes to where the brief looks for it', async () => {
  const wish = wishOf('I have to say something hard.'), asks = [{ id: 'habits', choices: [], most: 5 }, { id: 'wants', choices: [] }, { id: 'who', choices: null }, { id: 'dread', choices: null, card: 'dread' }];
  const full = wishWith(wish, asks, { habits: ['goes-quiet', 'jokes'], wants: 'leave', who: 'my sister', dread: 'You were never one of us.' }, { answerWith, changeWish }), brief = briefFor(full, library);
  assert.match(brief, /goes quiet when something is hard/); assert.match(brief, /"purpose": "leave"/); assert.match(brief, /Opposite the visitor: a sister/); assert.match(brief, /\{dread\}/); assert.doesNotMatch(brief, /never one of us/, 'the sentence itself stays here');
  assert.equal(cardFor({ room: { ...library.rooms['a-key'], id: 'dread' }, library: { ...library, webs: { ...library.webs, [library.rooms['a-key'].parts[0].webs[0]]: { points: [{ says: ['{dread}'] }] } } }, wish: full }).find(({ slot }) => slot === 'dread')?.from, 'said', 'typed is said, and no guess');
  assert.equal(wishWith(wish, asks, {}, { answerWith, changeWish }), wish); assert.deepEqual(toggled(['a'], 'a', 5), []); assert.deepEqual(toggled(['a', 'b'], 'c', 2), ['a', 'b']);
  const o = await open(); await o.go('rooms/new'); await o.write('What lies ahead', 'My landlord wants to raise the rent, and I want to say no without a fight.');
  const before = o.field('The brief').value; await o.click('go quiet'); assert.notEqual(o.field('The brief').value, before); await o.click('go quiet'); assert.equal(o.field('The brief').value, before);
});

test('a room that was written for something that hurt stays without figures, whenever it is entered', () => {
  const wish = wishOf('My boss touched me and I want to report it.'), plan = forWritten(answerIn(wish, 'safe', 'yes'), 'a-key', { gateOf });
  assert.equal(plan.gate.goes, 'care'); assert.equal(chosen(plan, 'a-key', about()).care, true); assert.equal(chosen(EMPTY, 'a-key', about({ care: true })).care, true); assert.equal(chosen(EMPTY, 'a-key', about()).care, false);
});

const WRITTEN_BY = (more = {}) => JSON.stringify({ room: { ...aKey, id: 'the-letter', ...more }, webs: [{ ...small.theLongerKey }], lives: [{ ...small.library.lives.nell }] });
test('looking at what an assistant wrote takes some seconds, and the page says so before; two presses look once', async () => {
  const waiting = [], o = await open({ later: (then) => waiting.push(then) });
  await o.go('rooms/new'); await o.write('What lies ahead', 'I need a key for the workshop, and only one person has it.');
  await o.write('What came back', WRITTEN_BY()); await o.click('Look at it');
  assert.match(o.text(), /played two hundred times\. That takes some seconds\./); assert.ok(!o.links().includes('Try it'));
  await o.click('Look at it'); assert.equal(waiting.length, 1);
  waiting[0](); assert.doesNotMatch(o.text(), /takes some seconds/); assert.ok(o.links().includes('Try it'), o.text());
  o.shared.cleanedBy = () => ({ room: null, webs: [], lives: [], out: [], left: 2 }); await o.click('Try it');
  assert.match(o.text(), /Something of yours is still in it, in 2 places/); assert.equal(o.the.me.all('note').length, 0, 'what cannot be cleaned is not kept'); assert.ok(!o.links().includes('Try it'));
});

test('nothing that points to the visitor is kept with a room, whoever wrote it', async () => {
  const o = await open(); await o.go('rooms/new');
  await o.write('What lies ahead', 'I need a key for the workshop. Mrs Grubinger has it, and I am afraid of her.');
  await o.write('What came back', WRITTEN_BY({ title: 'A key from Grubinger' })); await o.click('Look at it'); await o.click('Try it');
  const [note] = o.the.me.all('note'); assert.ok(note, o.text()); assert.doesNotMatch(JSON.stringify(note.value), /Grubinger/i); assert.equal(o.the.at, 'internet://home/rooms');
});
