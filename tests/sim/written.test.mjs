// What has been written for the rooms, and the checker that every file has to pass.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { checkLife, checkManner, checkRoom, checkSaid, checkWeb, tryOut } from '../../sim/check.js';
import { castRoom, lifeOf, partsIn, put, stageOf, varied, withCard } from '../../sim/room.js';
import { library as town } from '../../sim/content/library.js';
import { open } from '../../sim/talk.js';
import { fits, listOf } from '../../tools/content/list.mjs';
import { arno, library, nell, table, theDoorway, theEvening, theKey, theQuestions, theStove, evening } from './smallRoom.mjs';

const wrong = (found) => found.filter(({ level }) => level === 'wrong').map(({ file, at, says }) => `${file}, ${at}: ${says}`);

test('everything that has been written passes the checker', () => {
  for (const life of Object.values(town.lives)) assert.deepEqual(wrong(checkLife(life, town)), []);
  for (const manner of Object.values(town.manners)) assert.deepEqual(wrong(checkManner(manner)), []);
  for (const web of Object.values(town.webs)) assert.deepEqual(wrong(checkWeb(web, town)), []);
  for (const room of Object.values(town.rooms)) assert.deepEqual(wrong(checkRoom(room, town)), []);
});

test('the list of what there is names every file', () => {
  const files = (folder) => { try { return readdirSync(new URL(`../../sim/content/${folder}/`, import.meta.url)).filter((name) => name.endsWith('.json')).map((name) => name.slice(0, -5)).sort(); } catch { return []; } };
  for (const folder of ['lives', 'webs', 'manners', 'rooms']) {
    assert.deepEqual(Object.keys(town[folder]).sort(), files(folder), `${folder}: run node tools/check-content.mjs --list`);
    for (const [id, one] of Object.entries(town[folder])) assert.equal(one.id, id);
  }
});

test('a file cannot smuggle anything into the list by its name', () => {
  assert.equal(fits('the-old-piano.json', { id: 'the-old-piano' }), null);
  for (const name of ["x' with { type: 'json' }; import '..json", 'the old piano.json', '../room.json', 'The-Piano.json', 'a_b.json', '-a.json', 'constructor/.json', '.json']) assert.match(fits(name, { id: name.slice(0, -5) }), /small letters/, name);
  assert.match(fits('the-piano.json', { id: 'the-old-piano' }), /says that it is/);
  assert.throws(() => listOf({ webs: ["x' + y.json"] }), /small letters/);
  assert.match(listOf({ webs: ['a-room.json'] }), /import webs_a_room from "\.\/webs\/a-room\.json" with \{ type: 'json' \};[\s\S]*webs: \{ "a-room": webs_a_room \}/);
});

test('every written room opens, in every part and every variation, and somebody speaks first', () => {
  for (const room of Object.values(town.rooms)) for (const vary of [[], ...(room.vary ?? []).map(({ id }) => [id])]) partsIn(varied(room, vary)).forEach((_, part) => {
    const { events } = evening(castRoom(room, town, { seed: 'open', part, vary }), undefined, 30);
    assert.ok(events.some((event) => event.kind === 'line'), `${room.id} ${vary} ${part + 1}`);
    assert.ok(stageOf(room, town, { part, vary }).people.every((person) => person.name));
  });
});

test('the small library of these tests is sound itself', () => {
  for (const life of [nell, arno]) assert.deepEqual(wrong(checkLife(life)), []);
  for (const web of Object.values(library.webs)) assert.deepEqual(wrong(checkWeb(web, library)), []);
});

