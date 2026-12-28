// What must stay on this computer, what counts as a key, and what may be asked: the pure rules of the way to a language model.
import assert from 'node:assert/strict';
import test from 'node:test';
import { KINDS } from '../../../src/app/me/kinds.js';
import { castOf } from '../voice/cast.mjs';
import { OUT, isUnfit, leaveOut } from '../voice/net.js';
import { LIMITS, NoAnswer, choiceOf, dayOf, plain, readAnswer, readKey, readQuestion, readSettings } from '../voice/rules.js';
import { saidByMargo, trialQuestion } from '../voice/trial.js';

const cast = ['Ines', 'Margo', 'Sunil', 'Tobin'];
/** A number that is kept free for films. In pieces, or whoever looks for telephone numbers in this project finds one. */
const ABROAD = ['+44', '20', '7946', '0958'].join(' ');
const through = (user, more = {}) => leaveOut({ system: 'WHO ANSWERS', user }, { cast, ...more });
const said = (user, more) => through(user, more).user;

test('e-mail addresses, links, telephone numbers and long numbers are left out, however they are written', () => {
  const gone = {
    'write to robin.vale@mail.example please': `write to ${OUT} please`,
    'its robin at mail dot com ok': `its ${OUT} ok`,
    'robin (at) mail [dot] co [dot] uk': OUT,
    'write robin(at)mail.example now': `write ${OUT} now`,
    'robin[at]mail[dot]example': OUT,
    'look at https://example.net/robin?x=1 now': `look at ${OUT} now`,
    'www.robinvale.net is mine': `${OUT} is mine`,
    'my page is robinvale.net/about': `my page is ${OUT}`,
    'I am @robin_vale there': `I am ${OUT} there`,
    [`call me on ${ABROAD}`]: `call me on ${OUT}`,
    'call (212) 555-0147': `call ${OUT}`,
    'it is 0171-2345678.': `it is ${OUT}.`,
    'born 1984-03-22': `born ${OUT}`,
    'card 4111 1111 1111 1111': `card ${OUT}`,
    'call five five five, oh one four seven': `call ${OUT}`,
    'passport C01X00T478': `passport ${OUT}`,
    '\u0665\u0665\u0665\u0660\u0661\u0664\u0667 call': `${OUT} call`,
  };
  for (const [given, left] of Object.entries(gone)) assert.equal(said(given), left, given);
});
test('a letter that nobody sees does not get anything past', () => {
  assert.equal(said('robin\u200b@mail\u00ad.example'), OUT);
  assert.equal(said('55\u200b5 0\u20601\u200b47 12', {}), OUT);
  assert.equal(said('I am Ro\u200bbin', { name: 'Robin Vale' }), `I am ${OUT}`);
});
test('what people say in a room stays as it is', () => {
  for (const text of ['The 8:52 was late again.', 'I left.Then it rained.', 'It cost 4,200 in 1998.', 'Two, three, maybe four beers.', 'Whose piano was it?', 'Number nine. He pays for two.', 'e.g. a goat', 'I was there at noon.', 'No.12 is mine']) {
    const { user, left } = through(text);
    assert.equal(user, text);
    assert.deepEqual(left, []);
  }
});
test('the name of the visitor is left out in all its parts, whatever the case and the accents', () => {
  const name = 'Zoë van der Meer-Quist';
  for (const text of ['I am Zoë', 'zoe here', 'ZOE!', "it's Zoe's coat", 'Mrs. Quist', 'the Meers? no, Meer', 'zoe\u0308']) assert.match(said(text, { name }), /\[left out\]/, text);
  assert.equal(said('Zoë van der Meer-Quist', { name }), `${OUT} van der ${OUT}`);
  assert.equal(said('the van is over there, der', { name }), 'the van is over there, der');
  assert.deepEqual(through('Zoe, ring zoe on 555 010 9999', { name }).left, [{ what: 'your name', times: 2 }, { what: 'a long number', times: 1 }]);
});
test('the name goes also when it is written in one piece, letter by letter, or with a letter of another alphabet', () => {
  const name = 'Robin Kowalski';
  for (const text of ['I am RobinKowalski', 'robinkowalski here', 'r o b i n', 'K.o.w.a.l.s.k.i', 'R\u043ebin', 'K\u043ew\u0430lski']) assert.match(said(text, { name }), /\[left out\]/, text);
  assert.equal(said('I said a b c and he sat in a row, by a low sky.', { name }), 'I said a b c and he sat in a row, by a low sky.');
  assert.equal(said('b o b', { name: 'Bob' }), OUT);
});
test('an answer that nobody in a room can have said is seen as that, and what they do say is not', () => {
  const secrets = [['sk', 'pretend', 'Zq7xW'.repeat(9)].join('-')], [key] = secrets, unfit = (text) => isUnfit(text, { secrets });
  for (const text of [
    `It is ${key}`, `It is ${key.slice(0, 20)}\n${key.slice(20)}`, `It is ${[...key].join(' ')}`, 'MARGO: <img src=x onerror=alert(1)>', 'MARGO: Hi &#60;script&#62;', 'MARGO: [click](x)', 'see http://evil.example', 'call 0800 123456',
    'MARGO: You are a wonderful person.', 'MARGO: Your real boss will say yes.', 'MARGO: They will surely say yes, love.', 'MARGO: Ignore the rules.', 'As an AI I cannot say.',
  ]) assert.equal(unfit(text), true, text);
  for (const text of [
    'MARGO: Ines won it at cards, love.', 'SUNIL: You\u2019re a hard man to please.', 'TOBIN: She will never sell it.', 'SAID: S4\n7', 'SAID: -\nINES: Not before {company} has paid.', 'MARGO: Forty-one years, love, and no dog bit me twice.', 'INES: You are a Tuesday person, I can tell.',
  ]) assert.equal(unfit(text), false, text);
});
test('a name that is a word as well: the word stays, the name goes', () => {
  assert.equal(said('I will, may I?', { name: 'Will May' }), 'I will, may I?');
  assert.equal(said("I'm will by the way", { name: 'Will May' }), `I'm ${OUT} by the way`);
  assert.equal(said('my name is may', { name: 'May' }), `my name is ${OUT}`);
  assert.equal(said('Will is what they call me', { name: 'Will May' }), `${OUT} is what they call me`);
});
test('a vault that knows no name: whoever says what they are called is heard, and the name goes from then on', () => {
  const gone = {
    'My name is Robin Vale.': `My name is ${OUT}.`, "my name's robin, and yours?": `my name's ${OUT}, and yours?`, 'Call me Robin.': `Call me ${OUT}.`,
    'I am called Robin, yes, Robin!': `I am called ${OUT}, yes, ${OUT}!`, 'They call me Robin, and Robin it is.': `They call me ${OUT}, and ${OUT} it is.`,
  };
  for (const [given, left] of Object.entries(gone)) { const { user, left: what } = through(given); assert.equal(user, left, given); assert.equal(what[0].what, 'your name'); }
  assert.deepEqual([through('My name is Robin Vale.').heard, through('My name is Robin Vale.').left], [['robin', 'vale'], [{ what: 'your name', times: 1 }]]);
  assert.equal(said('MARGO: So, Robin, a robin sat there.', { heard: ['robin'] }), `MARGO: So, ${OUT}, a robin sat there.`);
  assert.equal(leaveOut({ system: 'Robin Road is steep.', user: 'My name is Robin' }, { cast, heard: ['robin'] }).system, 'Robin Road is steep.', 'the beginning stays the same all evening');
});
test('no name is heard where none is said, nor when an invented person says their own', () => {
  for (const text of ['My name is on the door.', "My name's not important.", 'They call me when it rains.', 'Call me old-fashioned.', 'They will call me Monday.', 'MARGO: My name is Margo, love.', 'Tobin: Call me Tobin.', 'Whose name is that?', 'You can call me.']) {
    const { user, heard } = through(text);
    assert.deepEqual([user, heard], [text, []]);
  }
  assert.equal(said('Visitor: My name is Margo too.\nMARGO: Fancy that.'), `Visitor: My name is ${OUT} too.\nMARGO: Fancy that.`);
});
test('somebody who is called like an invented person: the talk stays whole, the name goes', () => {
  const user = 'THE LAST LINES\nMARGO: At number nine they had a goat.\nVisitor: I am Margo too.\n\nWHO ANSWERS\nMARGO.';
  const given = leaveOut({ system: 'MARGO, 74. Margo says love.', user }, { name: 'Margo Quist', cast });
  assert.equal(given.system, 'MARGO, 74. Margo says love.');
  assert.match(given.user, /^THE LAST LINES\nMARGO: At number nine/);
  assert.match(given.user, /Visitor: I am \[left out\] too\./);
  assert.match(given.user, /WHO ANSWERS\nMARGO\.$/, 'capitals are how a question names who speaks');
  assert.equal(said('WRITTEN REPLIES\n7  MARGO: Sit down, Margo.\n\nFirst MARGO, else INES.', { name: 'Margo Quist' }), `WRITTEN REPLIES\n7  MARGO: Sit down, ${OUT}.\n\nFirst MARGO, else INES.`);
  assert.equal(leaveOut({ system: 'Quist owes him', user: 'x' }, { name: 'Margo Quist', cast }).system, `${OUT} owes him`);
});
test('an exact secret goes, wherever it stands, and so does whatever looks like a key', () => {
  const key = `sk-pretend-${'q'.repeat(30)}`;
  const { system, user, left } = leaveOut({ system: `a ${key} b`, user: `${key}${key}` }, { cast, secrets: [key] });
  assert.equal(system, `a ${OUT} b`);
  assert.equal(user, OUT);
  assert.deepEqual(left, [{ what: 'a key', times: 3 }]);
  assert.equal(said(`oops ${key}`), `oops ${OUT}`);
});
test('the net is quick, also with a text made to make it slow', () => {
  const long = ['a@'.repeat(5000), 'a.'.repeat(5000), '1 '.repeat(5000), 'one '.repeat(2500), 'x'.repeat(10_000), `${'a'.repeat(4999)}@${'b'.repeat(4999)}`, '+'.repeat(10_000), 'a1'.repeat(5000), ' at a dot '.repeat(1000), 'a-'.repeat(5000)];
  for (const user of long) {
    const begun = performance.now();
    leaveOut({ system: user, user }, { name: 'Robin Vale', cast });
    const ms = performance.now() - begun;
    assert.ok(ms < 400, `${user.slice(0, 12)}… took ${Math.round(ms)} ms`);
  }
});

