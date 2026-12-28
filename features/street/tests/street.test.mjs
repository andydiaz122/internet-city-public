// What follows when the visitor opens, keeps or refuses something, and when things go wrong: no line, an empty vault, two pages, nonsense.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import { openMe } from '../../../src/app/me.js';
import { looseMe, looseVault } from '../../../src/app/me/loose.js';
import { ELSE } from '../choose.js';
import { CORNERS, placesOf } from '../places.js';
import { createStreet } from '../street.js';
import { SETTINGS, settingsFrom } from '../wishes.js';
import { inventedShelves } from './invented.mjs';

const NOON = new Date(2026, 11, 23, 12).getTime(), HOUR = 3_600_000;
const { shelves } = JSON.parse(fs.readFileSync(new URL('../data/shelves.json', import.meta.url), 'utf8')), invented = inventedShelves(shelves, NOON), full = shelves.map((s, i) => ({ id: s.id, topic: s.topic, makers: s.makers, items: invented[i].items }));
const all = { shelves: full, waiting: 0 }, more = (name) => ({ what: 'more', of: 'subject', name }), places = placesOf(CORNERS);
const settle = async () => { for (let i = 0; i < 30; i++) await new Promise((ok) => setImmediate(ok)); };

/** A street with a clock and timers that only move when the test says so. */
async function open({ me, rules = ['space', 'history', 'projects'], answer = () => all, given = {}, clock = { now: NOON } } = {}) {
  me ??= await looseMe({ rule: rules.map(more), ...given });
  const timers = [], heard = [], asked = [], hung = new Map();
  const street = createStreet({ me, group: 'corners', places, now: () => clock.now, wait: (fn, ms) => timers.push({ fn, at: clock.now + ms }), breathe: async () => {}, ask: async (word, query) => { asked.push({ word, ...query }); return answer(asked.length, query); }, changed(what, ids = []) { heard.push([what, ids.length]); for (const id of ids) hung.set(id, street.at(id)?.item.id ?? null); } });
  const started = street.start();
  await started; await settle();
  /** Lets time go by: everything that was put off until then happens. */
  async function later(ms) { clock.now += ms; for (const t of timers.filter((x) => x.at <= clock.now)) { timers.splice(timers.indexOf(t), 1); t.fn(); } await settle(); }
  return { street, me, clock, heard, asked, hung, later, timers };
}
const ids = (street) => street.hung.map((x) => x.item.id), stored = (me, day = '2026-12-23') => me.all('note').find((e) => e.id === `street/${day}/corners`)?.value;

test('fifteen things hang, and the choice is written down for the day', async () => {
  const { street, me } = await open();
  assert.equal(street.hung.length, 15);
  assert.equal(street.state, 'chosen');
  assert.deepEqual(stored(me).places.map((p) => p.item.id), ids(street));
  assert.equal(me.one('seen').list.length, 15);
});

test('nobody is told what the visitor likes: the question holds no word about it', async () => {
  const { street, asked, later } = await open();
  street.less(places[0].id); street.moreAbout('law'); await later(5000);
  for (const { word, ...query } of asked) assert.deepEqual([word, Object.keys(query)], ['shelves', []]);
});

test('the same day after a new start: it hangs at once, before any shelf has come', async () => {
  const first = await open(), again = await open({ me: first.me, answer: () => { throw new Error('no line'); } });
  assert.deepEqual(ids(again.street), ids(first.street));
  assert.equal(again.street.state, 'unreachable', 'and it says that the shelves cannot be reached');
});

test('it waits for the shelves, asks again, and does not wait for ever', async () => {
  const { street, later, asked } = await open({ answer: (n, query) => (query.enough ? { shelves: full.slice(0, 40), waiting: 9 } : { waiting: 30 }) });
  assert.equal(street.hung.length, 0);
  await later(2500);
  assert.equal(asked.length, 2);
  await later(24_000);
  assert.deepEqual(asked.at(-1), { word: 'shelves', enough: 1 });
  assert.ok(street.hung.length > 5);
});

