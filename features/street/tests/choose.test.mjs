import test from 'node:test';
import assert from 'node:assert/strict';
import { chooseStreet, learnFrom, ELSE, TUNING } from '../choose.js';

const SUBJECTS = ['space', 'cooking', 'law', 'music', 'games', 'history', 'film', 'climate'];
const DAY = '2026-12-23', cases = (n) => Array.from({ length: n }, (_, i) => ({ id: `case ${i}`, kind: 'case', arm: 'com' }));
/** 24 shelves, three for each subject, 12 items on each, every item by somebody else. */
const shelves = () => Array.from({ length: 288 }, (_, i) => { const shelf = i % 24, subject = SUBJECTS[shelf % 8]; return { id: `i${i}`, shelf: `shelf ${shelf}`, subject, author: `author ${i}`, title: `${subject}ish thing number${i} corner${i % 5}`, text: 'plain words', url: `https://page${i}.example/`, at: `2026-12-23T0${i % 9}:00:00Z`, kind: 'post', score: (i * 7919) % 1000 }; });
const freeze = (x) => { if (x && typeof x === 'object' && !Object.isFrozen(x)) { Object.freeze(x); Object.values(x).forEach(freeze); } return x; };
const street = (more = {}) => chooseStreet(freeze({ items: shelves(), places: cases(19), day: DAY, seed: 7, ...more }));
const tally = (list, of) => list.reduce((n, x) => ({ ...n, [of(x)]: (n[of(x)] ?? 0) + 1 }), {});
const ASKED = [{ subject: 'space', weight: 50, from: 'asked' }, { subject: 'law', weight: 30, from: 'asked' }, { subject: 'music', weight: 20, from: 'asked' }];
const loose = { tuning: { perShelf: 99 } }; // where a test is about shares, three shelves for a subject are too few for the limit of a shelf

