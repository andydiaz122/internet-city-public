// Whose question it is, and what a remark means at this table.
import test from 'node:test';
import assert from 'node:assert/strict';
import { calledIn, mentions, toYou } from '../../sim/meant.js';
import { readByRules } from '../../sim/read.js';
import { arno, bank, common, learnedScene, nell, table, theClock } from './smallRoom.mjs';

const knows = (life, ...more) => ({ ...life, knows: [...(life.knows ?? []), ...more] });
const owner = { ...knows(nell, { id: 'job', says: ['I own the place.'], asked: { why: 'Because nobody else wanted it.' } }, { id: 'age', trust: 3.5, dodge: ['Old enough to choose who asks.'], says: ['Fifty-eight.'] }), others: { arno: ['He coughs, and he stays late.'] } };
const hand = knows(arno, { id: 'job', says: ['I do what she says.'] });
const at = (lives = [owner, hand], more = {}) => { const one = table({ webs: [theClock], lives, common, moments: bank, seed: '1', ...more, room: { seated: true } }); one.goes(3); return one; };
const read = (one, text) => readByRules(text, learnedScene(one.talk)).move;

test('a question that anybody can be asked goes to whoever was spoken to, else to the last speaker', () => {
  const one = at();
  assert.equal(read(one, 'Nell, what do you do for a living?').key, 'you:nell/job');
  assert.equal(read(one, 'Arno, what do you do for a living?').key, 'you:arno/job');
  const last = one.events.findLast(({ kind }) => kind === 'line').who;
  assert.equal(read(one, 'What do you do for a living?').key, `you:${last}/job`);
});

test('"What does Arno do?" asks Arno, "What do you think of Arno?" asks somebody else about him', () => {
  const one = at();
  const [does, thinks] = [read(one, 'What does Arno do for a living?'), read(one, 'What do you think of Arno?')];
  assert.deepEqual([does.key, does.to], ['you:arno/job', 'arno']);
  assert.deepEqual([thinks.key, thinks.to], ['you:nell/about-arno', 'nell']);
  one.says('What do you think of Arno?');
  one.goes(1);
  assert.equal(one.events.findLast(({ kind }) => kind === 'line').text, 'He coughs, and he stays late.');
});

test('a question to which somebody has no answer is still understood, and they say that they do not know', () => {
  const one = at();
  const move = one.says('Arno, have you got any children?');
  assert.deepEqual([move.act, move.key, move.to], ['ask', undefined, 'arno']);
  one.goes(1);
  const line = one.events.findLast(({ kind }) => kind === 'line');
  assert.deepEqual([line.who, line.point], ['arno', 'common/unknown@arno']);
});

test('what somebody tells only later is kept back in their own words', () => {
  const one = at();
  one.says('Nell, how old are you?');
  one.goes(1);
  assert.equal(one.events.findLast(({ kind }) => kind === 'line').text, 'Old enough to choose who asks.');
});

test('behind an answer to such a question stands more, as behind every line', () => {
  const one = at();
  one.says('Nell, what do you do for a living?');
  one.goes(1);
  one.says('Why?');
  one.goes(1);
  assert.equal(one.events.findLast(({ kind }) => kind === 'line').text, 'Because nobody else wanted it.');
});

test('a name is a name, not a piece of a word', () => {
  assert.equal(mentions('The knell of the bell', 'Nell'), false);
  assert.equal(mentions("Is it Nell's?", 'Nell'), true);
  const people = [{ id: 'nell', name: 'Nell' }, { id: 'arno', name: 'Arno' }];
  assert.deepEqual(calledIn('Nell, is that true?', { people }), { bare: 'is that true?', called: 'nell' });
  assert.deepEqual(calledIn('Is that true, Arno?', { people }), { bare: 'Is that true?', called: 'arno' });
  assert.deepEqual(calledIn('I asked Arno about it.', { people }), { bare: 'I asked Arno about it.', called: null });
  assert.equal(toYou('What does Arno think of it?', people), 'What do you think of it?');
  assert.equal(toYou("Is that Arno's coat?", people), 'Is that your coat?');
});

test('just after something private a remark has to mean something else plainly', () => {
  const clear = read(at(), 'I mend clocks.');
  assert.equal(clear.key, 'you:the-clock/i-mend');
  const one = at();
  one.says('I have cancer.');
  one.goes(2);
  const vague = 'They want to mend whatever they can of it.';
  assert.equal(read(one, vague).key, undefined);
  one.says(vague);
  assert.equal(one.talk.yours.move.private, 'still');
  assert.equal(read(one, 'I mend clocks.').key, 'you:the-clock/i-mend', 'what plainly means another thing is another thing');
});

test('a name at the beginning is a call only if somebody is spoken to', () => {
  const people = [{ id: 'nell', name: 'Nell' }, { id: 'arno', name: 'Arno' }];
  const calls = ['Arno, is that true?', 'Arno is that true?', 'Arno can you mend it?', 'Arno have you got the key?', 'Nell what do you think?', 'Nell would that help?', 'Arno stop it.', 'Arno!', 'Arno is it broken?', 'Arno thanks for the key.', 'Nell yes please.', 'Nell whats that?', 'Arno lets go.'];
  const speaks = ['Arno can have it.', 'Arno has it.', 'Arno has the key.', 'Nell would take him.', 'Nell will never sell.', 'Arno is right.', "Arno's right.", 'Arno and Nell are right.', 'Nell wants to keep it.', 'Arno said it already.', "Arno doesn't want it.", 'Nell should ask him.'];
  for (const text of calls.filter((text) => text !== 'Arno!')) assert.ok(calledIn(text, { people }).called, text);
  for (const text of speaks) assert.deepEqual(calledIn(text, { people }), { bare: text, called: null }, text);
});