const copy = (value) => JSON.parse(JSON.stringify(value));
const FAULTS = [
  ['a tie to nothing', (web) => { web.points[1].re = ['you:nobody-says-this']; }, /does not exist/],
  ['a point that nothing leads to', (web) => { delete web.points[1].re; }, /Nothing leads here/],
  ['an unknown person', (web) => { web.points[1].who = 'ghost'; }, /no part/],
  ['a word that no feeling has', (web) => { web.points[1].more = { joy: 1 }; }, /no.*feeling|feeling called/i],
  ['a field with a slip of the pen', (web) => { web.points[1].sayz = ['x']; }, /no field "sayz"/],
  ['an assistant at the table', (web) => { web.points[1].says = ['I understand how you feel. How can I help you?']; }, /Nobody at a table says/],
  ['a link in speech', (web) => { web.points[1].says = ['Look at https://example.org']; }, /Markup/],
  ['a hole that nothing fills', (web) => { web.points[1].says = ['Hello {colour}.']; }, /stands for nobody/],
  ['a name of somebody who does not exist', (web) => { web.points[1].says = ['Ask {@ghost}.']; }, /\{@ghost\} stands for nobody/],
  ['a speech of fifty words', (web) => { web.points[1].says = [Array(50).fill('word').join(' ')]; }, /50 words/],
  ['a secret in an open line', (web) => { web.points[1].says = ['We owe forty thousand.']; }, /gives away the secret/],
  ['a last word that refuses nothing', (web) => { delete web.points[2].denies; }, /does not say what it refuses/],
  ['a reason that nobody can bring', (web) => { web.matter.reasons.money = 1; }, /Nobody can bring the reason/],
  ['a remark that nobody answers', (web) => { web.heard.push({ id: 'left-alone', means: 'x', like: ['a b', 'c d', 'e f'] }); }, /nobody answers it/],
  ['two examples only', (web) => { web.heard[0].like = ['Key?']; }, /Too few examples/],
  ['the same id twice', (web) => { web.points[1].id = 'well'; }, /exists twice/],
  ['real people', (web) => { web.invented = false; }, /invented/],
  ['nobody begins', (web) => { delete web.points[0].first; web.points[0].re = ['@greet']; }, /Nobody begins/],
  ['a rung too many', (web) => { web.points[1].when = { rung: ['maybe'] }; }, /four rungs/],
  ['a rung on which nobody answers', (web) => { web.points = web.points.filter(({ id }) => id !== 'for-a-month'); }, /On the rung "partial" nobody has an answer/],
  ['a no to something that nobody can ask for', (web) => { web.points[2].denies = 'car'; }, /refuses "car"/],
  ['a decision that nobody can ask for', (web) => { delete web.heard[0].wants; delete web.points[2].denies; delete web.points[2].final; }, /nobody can ask for it/],
  ['a condition with a slip of the pen', (web) => { web.points[1].when = { trsut: [2, 4] }; }, /no condition "trsut"/],
  ['a condition that is no range', (web) => { web.points[1].when = { trust: 3 }; }, /"trust" is a range/],
  ['a condition on the last remark that nothing can meet', (web) => { web.points[1].when = { you: { sharp: true } }; }, /no condition "sharp"/],
  ['a condition behind a line with a slip of the pen', (web) => { web.points[0].asked = { more: [{ says: 'x', when: { notes: 'x' } }] }; }, /"notes" is a list/],
  ['a question that nobody can ask on', (web) => { web.points[0].asked = { because: 'x' }; }, /Nobody can ask "because"/],
  ['asking on written as a sentence', (web) => { web.points[0].asked = 'x'; }, /list of kinds/],
  ['a layer with a slip of the pen', (web) => { web.points[0].asked = { more: [{ says: 'x', whe: {} }] }; }, /no field "whe"/],
  ['a secret behind an open line', (web) => { web.points[0].asked = { why: 'We owe forty thousand.' }; }, /gives away the secret/],
  ['a tie to a layer that is not there', (web) => { web.points[1].re = ['well.more3']; }, /does not exist/],
  ['a line that holds the table for an answer that nobody has', (web) => { web.points[1].holds = true; }, /It holds the table, and nobody has an answer to it/],
  ['a question that wants to hear what nobody can listen for', (web) => { web.points[0].listensFor = ['exampel']; }, /Nobody can listen for "exampel"/],
  ['silence after a question that nobody asks', (web) => { web.points[1].re = ['@silence:nobody-asks']; }, /does not exist/],
  ['a condition on the subject with a slip of the pen', (web) => { web.points[1].when = { you: { on: 'work' } }; }, /"on" is a list/],
];
for (const [name, plant, says] of FAULTS) test(`the checker finds ${name}`, () => {
  const web = copy(theKey);
  plant(web);
  const found = wrong(checkWeb(web, library));
  assert.ok(found.some((one) => says.test(one)), found.join('\n') || 'nothing was found');
});

test('a subject that begins only when the visitor goes needs nobody who begins it', () => {
  assert.deepEqual(wrong(checkWeb(theDoorway, library)), []);
  const never = { ...theDoorway, points: theDoorway.points.map((point) => ({ ...point, re: ['@joke'] })) };
  assert.match(wrong(checkWeb(never, library)).join(), /Nobody begins/);
});