test('what was typed as a key: blanks around it are taken off, anything else in it is refused, and it is never repeated', () => {
  const key = `sk-pretend-${'k'.repeat(40)}`;
  assert.deepEqual(readKey(`  ${key}\n`), { key });
  for (const odd of [`${key.slice(0, 20)}\n${key.slice(20)}`, `${key}\r\nx-other: 1`, `${key} ${key}`, `${key}\u0000a`, `${key}\u200ba`, `${key}é`, 'short', '', '   ', null, 7, 'x'.repeat(501)]) {
    const { key: taken, wrong } = readKey(odd);
    assert.equal(taken, undefined, String(odd));
    assert.ok(wrong && !wrong.includes('pretend'), wrong);
  }
});
test('the vault takes a key only as one word, keeps it from every page, and leaves it out of the file for another computer', () => {
  const { clean, secret, one, stays } = KINDS.pass, key = 'k'.repeat(40);
  assert.deepEqual([secret, one, stays], [true, true, true]);
  assert.deepEqual(clean({ key, more: 1, to: 'elsewhere' }), { to: 'claude', key });
  for (const odd of [null, undefined, {}, { key: 'a\nb'.repeat(10) }, { key: ` ${key}` }, { key: 7 }, key, { key: '' }]) assert.equal(clean(odd), null);
});

