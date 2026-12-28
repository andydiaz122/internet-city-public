// How much two remarks are alike by their words: what counts as the same, and what must never pass for it.
import test from 'node:test';
import assert from 'node:assert/strict';
import { nearest, stem } from '../../sim/alike.js';

/** Runs a generator to its end. */
const all = (steps) => { for (;;) { const { done, value } = steps.next(); if (done) return value; } };

const WORDINGS = [
  "You can't sell that.", 'Keep it.', 'Sell it.', "I'd let it go.", 'Who plays it?', 'When does he play it?', 'How old is it?', 'Whose piano is it?', 'Is it any good?', 'Will you play for us?', 'I play a little.', "I can't play.",
  "I'll give you fifty.", 'I could help carry.', 'Did you say yes?', 'Is it already sold?', 'When do you have to decide?', 'Do you play the piano?', 'What do you do?', 'Do you have children?', 'How are you?', 'Nice place.', 'I had piano lessons as a child.',
];
const PIANO = ['piano', 'old piano', 'thing'];
/** How much a remark is like one of these wordings, at a table that calls the piano "it". */
const alike = (text, like, { it = PIANO } = {}) => all(nearest([...new Set([...WORDINGS, like])].map((one) => ({ key: one, text: one, asks: one.endsWith('?'), it })), { names: ['Walt'] }))(text).get(like) ?? 0;
const near = (a, b, more) => { const likes = alike(a, b, more); assert.ok(likes >= 0.55, `"${a}" and "${b}": ${likes.toFixed(2)}`); };
const far = (a, b, more) => { const likes = alike(a, b, more); assert.ok(likes < 0.5, `"${a}" and "${b}": ${likes.toFixed(2)}`); };

test('a word is the same word in all its forms', () => {
  for (const row of ['sell sells selling sold', 'decide decided deciding', 'leave leaving left', 'stop stopped stopping', 'story stories', 'family families', 'house houses', 'carry carried carries', 'pay paid paying', 'child children']) {
    assert.equal(new Set(row.split(' ').map(stem)).size, 1, row);
  }
  for (const [a, b] of [['letter', 'let'], ['thing', 'think'], ['bus', 'but'], ['glass', 'glad']]) assert.notEqual(stem(a), stem(b), `${a}, ${b}`);
});

test('the thing the table talks about may be called by its name, or "it"', () => {
  near('Who plays the piano?', 'Who plays it?');
  near('Just sell the thing.', 'Sell it.');
  near('Whose is it?', 'Whose piano is it?');
  near('How old is that old piano?', 'How old is it?');
  far('My brother had piano lessons.', 'Keep it.');
  far('Who plays the piano?', 'Who plays it?', { it: ['ticket'] });
});

test('who is meant matters as much as what is done', () => {
  near('Do you play?', 'Do you play the piano?');
  far('I play a little.', 'Do you play the piano?');
  far('How old are you?', 'How old is it?');
  far('Did Walt play well?', 'Do you play the piano?');
  near('Do we have to decide?', 'When do you have to decide?');
});

test('who, when and why ask for different things, and a question is no proposal', () => {
  far('When does he play it?', 'Who plays it?');
  assert.ok(alike('Sell it.', 'Sell it.') > 1.2 * alike('Sell it.', 'Is it already sold?'));
  assert.ok(alike('Has it been sold?', 'Is it already sold?') > alike('Has it been sold?', 'Sell it.'));
});

test('one way of saying a thing is as good as another', () => {
  near('I would give twenty.', "I'll give you fifty.");
  near('Have you said yes yet?', 'Did you say yes?');
  near('When must you decide?', 'When do you have to decide?');
  near('Have you got kids?', 'Do you have children?');
  near('What do you do for work?', 'What do you do for a living?');
  near("Can't you play for us?", 'Will you play for us?');
});

test('what one of the two denies speaks against it', () => {
  assert.equal(alike("Don't sell it.", 'Sell it.'), 0);
  assert.ok(alike("Don't sell that.", "You can't sell that.") > 0.6);
  far('Do not keep it.', 'Keep it.');
});

test('one word in common is not enough when both speak of something of their own', () => {
  far('Nice dog.', 'Nice place.');
  far('How old are you?', 'How are you?');
});