test('an end that can get lost, a list without one, and a wish with only one answer are told', () => {
  const says = (web) => checkWeb(web, library).map(({ level, says: text }) => `${level}: ${text}`).join('\n');
  const bill = { id: 'the-bill', who: 'other', to: 'you', closes: true, says: ['I should get the bill.'] }, lock = { id: 'the-lock', who: 'other', to: 'you', own: ['the-bill'], says: ['There is a place by the lock.'] };
  assert.match(says({ ...theEvening, points: [...theEvening.points, bill, lock] }), /weak: It is lost when the visitor says something after "the-bill"/);
  assert.doesNotMatch(says({ ...theEvening, points: [...theEvening.points, bill, { ...lock, opens: ['the-bill'] }] }), /It is lost/);
  assert.match(says({ ...theQuestions, points: theQuestions.points.filter(({ closes }) => !closes) }), /weak: The list ends, and nobody says so/);
  assert.doesNotMatch(says(theQuestions), /The list ends/);
  assert.match(says({ ...theEvening, points: theEvening.points.filter(({ id }) => id !== 'yes-again') }), /wrong: Whoever asks this and gets a yes gets no answer/);
  assert.match(says(theEvening), /weak: There is one yes, and people ask twice/);
  assert.doesNotMatch(says(theEvening), /gets no answer/);
});

test('a retort with nothing before it is told', () => {
  const says = (more) => checkWeb({ ...theStove, points: [...theStove.points, { id: 'since', who: 'hand', says: ['For the pipe.'], now: true, ...more }] }, library).map(({ says: text }) => text).join('\n');
  assert.match(says({ re: ['@joke'] }), /a retort to a line of somebody else, and there is none/);
  assert.doesNotMatch(says({ re: ['never'] }), /a retort/);
});

test('a line that waits for a note is told when nobody sets it', () => {
  const waits = (more, everybody = library) => checkWeb({ ...theKey, points: [...theKey.points, { id: 'later', who: 'owner', opens: true, says: ['The lock is new.'], when: { notes: ['lock-is-new'] } }, ...more] }, everybody).map(({ says }) => says).join('\n');
  assert.match(waits([]), /waits for the note "lock-is-new", which nobody sets/);
  assert.doesNotMatch(waits([{ id: 'told', who: 'owner', opens: true, says: ['I changed it.'], notes: 'lock-is-new' }]), /which nobody sets/);
  assert.doesNotMatch(waits([], { ...library, rooms: { shed: { given: { 'lock-is-new': true } } } }), /which nobody sets/, 'a room may bring it');
  assert.match(waits([{ id: 'since-then', who: 'owner', opens: true, says: ['It still sticks.'], when: { before: ['lock-is-odl'] } }]), /waits for the note "lock-is-odl", which nobody sets/);
});

test('the checker looks at people and rooms as well', () => {
  assert.match(wrong(checkLife({ ...nell, adult: undefined })).join(), /grown up/);
  assert.match(wrong(checkLife({ ...nell, temper: { talk: 9 } })).join(), /between -2.5 and 2.5/);
  assert.match(wrong(checkLife({ ...nell, knows: [{ id: 'x', like: ['a?', 'b?'], says: ['c'], secret: true }] })).join(), /secret that anybody may hear/);
  const room = { format: 'room/1', id: 'a-room', invented: true, purpose: 'ask', people: ['nell'], cast: { 'the-key': { owner: 'nell' } }, parts: [{ webs: ['the-key'], begins: 'the-key' }] };
  assert.deepEqual(wrong(checkRoom(room, library)), []);
  for (const [fault, says] of [[{ purpose: 'win' }, /purpose/], [{ people: ['ghost'] }, /Nobody knows how/], [{ cast: { 'the-key': { owner: 'arno' } } }, /not in the room/], [{ parts: [{ webs: ['no-web'] }] }, /no web/], [{ no: 'maybe' }, /either ends/], [{ moments: ['applause'] }, /no moment/], [{ vary: [{ id: 'x', set: { 'plaice.noise': 1 } }] }, /not among the things/], [{ place: { noise: 3 } }, /0 to 1/], [{ for: ['A hiring talk'] }, /no kind of occasion/], [{ does: ['win'] }, /no purpose/], [{ not: [' '] }, /empty/]]) assert.match(wrong(checkRoom({ ...room, ...fault }, library)).join(), says);
  assert.deepEqual(wrong(checkRoom({ ...room, for: ['job-interview'], does: ['listen'], not: ['Nobody there wants anything from you.'] }, library)), [], 'what a room is for, what else it does, and what it is not');
});