test('a name between two commas is a call, except in a list or behind the word for somebody', () => {
  const people = [{ id: 'nell', name: 'Nell' }, { id: 'arno', name: 'Arno' }, { id: 'ida', name: 'Ida' }];
  assert.deepEqual(calledIn('And you, Arno, what do you do?', { people }), { bare: 'And you, what do you do?', called: 'arno' });
  for (const text of ['Tell me, Arno, does it still go?', 'You know, Nell, I would keep it.', 'Thanks, Ida, that helps.']) assert.ok(calledIn(text, { people }).called, text);
  for (const text of ['I asked Nell, Arno, and Ida.', 'Nell, Arno, Ida: who has the key?', 'My aunt, Ida, had one like it.', 'The other hand, Arno, is new.']) assert.notEqual(calledIn(text, { people }).called, text.includes('aunt') ? 'ida' : 'arno', text);
  const one = at();
  assert.equal(read(one, 'And you, Arno, what do you do for a living?').key, 'you:arno/job');
  assert.equal(read(one, 'And you, Nell, what do you do for a living?').key, 'you:nell/job');
});

test('what is told of somebody here is no question about them', () => {
  const one = table({ webs: [theClock], lives: [owner, hand], common, moments: bank, seed: '1', room: { seated: true } }); one.goes(3);
  for (const text of ['Arno can do it.', 'Arno can have it.', 'Nell would take it.', 'Arno has it.', 'Nell will never sell.', 'Arno is right.']) assert.equal(read(one, text).asks, false, text);
  assert.equal(read(one, 'What do you think of Arno?').asks, true);
});

test('what the visitor would do is something else than what somebody here would do', () => {
  const offers = { ...theClock, heard: [...theClock.heard, { id: 'i-take-it', act: 'offer', means: 'would take the clock home', like: ["I'd take it.", 'I would take it home.', 'I could take it home with me.', "I'll have it."] }] };
  const one = table({ webs: [offers], lives: [owner, hand], common, moments: bank, seed: '1', room: { seated: true } }); one.goes(3);
  for (const text of ["I'd take it.", 'I would take it home, Nell.', 'I could take it home.']) assert.equal(read(one, text).key, 'you:the-clock/i-take-it', text);
  for (const text of ['Nell would take it.', 'Arno could take it home.', 'Arno would take it home with him.']) assert.notEqual(read(one, text).key, 'you:the-clock/i-take-it', text);
  for (const text of ['Arno is right I would take it home.', "Nell knows I'd take it."]) assert.equal(read(one, text).key, 'you:the-clock/i-take-it', text);
});

test('an example with a name in it counts like the same words without the name, because the name is taken off what is said', () => {
  const asks = { ...theClock, heard: [...theClock.heard, { id: 'whats-wrong', act: 'ask', asks: true, about: 'hand', means: 'asks the one who winds it up what is the matter', like: ["What's the matter, {hand}?", 'Is something wrong, {hand}?', 'What is it, {hand}?', 'Are you all right, {hand}?'] }] };
  const one = table({ webs: [asks], lives: [owner, hand], common, moments: bank, seed: '1', room: { seated: true } }); one.goes(3);
  assert.equal(read(one, "What's the matter, Arno?").key, 'you:the-clock/whats-wrong');
  assert.equal(read(one, 'Arno, is something wrong?').key, 'you:the-clock/whats-wrong');
  assert.deepEqual(one.talk.graph.meanings().find(({ key }) => key === 'you:the-clock/whats-wrong').like.slice(0, 2), ["What's the matter?", 'Is something wrong?']);
  // It is Arno's to answer. Asked of Nell, the same words are not about him.
  assert.notEqual(read(one, "What's the matter, Nell?").key, 'you:the-clock/whats-wrong');
  assert.equal(read(one, "Nell, what's the matter with Arno?").key, 'you:the-clock/whats-wrong');
});

test('whoever is asked for the very words gives a quotation: no greeting, no apology, no question of their own', () => {
  const quote = { ...theClock, points: [...theClock.points, { id: 'which-words', who: 'owner', to: 'you', act: 'ask', asks: true, first: true, pull: 90, listensFor: ['words'], says: ['What did they say first?'] }, { id: 'those', who: 'owner', to: 'you', re: ['@answer:which-words'], says: ['Just that?'] }] };
  for (const text of ['Sorry about the lift.', 'How are you?', 'Good morning.', 'Thank you for coming.', 'Would you like a coffee?']) {
    const one = table({ webs: [{ ...quote, points: quote.points.filter(({ id }) => id !== 'it-stopped') }], lives: [owner, hand], common, moments: bank, seed: '1', room: { seated: true } }); one.goes(1);
    assert.equal(one.said.at(-1), 'which-words');
    const move = read(one, text);
    assert.deepEqual([move.act, move.asks, move.key, move.lacks], ['answer', false, undefined, undefined], text);
    assert.equal(read(one, 'I mend clocks.').key, 'you:the-clock/i-mend', 'what counts in this subject counts here too');
  }
});