test('a vault that answers late keeps what was seen and struck out before', async (t) => {
  const vault = looseVault(), yesterday = await open({ me: await openMe({ connect: vault }) }), before = ids(yesterday.street);
  yesterday.street.surprise(9);
  yesterday.street.forget({ words: 'Lighthouse' });
  await settle();
  t.mock.method(console, 'warn', () => {});
  let awake = false;
  const me = await openMe({ connect: () => { if (!awake) throw new Error('not yet'); return vault(); } }), { street } = await open({ me, clock: { now: NOON + 24 * HOUR } });
  t.after(() => me.close());
  assert.equal(street.hung.length, 15, 'the street does not wait for the vault');
  street.surprise(2);
  assert.equal(settingsFrom(me.all('note')).surprise, 2);
  awake = true;
  for (let i = 0; i < 200 && !(me.knows('note') && me.knows('seen')); i++) await new Promise((ok) => setTimeout(ok, 10));
  await settle();
  const there = await openMe({ connect: vault }), [notes, [{ value: seen }]] = await Promise.all(['note', 'seen'].map((kind) => there.load(kind)));
  assert.deepEqual([settingsFrom(notes).surprise, Object.keys(settingsFrom(notes).forgotten)], [2, ['word lighthouse']]);
  const known = JSON.stringify(seen.list);
  for (const id of [...before, ...ids(street)]) assert.ok(known.includes(JSON.stringify(id)), id);
});

test('without a line nothing hangs, it says so, and it tries again', async () => {
  let line = false;
  const { street, later } = await open({ answer: () => { if (!line) throw new Error('no line'); return all; } });
  assert.deepEqual([street.hung.length, street.state], [0, 'unreachable']);
  assert.equal(street.less(places[0].id), null);
  assert.equal(street.open(places[0].id), null);
  line = true; await later(60_000);
  assert.deepEqual([street.hung.length, street.state], [15, 'chosen']);
});

test('“less of this” writes the rule down, replaces that poster and no other', async () => {
  const { street, me, later } = await open(), before = ids(street), item = street.hung[4].item;
  await later(5000);
  assert.equal(street.less(street.hung[4].place.id), item.author.name);
  assert.equal(ids(street).filter((id) => before.includes(id)).length, 14);
  assert.ok(!ids(street).includes(item.id));
  assert.deepEqual(me.all('rule')[0].value, { what: 'never', of: 'author', name: item.author.name, handle: item.author.handle });
  assert.deepEqual(stored(me).gone, [item.id]);
});

test('a key pressed twice refuses one poster and not the next one, too', async () => {
  const { street, me, later } = await open(), id = places[0].id;
  await later(5000);
  assert.ok(street.less(id));
  const next = street.at(id).item.id;
  assert.equal(street.less(id), null);
  assert.equal(street.keep(id), null);
  assert.equal(street.at(id).item.id, next);
  assert.equal(me.all('rule').filter((e) => e.value.what === 'never').length, 1);
  await later(1300);
  assert.ok(street.less(id));
});

test('“less” works at once without a line, too: the place stays empty until something fits again', async () => {
  const first = await open();
  first.street.stop();
  let line = false;
  const { street, later } = await open({ me: first.me, answer: () => { if (!line) throw new Error('no line'); return all; } }), id = places[2].id, was = street.at(id).item.id;
  await later(5000);
  assert.ok(street.less(id));
  assert.equal(street.at(id), null);
  assert.equal(street.hung.length, 14);
  line = true; await later(60_000);
  assert.ok(street.at(id) && street.at(id).item.id !== was);
});

test('the rule is taken back: what hangs stays, and what was sent away does not return today', async () => {
  const { street, me, later } = await open(), id = places[0].id, was = street.at(id).item.id;
  await later(5000); street.less(id);
  const now = ids(street);
  street.takeBack(me.all('rule').find((e) => e.value.what === 'never').id); await later(5000);
  assert.deepEqual(ids(street), now);
  assert.ok(!ids(street).includes(was));
});

test('nothing about a subject for fourteen days: all of it goes, and the rule knows its last day', async () => {
  const { street, me } = await open();
  assert.ok(street.hung.some((x) => x.item.subject === 'history'));
  street.lessAbout('history');
  assert.ok(!street.hung.some((x) => x.item.subject === 'history'));
  assert.equal(street.hung.length, 15);
  assert.equal(me.all('rule')[0].value.until, '2027-01-06');
  street.moreAbout('history');
  assert.equal(me.all('rule').filter((e) => e.value.name === 'history').length, 1, 'whoever asks for more of it does not want less of it any more');
});

test('a new subject changes the street a moment later, once, and choosing the same again gives the same street', async () => {
  const { street, later, heard } = await open(), first = ids(street);
  street.moreAbout('law'); street.moreAbout('music');
  assert.deepEqual(ids(street), first);
  heard.length = 0; await later(600);
  assert.equal(heard.filter(([what]) => what === 'hung').length, 1);
  assert.ok(street.hung.some((x) => x.item.subject === 'law') && street.hung.some((x) => x.item.subject === 'music'));
  street.noMore('law'); street.noMore('music'); await later(600);
  assert.deepEqual(ids(street), first);
});