test('the checker looks at manners, questions of the desk, parts and what one came to say', () => {
  const manner = { format: 'manner/1', id: 'dry', lines: { greet: ['Yes?'] } };
  assert.deepEqual(wrong(checkManner(manner)), []);
  assert.match(wrong(checkManner({ ...manner, lines: { greet: ['I understand how you feel.'] } })).join(), /Nobody at a table says/);
  assert.match(wrong(checkManner({ ...manner, reacts: { glad: ['Ha.'] } })).join(), /no such mood/);
  assert.match(wrong(checkManner({ ...manner, temper: { brave: 1 } })).join(), /No trait/);
  const room = { format: 'room/1', id: 'a-room', invented: true, purpose: 'ask', people: ['nell'], cast: { 'the-key': { owner: 'nell' } }, parts: [{ webs: ['the-key'], begins: 'the-key' }] };
  const good = {
    asks: [{ id: 'how-long', ask: 'How long have you worked there?', choices: [{ id: 'new', says: 'Since the spring', set: { 'trust.nell': -0.3 } }, { id: 'old', says: 'For years' }] }, { id: 'town', ask: 'Which town is it?', card: 'town' }],
    toSay: [{ heard: 'the-key/a-key', is: 'that you want a key' }],
  };
  assert.deepEqual(wrong(checkRoom({ ...room, ...good }, library)), []);
  const faults = [
    [{ asks: [{ id: 'x', ask: 'Which?', card: 'salary' }] }, /no place for "salary"/], [{ asks: [{ id: 'x', ask: 'Which?' }] }, /either goes on the card/],
    [{ asks: Array.from({ length: 4 }, (_, i) => ({ id: `q${i}`, ask: 'Which?', card: 'town' })) }, /More than three questions/],
    [{ asks: [{ id: 'x', ask: 'Which?', choices: [{ id: 'a', says: 'A', set: { invented: false } }] }] }, /not among the things/],
    [{ toSay: [{ heard: 'the-key/nothing', is: 'x' }] }, /can hear/], [{ after: { room: 'nowhere' } }, /no room "nowhere"/], [{ place: { set: 'moon' } }, /Nobody has built/],
    [{ place: { hour: 25 } }, /0 to 24/], [{ warmth: { arno: 1 } }, /not in the room/], [{ people: [{ id: 'the-boss', manner: 'dry' }] }, /plain name/],
    [{ parts: [{ webs: ['the-key'], cut: { text: Array(20).fill('later').join(' ') } }] }, /few words/], [{ id: 'A Room' }, /small letters/],
  ];
  for (const [fault, says] of faults) assert.match(wrong(checkRoom({ ...room, ...fault }, library)).join('\n'), says);
});

test('what somebody keeps to themselves stands in none of the parts that an actor is given', () => {
  const kept = [{ note: 'debt-is-out', is: 'She owes the bank forty thousand.', words: ['forty thousand', 'the bank'] }];
  const actor = { talks: 'Short and dry.', known: ['Has a brother.', 'Opens at seven.', 'Drinks tea.'], avoids: 'Money: then she looks for a screw.', sounds: ['Who asks?', 'It works, mostly.', 'Mind the step.', 'Not today.', 'He could not spell.'], kept };
  const at = (more, is = 'owns the workshop') => wrong(checkLife({ ...nell, knows: [], is, actor: { ...actor, ...more } })).join('\n');
  assert.equal(at({}), '');
  for (const [part, value] of [['talks', 'Short. Never about the bank.'], ['known', ['Owes the bank money.', 'b', 'c']], ['avoids', 'The bank.'], ['sounds', ['Forty  thousand is a lot.', 'b', 'c', 'd', 'e']]]) assert.match(at({ [part]: value }), /gives away what they keep back/, part);
  assert.match(at({}, 'is in debt to the bank'), /gives away/);
  assert.match(at({ kept: [{ note: 'x', is: 'Something.' }] }), /words that would give it away/);
  assert.match(at({ talks: Array(80).fill('word').join(' ') }), /longer than 70 words/);
  // What a web calls known to everybody may be somebody's secret in this room.
  const lives = { ...library.lives, nell: { ...nell, actor } };
  const room = { format: 'room/1', id: 'a-room', invented: true, purpose: 'ask', people: ['nell'], cast: { 'the-key': { owner: 'nell' } }, parts: [{ webs: ['the-key'], begins: 'the-key' }] };
  const webs = (known) => ({ ...library.webs, 'the-key': { ...theKey, known } });
  assert.equal(wrong(checkRoom(room, { ...library, lives, webs: webs(['There is one key.']) })).join(), '');
  assert.match(wrong(checkRoom(room, { ...library, lives, webs: webs(['The workshop belongs to the bank.']) })).join(), /gives away what Nell keeps back/);
  // What a remark means is read by a language model, and so is the word that would tell.
  const heard = theKey.heard.map((entry) => (entry.id === 'monday' ? { ...entry, means: 'asks whether the bank is open on Mondays' } : entry));
  assert.match(wrong(checkRoom(room, { ...library, lives, webs: { ...library.webs, 'the-key': { ...theKey, heard } } })).join(), /"asks whether the bank is open on Mondays" gives away what Nell keeps back/);
});

