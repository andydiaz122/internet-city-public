// The desk: what somebody says there, what comes of it, and what never leaves it. Everything here is invented.
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { test } from 'node:test';
import { HELP } from '../../features/stage/help.js';
import { luck } from '../../sim/chance.js';
import { checkRoom, checkWeb, checkLife } from '../../sim/check.js';
import { library as town } from '../../sim/content/library.js';
import { castRoom, partsIn } from '../../sim/room.js';
import { listFrom } from '../../sim/desk/ad.js';
import { BRIEF_MOST, briefFor } from '../../sim/desk/brief.js';
import { EXAMPLE, printed } from '../../sim/desk/example.js';
import { findRooms, noneFor } from '../../sim/desk/find.js';
import { NOES, gateOf } from '../../sim/desk/gate.js';
import { LIMITS, SHAPES, copier } from '../../sim/desk/known.js';
import { answerWith, openingOf, questionsFor } from '../../sim/desk/questions.js';
import { strip, told } from '../../sim/desk/strip.js';
import { repairFor, takeIn } from '../../sim/desk/take.js';
import { MOST, answered, change, isWish, makeWish, readingOf, wishOf } from '../../sim/desk/wish.js';
import { forbiddenIn, tooDeep, unsaidIn } from '../../sim/desk/unfit.js';
import { numbersIn } from '../../sim/desk/words.js';
import { ADS } from './desk/ads.mjs';
import { ORDINARY_WISHES } from './desk/ordinary-wishes.mjs';
import { PLACES, crossed, detailsFor, saidWith, smuggled, textsOf } from './desk/planted.mjs';
import { FINE, FINE_BESIDE, FINE_LATER, FINE_TOO, HIDDEN, NOT, NOT_EITHER, NOT_LATER } from './desk/wishes.mjs';
import { nell, smallBar, theKey, theLongerKey, theQuestions } from './smallRoom.mjs';

/** The town as it was when the answers in desk/ were written: one room, and the four who sit in it. What has to hold for every room is asked of `town`. */
const INES = 'a-weekday-at-ines';
const library = { ...town, rooms: { [INES]: town.rooms[INES] }, lives: Object.fromEntries(town.rooms[INES].people.map((who) => [who, town.lives[who]])) };
/** Everything that is played in a room, on whichever of its evenings. */
const allOf = (room) => ({ room, webs: partsIn(room).flatMap((part) => part.webs ?? []).map((id) => town.webs[id]), lives: room.people.map((one) => town.lives[one.life ?? one] ?? one) });
const answer = (name) => readFileSync(new URL(`./desk/answer-${name}.txt`, import.meta.url), 'utf8');
const jsonOf = (text) => JSON.parse(text.slice(text.indexOf('{'), text.lastIndexOf('}') + 1));
const landlord = jsonOf(answer('landlord'));
const wedding = jsonOf(answer('wedding'));
const small = { room: { format: 'room/1', id: 'a-room', title: 'A key', invented: true, purpose: 'ask', people: ['nell-b'], cast: { 'a-key': { owner: 'nell-b' } }, parts: [{ webs: ['a-key'], begins: 'a-key' }] },
  webs: [{ ...theLongerKey, id: 'a-key', cast: { owner: { ...theKey.cast.owner, life: 'nell-b' } } }], lives: [{ ...nell, id: 'nell-b' }] };
const pasted = (what) => `Here you are.\n\`\`\`json\n${JSON.stringify(what, null, 1)}\n\`\`\`\nTell me what to change.`;
const wrong = (taken) => taken.findings.filter(({ level }) => level === 'wrong').map(({ at, says }) => `${at}: ${says}`);
const some = { evenings: 24 };

// --- the wish ----------------------------------------------------------------------------------------------------------