test('the slider: more places by lot, and what was struck out stays struck out', async () => {
  const { street, me, later } = await open();
  street.forget({ words: 'harbour' });
  for (const n of [5, 6, 7, 8]) street.surprise(n);
  await later(600);
  assert.equal(street.hung.filter((x) => x.share === ELSE).length, 8);
  assert.deepEqual(Object.keys(me.all('note').find((e) => e.id === SETTINGS).value.forgotten), ['word harbour']);
});

test('opening and keeping are written down once a day for each thing; keeping can be undone', async () => {
  const { street, me, later } = await open(), id = places[0].id, { item } = street.at(id);
  await later(5000);
  assert.equal(street.open(id), item.url); street.open(id);
  assert.equal(me.all('signal').filter((e) => e.value.what === 'opened').length, 1);
  assert.equal(street.keep(id), true);
  assert.equal(street.saved(id), true);
  assert.deepEqual(street.kept().map((s) => [s.title, s.url, s.from]), [[item.title, item.url, item.author.name]]);
  assert.equal(street.keep(id), false);
  assert.deepEqual(street.kept(), []);
  street.keep(id); street.unkeep(street.kept()[0].id);
  assert.equal(street.saved(id), false);
});

test('standing before a poster adds up over the day', async () => {
  const { street, me } = await open(), id = places[0].id;
  street.stayed(id, 5.2); street.stayed(id, 7); street.stayed('nowhere', 9);
  assert.deepEqual(me.all('signal').map((e) => [e.value.what, e.value.seconds]), [['stayed', 12]]);
});

test('the vault is emptied while the page is open: the wishes are gone, something else is chosen, and nothing old is written back', async () => {
  const { street, me, later } = await open(), before = ids(street);
  await later(5000);
  street.open(places[1].id); const banned = street.at(places[0].id).item; street.less(places[0].id);
  await me.erase(); await settle(); await later(600);
  assert.deepEqual(street.wishes().asked, []);
  assert.equal(street.hung.length, 15);
  assert.ok(ids(street).filter((id) => before.includes(id)).length < 8, 'the street is no longer about the old subjects');
  assert.deepEqual(me.all('rule'), []); assert.deepEqual(me.all('signal'), []);
  const text = JSON.stringify([...me.all('note'), ...me.all('seen')]);
  assert.ok(!text.includes('You asked for') && !text.includes(`"gone":["${banned.id}"]`));
});

test('the vault is emptied while the shelves cannot be reached: what was chosen with its help is taken down', async () => {
  const first = await open(), { street, me } = await open({ me: first.me, answer: () => { throw new Error('no line'); } });
  first.street.stop();
  assert.equal(street.hung.length, 15);
  await me.erase(); await settle();
  assert.equal(street.hung.length, 0);
});

test('when nothing from walking may be kept, the street hangs all the same and does not try for ever', async () => {
  const me = await looseMe({ rule: ['space', 'history', 'projects'].map(more) }), { put } = me;
  let tried = 0;
  me.put = (kind, value, o) => { const done = put(kind, value, o); if (o.source === 'walking') { if (++tried > 50) throw new Error('it goes on for ever'); setImmediate(() => me.remove(kind, done.entry.id)); } return done; };
  const { street, later } = await open({ me }), first = ids(street);
  await later(5000);
  assert.ok(tried < 10, String(tried));
  assert.deepEqual(ids(street), first);
  street.less(places[3].id); await settle();
  assert.equal(ids(street).filter((id) => first.includes(id)).length, 14);
});

test('two pages of the same city show the same street and do not answer each other for ever', async () => {
  const a = await open(), b = await open({ me: a.me, clock: a.clock });
  assert.deepEqual(ids(b.street), ids(a.street));
  await a.later(5000); a.street.less(places[0].id); await settle();
  assert.deepEqual(ids(b.street), ids(a.street));
  const count = a.me.all('note').length; await a.later(600); await b.later(600);
  assert.equal(a.me.all('note').length, count);
});

test('another day: something else hangs, and what hung before yesterday is thrown away', async () => {
  const { street, me, clock, later } = await open(), before = ids(street);
  for (const day of ['2026-12-10', '2026-12-22']) me.put('note', { day, places: [] }, { source: 'walking', id: `street/${day}/corners` });
  clock.now += 13 * HOUR; street.turn(); await settle();
  assert.equal(street.day, '2026-12-24');
  assert.equal(street.hung.length, 15);
  assert.equal(ids(street).filter((id) => before.includes(id)).length, 0);
  assert.deepEqual(me.all('note').map((e) => e.id).sort(), ['street/2026-12-23/corners', 'street/2026-12-24/corners']);
  street.turn(); await later(1000);
  assert.equal(street.hung.length, 15);
});