test('every place gets one item, no item and no author twice, in the order of the places', () => {
  const twins = shelves().map((i, n) => ({ ...i, author: `author ${n % 40}` })), got = street({ items: twins });
  assert.deepEqual(got.map((x) => x.place.id), cases(19).map((p) => p.id));
  assert.equal(new Set(got.map((x) => x.item.id)).size, 19);
  assert.equal(new Set(got.map((x) => x.item.author)).size, 19);
});
test('an author is the same however the name is written, and one page hangs once', () => {
  const same = shelves().map((i, n) => (n % 2 ? { ...i, author: n % 4 === 1 ? 'Ada ' : { handle: 'ada', name: 'Ada L.' } } : i)), page = shelves().map((i) => ({ ...i, url: i.subject === 'space' ? 'https://www.one.example/a/?utm_source=x' : i.url }));
  assert.ok(street({ items: same }).filter((x) => /ada/i.test(x.item.author.handle ?? x.item.author)).length <= 1);
  assert.ok(street({ items: page, interests: ASKED }).filter((x) => x.item.url.includes('one.example')).length <= 1);
});
test('the same seed and day give the same street, another seed or day another one', () => {
  const ids = (o) => street(o).map((x) => x.item.id).join();
  assert.equal(ids(), ids());
  assert.notEqual(ids(), ids({ seed: 8 }));
  assert.notEqual(ids(), ids({ day: '2026-12-24' }));
});
test('what was asked for gets its share, and some places stay open for something else', () => {
  const got = street({ interests: ASKED, ...loose }), n = tally(got, (x) => x.share), kept = Math.round(19 * TUNING.kept), main = 19 - kept;
  assert.equal(n[ELSE], kept);
  for (const { subject, weight } of ASKED) assert.ok(Math.abs(n[subject] - main * weight / 100) <= 1, `${subject}: ${n[subject]}`);
  for (const x of got) assert.equal(x.share === ELSE, !['space', 'law', 'music'].includes(x.item.subject));
});
test('without interests all subjects take turns', () => {
  const n = Object.values(tally(street(), (x) => x.item.subject));
  assert.equal(n.length, 8);
  assert.ok(Math.max(...n) - Math.min(...n) <= 1);
});
test('a rule beats everything, at once and as long as it holds', () => {
  const none = (rule, is) => assert.equal(street({ interests: ASKED, rules: [rule] }).filter((x) => is(x.item)).length, 0, JSON.stringify(rule));
  const first = street({ interests: ASKED })[0].item;
  none({ subject: 'Space' }, (i) => i.subject === 'space');
  none({ author: first.author.toUpperCase(), until: DAY }, (i) => i.author === first.author);
  none({ shelf: 'shelf 0' }, (i) => i.shelf === 'shelf 0');
  none({ words: 'Corner3 thing' }, (i) => /corner3/.test(i.title));
  assert.ok(street({ interests: ASKED, rules: [{ subject: 'space', until: '2026-12-22' }] }).some((x) => x.item.subject === 'space'));
  assert.deepEqual(street({ rules: SUBJECTS.map((subject) => ({ subject })) }), []); // rather an empty street than a broken promise
});
test('"less of this author" is kept however the author is written, and "less of these words" in the plural too', () => {
  const by = (author) => shelves().map((i, n) => (n % 9 === 0 ? { ...i, author, title: `Elections in town ${n}` } : i)), hangs = (author, rule) => street({ items: by(author), rules: rule ? [rule] : [] }).filter((x) => /^Elections/.test(x.item.title)).length;
  const bob = { handle: '@bob.example', name: 'Bob  Marsh' };
  assert.equal(hangs(bob), 1, 'without a rule one of them hangs');
  for (const rule of [{ author: bob }, { author: 'bob.example' }, { author: '@Bob.example' }, { author: 'bob marsh' }, { author: { name: 'Bob Marsh' } }, { words: 'election' }, { words: 'Elections' }]) assert.equal(hangs(bob, rule), 0, JSON.stringify(rule));
  assert.equal(hangs('Bob Marsh', { author: bob }), 0);
  for (const rule of [{ author: {} }, { author: 7 }, { author: ' @ ' }, { words: 'x' }, { words: '...' }]) assert.throws(() => hangs(bob, rule), TypeError, `${JSON.stringify(rule)} could never hit anything, so it is refused aloud`);
});
test('one author under two spellings hangs once', () => {
  const ways = ['Ann Lee', 'ANN  LEE', { handle: '@annlee', name: 'Ann Lee' }, { handle: 'annlee' }], items = shelves().map((i, n) => ({ ...i, author: ways[n % 4] }));
  assert.equal(street({ items }).length, 2, '"annlee" alone has no name to be known by'); // until the item with both names hangs, nobody knows that they are one
  assert.equal(street({ items: items.filter((i) => i.author !== ways[3]) }).length, 1);
});
test('the street does not depend on which shelf arrived first', () => {
  const ids = (items) => street({ interests: ASKED, items }).map((x) => x.item.id);
  assert.deepEqual(ids(shelves().reverse()), ids(shelves()));
});
test('the public score decides nothing', () => {
  const ids = (score) => street({ interests: ASKED, items: shelves().map((i, n) => ({ ...i, score: score(n) })) }).map((x) => x.item.id);
  assert.deepEqual(ids((n) => n), ids((n) => (n === 77 ? 1e9 : -n)));
});
test('somebody who floods a shelf gets one place, and one shelf at most three', () => {
  const flood = Array.from({ length: 600 }, (_, i) => ({ ...shelves()[0], id: `f${i}`, author: 'farmer', url: `https://farm.example/${i}`, at: '2026-12-23T23:00:00Z' })), names = flood.map((i, n) => ({ ...i, author: `farmer ${n}` }));
  assert.ok(street({ items: [...shelves(), ...flood], interests: ASKED }).filter((x) => x.item.author === 'farmer').length <= 1);
  assert.ok(Math.max(...Object.values(tally(street({ items: [...shelves(), ...names], interests: ASKED }), (x) => x.item.shelf))) <= 3);
});
test('at most one quarrel hangs in a street', () => {
  const angry = shelves().map((i, n) => (n % 3 ? { ...i, title: `${i.title} what a disgrace` } : n % 2 ? { ...i, quarrel: true } : i));
  assert.ok(street({ items: angry, interests: ASKED }).filter((x) => x.item.quarrel || /disgrace/.test(x.item.title)).length <= 1);
});
test('what hung before does not hang again, and its author waits three days', () => {
  const before = street({ interests: ASKED }), seen = before.map((x) => ({ id: x.item.id, author: x.item.author, day: '2026-12-22' })), items = shelves().map((i, n) => ({ ...i, author: `author ${n % 100}` }));
  assert.ok(street({ interests: ASKED, seen: before.map((x) => x.item.id) }).every((x) => !before.some((b) => b.item.id === x.item.id)));
  const authors = new Set(seen.map((s) => s.author)), again = (day) => [1, 2, 3, 4, 5, 6].reduce((n, seed) => n + street({ interests: ASKED, items, seed, seen: seen.map((s) => ({ ...s, day })) }).filter((x) => authors.has(x.item.author)).length, 0);
  assert.equal(again('2026-12-20'), 0);
  assert.ok(again('2026-12-01') > 0);
});
test('inside a subject the words of what was opened come first', () => {
  const me = [...ASKED, { words: 'corner2', weight: 3, from: 'opened' }], got = street({ interests: me, ...loose }).filter((x) => x.share === 'space');
  const near = shelves().filter((i) => i.subject === 'space' && /corner2/.test(i.title)).length; // seven of 36
  assert.equal(got.filter((x) => /corner2/.test(x.item.title)).length, Math.min(got.length, near));
});
test('words can be asked for like a subject, short ones too', () => {
  const items = [...shelves(), { ...shelves()[0], id: 'ai', author: 'somebody', title: 'What AI can do', url: 'https://ai.example' }];
  assert.ok(street({ items, interests: [{ words: 'AI', weight: 1 }] }).some((x) => x.item.id === 'ai' && x.why === 'You asked for the words “AI”, and they are in it.'));
});
test('items from shelves without a subject hang as something else, and a rule on a subject knows them by its word', () => {
  const mixed = shelves().map((i) => (i.subject === 'space' ? { ...i, subject: 'general', title: `${i.title} space` } : i)), of = (o) => street({ items: mixed, interests: ASKED.slice(1), ...o }).filter((x) => x.item.subject === 'general');
  const many = Array.from({ length: 20 }, (_, seed) => of({ seed })).flat();
  assert.ok(many.length > 0 && many.every((x) => x.share === ELSE && x.why === 'Something else: its shelf has no subject.'));
  assert.equal(Array.from({ length: 20 }, (_, seed) => of({ seed, rules: [{ subject: 'space' }] })).flat().length, 0);
});
test('products go to the stalls, the rest to cases and columns, and nothing stays empty for that', () => {
  const places = [...cases(8), { id: 'column', kind: 'column' }, ...Array.from({ length: 4 }, (_, i) => ({ id: `stall ${i}`, kind: 'stall' }))], items = shelves().map((i, n) => (n % 4 ? i : { ...i, kind: 'product' }));
  for (const x of street({ places, items, interests: ASKED })) assert.equal(x.place.kind === 'stall', x.item.kind === 'product');
  assert.equal(street({ places }).length, 13);
});
test('too few items: what is there hangs, with a true reason', () => {
  assert.deepEqual(street({ items: [] }), []);
  const got = street({ items: shelves().slice(0, 5), interests: ASKED });
  assert.equal(got.length, 5);
  assert.equal(got.find((x) => x.item.subject === 'cooking').share, ELSE);
});
test('every item can say why it hangs there, in one plain sentence', () => {
  const learned = [...ASKED, { subject: 'games', weight: 4, from: 'opened' }];
  for (const interests of [[], ASKED, learned]) for (const { why } of street({ interests })) assert.match(why, /^[A-Z][^!\u2014]{8,110}\.$/);
  assert.ok(street({ interests: learned }).some((x) => x.why === 'You have opened things about games before.'));
});