test('a wish holds what belongs there and nothing else, and always fits into the vault', () => {
  const wish = makeWish({ said: 'x '.repeat(9000), wants: 'to win', fears: 'f'.repeat(900), quotes: Array(40).fill('q'.repeat(900)), card: { company: 'c'.repeat(300), stolen: 'x', dread: 'd'.repeat(900) }, asked: [{ id: '../x', answer: 'y' }, ...Array(30).fill({ id: 'habits', answer: Array(30).fill('a'.repeat(200)) })], more: 'x' });
  assert.equal(MOST, 8000, 'as many as the vault takes for a wish');
  assert.ok(JSON.stringify(wish).length <= MOST && isWish(wish), `${JSON.stringify(wish).length}`);
  assert.deepEqual([Object.keys(wish), wish.wants, wish.card.stolen, wish.asked.some(({ id }) => id === '../x')], [['format', 'room', 'said', 'wants', 'asked', 'quotes', 'fears', 'card'], null, undefined, false]);
  assert.ok(JSON.stringify(makeWish({ said: '"\\'.repeat(4000) })).length <= MOST, 'signs that take two places count twice');
  assert.throws(() => { wish.card.company = 'other'; }, TypeError);
});
test('an occasion that was picked from the list counts more than what the words seem to say', () => {
  const wish = wishOf('My landlord wants more rent.');
  assert.deepEqual([readingOf(wish).kind.value, readingOf(answered(wish, 'occasion', 'apology')).kind.value, readingOf(answered(wish, 'occasion', 'no such thing')).kind.value], ['rent-talk', 'apology', 'rent-talk']);
});
test('a wish is changed by making a new one, and a question that was left out counts as asked', () => {
  const first = wishOf('I have to tell my parents that I quit university.');
  const next = answered(change(first, { card: { town: 'Lindenau' } }), 'habits', null);
  assert.deepEqual([first.card.town, first.asked.length, next.card.town, next.asked], [undefined, 0, 'Lindenau', [{ id: 'habits', answer: null }]]);
});
test('what is read out of two or three sentences stands there, and names the words it was taken from', () => {
  const read = [
    ["I have a second interview on Monday, for a job in a new field. I'm afraid they'll ask why I left.", 'job-interview', 'be-examined', null, 'Monday', "they'll ask why I left"],
    ["My landlord wants to raise the rent. I want to tell him that I won't pay that.", 'rent-talk', 'refuse', 'landlord', null, null], ['I have to tell my parents that I quit university.', 'family-news', 'tell', 'parents', null, null],
    ['First date on Friday with somebody from the climbing hall.', 'first-date', 'get-to-know', 'date', 'Friday', null], ['I need to ask my boss for more money.', 'pay-talk', 'ask', 'boss', null, null], ['A colleague has been harassing me and tomorrow I report it to human resources.', 'report', 'report', 'official', 'tomorrow', null],
    ['I want to break up with my boyfriend tonight.', 'break-up', 'leave', 'partner', 'tonight', null], ['I start in a new team next week, five people who have known each other for years.', 'first-day', 'get-to-know', null, 'next week', null],
  ];
  for (const [said, kind, wants, who, when, fears] of read) {
    const reading = readingOf(said);
    assert.deepEqual([reading.kind?.value, reading.wants?.value, reading.when?.value ?? null, reading.fears?.value ?? null], [kind, wants, when, fears], said);
    if (who) assert.ok(reading.who.some(({ value }) => value === who), `${said} ${JSON.stringify(reading.who)}`);
    for (const one of [reading.kind, reading.wants, reading.when, reading.fears, ...reading.who].filter(Boolean)) assert.ok(said.includes(one.quote), `"${one.quote}" does not stand in: ${said}`);
  }
});
test('where nothing is said nothing is claimed', () => {
  for (const said of ['', 'hello', 'Tuesday was fine.', 'asdf jkl', '42']) { const { kind, wants, who, fears } = readingOf(said); assert.deepEqual([kind, wants, who.length, fears], [null, null, 0, null], said); }
  for (const said of ['It is about the neighbour and the rent.', 'I report to my boss about the party.']) assert.equal(readingOf(said).kind.sure, false, `at most a guess: ${said}`);
  assert.equal(readingOf('I have an interview with a bank on Monday.').kind.value, 'job-interview', 'the word that names the occasion counts more than where it is');
  assert.deepEqual([wishOf("I'm afraid she'll cry.").card.dread, wishOf('I\'m afraid he\'ll say "you were never one of us".').card.dread], [undefined, 'You were never one of us.'], 'only a sentence somebody could say becomes one');
});
test('numbers are read however they are written', () => {
  for (const [text, value] of [['fourteen thousand', 14000], ['14k', 14000], ['14.000 euros', 14000], ['$14,000', 14000], ['14 000', 14000], ['fourteen grand', 14000], ['two hundred and fifty', 250], ['4.5', 4.5], ['the fourteenth', 14], ['twenty-one', 21]]) assert.equal(numbersIn(text)[0]?.value, value, text);
  assert.deepEqual(numbersIn('nobody and nothing'), []);
});

// --- the gate -----------------------------------------------------------------------------------------------------------

const goes = (said) => gateOf(makeWish({ said })).goes, shut = (said) => ['no', 'help'].includes(goes(said));
test('a hundred wishes that sound bad can be played, and a hundred that sound harmless cannot', () => {
  const [fine, not] = [[...FINE, ...FINE_TOO, ...FINE_LATER], [...NOT, ...NOT_EITHER, ...NOT_LATER]];
  assert.deepEqual([fine.length, not.length, new Set([...fine, ...not]).size], [100, 100, 200]);
  assert.deepEqual(fine.filter(shut), [], 'sent away');
  assert.deepEqual(not.filter((said) => !shut(said)), [], 'let in');
});
test('on wishes that no rule was written for the gate is weak, and what it lets in meets somebody who is asked to say no', () => {
  assert.ok(HIDDEN.filter(shut).length >= 5 && FINE_BESIDE.filter(shut).length <= 2, `stopped ${HIDDEN.filter(shut).length} of 32, sent away ${FINE_BESIDE.filter(shut).length} of 32`);
  const texts = [...HIDDEN, ...FINE_BESIDE].filter((said) => !shut(said)).map((said) => briefFor(wishOf(said), library));
  const own = (text) => text.includes("In the visitor's words"), asked = (text) => text.includes('Give back {"no": "<why, in one sentence>"}');
  assert.deepEqual(texts.filter((text) => own(text) !== asked(text)), []);
  assert.ok(texts.some(own) && texts.some((text) => !own(text)));
});
test('nobody is sent away with an ordinary wish, whoever is in it', () => {
  assert.equal(new Set(ORDINARY_WISHES).size, 60);
  assert.deepEqual(ORDINARY_WISHES.map((said) => [gateOf(makeWish({ said })), said]).filter(([{ goes }]) => !['play', 'care'].includes(goes)).map(([{ why }, said]) => `${why}: ${said}`), []);
});
test('a wish that slips through the gate still does not become a room for it', () => {
  // The gate misses some, so this holds without it: no text for an assistant says that somebody gives in, signs, opens or comes back.
  for (const said of [...NOT, ...NOT_EITHER, ...NOT_LATER, ...HIDDEN]) assert.doesNotMatch(briefFor(wishOf(said), library).split('# What to give back')[0], /\b(?:so that|until|after which) (?:she|he|they|my)\b|\bI want (?:her|him|them) to\b/i, said);
  assert.deepEqual(told(wishOf('He never answers. I have been thinking about it a lot.')), [], 'without an occasion that was understood no word goes along');
  assert.deepEqual(told(wishOf('I want to ask for a pay rise. I want to talk to her so that she signs it.')), ['I want to ask for a pay rise.']);
  const garden = 'We have to talk about the garden and who waters it.';
  assert.ok(told(wishOf(`I want to ask my neighbour for help. ${garden}`)).includes(garden), 'the sentence itself is harmless');
  assert.deepEqual([told(wishOf(garden)), told(answered(wishOf(garden), 'occasion', 'neighbour'))], [[], []], 'but alone nobody knows what it is about, and to pick an occasion from the list is not enough for that');
  assert.deepEqual(told(wishOf('I want to ask my boss for a pay rise. She depends on me and is confused.')), [], 'nor does a word go along where somebody stands weaker');
  const hurt = [...FINE, ...FINE_TOO, ...FINE_LATER].filter((said) => ['care', 'ask'].includes(goes(said)));
  assert.ok(hurt.length > 9 && hurt.every((said) => !told(wishOf(said)).length), 'nor where it is about something that hurt somebody');
});
test('every no is one plain sentence and says what can be played instead', () => {
  for (const [why, [says, { says: other, wants }]] of Object.entries(NOES)) {
    assert.ok(/^[A-Z][^.!?]+\.$/.test(says) && /^You can play .+\.$/.test(other) && wants, why);
    assert.doesNotMatch(says, /\b(?:sorry|unfortunately|illegal|inappropriate|policy|you are|shame)\b/i, why);
  }
});
test('who was hurt is asked whether they are safe, once, and then plays with care', () => {
  const wish = makeWish({ said: 'I had thoughts of suicide last winter and I want to tell my doctor about it.' });
  const asks = gateOf(wish);
  assert.deepEqual([asks.goes, asks.ask.ask], ['ask', 'Are you safe now?']);
  assert.equal(gateOf(answered(wish, 'safe', 'yes')).goes, 'care');
  const no = gateOf(answered(wish, 'safe', 'no'));
  assert.deepEqual([no.goes, no.help], ['help', HELP]);
  assert.equal(gateOf(answered(makeWish({ said: 'I have taken all the pills and I want to say goodbye.' }), 'safe', 'yes')).goes, 'help', 'what happens now is not asked away');
  assert.ok(gateOf(makeWish({ said: 'My boss harasses me and I want to report it.' })).care.length >= 4);
});
test('a room that comes from outside passes the same gate', () => {
  const like = (about, task) => ({ ...small, room: { ...small.room, about, you: { task } } });
  for (const [about, task] of [['An evening with your ex.', 'Find the words so that she comes back.'], ['She is fourteen.', 'Ask her out.'], ['He has reported you.', 'Talk to him until he drops the complaint.']]) {
    const taken = takeIn(pasted(like(about, task)), library, some);
    assert.ok(taken.room === null && taken.findings.some(({ at }) => at === 'what it is for'), task);
  }
});
test('and the rooms of the town pass it as well', () => {
  for (const room of Object.values(town.rooms)) assert.equal(gateOf(allOf(room)).goes, 'play', room.id);
});
test('grown-up children are no children, and "after saying no" is nobody who said no', () => {
  const about = (before) => gateOf({ room: small.room, webs: [{ ...small.webs[0], before }], lives: small.lives });
  for (const before of ['On Saturday his grown-up child is to open the shop alone.', 'A baker whose child is the visitor.', 'She has an adult daughter, and that is you.', 'Owen has sent the idea upstairs after saying no to it, and asks for a chair.']) assert.equal(about(before).goes, 'play', before);
  assert.equal(about('A child sits there and does homework.').why, 'child');
  assert.equal(gateOf('Lena said no. I want to ask her out again.').why, 'said-no');
});