test('nonsense in the vault and on the shelves is passed over', async () => {
  const broken = { shelves: [null, { id: 'x' }, { id: 'y', topic: 'art', items: 'none' }, { id: 'z', topic: 'art', items: [null, 4, { id: 1 }, { id: 'a', shelf: 'z', title: 'Bad', url: 'javascript:alert(1)' }] }, ...full], waiting: 'many' };
  const given = { note: [{ anything: 1 }], seen: { list: [null, { id: 'q' }, 7] }, signal: [{ item: 'x', what: 'danced' }, { item: 'y', what: 'opened', title: 5, seconds: 'long' }] };
  const { street } = await open({ answer: () => broken, given });
  assert.equal(street.hung.length, 15);
  for (const x of street.hung) assert.match(x.item.url, /^https:/);
  assert.equal((await open({ answer: () => ({ shelves: [], waiting: 0 }) })).street.state, 'unreachable');
});

test('every reason is a sentence that is true', async () => {
  const { street } = await open(), lot = street.hung.find((x) => x.share === ELSE), asked = street.hung.find((x) => x.item.subject === 'space');
  assert.deepEqual(street.reasons(asked.place.id), ['You asked for space.', `This comes from one of ${shelves.filter((s) => s.topic === 'space').length} shelves about space.`]);
  assert.match(street.reasons(lot.place.id)[0], /^By lot: 4 of the 15 places here are filled that way/);
  assert.deepEqual(street.reasons('nowhere'), []);
});

test('the same story on two shelves hangs once, although its addresses differ', async () => {
  const item = (n) => ({ id: `twin ${n}`, shelf: `s${n}`, subject: 'space', kind: 'link', what: 'An article', title: 'A comet that was not there last week', url: `https://news-${n}.example/comet`, author: `Twin ${n}` });
  const { street } = await open({ answer: () => ({ shelves: [1, 2].map((n) => ({ id: `s${n}`, topic: 'space', items: [item(n)] })), waiting: 0 }) });
  assert.deepEqual(ids(street), ['twin 1']);
});

test('the vault answers late after it was emptied: today is written down once more, and a refused poster stays away after a new start', async () => {
  const { street, me } = await open(), forget = () => { for (const kind of ['rule', 'signal', 'seen', 'note']) for (const e of [...me.all(kind)]) me.remove(kind, e.id); };
  forget(); await settle();
  assert.equal(street.hung.length, 15);
  const id = 'street/2026-12-23/corners'; me.remove('note', id); await settle(); // what the page had just written is overwritten by the answer of the vault
  assert.deepEqual(stored(me).places.map((p) => p.item.id), ids(street));
  const refused = street.at(places[2].id).item.id;
  me.put('rule', { what: 'never', of: 'author', name: street.at(places[2].id).item.author.name, handle: street.at(places[2].id).item.author.handle }, { source: 'you' });
  await settle(); street.stop();
  assert.ok(!stored(me).places.some((p) => p.item.id === refused));
});

test('a rule that was made elsewhere since then holds when the day is opened again, also without a line', async () => {
  const first = await open(), { item } = first.street.at(places[4].id);
  first.street.stop();
  first.me.put('rule', { what: 'never', of: 'author', name: item.author.name, handle: item.author.handle }, { source: 'you' });
  const again = await open({ me: first.me, answer: () => { throw new Error('no line'); } });
  assert.equal(again.street.at(places[4].id), null);
  assert.equal(again.street.hung.length, 14);
});

test('a slider that is drawn chooses once, when it stands still', async () => {
  const { street, later, heard } = await open();
  heard.length = 0;
  for (const n of [5, 6, 7, 8]) { street.surprise(n); await later(300); }
  assert.equal(heard.filter(([what]) => what === 'hung').length, 0);
  await later(600);
  assert.equal(heard.filter(([what]) => what === 'hung').length, 1);
  assert.equal(street.wishes().surprise, 8);
});

test('two words that are taken away both stay away', async () => {
  const signals = ['harbour', 'violin'].flatMap((word) => [1, 2, 3].map((n) => ({ item: `${word} ${n}`, what: 'saved', title: `The ${word} number ${n}` })));
  const { street } = await open({ given: { signal: signals } }), words = () => street.wishes().learned.map((i) => i.words).filter(Boolean);
  assert.ok(words().includes('harbour') && words().includes('violin'), String(words()));
  for (const word of ['harbour', 'violin']) street.forget(street.wishes().learned.find((i) => i.words === word));
  assert.ok(!words().includes('harbour') && !words().includes('violin'), String(words()));
});