const item = (subject, title = 'telescope mirror') => ({ id: 'x', shelf: 's', subject, title, kind: 'post' });
const weight = (list, name) => list.find((i) => (i.subject ?? i.words) === name)?.weight ?? 0;
test('opening teaches, saving teaches more, and what was asked for stays as it is', () => {
  const once = learnFrom(freeze([...ASKED]), freeze({ kind: 'opened', item: item('games') })), saved = learnFrom(ASKED, { kind: 'saved', item: item('games') });
  assert.deepEqual(once.slice(0, 3), ASKED);
  assert.ok(weight(once, 'games') > 0 && weight(once, 'telescope') > 0 && weight(saved, 'games') > weight(once, 'games'));
  assert.equal(weight(learnFrom(ASKED, { kind: 'opened', item: item('space') }), 'space'), 50);
});
test('looking alone teaches nothing, and staying keeps an interest alive without ever counting more than one opening', () => {
  assert.deepEqual(learnFrom(ASKED, { kind: 'stayed', seconds: 9999, item: item('games') }), ASKED);
  let me = learnFrom([], { kind: 'opened', item: item('games') });
  for (let i = 0; i < 20; i++) me = learnFrom(me, { kind: 'opened', item: item('law', 'nothing') });
  const faded = weight(me, 'games'), stay = (list, times, seconds) => (times ? stay(learnFrom(list, { kind: 'stayed', seconds, item: item('games') }), times - 1, seconds) : weight(list, 'games'));
  assert.ok(stay(me, 1, 60) > faded && stay(me, 1, 60) < faded + 0.2);
  assert.ok(stay(me, 50, 9999) <= 1);
});
test('one opening moves little, a few make a new subject, never more than a third of the street, and it fades when nothing follows', () => {
  let me = ASKED; const has = () => street({ interests: me, ...loose }).filter((x) => x.share === 'games').length;
  me = learnFrom(me, { kind: 'opened', item: item('games') }); assert.ok(has() <= 2);
  for (let i = 0; i < 4; i++) me = learnFrom(me, { kind: 'opened', item: item('games') });
  assert.ok(has() >= 3, `${has()}`);
  for (let i = 0; i < 50; i++) me = learnFrom(me, { kind: 'saved', item: item('games') });
  assert.ok(has() <= 19 / 3, `${has()}`);
  for (let i = 0; i < 400; i++) me = learnFrom(me, { kind: 'opened', item: item('space', 'nothing') });
  assert.equal(has(), 0);
});
test('"less" takes back what an opening has taught', () => {
  const once = learnFrom([], { kind: 'opened', item: item('games') });
  assert.deepEqual(learnFrom(once, { kind: 'less', item: item('games') }), []);
});
test('wrong input is an error with words', () => {
  for (const more of [{ day: 'today' }, { seed: undefined }, { items: [{ id: 'a', shelf: 's', kind: 'song' }] }, { places: [{ id: 'a', kind: 'wall' }] }, { interests: [{ weight: 2 }] }, { interests: [{ words: 'telescope', from: 'opened' }] }, { rules: [{ until: DAY }] }, { items: null }]) assert.throws(() => street(more), TypeError);
  for (const event of [null, { kind: 'seen', item: item('law') }, { kind: 'opened' }, { kind: 'stayed', item: item('law'), seconds: -1 }]) assert.throws(() => learnFrom([], event), TypeError);
});
test('with only a few shelves the street is still full', () => {
  const few = shelves().filter((i) => new Set(shelves().map((x) => x.shelf).slice(0, 2)).has(i.shelf)), got = street({ items: few, interests: ASKED });
  assert.ok(few.length >= 19 && new Set(few.map((i) => i.shelf)).size === 2, `${few.length}`);
  assert.equal(got.length, 19);
});