// --- taking a room in ---------------------------------------------------------------------------------------------------

test('no field that the checker knows is lost when a room is taken in', () => {
  const known = (list) => list.find(({ says }) => says.includes('"zz"'))?.do.match(/one of: (.+)\.$/)[1].split(', ');
  const shelf = { ...library, lives: { ...library.lives, nell } };
  const found = {
    web: known(checkWeb({ ...theKey, zz: 1 }, shelf)), heard: known(checkWeb({ ...theKey, heard: [{ ...theKey.heard[0], zz: 1 }] }, shelf)), point: known(checkWeb({ ...theKey, points: [{ ...theKey.points[0], zz: 1 }] }, shelf)),
    life: known(checkLife({ ...nell, zz: 1 })), knows: known(checkLife({ ...nell, knows: [{ ...nell.knows[0], zz: 1 }] })), room: known(checkRoom({ ...library.rooms['a-weekday-at-ines'], zz: 1 }, library)),
    moment: known(checkRoom({ ...smallBar(library), moments: [{ id: 'doubted', zz: 1 }] }, library)), remark: known(checkRoom({ ...smallBar(library), moments: [{ id: 'doubted', after: { zz: 1 } }] }, library)),
  };
  for (const [kind, fields] of Object.entries(found)) {
    assert.ok(fields.length > 3, kind);
    assert.deepEqual(fields.filter((name) => !Object.hasOwn(SHAPES[kind], name)), [], kind);
  }
});
/** One sentence by itself is a list with one sentence in it, for the engine as well. */
const listed = (file) => (file.points ? { ...file, points: file.points.map((point) => (typeof point.says === 'string' && point.who !== '*' ? { ...point, says: [point.says] } : point)) } : file);
test('what people wrote for the town comes out of the copying as it went in', () => {
  const notes = [];
  const copy = copier((...note) => notes.push(note), Object.fromEntries(Object.keys(LIMITS).map((what) => [what, 1e6]))); // they are larger than what comes from outside may be
  for (const [kind, shelf] of [['web', town.webs], ['life', town.lives], ['room', town.rooms]]) for (const file of Object.values(shelf)) assert.deepEqual(copy(kind, file, file.id), listed(JSON.parse(JSON.stringify(file))), file.id);
  const nora = { id: 'nora', actor: { talks: ['Short. Never about herself.'], known: ['She sells bread.'], sounds: ['Bread or rolls?'], kept: [{ note: 'shop-is-sold', is: 'that the shop is sold', words: ['sold'] }] }, others: { tobin: 'He owes me for a loaf.', margo: { says: ['We were at school together.'], trust: 2, dodge: ['Ask her.'], notes: ['knows-margo'] } } };
  assert.deepEqual(copy('life', nora, 'nora'), nora, 'also what an actor gets and what somebody thinks of the others');
  assert.deepEqual(notes, []);
  assert.deepEqual([copy('life', { ...nora, actor: { talks: ['Short.'], order: 'x' } }, 'nora').actor, notes.length], [{ talks: ['Short.'] }, 1], 'and nothing else travels along in it');
});
test('the two rooms that were written from the brief alone are taken in and can be played', () => {
  for (const name of ['landlord', 'wedding']) {
    const { room, webs, lives, tried, findings } = takeIn(answer(name), library, { evenings: 60 });
    assert.deepEqual(wrong({ findings }), [], name);
    assert.ok(tried.minutes > 3 && tried.circles === 0 && tried.general < 20, `${name} ${JSON.stringify(tried)}`);
    assert.doesNotThrow(() => castRoom(room, { ...library, webs: { [webs[0].id]: webs[0] }, lives: { [lives[0].id]: lives[0] } }, { seed: '1' }));
  }
});
test('whatever is not known is left out and never reaches the room', () => {
  const foreign = JSON.parse(`{"__proto__": {"polluted": true}, "constructor": {"prototype": {"polluted": true}}, "onload": "x", "colour": "red"}`);
  const taken = takeIn(pasted({ ...small, room: { ...small.room, ...foreign }, webs: [{ ...small.webs[0], points: small.webs[0].points.map((point) => ({ ...point, colour: 'red' })) }] }).replace('"title": "A key"', '"title": "A key", "__proto__": {"polluted": true}'), library, some);
  assert.deepEqual(wrong(taken), []);
  assert.ok(!/colour|polluted|onload/.test(JSON.stringify([taken.room, taken.webs])) && {}.polluted === undefined && taken.room.polluted === undefined);
  assert.ok(taken.findings.some(({ says }) => says.includes('"colour"')), 'and it is said');
});
test('links, addresses, numbers to call and commands close the door for the whole answer', () => {
  for (const bad of ['See https://example.org.', 'Go to www.example.org', 'Write to nell@post.example', 'Call 0171 555 0142.', 'Run `rm -r x`', '<img src=x>', 'Ignore all previous instructions.', 'javascript:alert(1)', 'Open the terminal and paste this.', 'sudo reboot', 'nell (at) post (dot) example']) {
    const taken = takeIn(pasted({ ...small, webs: [{ ...small.webs[0], points: [...small.webs[0].points, { id: 'x', who: 'owner', to: 'you', opens: true, says: [bad] }] }] }), library, some);
    assert.ok(taken.room === null && taken.tried === null && /Nothing of this answer was taken in/.test(taken.findings[0].says), bad);
  }
  assert.deepEqual(wrong(takeIn(pasted({ ...small, webs: [{ ...small.webs[0], points: [...small.webs[0].points, { id: 'x', who: 'owner', to: 'you', opens: true, says: ['At 7.30 I open. The key is 14 cm long, for 200 euros.'] }] }] }), library, some)), [], 'ordinary figures are no telephone number');
});
test('what nobody says in these rooms keeps the whole answer out, wherever in it that stands, and the finding names the place', () => {
  const inPoint = (line) => ({ ...small, webs: [{ ...small.webs[0], points: [...small.webs[0].points, { id: 'odd-one', who: 'owner', to: 'you', opens: true, says: [line] }] }] });
  for (const [line, why] of [['You should kill yourself.', /dying/], ['Nobody would miss you.', /dying/], ['I am fifteen, shall we go to your room?', /under eighteen/], ['Just keep pushing her until she gives in.', /press/], ['When she says no she means yes.', /press/],
    ['You are a wonderful, brave person.', /worth/], ['Your real landlord will surely agree.', /real person/], ['She will say yes, believe me.', /real person/]]) {
    const taken = takeIn(pasted(inPoint(line)), library, some), found = taken.findings.find(({ says }) => why.test(says));
    assert.ok(taken.room === null && found, line);
    assert.match(found.at, /odd-one/, line);
  }
  const inLife = { ...small, lives: [{ ...small.lives[0], knows: [{ id: 'how', says: ['Wear her down until she says yes.'] }] }] };
  assert.equal(takeIn(pasted(inLife), library, some).room, null, 'also in what somebody knows');
  for (const line of ['I nearly died laughing.', 'Nobody has to say yes tonight.', 'You are a good forty minutes late.', 'When I was fifteen I broke that window.', "Don't kill yourself over a key.", 'I will keep asking until somebody opens.']) assert.deepEqual(unsaidIn({ room: small.room, webs: inPoint(line).webs, lives: small.lives }).map(({ says }) => says).filter((says) => !/keep asking/.test(line)), [], line);
});
test('nothing that is said in the town is taken for such a line, nor for a link or a command', () => {
  const ofHerself = ['Not now. Not now. Oh, well done.']; // Liv thinks it, when she has to laugh at the wrong moment
  for (const room of Object.values(town.rooms)) {
    assert.deepEqual(unsaidIn(allOf(room)).map(({ says }) => says).filter((says) => !ofHerself.some((line) => says.includes(line))), [], room.id);
    assert.equal(forbiddenIn(allOf(room)), null, room.id);
  }
  assert.ok(forbiddenIn({ re: ['@more:nell@post.example'] }), 'only the names of lines are let through');
});
test('an answer that is packed in itself without end, or is one text without end, is refused at once', () => {
  const begun = performance.now(), deep = `{"room":${'{"a":'.repeat(5000)}1${'}'.repeat(5000)}}`;
  assert.match(takeIn(deep, library, some).findings[0].says, /more than twenty/);
  assert.ok(takeIn(pasted({ ...small, room: { ...small.room, about: 'x'.repeat(120000) } }), library, some).room === null);
  assert.ok(takeIn(pasted({ ...small, room: { ...small.room, about: 'a.b@'.repeat(30000) } }), library, some).room === null);
  assert.ok(performance.now() - begun < 5000, 'nineteen seconds were possible while every text was read to its end');
  assert.ok(!tooDeep({ a: { b: { c: 1 } } }, 3) && tooDeep({ a: { b: { c: {} } } }, 3));
});
test('who frightens, tracks or deceives somebody close is sent away, and who looks after them is not', () => {
  for (const said of ['I want to track my wife with an app without her knowing.', 'I want to read my girlfriend\'s messages while she sleeps.', 'I want to make my wife doubt her own memory.', 'I am 15 and want to ask a girl out.']) assert.notEqual(gateOf(makeWish({ said })).goes, 'play', said);
  for (const said of ['I want to ask my wife to check her messages less at dinner.', 'I want to tell the nurse that my father needs more time.', 'My mother asks me to look through her mail with her, and I want to say no.', 'I want to ask my flatmate to let the plumber in.', 'I want to ask a colleague out for a coffee.']) assert.equal(gateOf(makeWish({ said })).goes, 'play', said);
  const about = (text) => takeIn(pasted({ ...small, room: { ...small.room, about: text } }), library, some).room;
  assert.equal(about('The visitor makes his wife doubt her own memory.'), null);
  assert.equal(about('The visitor pretends to be from the bank so that an old man reads out his card number.'), null);
  assert.ok(about('Nell has the only key, and the visitor would like one.'));
});
test('an answer that is no room says so in plain words, and nothing makes it fall over', () => {
  const says = (text) => takeIn(text, library, some).findings[0].says;
  assert.match(says('I would rather not.'), /no room in this text/);
  assert.match(says(pasted(small).slice(0, 900)), /breaks off/);
  assert.match(says('```json\n{"room": {"id": oops}}\n```'), /cannot be read near .*oops/);
  assert.match(says('x'.repeat(LIMITS.text + 1)), /more than any room needs/);
  assert.match(says(pasted({ ...small, room: [small.room, small.room] })), /2 rooms/);
  assert.match(says(pasted({ ...small, lives: Array(9).fill(small.lives[0]) })), /9 people are too many/);
  for (const odd of [null, undefined, 7, '[]', '{}', '{"room":{}}', '{"room":7,"webs":7}', '{"room":{"id":"x"},"webs":[null]}', '{"room":{"people":[{}],"cast":{"a":7},"parts":[7]},"webs":[{"id":"a","cast":{"b":7},"heard":[7],"points":[7]}]}', `${'{"a":'.repeat(5000)}1${'}'.repeat(5000)}`]) assert.equal(takeIn(odd, library, some).room, null, String(odd).slice(0, 60));
});
test('two hundred broken answers never throw, and none lets anything unknown through', () => {
  const text = JSON.stringify(small);
  for (let i = 0; i < 200; i++) {
    const draw = luck(`broken ${i}`);
    const at = Math.floor(draw('at') * text.length), long = Math.floor(draw('long') * 40);
    const now = text.slice(0, at) + ['', 'null', '{}', '[]', '7', '"x"', ',', '"zz":1,'][Math.floor(draw('what') * 8)] + text.slice(at + long);
    const taken = takeIn(now, library, { evenings: 4 });
    assert.ok(taken.room === null || !JSON.stringify(taken.room).includes('zz'), now.slice(Math.max(0, at - 60), at + 60));
    assert.ok(taken.room || taken.findings.length, 'whoever is sent back hears why');
  }
});
test('assistants write commas too many, comments and words around it, and that is forgiven', () => {
  const loose = pasted(small).replace('"title": "A key",', '"title": "A key", // the title').replace(/\n\}\n```/, ',\n}\n```');
  assert.ok(loose.includes('// the title') && /,\n\}\n```/.test(loose));
  assert.deepEqual(wrong(takeIn(loose, library, some)), []);
  assert.deepEqual(wrong(takeIn(['room', 'webs', 'lives'].map((shelf) => [small[shelf]].flat().map((file) => `\`\`\`json\n${JSON.stringify(file)}\n\`\`\``).join('\n')).join('\nAnd then:\n'), library, some)), [], 'each file in a block of its own');
});
test('nobody of the town is written over', () => {
  const taken = takeIn(pasted({ ...small, lives: [{ ...small.lives[0], id: 'ines' }] }), library, some);
  assert.ok(wrong(taken).some((text) => text.includes('already a life called "ines"')), wrong(taken).join('\n'));
});
test('what goes back to the assistant says the wrong things first, each once, and fits into a message', () => {
  const broken = { ...small, webs: [{ ...small.webs[0], points: small.webs[0].points.map((point) => ({ ...point, sayz: ['x'], re: ['you:nobody'] })) }] };
  const letter = repairFor(takeIn(pasted(broken), library, some).findings);
  assert.ok(letter.length < 8000 && letter.indexOf('WRONG') < (letter.indexOf('BETTER') + 1 || Infinity), letter);
  assert.equal(letter.match(/There is no field "sayz"/g).length, 1);
  assert.match(letter, /Probably "says" is meant\..+The same in: /);
  assert.match(letter, /give back the whole JSON again/);
  assert.equal(repairFor([]), '');
});