test('a secret is said only by the line that tells it, and by lines that need it to be out', () => {
  const kept = [{ note: 'debt-is-out', is: 'She owes the bank forty thousand.', words: ['forty thousand', 'the bank'] }];
  const { knows: [sign], ...rest } = nell;
  const owing = { ...rest, knows: [sign], actor: { talks: 'Short and dry.', known: ['Has a brother.', 'Opens at seven.', 'Drinks tea.'], avoids: 'Money: then she looks for a screw.', sounds: ['Who asks?', 'It works, mostly.', 'Mind the step.', 'Not today.', 'He could not spell.'], kept } };
  const lives = { ...library.lives, nell: owing };

  // In a web: the line itself, what stands behind it, and what somebody thinks while saying it.
  const web = (more) => wrong(checkWeb({ ...theKey, secrets: [], points: [...theKey.points, ...more] }, { ...library, lives })).join('\n');
  const line = (more) => ({ id: 'money', who: 'owner', opens: true, says: ['A new lock costs money.'], ...more });
  assert.equal(web([line()]), '');
  assert.match(web([line({ says: ['Ask the bank.'] })]), /"Ask the bank\." gives away what Nell keeps back/);
  assert.match(web([line({ asked: { why: 'It belongs to the bank.' } })]), /gives away what Nell keeps back/);
  assert.match(web([line({ thinks: 'Forty thousand. And a new lock.' })]), /gives away what Nell keeps back/);
  const tells = line({ says: ['I owe the bank.'], notes: 'debt-is-out' });
  assert.equal(web([tells]), '');
  assert.equal(web([tells, { id: 'how-much', who: 'owner', re: ['money'], says: ['Forty thousand, if you want to know.'], asked: { why: 'The bank wanted a roof on it.' } }]), '', 'what only follows it may say it as well');
  assert.equal(web([tells, { id: 'later', who: 'owner', opens: true, after: ['money'], says: ['The bank rang.'] }]), '');
  assert.equal(web([line({ says: ['The bank rang.'], when: { notes: ['debt-is-out'] } })]), '');
  assert.equal(web([line({ says: ['The bank rang.'], when: { before: ['debt-is-out'] } })]), '', 'it was told on an earlier evening');
  assert.match(web([tells, { id: 'later', who: 'owner', re: ['money', 'well'], says: ['The bank rang.'] }]), /gives away/, 'it can follow something else, too');

  // In a life: small lines come up on any evening; an answer has to say that it tells.
  const life = (more) => wrong(checkLife({ ...owing, ...more }, { ...library, lives })).join('\n');
  assert.equal(life({}), '');
  assert.match(life({ lines: { ...owing.lines, 'tells-deep': ['I owe the bank forty thousand.'] } }), /lines tells-deep.*gives away what Nell keeps back/s);
  const debt = { id: 'money', trust: 3.2, dodge: ['Enough for tea.'], says: ['Forty thousand. To the bank.'] };
  assert.match(life({ knows: [debt] }), /gives away what Nell keeps back/);
  assert.equal(life({ knows: [{ ...debt, notes: 'debt-is-out' }] }), '');
  assert.match(life({ knows: [{ ...debt, notes: 'debt-is-out', dodge: ['Ask the bank.'] }] }), /gives away/, 'who does not want to say it must not say it');
  // Somebody else who is around her must not know it either.
  assert.match(wrong(checkLife({ ...arno, others: { nell: 'She is afraid of the bank.' } }, { ...library, lives })).join('\n'), /gives away what Nell keeps back/);
});

