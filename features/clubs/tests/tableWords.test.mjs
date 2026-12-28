import test from 'node:test';
import assert from 'node:assert/strict';
import { clean, quoting, textOf, wordsIn } from '../tableWords.js';

test('words are counted as a reader counts them, and nothing slips under the limit', () => {
  assert.equal(wordsIn(''), 0); assert.equal(wordsIn(' one  two\nthree '), 3); assert.equal(wordsIn('It is 8:00, isn\u2019t it?'), 5);
  assert.equal(wordsIn('\u6f22'.repeat(240)), 120); assert.equal(wordsIn('a'.repeat(2400)), 120);
});
test('cleaning keeps lines and takes away what nobody sees', () => {
  assert.equal(clean(' a\r\nb\u2028c\n\n\n\nd\te '), 'a\nb\nc\n\nd e'); assert.equal(clean('ab\u202ecd\u200b'), 'abcd');
  assert.equal(clean('\ud83d\udc69\u200d\ud83d\udd2c'), '\ud83d\udc69\u200d\ud83d\udd2c'); // joined signs stay joined
  assert.throws(() => clean(null), TypeError);
});
test('a passage from another turn is marked with its writer; short or changed ones are not found', () => {
  const turn = { id: 't', by: 'ada', parts: ['The glue gave way in the wet winter, not the wood, and nobody saw it.'] };
  const text = 'You wrote: "The glue gave way in the wet winter, not the wood" and I saw it.';
  const parts = quoting(text, [turn]);
  assert.equal(textOf(parts), text); assert.deepEqual(parts.map((p) => typeof p === 'string'), [true, false, true]); assert.equal(parts[1].by, 'ada');
  assert.deepEqual(quoting('The glue gave way in the end.', [turn]), ['The glue gave way in the end.']);
  const again = quoting(text, [{ id: 'u', by: 'ben', parts }]); // a quote of a quote belongs to the first writer
  assert.ok(again.some((p) => p.by === 'ada'));
  assert.equal(textOf([{ ...parts[1], text: null }]), '[words taken back]');
});