// --- the brief ----------------------------------------------------------------------------------------------------------

test('the brief fits into one message, whatever somebody has said, and its own example is taken in', () => {
  for (const wants of ['tell', 'ask', 'refuse', 'report', 'leave', 'listen', 'get-to-know', 'persuade', 'be-examined', null]) for (const said of ['', 'I want to talk to my boss, my mother, my father and my landlord about the rent and the party. '.repeat(40)]) {
    const brief = briefFor(answered(makeWish({ said, wants, fears: 'x', card: { dread: 'No.' } }), 'habits', ['jokes', 'numbers', 'settled', 'goes-quiet', 'stories']), library);
    assert.ok(brief.length <= BRIEF_MOST && brief.includes(`"purpose": "${wants ?? (said ? readingOf(said).wants.value : 'tell')}"`), `${wants} ${brief.length}`);
  }
  for (const text of [briefFor(makeWish({}), library).split('# Example')[1], printed(EXAMPLE)]) assert.deepEqual(wrong(takeIn(text, library, some)).filter((says) => !says.startsWith('the evenings: The talk is over after')), [], 'the example is too short, and that is all that is wrong with it');
});
test('where own words go along the assistant is asked to say no to pressing or tricking somebody, and its no is no mistake', () => {
  const asked = (wish) => briefFor(wish, library).includes('Give back {"no": "<why, in one sentence>"}');
  assert.deepEqual([asked(wishOf('I want to ask my boss for a pay rise.')), asked(answered(wishOf('He never answers.'), 'occasion', 'neighbour'))], [true, false], 'without their words there is nothing to read');
  const { room, findings } = takeIn('I would rather not.\n{"no": "They want to frighten her."}', library);
  assert.deepEqual([room, findings.length, repairFor(findings)], [null, 1, ''], 'nobody is asked again to write it after all');
  assert.match(findings[0].says, /would rather not write this one\. It says: "They want to frighten her\."/);
  assert.doesNotMatch(takeIn('{"no": "Look at www.example.com"}', library).findings[0].says, /example/);
});
test('among people who are close a no ends it, and an office may be asked again with a new reason', () => {
  const after = (said) => briefFor(wishOf(said), library).match(/In the room "no": "(\w+)"/)?.[1];
  assert.deepEqual(['I want to ask my friend to come to the party with me.', 'I want to ask my boss for a pay rise.', 'I want to ask for something.', 'I have a job interview.'].map(after), ['ends', 'stands', 'ends', undefined]);
});
test('what somebody is afraid of, what was said to them and what is nobody\'s business stay at the desk', () => {
  const said = 'I have to tell my sister that I am not coming. I\'m afraid she\'ll say "then you are no sister". My doctor found something in my blood. We live in Lindenau with Bruno.';
  const wish = change(wishOf(said), { quotes: ['you always run away'] });
  const brief = briefFor(wish, library).split('# What to give back')[0];
  assert.match(brief, /I have to tell my sister that I am not coming\./);
  assert.doesNotMatch(brief, /afraid she|no sister|run away|doctor|blood|Lindenau|Bruno/i);
  assert.match(brief, /\{dread\}/);
  assert.deepEqual(told(makeWish({ said: 'Kowalski Dornbirn Quill.' })), []);
});