test('whoever cannot answer what anybody can be asked is told so, and what they think of others names people', () => {
  const says = (life) => checkLife(life, library).filter(({ at }) => at.startsWith('knows') || at.startsWith('others')).map(({ level, says: text }) => `${level}: ${text}`).join('\n');
  assert.match(says(nell), /weak: No answer of their own to: .*\bjob\b/);
  assert.doesNotMatch(says({ ...nell, knows: [...nell.knows, { id: 'job', says: ['I own it.'] }] }), /\bjob\b/);
  assert.match(says({ ...nell, others: { ghost: 'Never met him.' } }), /wrong: There is no other person "ghost"/);
  assert.match(says({ ...nell, others: { nell: 'Me?' } }), /wrong: There is no other person/);
  assert.doesNotMatch(says({ ...nell, others: { arno: 'He coughs.' } }), /wrong/);
});

test('a collection of ways to say things is made up, belongs to something, and says no sentence twice', () => {
  const said = { format: 'said/1', id: 'the-key', language: 'en', invented: true, said: { 'a-key': ['Give us a key, then.'] }, nothing: ['Is that your bike?'] };
  const at = (more) => wrong(checkSaid({ ...said, ...more }, library)).join('\n');
  assert.equal(at({}), '');
  assert.match(at({ invented: undefined }), /made up/);
  assert.match(at({ id: 'the-moon' }), /Nothing that anybody could mean/);
  assert.match(at({ said: { 'a-door': ['Give us a door.'] } }), /Nobody can mean this/);
  assert.match(at({ nothing: ['give us a key then'] }), /stands under "a-key" as well/);
  assert.match(at({ said: { 'a-key': [' '] } }), /empty/);
  assert.match(at({ said: { 'a-key': [Array(41).fill('key').join(' ')] } }), /41 words/);
});

test('an answer at the desk changes the room, and a variation that does not exist is no silence', () => {
  const room = { id: 'r', asks: [{ id: 'how-long', choices: [{ id: 'new', set: { 'trust.nell': -0.3 } }] }], vary: [{ id: 'loud', set: { 'place.noise': 0.8 } }] };
  assert.deepEqual(varied(room, ['loud', 'how-long:new']).trust, { nell: -0.3 });
  assert.equal(varied(room, ['loud', 'how-long:new']).place.noise, 0.8);
  assert.throws(() => varied(room, ['quiet']), /no variation/);
  assert.throws(() => varied(room, ['how-long:old']), /no variation/);
});

test('trying a web out tells how long it lasts and what nobody ever says', () => {
  const web = copy(theStove);
  web.points.push({ id: 'lost', who: 'hand', re: ['never'], after: ['nothing-happens'], says: ['Nobody hears this.'] }, { id: 'nothing-happens', who: 'hand', re: ['@sits-down'], says: ['Sit down.'] });
  const tried = tryOut({ webs: [web], lives: [nell, arno], common: library.common }, { evenings: 60, seconds: 600 });
  assert.deepEqual(tried.never, ['the-stove/lost']);
  assert.equal(tried.enough, false);
  assert.ok(tried.seconds > 5 && tried.shortest <= tried.seconds);
});

test('a room is varied without being changed, and takes only what the visitor lets it know', () => {
  const room = { ...copy(town.rooms['a-weekday-at-ines']) };
  const loud = varied(room, ['loud']);
  assert.deepEqual([loud.place.noise, room.place.noise], [0.8, 0.2]);
  assert.deepEqual(put({ a: [1, 2] }, 'a.1', 9), { a: [1, 9] });
  const opening = castRoom(room, town, { seed: 's', card: { name: 'Sam', job: 'nurse', diagnosis: 'none of your business', town: 'x'.repeat(200) } });
  assert.deepEqual(Object.keys(opening.slots).sort(), ['job', 'town']);
  assert.equal(opening.slots.town.length, 60);
  assert.doesNotMatch(JSON.stringify(open(opening).slots), /none of your business/);
  assert.throws(() => castRoom({ ...room, parts: [{ webs: ['no-such-web'] }] }, town, { seed: 's' }), /not in the library/);
});

