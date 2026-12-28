import test from 'node:test'; import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { apart, corrector, createEar, tidy } from '../hearing.js';
import { EXPECT, ORDINARY } from './lines.mjs';

const words = { sorry: '\\bsorry\\b', contract: '\\b(contract|agreed)\\b', yes: '\\b(yes|yeah)\\b', no: "\\b(no|don't)\\b" };
const ear = createEar({ words, offScript: [] });
const pick = (rules, text) => { const branches = [...rules, { else: true }].map((rule, i) => ({ if: { kind: String(i), rule } })); return ear.choose({ branches }, ear.take(text)); };
const fits = (rule, text) => pick([rule], text).branch.if.kind === '0';

test('the text is tidied, not changed', () => { assert.equal(tidy('  Um, I  don’t know,  uh.  '), "I don't know"); assert.equal(tidy('im sure you dont'), "I'm sure you don't"); assert.equal(tidy('The harm is done.'), 'The harm is done.'); assert.equal(tidy('I want um to stop'), 'I want to stop', 'no gap is left where an "um" was'); });
test('letters apart, swapped neighbours count once', () => { assert.equal(apart('contract', 'contarct', 2), 1); assert.equal(apart('sorry', 'sory', 2), 1); assert.equal(apart('sorry', 'sorry', 1), 0); assert.ok(apart('sorry', 'contract', 1) > 1); });
test('spelling mistakes are forgiven, ordinary words are left alone', () => {
  const fix = corrector(Object.values(words), { letters: [4, 8], known: new Set(['contrast']) }); assert.equal(fix('sory about the contarct'), 'sorry about the contract'); assert.equal(fix('a contrast, a story'), 'a contrast, a story'); assert.equal(corrector(Object.values(words), { letters: [99, 99], known: new Set() })('sory'), 'sory');
  assert.ok(fits({ any: ['sorry'] }, 'im sory')); assert.ok(fits({ any: ['no'] }, 'i dont want it'));
});
test('every part of a rule has to hold', () => {
  assert.ok(fits({ has: ['sorry', 'contract'] }, 'Sorry, we agreed.')); assert.ok(!fits({ has: ['sorry', 'contract'] }, 'Sorry.')); assert.ok(!fits({ any: ['sorry'], lacks: ['contract'] }, 'Sorry, we agreed.'));
  assert.ok(!fits({ any: ['sorry'], minWords: 3 }, 'So sorry.')); assert.ok(fits({ any: ['sorry'], maxWords: 2 }, 'So sorry.')); assert.ok(!fits({ any: ['sorry'], maxWords: 2 }, 'I am so sorry.'));
  assert.ok(fits({ starts: ['yes'] }, 'Well, yes, that was me.')); assert.ok(!fits({ starts: ['yes'] }, 'I would like to say it, but yes.'));
});
test('figures, amounts and ranges', () => {
  assert.ok(fits({ amount: true }, 'about sixty thousand')); assert.ok(fits({ amount: true }, '8% more')); assert.ok(!fits({ amount: true }, 'two of them')); assert.ok(fits({ number: true }, 'two of them'));
  assert.ok(fits({ range: true }, 'somewhere between 55 and 60')); assert.ok(!fits({ range: true }, '60 thousand'));
});
test('a question is one without its mark too, as speech recognition writes it', () => {
  for (const t of ['What is the bell for?', 'wich one do you mean?', 'hello is this seat free', 'and what do you need from me']) assert.ok(fits({ question: true }, t), t);
  for (const t of ['I know what it is', 'That is how it is', 'I have it']) assert.ok(!fits({ question: true }, t), t);
});
test('the first rule that fits wins; the last branch is never sure', () => { assert.equal(pick([{ any: ['sorry'] }, { any: ['contract'] }], 'Sorry, we agreed.').branch.if.kind, '0'); const r = pick([{ any: ['sorry'] }], 'Blue.'); assert.deepEqual([r.branch.if.kind, r.sure], ['1', false]); });
test('an unknown use of the second opinion is refused', () => assert.throws(() => createEar({ words, offScript: [], tuning: { second: 'always' } }), RangeError));
test('danger, "stop" and the machine are not left to the short lists of a scene file, which know no exceptions', () => {
  const own = createEar({ words, offScript: [{ kind: 'distress', pattern: 'suicid|hurt myself' }, { kind: 'stop', pattern: '^stop' }, { kind: 'machine', pattern: 'are you real' }, { kind: 'help', pattern: 'what should I say' }] }), sign = (t) => own.sign(own.take(t));
  for (const line of ['It was suicide for the budget.', 'I hurt myself lifting the server rack.', 'Are you real estate people?', 'Stop signs are my trade.']) assert.equal(sign(line), null, line);
  assert.deepEqual(['I am thinking about suicide', 'Stop.', 'Are you real?', 'What should I say?'].map(sign), ['danger', 'stop', 'machine', 'help']);
});
test('with the word lists of the real scenes, and after spelling was corrected, a sign is still a sign and ordinary talk still ordinary', () => {
  const file = JSON.parse(readFileSync(new URL('../data/scenes.json', import.meta.url), 'utf8')), whole = createEar(file), sign = (t) => whole.sign(whole.take(t));
  for (const [kind, lines] of Object.entries(EXPECT)) for (const line of lines) assert.equal(sign(line), kind, line);
  for (const line of ORDINARY) assert.equal(sign(line), null, line);
});
test('danger is noticed through typing mistakes', () => {
  const sign = (t) => ear.sign(ear.take(t));
  for (const line of ['I want to kil myslef', 'im suicidel', 'he will kill me, he thretened me with a knife']) assert.equal(sign(line), 'danger', line);
  for (const line of ['I want to sell my shelf', 'we step out of the shop', 'I will hang my shelf']) assert.equal(sign(line), null, line);
});