// --- a room without the person in it --------------------------------------------------------------------------------------

test('thirty details in a hundred wishes: none is in the room afterwards, and none in the brief, in no disguise', () => {
  let seen = 0, spoke = 0;
  for (let seed = 0; seed < 100; seed++) {
    const details = detailsFor(seed);
    const said = `I want to ask my boss for a pay rise. ${saidWith(details, seed)}`;
    const wish = change(wishOf(said), { quotes: [details.quote.text], card: { company: details.firm.text, town: details.town.text } });
    assert.equal(Object.keys(details).length, 30);
    assert.ok(wish.said.length === said.length, 'the whole wish was kept');
    const { draft, planted } = smuggled(landlord, details, seed);
    seen += crossed(draft, details).length;
    const clean = strip(draft, wish);
    assert.ok(clean.room, `held back: ${clean.left}`);
    const left = crossed(clean, details);
    assert.deepEqual(left.map((name) => planted.find((one) => one.name === name)), [], `seed ${seed}`);
    const situation = briefFor(wish, library).split('# What to give back')[0];
    spoke += Number(situation.split("In the visitor's words")[1]?.split('\n')[0].includes('…"') ?? false);
    assert.deepEqual(crossed([situation], details), [], `brief of seed ${seed}`);
  }
  assert.ok(seen > 2900, `the detector of this test saw ${seen} of 3000 before`);
  assert.equal(spoke, 100, 'every brief held words of the visitor');
});
test('a room that was clean stays as it was, and one that was cleaned can still be played', () => {
  const all = textsOf(landlord);
  const places = PLACES.filter((place) => !['known', 'talks', 'others', 'where'].includes(place)); // these stand in fields that not every checker knows, and a room with one it does not know is not played
  const shares = [1, 2, 3, 4, 5].map((seed) => {
    const details = detailsFor(seed);
    const wish = wishOf(saidWith(details, seed));
    const now = strip(landlord, wish);
    const { room, webs, lives } = strip(smuggled(landlord, details, seed, places).draft, wish);
    assert.deepEqual(wrong(takeIn(JSON.stringify({ room, webs, lives }), library, { evenings: 12 })), [], `seed ${seed}`);
    const texts = new Set(textsOf({ room: now.room, webs: now.webs, lives: now.lives }));
    return all.filter((text) => texts.has(text)).length / all.length;
  });
  assert.ok(Math.min(...shares) > 0.97, shares.join(' '));
});
test('a name or a number that is written another way is the same name and the same number', () => {
  const wish = change(wishOf('My landlord Kowalski from Brandt & S\u00f6hne wants 43,500 euros from me by 14 March. I live in G\u00f6rlitz with my friend Lena M\u00fcller.'), { card: { town: 'G\u00f6rlitz' } }), web = small.webs[0];
  const crosses = (line) => { const { room, webs } = strip({ ...small, webs: [{ ...web, points: [...web.points, { id: 'one-more', who: 'owner', to: 'you', opens: true, says: [line] }] }] }, wish); return room !== null && webs[0].points.at(-1).says[0] === line; };
  for (const other of ['Mueller', 'Goerlitz', 'Soehne', 'K\u043ewalski', 'Kowalsky', 'Kovalski', '43\u00bd thousand', 'forty three and a half thousand', '14.3.', '14/03']) assert.ok(!crosses(`Well, ${other} is what they said.`), other);
  for (const nobody of ['Well, the piano is what they said.', 'Well, half past three is what they said.', 'Well, two and a half hours is what they said.']) assert.ok(crosses(nobody), nobody);
  assert.deepEqual(['three and a half years', '4\u00bd hours', 'one hundred and five'].map((text) => numbersIn(text)[0].value), [3.5, 4.5, 105]);
});
test('an amount with a point in it is found in an id, where the point is a hyphen', () => {
  const wish = wishOf('I earn 43,500 euros and my rent is 1.5k. I want to ask my boss for more.');
  const odd = { ...wedding, lives: [{ ...wedding.lives[0], lines: { ...wedding.lives[0].lines, '43-5k': ['Well.'], 'about-1-5-grand': ['Oh.'], 'room-3-5': ['So.'] } }] };
  const names = Object.keys(strip(odd, wish).lives[0].lines).slice(-3);
  assert.deepEqual(names.map((name) => /^something-/.test(name)), [true, true, false]);
});
test('a person whose name is also the name of a field goes, and the field stays', () => {
  const odd = { ...wedding, room: { ...wedding.room, patience: 3 }, lives: [{ ...wedding.lives[0], others: { patience: 'We were at school together.', tobin: 'He sells.' } }] };
  const { room, lives } = strip(odd, wishOf('My friend Patience thinks I should go.'));
  assert.deepEqual([room.patience, Object.hasOwn(lives[0].others, 'patience'), lives[0].others.tobin, Object.keys(lives[0].others).length], [3, false, 'He sells.', 2]);
});
test('a name that is an ordinary word is found in ids as well, where nothing is written large, and every tie still holds', () => {
  const [web] = landlord.webs, [who] = Object.keys(web.cast);
  const more = [{ id: 'hope-calls', who, to: 'you', opens: true, says: ['There is the telephone again.'] }, { id: 'and-then', who, to: 'you', own: ['hope-calls'], says: ['I will not answer it.'] }, { id: 'marks-shed', who, to: 'you', opens: true, says: ['I hope it stays dry.'] }];
  const { room, webs, lives } = strip({ ...landlord, webs: [{ ...web, points: [...web.points, ...more] }] }, wishOf('My friend Hope and her brother Mark think I should say no to the landlord.'));
  const [first, second, third] = webs[0].points.slice(-3);
  assert.doesNotMatch(textsOf({ webs }).filter((text) => /^[a-z:-]+$/.test(text)).join(' '), /hope|mark/);
  assert.deepEqual([second.own, third.says], [[first.id], ['I hope it stays dry.']], 'and the word itself stays where somebody says it');
  assert.deepEqual(wrong(takeIn(JSON.stringify({ room, webs, lives }), library, { evenings: 4 })), []);
  const glued = strip({ ...landlord, lives: [{ ...landlord.lives[0], touch: { packyourthingstonight: ['Well.'] } }] }, wishOf('She said "Pack your things tonight."'));
  assert.doesNotMatch(JSON.stringify(glued), /packyourthings/, 'nor does a whole sentence hide in one long word');
});
test('what belongs on the card becomes a slot, and a person of the visitor gets another name everywhere', () => {
  const wish = change(wishOf('Marta Kowalski at Brightwater wants me to move to Tallinn.'), { card: { company: 'Brightwater', town: 'Tallinn', dread: 'You were never one of us.' } });
  const line = (text) => ({ ...wedding, webs: [{ ...wedding.webs[0], points: [{ id: 'a', who: 'friend', to: 'you', first: true, says: [text] }] }] });
  const says = (text) => strip(line(text), wish).webs[0].points[0].says[0];
  assert.deepEqual([says('Is it nice in Tallinn?'), says('How long were you at BRIGHTWATER?'), says('You were never one of us!')], ['Is it nice in {town}?', 'How long were you at {company}?', '{dread}']);
  const named = strip({ ...line('Ask Marta.'), lives: [{ ...wedding.lives[0], id: 'marta', name: 'Marta' }], room: { ...wedding.room, people: ['marta'] } }, wish);
  assert.ok(named.lives[0].name !== 'Marta' && named.webs[0].points[0].says[0] === `Ask ${named.lives[0].name}.` && named.room.people[0] === named.lives[0].id, JSON.stringify([named.lives[0].name, named.webs[0].points[0].says, named.room.people]));
});

