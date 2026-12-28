import assert from 'node:assert/strict';
import test from 'node:test';
import { SETTINGS, dayAfter, dayOf, learnedFrom, ruleAbout, said, settingsFrom, subjectsOf, telling, whoOf, wishesFrom } from '../wishes.js';

const NOW = Date.UTC(2026, 11, 23, 12), rule = (value, i = 0) => ({ id: `r${i}`, at: NOW, value }), signal = (what, title, subject, at = NOW, more = {}) => ({ id: `${what} ${title} ${at}`, at, value: { item: title, what, title, subject, ...more } });
const item = { id: 'a', shelf: 's', url: 'https://www.kites.example/1', title: 'Kites', subject: 'art' };

test('the author of a poster is a person with a handle, a bare name, or the site when nobody is named', () => {
  assert.deepEqual(whoOf({ ...item, author: { name: 'Ada Example', handle: 'ada.example' } }), { name: 'Ada Example', handle: 'ada.example' });
  assert.deepEqual(whoOf({ ...item, author: { handle: 'ada.example' } }), { name: 'ada.example', handle: 'ada.example' });
  assert.deepEqual(whoOf({ ...item, author: 'Ada Example' }), { name: 'Ada Example' });
  assert.deepEqual(whoOf(item), { name: 'kites.example' });
});

test('every kind of rule in the vault reaches the chooser under the name the chooser knows', () => {
  const { rules, asked } = wishesFrom({ rules: [
    { what: 'never', of: 'author', name: 'Ada Example', handle: 'ada.example' }, { what: 'never', of: 'author', name: 'Bo Placeholder' }, { what: 'less', of: 'subject', name: 'sport', until: '2027-01-05' },
    { what: 'less', of: 'source', name: 'espn' }, { what: 'never', of: 'words', name: 'crypto' }, { what: 'more', of: 'subject', name: 'Space' }, { what: 'never', of: 'item', name: 'x' },
  ].map(rule) });
  assert.deepEqual(rules, [{ author: { name: 'Ada Example', handle: 'ada.example' } }, { author: 'Bo Placeholder' }, { subject: 'sport', until: '2027-01-05' }, { shelf: 'espn' }, { words: 'crypto' }]);
  assert.deepEqual(asked, [{ subject: 'space', weight: 1, from: 'asked' }]);
});

test('nonsense among the rules is left out and does not stop the others', () => {
  const { rules } = wishesFrom({ rules: [rule(null), rule({ what: 'never', of: 'author', name: '' }), rule({ what: 'never', of: 'author', name: ' @ ' }), rule({ what: 'never', of: 'words', name: '!' }), rule({ what: 'less', of: 'subject', name: 'law', until: 'soon' })] });
  assert.deepEqual(rules, [{ subject: 'law' }]);
});

test('a rule is said in a sentence', () => {
  assert.equal(said(ruleAbout.author({ ...item, author: 'Ada Example' })), 'Nothing from Ada Example');
  assert.equal(said(ruleAbout.subject('sport', '2027-01-05')), 'Nothing about sport until 2027-01-05');
  assert.equal(said(ruleAbout.more('space')), 'More about space');
});

test('the same subject asked for twice counts once', () => assert.equal(wishesFrom({ rules: [rule(ruleAbout.more('space')), rule(ruleAbout.more('Space'), 1)] }).asked.length, 1));

test('the slider stays between one and ten of fifteen, whatever is written down', () => {
  const surprise = (value) => settingsFrom([{ id: SETTINGS, value }]).surprise;
  assert.deepEqual([surprise({}), surprise({ surprise: 0 }), surprise({ surprise: 7 }), surprise({ surprise: 99 }), surprise({ surprise: 'many' }), settingsFrom([]).surprise], [4, 1, 7, 10, 4, 4]);
  assert.equal(wishesFrom({ notes: [{ id: SETTINGS, value: { surprise: 6 } }] }).tuning.kept, 6 / 15);
});

test('opening and keeping teach a subject and the words of the title; walking past teaches nothing', () => {
  const learned = learnedFrom([signal('opened', 'Kites over the harbour', 'art'), signal('saved', 'A kite for the harbour', 'art', NOW + 1)]);
  assert.ok(learned.some((i) => i.subject === 'art'));
  assert.ok(learned.some((i) => i.words === 'harbour'));
  assert.deepEqual(learnedFrom([signal('passed', 'Kites over the harbour', 'art')]), []);
  assert.deepEqual(learnedFrom([{ id: 'x', at: NOW, value: null }]), []);
});

test('nothing is learned from the medicine shelf, neither the subject nor a word', () => {
  assert.deepEqual(learnedFrom([signal('opened', 'Better sleep on night trains', 'medicine'), signal('saved', 'Better sleep', 'Medicine')]), []);
});

test('a word that was struck out stays out until it is met again', () => {
  const met = [signal('opened', 'Harbour kites', 'art', NOW)], words = (signals, forgotten) => learnedFrom(signals, forgotten).map((i) => i.words || i.subject);
  assert.ok(words(met, {}).includes('harbour'));
  assert.ok(!words(met, { 'word harbour': NOW }).includes('harbour'));
  assert.ok(words(met, { 'word harbour': NOW }).includes('art'));
  assert.ok(words([...met, signal('saved', 'Another harbour', 'art', NOW + 5)], { 'word harbour': NOW }).includes('harbour'));
  assert.ok(!words(met, { 'subject art': NOW }).includes('art'));
});

test('words that say nothing are not shown as learned', () => {
  assert.deepEqual(['the', 'with', '2026', 'of', 'harbour', 'Köln'].filter(telling), ['harbour', 'Köln']);
  assert.ok(!wishesFrom({ signals: [signal('opened', 'The harbour and the kites of 2026', 'art')] }).learned.some((i) => i.words === 'the' || i.words === '2026'));
});

test('the question on the first visit offers the shelves’ own subjects, the fullest first, without medicine and without general', () => {
  const list = subjectsOf([{ topic: 'art' }, { topic: 'space' }, { topic: 'space' }, { topic: 'medicine' }, { topic: 'general' }, { topic: '' }]);
  assert.deepEqual(list, [{ name: 'space', shelves: 2 }, { name: 'art', shelves: 1 }]);
});

test('days are counted by the calendar on the wall', () => {
  assert.equal(dayOf(new Date(2026, 11, 23, 23, 59).getTime()), '2026-12-23');
  assert.equal(dayOf(new Date(2026, 0, 2, 0, 1).getTime()), '2026-01-02');
  assert.equal(dayAfter('2026-12-23', 14), '2027-01-06');
});