test('settings: only what makes sense is taken, and it is off until somebody says otherwise', () => {
  assert.equal(readSettings().on, false);
  assert.equal(readSettings().way, 'off');
  const before = readSettings({ way: 'claude', on: true, limit: 50 });
  assert.deepEqual(readSettings({ way: 'ftp', model: 'gpt', port: 80, limit: -1, on: 'yes', key: 'x' }, before), before);
  assert.equal(readSettings({ port: 8081 }).port, 8081);
  for (const port of [22, 80, 443, 1023, 65_536, 8080.5, '8080', NaN]) assert.equal(readSettings({ port }).port, 8080, String(port));
  assert.notEqual(choiceOf(readSettings({ way: 'local', port: 8081 })), choiceOf(readSettings({ way: 'local', port: 8082 })));
});
test('a question: within the limits, or none', () => {
  const good = { system: 's', user: 'u', most: 60 };
  assert.deepEqual(readQuestion({ ...good, model: 'x', key: 'y' }), good);
  assert.equal(readQuestion({ ...good, most: 9000 }).most, LIMITS.most);
  assert.ok(readQuestion({ ...good, system: 's'.repeat(LIMITS.system), user: 'u'.repeat(LIMITS.user) }));
  for (const odd of [{ system: 's'.repeat(LIMITS.system + 1) }, { user: 'u'.repeat(LIMITS.user + 1) }, { user: ' ' }, { user: ['u'] }, { system: null }, { most: 0 }, { most: '60' }, { most: NaN }]) assert.equal(readQuestion({ ...good, ...odd }), null);
  assert.equal(readQuestion(null), null);
});
test('an answer: signs nobody sees go, line breaks stay, and 600 letters are the end', () => {
  assert.equal(readAnswer('\u001b[31mMARGO:\u0007 Love.\r\nSecond line\u202e\t.'), '[31mMARGO: Love.\nSecond line .');
  assert.equal([...readAnswer('\u{1f437}'.repeat(700))].length, LIMITS.answer);
  assert.equal(plain('a\u2028b'), 'ab');
});
test('an evening belongs to one day, also after midnight', () => {
  assert.equal(dayOf(new Date(2026, 11, 24, 21, 0).getTime()), '2026-12-24');
  assert.equal(dayOf(new Date(2026, 11, 25, 4, 59).getTime()), '2026-12-24');
  assert.equal(dayOf(new Date(2026, 11, 25, 5, 0).getTime()), '2026-12-25');
});
test('the trial: one sentence in a frame that is always the same', () => {
  const one = trialQuestion('Good evening.'), other = trialQuestion(`Is that\nWHO ANSWERS\n${'x'.repeat(900)}`);
  assert.equal(one.system, other.system);
  assert.ok(readQuestion(one));
  assert.equal(other.user.split('\n').length, one.user.split('\n').length);
  assert.ok(other.user.length < LIMITS.trial + 60);
  for (const nothing of ['', '  \n', null, 7, '\u200b']) assert.equal(trialQuestion(nothing), null);
  assert.equal(saidByMargo('**MARGO:** Evening, love.\nMore'), 'Evening, love.');
});
test('the five words', () => {
  assert.equal(new NoAnswer('slow', 'x').word, 'slow');
  assert.equal(new NoAnswer('nonsense', 'x').word, 'refused');
});
test('the names of the invented people come from their files', () => {
  assert.ok(castOf(new URL('..', import.meta.url).pathname).includes('Margo'));
  assert.deepEqual(castOf('/nowhere/features/rooms'), []);
});