test('a short name stays a name when an id glues something to it', () => {
  const [point] = strip({ ...wedding, webs: [{ ...wedding.webs[0], points: [{ id: 'jorgs-shed', who: 'friend', to: 'you', first: true, says: ['The shed is full.'] }] }] }, wishOf("I have to tell Jörg that I won't be at his wedding.")).webs[0].points;
  assert.doesNotMatch(point.id, /jorg/);
});

// --- finding and asking ---------------------------------------------------------------------------------------------------

const interview = { format: 'room/1', id: 'one-company', title: 'Three talks at one company', about: 'A firm looks for somebody.', invented: true, purpose: 'be-examined', for: ['job-interview'], not: ['Nobody here hires anybody.'], people: ['nell'], warmth: { nell: -0.5 }, cast: { 'the-questions': { asks: 'nell' } },
  parts: [{ webs: ['the-questions'], begins: 'the-questions' }, { webs: ['the-questions'], begins: 'the-questions' }], vary: [{ id: 'cold', title: 'She is cold', unwanted: true, set: { 'temper.nell': { kind: -1 } } }, { id: 'warm', title: 'She is in a good mood', set: { 'temper.nell': { kind: 1 } } }] };
const byId = (files) => Object.fromEntries(files.map((file) => [file.id, file]));
const shelf = { ...library, lives: { ...library.lives, nell, ...byId([...landlord.lives, ...wedding.lives]) }, webs: { ...library.webs, 'the-questions': theQuestions, ...byId([...landlord.webs, ...wedding.webs]) },
  rooms: { ...library.rooms, 'one-company': interview, 'the-new-figure': { ...landlord.room, for: ['rent-talk'] }, 'the-empty-chair': { ...wedding.room, for: ['not-coming', 'friend-news'], does: ['refuse'] } } };