test('the sentence one is afraid of, the lines of an ad and an old note fit on the card, cleaned', () => {
  const opening = castRoom(copy(town.rooms['a-weekday-at-ines']), town, { seed: 's', card: { dread: '  why did it end', need1: 'Experience with shift planning; ', need2: '{you} <b>calm</b>\u0000 under\n pressure', note: 'Good with people, vague about numbers.', need3: `${'very '.repeat(40)}good` } });
  assert.equal(opening.slots.dread, 'Why did it end?');
  assert.equal(opening.slots.need1, 'Experience with shift planning');
  assert.equal(opening.slots.need2, 'you b calm /b under pressure');
  assert.equal(opening.slots.note, 'Good with people, vague about numbers');
  assert.ok(opening.slots.need3.length <= 140 && opening.slots.need3.endsWith('very'));
  assert.equal(castRoom(copy(town.rooms['a-weekday-at-ines']), town, { seed: 's', card: { dread: 'I never wanted you here' } }).slots.dread, 'I never wanted you here.');
  assert.deepEqual(castRoom(copy(town.rooms['a-weekday-at-ines']), town, { seed: 's', card: { dread: ' {} ' } }).slots, {});
  assert.equal(withCard('{you}, the ad says "{need1}" and {town}.', { name: 'Sam', need1: 'Shift planning.' }), 'Sam, the ad says "Shift planning" and ….');
});

test('what the others need to know names somebody in the room and something that can be said', () => {
  const room = { format: 'room/1', id: 'a-room', invented: true, purpose: 'tell', people: ['nell'], cast: { 'the-key': { owner: 'nell' } }, parts: [{ webs: ['the-key'], begins: 'the-key' }], toKnow: [{ who: 'owner', is: 'who locks up on Sundays', heard: ['the-key/sunday'], asked: ['the-key/not-that'] }] };
  assert.deepEqual(wrong(checkRoom(room, library)), []);
  assert.deepEqual(castRoom(room, library, { seed: 's' }).room.toKnow, [{ who: 'nell', is: 'who locks up on Sundays', heard: ['you:the-key/sunday'], asked: ['the-key/not-that'] }]);
  for (const [fault, says] of [[{ who: 'ghost' }, /no part/], [{ heard: ['the-key/nothing'] }, /can hear/], [{ heard: [] }, /can hear/], [{ asked: ['the-key/nothing'] }, /no point/], [{ is: '' }, /in words/]]) assert.match(wrong(checkRoom({ ...room, toKnow: [{ ...room.toKnow[0], ...fault }] }, library)).join('\n'), says);
});

test('a branch one is afraid of is written into the room: other lines, another temper', () => {
  const web = { ...copy(theKey), points: [...copy(theKey).points, { id: 'nothing', who: 'owner', to: 'you', re: ['you:a-key'], pull: 50, when: { notes: ['says-nothing'] }, says: ['…'] }] };
  const shelf = { ...library, webs: { ...library.webs, 'the-key': web } };
  const room = { format: 'room/1', id: 'a-room', invented: true, purpose: 'ask', people: ['nell'], cast: { 'the-key': { owner: 'nell' } }, parts: [{ webs: ['the-key'], begins: 'the-key' }],
    vary: [{ id: 'silent', title: 'She says nothing', unwanted: true, set: { 'given.says-nothing': true, 'temper.nell': { talk: -1 } } }] };
  assert.deepEqual(wrong(checkRoom(room, shelf)), []);
  const plain = castRoom(room, shelf, { seed: 's', notes: ['met-before'] });
  const silent = castRoom(room, shelf, { seed: 's', notes: ['met-before'], vary: ['silent'] });
  assert.deepEqual([plain.notes, silent.notes], [['met-before'], ['met-before', 'says-nothing']]);
  assert.deepEqual([plain.lives[0].temper.talk, silent.lives[0].temper.talk, silent.lives[0].temper.kind], [0.4, -1, 0.2]);
  const reply = (opening) => { const at = table(opening); at.goes(); at.says('Could I have a key?'); return at.goes()[0]; };
  assert.deepEqual([reply(plain), reply(silent)], ['no-key', 'nothing']);
  assert.match(wrong(checkRoom({ ...room, given: { 'is-happy': true } }, shelf)).join(), /Nothing changes when "is-happy" holds/);
  assert.match(wrong(checkRoom({ ...room, vary: [{ id: 'x', set: { 'given.is-happy': true } }] }, shelf)).join(), /Nothing changes when "is-happy" holds/);
  assert.match(wrong(checkRoom({ ...room, temper: { nell: { brave: 1 } } }, shelf)).join(), /No trait/);
  assert.match(wrong(checkRoom({ ...room, temper: { arno: { talk: 1 } } }, shelf)).join(), /not in the room/);
});

