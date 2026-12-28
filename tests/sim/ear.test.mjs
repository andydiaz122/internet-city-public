// The ear: which of many meanings a remark has, by its nearest example and by what all examples together have taught.
import test from 'node:test';
import assert from 'node:assert/strict';
import { earOf } from '../../sim/ear.js';

const WAYS = {
  sell: ['Sell it.', 'You should sell it.', 'Take the offer.', 'Is there a buyer?', 'The market is good now.', 'Take the money.', 'Let a buyer have it.', 'Somebody will pay for it.', 'Get a good price for it.', 'Put it in the paper.', 'The price will only fall.', 'A dealer would take it.',
    'Money is money.', 'Let the dealer have it.', 'Ask what they would pay.', 'Turn it into money.', 'Say yes to the dealer.', 'I would take the offer.', 'Sell while there is a buyer.', 'Find a buyer in town.', 'An offer like that comes once.', 'Let them pay and be done.'],
  keep: ['Keep it.', 'You should keep it.', 'It belongs here.', 'Let it stay where it is.', 'Never let it go.', 'It has always stood here.', 'It is a part of this room.', 'You would miss it.', 'The room would be empty.', 'It stays in the family.', 'Hold on to it.', 'Your mother would want it here.',
    'Things like that belong in a family.', 'Do not give it away.', 'It is home here.', 'Leave it in its corner.', 'You will be sorry when it is gone.', 'The corner would look bare.', 'It should stay with you.', 'It grew old here.', 'Nobody throws out a memory.', 'It is worth more to you.'],
  who: ['Who plays it?', 'Who used to play?', 'Does anybody play it?', 'Is it ever played?', 'Whose hands were on it?'],
};
const meanings = Object.entries(WAYS).map(([key, like]) => ({ key, like, asks: key === 'who', web: 'the-harp' }));
const ear = (more = {}) => earOf({ madeOf: [{}], meanings: () => meanings, it: { 'the-harp': ['harp'] }, names: ['Ada'], ...more });
const best = (one, text, now) => one.rank(text, now)[0]?.key;

test('what somebody means is found although no example says it like that', () => {
  const one = ear();
  const text = 'A dealer with money, a price, a market: what more?';
  const before = one.rank(text).find(({ key }) => key === 'sell')?.sure ?? 0;
  one.learn();
  const after = one.rank(text)[0];
  assert.equal(after.key, 'sell');
  assert.ok(after.sure > 0.5 && after.sure > before + 0.1, `${before.toFixed(2)} before it had learned, ${after.sure.toFixed(2)} after`);
});

test('until it has learned, the nearest example decides', () => {
  const one = ear();
  assert.equal(best(one, 'You should really keep the harp.'), 'keep');
  assert.equal(best(one, 'Who plays the harp?'), 'who');
  assert.deepEqual(one.rank('Bananas.'), []);
});

test('it learns the same in one go and in many small steps, every time', () => {
  const [whole, slices, again] = [ear(), ear(), ear()];
  assert.equal(whole.learn(), true);
  let steps = 0;
  while (!slices.learn(0.05)) steps += 1;
  assert.ok(steps > 3, `${steps} steps`);
  again.learn();
  for (const text of ['Give it to somebody who pays.', 'It stood here before you.', 'Did your mother play?']) {
    assert.deepEqual(slices.rank(text), whole.rank(text), text);
    assert.deepEqual(again.rank(text), whole.rank(text), text);
  }
});

test('a page never waits long for it', () => {
  const one = ear();
  // By the work it does, not by the clock of a busy computer.
  const before = process.cpuUsage();
  one.learn(1);
  const { user, system } = process.cpuUsage(before);
  assert.ok((user + system) / 1000 < 40, `${(user + system) / 1000} ms of computing for a step of one`);
});

test('what cannot be meant now does not take anything away from the rest', () => {
  const one = ear();
  one.learn();
  const open = one.rank('Take the money and be glad.');
  const less = one.rank('Take the money and be glad.', { could: (key) => key !== 'keep' });
  assert.equal(less.some(({ key }) => key === 'keep'), false);
  assert.ok(less[0].sure >= open[0].sure);
});

test('"it" is what the table is talking about', () => {
  const letter = { key: 'letter', like: ['Who wrote it?', 'Who wrote the letter?'], asks: true, web: 'the-letter' };
  const one = earOf({ madeOf: [{}], meanings: () => [...meanings, letter], it: { 'the-harp': ['harp'], 'the-letter': ['letter'] }, names: [] });
  assert.equal(best(one, 'Who plays the harp?', { current: 'the-letter' }), 'who');
  assert.equal(best(one, 'Who wrote that letter?', { current: 'the-harp' }), 'letter');
});

test('the same room opened again has the same ear, another one has its own', () => {
  const parts = [{}, 'cast'];
  assert.equal(ear({ madeOf: parts }), ear({ madeOf: [...parts] }));
  assert.notEqual(ear({ madeOf: parts }), ear({ madeOf: [{}, 'cast'] }));
});