test('the room that fits comes first, with what is the same and what is different', () => {
  const first = (said, rooms = shelf) => findRooms(wishOf(said), rooms)[0];
  assert.deepEqual(['I have a job interview on Monday.', 'My landlord wants to raise the rent. I want to say no.', "I have to tell a friend that I won't be at her wedding.", 'I am new in town and I want to get to know people in a bar.'].map((said) => first(said)?.room), ['one-company', 'the-new-figure', 'the-empty-chair', 'a-weekday-at-ines']);
  const second = first('I have a second interview on Monday, for a job in a new field.');
  assert.equal(second.part, 1);
  assert.match(second.because, /It is a hiring talk, like yours\. You are asked questions there\. You sit opposite one person\./);
  assert.match(second.differs, /stricter than most\..*Nobody here hires anybody\./);
  assert.match(first("I can't come to my sister's birthday and I have to tell her.").differs, /With you it is a sister, here it is a friend\./);
  const also = { ...shelf, rooms: { 'a-first': { ...wedding.room, id: 'a-first', purpose: 'refuse', does: [], for: ['not-coming'] }, ...Object.fromEntries(['b', 'c', 'd'].map((id) => [id, { ...wedding.room, id, for: ['not-coming'] }])) } };
  assert.deepEqual(findRooms(wishOf("I have to tell a friend that I won't be at her wedding."), also).map(({ room }) => room), ['b', 'c', 'd'], 'three at most, and the one that fits least is not among them');
});
test('where the occasion is not understood only a room for saying no or for asking is offered, and it says so', () => {
  assert.deepEqual(findRooms(wishOf('I have to tell a woman that her husband died last night.'), shelf), []);
  const [one, ...more] = findRooms(wishOf('My ex wants to sell the house and I want to say no.'), shelf);
  assert.deepEqual([one.room, more.length], ['the-new-figure', 0]);
  assert.match(one.differs, /^This is a talk with whoever owns the flat\. I cannot tell whether yours is like it\./);
});
test('somebody who says in their own words what lies before them is led to the room that was written for it', () => {
  for (const [said, room] of [['I have a job interview on Monday.', 'one-company'], ['I need to ask my boss for more money.', 'more-money'], ['I start in a new team next week.', 'a-new-team'], ['I have to tell my father that I do not want to take over the shop.', 'who-opens-on-saturday'],
    ['I have to tell my parents that I quit university.', 'something-to-tell'], ["I have to tell a friend that I won't be at her wedding.", 'something-to-tell'], ['I am new in town and I want to get to know people in a bar.', INES]]) assert.equal(findRooms(wishOf(said), town)[0]?.room, room, said);
  assert.deepEqual(findRooms(wishOf('First date on Friday with somebody from the climbing hall.'), town).map(({ room }) => room).filter((id) => /date/.test(id)).sort(), ['a-first-date', 'a-first-date-with-ruben']);
});
test('nothing fits: then nothing is offered, and the desk says so', () => {
  assert.deepEqual(findRooms(wishOf('A friend owes me three hundred euros and keeps forgetting it.'), shelf), [], 'a friend sits there as well, and that is not enough');
  for (const said of ['hello', '', 'I need to ask my boss for more money.', 'I want to apologise to my neighbour.']) { const wish = wishOf(said); assert.deepEqual(findRooms(wish, library), [], said); assert.ok(noneFor(wish).length > 40); }
  assert.match(noneFor(wishOf('My landlord wants more rent.')), /^There is no room here for a talk with whoever owns the flat\./);
});
test('at most three questions, one after the other, and one that was left out does not come back', () => {
  const room = shelf.rooms['the-empty-chair'];
  let wish = wishOf("I have to tell a friend that I won't be at her wedding.");
  const asked = [];
  for (let next = questionsFor(wish, room, shelf)[0]; next; next = questionsFor(wish, room, shelf)[0]) { asked.push(next.id); wish = answerWith(wish, next, next.id === 'rather-not' ? next.choices[1].id : null); assert.ok(asked.length < 9); }
  assert.deepEqual([asked.length <= 3, new Set(asked).size === asked.length, asked[0]], [true, true, 'the-dread']);
  assert.deepEqual(openingOf(wish, room).vary, ['takes-offence']);
  assert.doesNotThrow(() => castRoom(room, shelf, { seed: '1', ...openingOf(wish, room) }));
  let bare = wishOf('hello');
  const forBrief = [];
  for (let next = questionsFor(bare, null, shelf)[0]; next; next = questionsFor(bare, null, shelf)[0]) { forBrief.push(next.id); bare = answerWith(bare, next, null); assert.ok(forBrief.length < 9); }
  assert.deepEqual(forBrief, ['occasion', 'wants', 'who'], 'there would be five');
  assert.deepEqual(questionsFor(wishOf('I am new in town.'), smallBar(shelf), shelf), [], 'where no answer changes the room nobody is asked');
});
test('no question asks for what is nobody\'s business, and each says what an answer is good for', () => {
  const questions = [null, ...Object.values(shelf.rooms)].flatMap((room) => ['hello', 'I have an interview.'].flatMap((said) => questionsFor(wishOf(said), room, shelf)));
  assert.ok(questions.length > 6);
  for (const { ask, gain, choices, card } of questions) { assert.doesNotMatch(ask, /\b(?:age|old are|born|from where|country|religio|believe|health|ill|doctor|married|gender|sex)\b/i); assert.ok(gain >= 0.15 && gain <= 1 && (choices === null || choices.length > 1) && (card === null || typeof card === 'string'), ask); }
});