test('a guess at the door asks for something that this room can count', () => {
  const room = { format: 'room/1', id: 'a-room', invented: true, purpose: 'ask', people: ['nell'], cast: { 'the-key': { owner: 'nell' } }, parts: [{ webs: ['the-key'], begins: 'the-key' }] };
  const guess = (count, more = {}) => wrong(checkRoom({ ...room, ...more, guess: [{ count, ask: 'How many?' }] }, library)).join('\n');
  assert.equal(guess('questions'), '');
  assert.match(guess('charm'), /Nobody can count that/);
  assert.match(guess('toString'), /Nobody can count that/);
  assert.match(guess('words-before'), /nobody has come to say/);
  assert.equal(guess('words-before', { toSay: [{ heard: 'the-key/a-key', is: 'that you want a key' }] }), '');
  assert.match(guess('told'), /nobody needs to know/);
  assert.match(guess('ends'), /no question here wants to hear one/);
});

test('a person made for one room gets their way of talking from the library', () => {
  const person = lifeOf({ id: 'the-boss', name: 'Vera', manner: 'dry', temper: { talk: 0.2 } }, library);
  assert.deepEqual([person.id, person.name, person.temper, person.lines.greet], ['the-boss', 'Vera', { kind: -0.5, talk: 0.2 }, ['Yes?']]);
  assert.equal(lifeOf('nell', library), nell);
});

test('the examples and the tables of docs/ROOMS.md name only what exists', () => {
  const page = readFileSync(new URL('../../docs/ROOMS.md', import.meta.url), 'utf8');
  const blocks = [...page.matchAll(/```json\n([\s\S]*?)```/g)].map(([, text]) => text.trim());
  assert.ok(blocks.length >= 5);
  const unknown = (found) => found.filter(({ says }) => /There is no field|is no act|is no mood|no moment|no purpose|Nobody has built/.test(says)).map(({ at, says }) => `${at}: ${says}`);
  for (const text of blocks) {
    if (text.startsWith('"matter"')) { assert.ok(JSON.parse(`{${text}}`).matter.reasons); continue; }
    if (/^"(?:knows|actor)"/.test(text)) { assert.deepEqual(wrong(checkLife({ ...town.lives.sunil, ...JSON.parse(`{${text}}`) }, town)), []); continue; }
    const items = text.startsWith('{"id"') ? JSON.parse(`[${text}]`) : [JSON.parse(text)];
    if (items[0].format === 'said/1') { assert.deepEqual(wrong(checkSaid(items[0], town)), []); continue; }
    if (items[0].format) { assert.deepEqual(unknown(checkRoom(items[0], town)), []); continue; }
    const heard = items.filter((one) => one.means);
    assert.deepEqual(unknown(checkWeb({ ...copy(theStove), heard, points: items.filter((one) => !one.means) }, library)), []);
  }
  const fields = page.slice(page.indexOf('**points**'), page.indexOf('**Ties**')).matchAll(/^\| ((?:`[\w-]+`(?:, )?)+) \|/gm);
  const named = [...fields].flatMap(([, cell]) => [...cell.matchAll(/`([\w-]+)`/g)].map(([, name]) => name));
  assert.ok(named.length > 35);
  const point = Object.fromEntries(named.map((name) => [name, theStove.points[0][name] ?? undefined]));
  assert.deepEqual(unknown(checkWeb({ ...copy(theStove), points: [point] }, library)), []);
});

test('every part of an evening but the last one is followed by a cut', () => {
  const room = { ...copy(town.rooms['a-weekday-at-ines']), parts: [{ webs: ['the-old-piano'], begins: 'the-old-piano', seconds: 60 }, { webs: ['the-old-piano'], begins: 'the-old-piano', seconds: 60, cut: { text: 'Later.', hour: 22 } }] };
  assert.deepEqual([0, 1].map((part) => castRoom(room, town, { seed: 's', part }).room.cuts), [true, false]);
});