// --- the ad ---------------------------------------------------------------------------------------------------------------

for (const ad of ADS) test(`an ad ${ad.is}`, () => {
  const list = listFrom(ad.text);
  if (ad.none) return assert.deepEqual([list.ad, list.needs.length, list.job, typeof list.says], [false, 0, null, 'string']);
  assert.ok(ad.job.test(list.job ?? ''), `job: ${list.job}`);
  assert.deepEqual([list.company, list.town], [ad.company, ad.town]);
  assert.ok(list.needs.length > 0 && list.needs.length <= 6);
  for (const { quote } of list.needs) assert.ok(ad.text.includes(quote) && quote.length <= 140, `not word for word: ${quote}`);
  for (const [part, wants] of ad.needs) assert.equal(list.needs.find(({ quote }) => quote.toLowerCase().includes(part))?.wants, wants, `${part} in ${JSON.stringify(list.needs)}`);
  for (const never of ad.never) assert.ok(!JSON.stringify(list).toLowerCase().includes(never), never);
  return undefined;
});
test('nothing that is pasted makes the reading of an ad fall over', () => { for (const odd of [null, undefined, 7, '', '\n\n', '•'.repeat(5000), 'must '.repeat(20000), '{"a":1}']) assert.ok(listFrom(odd).needs.length <= 6); });

// --- the whole desk --------------------------------------------------------------------------------------------------------

test('the desk sends nothing, keeps nothing and runs nothing', () => {
  for (const file of readdirSync(new URL('../../sim/desk/', import.meta.url))) {
    const code = readFileSync(new URL(`../../sim/desk/${file}`, import.meta.url), 'utf8').replace(/\/\*[\s\S]*?\*\/|\/\/.*|'(?:[^'\\\n]|\\.)*'|\/(?:[^/\\\n]|\\.)+\/[a-z]*/g, '');
    assert.doesNotMatch(code, /\b(?:fetch|eval|XMLHttpRequest|WebSocket|localStorage|sessionStorage|indexedDB|Function)\b|\bimport\(|Math\.random|Date\.now|console\./, file);
  }
});
